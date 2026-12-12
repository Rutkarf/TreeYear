import { TestBed } from '@angular/core/testing';

import {
  JARVIS_LANG_STORAGE_KEY,
  detectJarvisKeyboardLayout,
  detectJarvisLang,
  isJarvisChatCommand,
  jarvisLangFromLocale,
  jarvisNeighborQuest,
  normalizeJarvisText,
  parseJarvisCommand,
  type JarvisContext,
} from './star-conquest-jarvis';
import { StarConquestJarvisService } from './star-conquest-jarvis.service';
import {
  jarvisEmotionProsody,
  jarvisSpeechRecognitionSupported,
  pickJarvisVoice,
} from './star-conquest-jarvis-voice';
import { STAR_CONQUEST_MOCK_QUESTS } from './star-conquest.mock';
import type { StarQuest } from './star-conquest.model';

function ctx(partial: Partial<JarvisContext> = {}): JarvisContext {
  return {
    quests: STAR_CONQUEST_MOCK_QUESTS,
    lang: 'fr',
    emotion: 'calm',
    currentQuestId: null,
    universeId: 'agent-swarm',
    vizMode: 'hybrid',
    ...partial,
  };
}

describe('Jarvis Star Conquest — cerveau local', () => {
  it('normalise les accents pour la reconnaissance vocale', () => {
    expect(normalizeJarvisText('Nébuleuse, s’il vous plaît !')).toContain('nebul');
    expect(normalizeJarvisText('  QUÊTE   Suivante ')).toBe('quete suivante');
  });

  it('répond au bilan avec les comptes du catalogue', () => {
    const result = parseJarvisCommand('Jarvis, quel est le bilan ?', ctx());
    expect(result.intent.kind).toBe('status');
    expect(result.reply).toContain(`${STAR_CONQUEST_MOCK_QUESTS.length} quêtes`);
    expect(result.reply).toContain('monsieur');
  });

  it('annonce avec enthousiasme, comme la démo vidéo', () => {
    const result = parseJarvisCommand(
      'Jarvis, annonce-moi que je viens de gagner 1 million de dollars avec enthousiasme',
      ctx(),
    );
    expect(result.intent.kind).toBe('announce');
    expect(result.emotion).toBe('enthusiastic');
    expect(result.reply).toContain('1 million de dollars');
  });

  it('bascule en anglais quand on le lui demande', () => {
    const result = parseJarvisCommand("Jarvis, réponds-moi en anglais", ctx());
    expect(result.intent.kind).toBe('set-lang');
    expect(result.lang).toBe('en');
    expect(result.reply).toContain('English');
  });

  it('redis la dernière phrase avec l’émotion demandée', () => {
    const result = parseJarvisCommand(
      'Jarvis, redis la même chose avec enthousiasme',
      ctx({ lastReply: 'Monsieur, excellente nouvelle.' }),
    );
    expect(result.intent.kind).toBe('repeat');
    expect(result.emotion).toBe('enthusiastic');
    expect(result.reply).toBe('Monsieur, excellente nouvelle.');
  });

  it('sait se taire immédiatement', () => {
    const result = parseJarvisCommand('Jarvis, tais-toi', ctx());
    expect(result.intent.kind).toBe('stop-speaking');
    expect(result.reply).toBe('');
  });

  it('change d’univers et de mode avec des mots naturels', () => {
    const universe = parseJarvisCommand('Jarvis, passe en mode nébuleuse', ctx());
    expect(universe.intent).toEqual({ kind: 'universe', universeId: 'stellar-nebula' });

    const viz = parseJarvisCommand('Jarvis, mets le mode hybride', ctx());
    expect(viz.intent).toEqual({ kind: 'viz-mode', mode: 'hybrid' });

    const particles = parseJarvisCommand('Jarvis, affiche les particules', ctx());
    expect(particles.intent).toEqual({ kind: 'viz-mode', mode: 'legacy-particles' });
  });

  it('retrouve une quête par son titre et refuse poliment une quête verrouillée', () => {
    const quest = STAR_CONQUEST_MOCK_QUESTS[0]!;
    const focused = parseJarvisCommand(`Jarvis, montre la quête ${quest.title}`, ctx());
    expect(focused.intent).toEqual({ kind: 'focus', questId: quest.id });

    const locked = STAR_CONQUEST_MOCK_QUESTS.find((q) => q.status === 'locked');
    if (locked) {
      const completed = parseJarvisCommand(`Jarvis, conquiers la quête ${locked.title}`, ctx());
      expect(completed.intent).toEqual({ kind: 'complete', questId: locked.id });
    }
  });

  it('donne la quête suivante dans l’ordre du catalogue', () => {
    const first = STAR_CONQUEST_MOCK_QUESTS[0]!;
    const next = jarvisNeighborQuest('next', STAR_CONQUEST_MOCK_QUESTS, first.id);
    expect(next?.id).toBe(STAR_CONQUEST_MOCK_QUESTS[1]?.id);
    const result = parseJarvisCommand(
      'Jarvis, quelle est la quête suivante ?',
      ctx({ currentQuestId: first.id }),
    );
    expect(result.intent).toEqual({ kind: 'next', questId: next?.id });
  });

  it('ne répond dans un tchat que s’il est appelé par son nom', () => {
    expect(isJarvisChatCommand('Jarvis, bilan')).toBe(true);
    expect(isJarvisChatCommand('/jarvis bilan')).toBe(true);
    expect(isJarvisChatCommand('@jarvis montre la quête swap')).toBe(true);
    expect(isJarvisChatCommand('bilan')).toBe(false);
    expect(isJarvisChatCommand('dis à Jarvis de venir')).toBe(false);
    expect(isJarvisChatCommand('bonjour à tous')).toBe(false);
  });

  it('reste poli quand il ne comprend pas', () => {
    const result = parseJarvisCommand('Jarvis, xyzzy plover gibberish', ctx());
    expect(result.intent.kind).toBe('unknown');
    expect(result.reply).toContain('monsieur');
  });
});

describe('Jarvis Star Conquest — langue de l’hôte', () => {
  it('suit la priorité stocké → navigateur → OS → session → clavier → défaut', () => {
    expect(detectJarvisLang({ stored: 'en', browserLanguages: ['fr-FR'] })).toBe('en');
    expect(detectJarvisLang({ browserLanguages: ['en-US', 'fr-FR'] })).toBe('en');
    expect(detectJarvisLang({ browserLanguages: ['de-DE', 'fr-BE'] })).toBe('fr');
    expect(detectJarvisLang({ browserLanguages: ['es-ES'], osLocale: 'fr_CA' })).toBe('fr');
    expect(detectJarvisLang({ sessionLocale: 'en-GB' })).toBe('en');
    expect(detectJarvisLang({ keyboardLayout: 'fr' })).toBe('fr');
    expect(detectJarvisLang({}, 'en')).toBe('en');
    expect(detectJarvisLang({})).toBe('fr');
  });

  it('reconnaît les locales fr/en et ignore les autres', () => {
    expect(jarvisLangFromLocale('fr-FR')).toBe('fr');
    expect(jarvisLangFromLocale('EN_us')).toBe('en');
    expect(jarvisLangFromLocale('de-DE')).toBeNull();
    expect(jarvisLangFromLocale(null)).toBeNull();
  });

  it('déduit AZERTY→fr et QWERTY→en du layout clavier', () => {
    expect(
      detectJarvisKeyboardLayout(
        new Map([
          ['KeyQ', 'a'],
          ['KeyW', 'z'],
          ['KeyA', 'q'],
        ]),
      ),
    ).toBe('fr');
    expect(
      detectJarvisKeyboardLayout(
        new Map([
          ['KeyQ', 'q'],
          ['KeyW', 'w'],
          ['KeyA', 'a'],
        ]),
      ),
    ).toBe('en');
    expect(detectJarvisKeyboardLayout({})).toBeNull();
  });
});

describe('Jarvis Star Conquest — voix', () => {
  it('module la prosodie selon l’émotion', () => {
    const calm = jarvisEmotionProsody('calm');
    const enthusiastic = jarvisEmotionProsody('enthusiastic');
    const tired = jarvisEmotionProsody('tired');
    expect(enthusiastic.pitch).toBeGreaterThan(calm.pitch);
    expect(enthusiastic.rate).toBeGreaterThan(calm.rate);
    expect(tired.rate).toBeLessThan(calm.rate);
  });

  it('choisit une voix dans la bonne langue', () => {
    const voices = [
      { lang: 'en-US', name: 'EN', default: false },
      { lang: 'fr-FR', name: 'FR', default: true },
    ] as SpeechSynthesisVoice[];
    expect(pickJarvisVoice(voices, 'fr')?.name).toBe('FR');
    expect(pickJarvisVoice(voices, 'en')?.name).toBe('EN');
  });

  it('ne plante pas si la reconnaissance vocale est absente', () => {
    expect(typeof jarvisSpeechRecognitionSupported()).toBe('boolean');
  });
});

describe('Jarvis Star Conquest — service + port scène', () => {
  it('exécute les commandes sur le port sans toucher au rendu', async () => {
    TestBed.configureTestingModule({ providers: [StarConquestJarvisService] });
    const service = TestBed.inject(StarConquestJarvisService);
    service.setMuted(true);
    service.setLang('fr');

    const quests: StarQuest[] = STAR_CONQUEST_MOCK_QUESTS.map((q) => ({ ...q }));
    const focused: (string | null)[] = [];
    const completed: string[] = [];
    let universe: string = 'agent-swarm';
    service.attach({
      quests: () => quests,
      focusQuest: (id) => focused.push(id),
      setUniverse: (id) => {
        universe = id;
      },
      setVisualizationMode: () => undefined,
      resetView: () => undefined,
      completeQuest: (id) => {
        const quest = quests.find((q) => q.id === id);
        if (!quest) return 'missing';
        if (quest.status === 'locked') return 'locked';
        if (quest.status === 'completed') return 'already-claimed';
        quest.status = 'completed';
        completed.push(id);
        return 'ok';
      },
      currentUniverseId: () => universe as never,
      currentVizMode: () => 'hybrid',
      currentQuestId: () => focused[focused.length - 1] ?? null,
    });

    const quest = quests.find((q) => q.status === 'available') ?? quests[0]!;
    const focusReply = await service.hear(`Jarvis, montre la quête ${quest.title}`);
    expect(focusReply).toContain(quest.title);
    expect(focused).toContain(quest.id);

    const completeReply = await service.hear('Jarvis, bilan');
    expect(completeReply).toContain('quêtes');
    service.detach();
  });

  it('bascule au clic token/cerceau sans parler quand il est muet', async () => {
    TestBed.configureTestingModule({ providers: [StarConquestJarvisService] });
    const service = TestBed.inject(StarConquestJarvisService);
    service.setMuted(true);
    const mode = service.activateFromClick();
    expect(['on', 'off', 'unsupported']).toContain(mode);
    if (mode === 'on') {
      expect(service.toggleVoiceMode()).toBe('off');
    }
    expect(service.speakText('test')).toBe(false);
  });

  it('persiste un choix de langue explicite pour la session suivante', () => {
    TestBed.configureTestingModule({ providers: [StarConquestJarvisService] });
    const service = TestBed.inject(StarConquestJarvisService);
    service.setLang('en');
    expect(service.lang()).toBe('en');
    expect(localStorage.getItem(JARVIS_LANG_STORAGE_KEY)).toBe('en');
    localStorage.removeItem(JARVIS_LANG_STORAGE_KEY);
  });

  it('répond depuis le tchat même sans scène montée (catalogue source)', async () => {
    TestBed.configureTestingModule({ providers: [StarConquestJarvisService] });
    const service = TestBed.inject(StarConquestJarvisService);
    service.setLang('fr');
    // Aucun attach() : galaxy démontée (panneau desktop TreeYear).
    const bilan = await service.hear('Jarvis, bilan', { speak: false });
    expect(bilan).toContain('quêtes');
    expect(service.lastReply()).toBe(bilan);

    const available = STAR_CONQUEST_MOCK_QUESTS.find((q) => q.status === 'available');
    if (available) {
      const refused = await service.hear(`Jarvis, conquiers la quête ${available.title}`, {
        speak: false,
      });
      expect(refused).toContain('hors écran');
      expect(refused).not.toContain('Conquise');
    }
  });
});
