import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';

import { AuthService } from '../core/services/auth.service';
import { TasksService } from '../core/services/tasks.service';
import { TreeYearService } from '../core/services/treeyear.service';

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
import { SpatialBus } from '../core/services/spatial-bus.service';
import {
  JarvisVoiceIO,
  jarvisEmotionProsody,
  jarvisSpeechSynthesisSupported,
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
  it('suit la priorité choix explicite stocké → langue du navigateur → OS → session → clavier → défaut', () => {
    expect(detectJarvisLang({ stored: 'en', browserLanguages: ['fr-FR'] })).toBe('en');
    expect(detectJarvisLang({ browserLanguages: ['en-US', 'fr-FR'] })).toBe('en');
    expect(detectJarvisLang({ browserLanguages: ['fr-FR', 'en-US'] })).toBe('fr');
    expect(detectJarvisLang({ browserLanguages: ['de-DE', 'fr-BE'] })).toBe('fr');
    // Navigateur dans une langue non supportée (de/es…) : Jarvis parle en
    // anglais — jamais le fr de session/OS par défaut de l'app.
    expect(detectJarvisLang({ browserLanguages: ['es-ES'], osLocale: 'fr_CA' })).toBe('en');
    expect(detectJarvisLang({ browserLanguages: ['de-DE'], sessionLocale: 'fr-FR' })).toBe('en');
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

  it('ne plante pas si la synthèse vocale est absente', () => {
    expect(typeof jarvisSpeechSynthesisSupported()).toBe('boolean');
  });

  it('diffère speak() après cancel() (Chrome avale l’énoncé dans le même tick)', () => {
    vi.useFakeTimers();
    class FakeUtterance {
      lang = '';
      rate = 1;
      pitch = 1;
      voice: unknown = null;
      onend: (() => void) | null = null;
      onerror: (() => void) | null = null;
      constructor(public text: string) {}
    }
    const spoken: FakeUtterance[] = [];
    const synth: any = {
      speaking: true,
      pending: false,
      cancel: vi.fn(() => {
        synth.speaking = false;
      }),
      getVoices: () => [{ lang: 'fr-FR', name: 'FR', default: true }],
      speak: vi.fn((u: FakeUtterance) => {
        spoken.push(u);
        synth.speaking = true;
      }),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    };
    (globalThis as any).SpeechSynthesisUtterance = FakeUtterance;
    Object.defineProperty(window, 'speechSynthesis', { value: synth, configurable: true });
    try {
      const io = new JarvisVoiceIO({ getLang: () => 'fr' });
      expect(io.speak('Bonjour monsieur', { emotion: 'calm', lang: 'fr' })).toBe(true);
      expect(synth.cancel).toHaveBeenCalled();
      expect(synth.speak).not.toHaveBeenCalled();
      vi.advanceTimersByTime(60);
      expect(synth.speak).toHaveBeenCalledTimes(1);
      expect((spoken[0]!.voice as any)?.name).toBe('FR');

      // Un second cancelSpeak avant le départ différé annule bien l'énoncé.
      io.speak('Deuxième phrase', { emotion: 'calm', lang: 'fr' });
      const calls = synth.speak.mock.calls.length;
      io.cancelSpeak();
      vi.advanceTimersByTime(200);
      expect(synth.speak.mock.calls.length).toBe(calls);
      io.dispose();
    } finally {
      vi.useRealTimers();
      delete (window as any).speechSynthesis;
      delete (globalThis as any).SpeechSynthesisUtterance;
    }
  });

  it('découpe les longs textes en phrases et les enchaîne sans couper le précédent', () => {
    class FakeUtterance {
      lang = '';
      rate = 1;
      pitch = 1;
      voice: unknown = null;
      onend: (() => void) | null = null;
      onerror: ((e: { error?: string }) => void) | null = null;
      constructor(public text: string) {}
    }
    const spoken: FakeUtterance[] = [];
    const synth: any = {
      speaking: false,
      pending: false,
      cancel: vi.fn(() => {
        synth.speaking = false;
      }),
      getVoices: () => [{ lang: 'fr-FR', name: 'FR', default: true }],
      speak: vi.fn((u: FakeUtterance) => {
        spoken.push(u);
        synth.speaking = true;
      }),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    };
    (globalThis as any).SpeechSynthesisUtterance = FakeUtterance;
    Object.defineProperty(window, 'speechSynthesis', { value: synth, configurable: true });
    try {
      const io = new JarvisVoiceIO({ getLang: () => 'fr' });
      const s1 = `${'Première phrase de test. '.repeat(5)}`;
      const s2 = `${'Deuxième phrase aussi longue. '.repeat(5)}`;
      const s3 = `${'Troisième phrase pour finir. '.repeat(4)}`;
      const longText = `${s1}${s2}${s3}`.trim();
      expect(longText.length).toBeGreaterThan(360);
      expect(io.speak(longText, { emotion: 'calm', lang: 'fr' })).toBe(true);
      // Un seul chunk à la fois : la file enchaîne à chaque onend.
      expect(spoken).toHaveLength(1);
      expect(spoken[0]!.text.length).toBeLessThanOrEqual(180);
      let guard = 0;
      while (spoken.length < 10 && guard++ < 10) {
        const current = spoken[spoken.length - 1]!;
        synth.speaking = false;
        current.onend?.();
      }
      expect(spoken.length).toBeGreaterThanOrEqual(3);
      expect(spoken.map((u) => u.text).join(' ')).toContain('Première phrase');
      expect(spoken.map((u) => u.text).join(' ')).toContain('Troisième phrase');
      io.dispose();
    } finally {
      delete (window as any).speechSynthesis;
      delete (globalThis as any).SpeechSynthesisUtterance;
    }
  });
});

describe('Jarvis Star Conquest — service + port scène', () => {
  afterEach(() => {
    localStorage.clear();
  });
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

  it('clic micro : Jarvis salue dans le Shell sans aucune écoute (muet = texte seul)', () => {
    TestBed.configureTestingModule({ providers: [StarConquestJarvisService] });
    const service = TestBed.inject(StarConquestJarvisService);
    const bus = TestBed.inject(SpatialBus);
    service.setLang('fr');
    service.setMuted(true);

    const mode = service.activateFromClick();
    expect(mode).toBe('on');
    // Aucun mode d'écoute : l'état reste idle (muet), le salut est affiché.
    expect(service.state()).toBe('idle');
    expect(bus.dialogueTick()?.lines).toEqual([
      expect.stringContaining('À votre disposition, monsieur.'),
    ]);
    expect(bus.dialogueTick()?.lines[0]).toContain('dans le Shell');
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

  it('écrit chaque réponse parlée dans le Shell (SpatialBus), sans doublon pour le tapé', async () => {
    TestBed.configureTestingModule({ providers: [StarConquestJarvisService] });
    const service = TestBed.inject(StarConquestJarvisService);
    const bus = TestBed.inject(SpatialBus);
    service.setLang('fr');
    service.setMuted(false);

    const reply = await service.hear('Jarvis, bilan');
    expect(reply).toContain('quêtes');
    expect(bus.dialogueTick()?.lines).toEqual([`Jarvis> ${reply}`]);

    // Chemin tapé (speak:false) : le Shell appelant affiche déjà — aucun doublon bus.
    const seq = bus.dialogueTick()!.seq;
    await service.hear('Jarvis, bilan', { speak: false });
    expect(bus.dialogueTick()!.seq).toBe(seq);
  });

  it('répond à voix haute et par écrit à un simple « hello » tapé dans le Shell (sans préfixe)', async () => {
    TestBed.configureTestingModule({ providers: [StarConquestJarvisService] });
    const service = TestBed.inject(StarConquestJarvisService);
    const bus = TestBed.inject(SpatialBus);
    service.setLang('fr');
    service.setMuted(false);

    // Le routage (routeShellText) envoie le langage naturel à hear() tel quel :
    // salutation → intent greet du cerveau local, dite ET écrite (sayInShell).
    const reply = await service.hear('hello');
    expect(reply).toBe('À votre disposition, monsieur.');
    expect(bus.dialogueTick()?.lines).toEqual([`Jarvis> À votre disposition, monsieur.`]);

    const replyFr = await service.hear('bonjour Jarvis, comment ça va ?');
    expect(replyFr.length).toBeGreaterThan(0);
    expect(bus.dialogueTick()?.lines[0]).toBe(`Jarvis> ${replyFr}`);
  });

  it('répond dans la langue du navigateur, sauf choix explicite stocké', async () => {
    TestBed.configureTestingModule({ providers: [StarConquestJarvisService] });
    const service = TestBed.inject(StarConquestJarvisService);
    service.setLang('fr'); // choix explicite persisté
    const original = Object.getOwnPropertyDescriptor(window.navigator, 'languages');
    try {
      Object.defineProperty(window.navigator, 'languages', { value: ['en-US'], configurable: true });
      // Choix explicite stocké prioritaire sur le navigateur.
      service.syncLangWithBrowser();
      expect(service.lang()).toBe('fr');
      // Sans choix stocké : la langue du navigateur s'impose, en direct.
      localStorage.removeItem('star-conquest-jarvis-lang');
      service.syncLangWithBrowser();
      expect(service.lang()).toBe('en');
      const reply = await service.hear('hello', { speak: false });
      expect(reply).toBe('At your service, sir.');
    } finally {
      if (original) Object.defineProperty(window.navigator, 'languages', original);
      else delete (window.navigator as { languages?: unknown }).languages;
    }
  });

  it('un second clic pendant que Jarvis parle le fait se taire', () => {
    TestBed.configureTestingModule({ providers: [StarConquestJarvisService] });
    const service = TestBed.inject(StarConquestJarvisService);
    service.setLang('fr');
    service.setMuted(false);

    class FakeUtterance {
      lang = '';
      rate = 1;
      pitch = 1;
      voice: unknown = null;
      onend: (() => void) | null = null;
      onerror: (() => void) | null = null;
      constructor(public text: string) {}
    }
    const synth: any = {
      speaking: false,
      pending: false,
      cancel: vi.fn(() => {
        synth.speaking = false;
      }),
      getVoices: () => [{ lang: 'fr-FR', name: 'FR', default: true }],
      speak: vi.fn(() => {
        synth.speaking = true;
      }),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    };
    (globalThis as any).SpeechSynthesisUtterance = FakeUtterance;
    Object.defineProperty(window, 'speechSynthesis', { value: synth, configurable: true });
    try {
      expect(service.activateFromClick()).toBe('on');
      expect(service.state()).toBe('speaking');
      expect(service.activateFromClick()).toBe('off');
      expect(synth.cancel).toHaveBeenCalled();
      expect(service.state()).toBe('idle');
      service.detach();
    } finally {
      delete (window as any).speechSynthesis;
      delete (globalThis as any).SpeechSynthesisUtterance;
    }
  });

  it('répond avec le vrai état TreeYear (tâches, solde, slot) et pas le catalogue mock', async () => {
    TestBed.configureTestingModule({ providers: [StarConquestJarvisService] });
    const service = TestBed.inject(StarConquestJarvisService);
    const auth = TestBed.inject(AuthService);
    const tasks = TestBed.inject(TasksService);
    const ty = TestBed.inject(TreeYearService);
    service.setLang('fr');
    auth.user.set({
      id: 1,
      pseudo: 'Ada',
      email: 'ada@example.fr',
      role: 'PLAYER',
      m4t3r_balance: 1234,
      m4t3r_earned_today: 7,
    } as any);
    tasks.tasks.set([
      { id: 1, user_id: 1, title: 'Rendre le rapport', status: 'A_FAIRE', priority: 'HAUTE', due_date: '2020-01-01' },
      { id: 2, user_id: 1, title: 'Relire le chapitre', status: 'TERMINE', priority: 'BASSE', due_date: null },
    ] as any);
    const slot = {
      id: '2026-12-13_h14_b1',
      user_id: 1,
      slot_date: '2026-12-13',
      hour: 14,
      block_index: 1,
      band: 'CREATE',
      status: 'doing',
      reward_m4t3r: 1,
      m4t3r_claimed: 0,
    };
    ty.currentSlot.set(slot as any);
    ty.slots.set([{ ...slot, m4t3r_claimed: 1 }] as any);

    const balance = await service.hear('Jarvis, quel est mon solde ?', { speak: false });
    expect(balance).toContain('1234 M4T3R');

    const bilan = await service.hear('Jarvis, bilan', { speak: false });
    expect(bilan).toContain('Vos tâches : 2');
    expect(bilan).toContain('Solde : 1234 M4T3R');
    expect(bilan).toContain('14:05');
    expect(bilan).toContain('1/288');
    expect(service.history().length).toBeGreaterThanOrEqual(2);
  });

  it('crée une tâche par dialogue guidé, seulement après confirmation', async () => {
    TestBed.configureTestingModule({ providers: [StarConquestJarvisService] });
    const service = TestBed.inject(StarConquestJarvisService);
    const auth = TestBed.inject(AuthService);
    const tasks = TestBed.inject(TasksService);
    service.setLang('fr');
    auth.user.set({
      id: 1,
      pseudo: 'Ada',
      email: 'ada@example.fr',
      role: 'PLAYER',
      m4t3r_balance: 0,
      m4t3r_earned_today: 0,
    } as any);
    const createSpy = vi.spyOn(tasks, 'create').mockImplementation(
      (payload: any) =>
        of({ ok: true, task: { id: 42, user_id: 1, description: null, created_at: '', updated_at: '', ...payload } }) as any,
    );

    let reply = await service.hear('Jarvis, crée une tâche');
    expect(reply).toContain('titre');
    reply = await service.hear('Rendre le rapport');
    expect(reply).toContain('statut');
    reply = await service.hear('à faire');
    expect(reply).toContain('priorité');
    reply = await service.hear('haute');
    expect(reply).toContain('échéance');
    reply = await service.hear('aucune');
    expect(reply).toContain('Créer la tâche');
    expect(reply).toContain('confirmer');
    expect(createSpy).not.toHaveBeenCalled();

    reply = await service.hear('oui');
    expect(reply).toContain('Tâche créée');
    expect(createSpy).toHaveBeenCalledWith(
      expect.objectContaining({ title: 'Rendre le rapport', status: 'A_FAIRE', priority: 'HAUTE', due_date: null }),
    );
  });

  it('confirme avant de claimer le slot courant', async () => {
    TestBed.configureTestingModule({ providers: [StarConquestJarvisService] });
    const service = TestBed.inject(StarConquestJarvisService);
    const auth = TestBed.inject(AuthService);
    const ty = TestBed.inject(TreeYearService);
    service.setLang('fr');
    auth.user.set({
      id: 1,
      pseudo: 'Ada',
      email: 'ada@example.fr',
      role: 'PLAYER',
      m4t3r_balance: 10,
      m4t3r_earned_today: 0,
    } as any);
    const fakeSlot = {
      id: '2026-12-13_h00_b0',
      user_id: 1,
      slot_date: '2026-12-13',
      hour: 0,
      block_index: 0,
      band: 'SLEEP',
      status: 'done',
      reward_m4t3r: 1,
      m4t3r_claimed: 0,
    };
    vi.spyOn(ty, 'claimableSlot').mockReturnValue(fakeSlot as any);
    const claimSpy = vi
      .spyOn(ty, 'claim')
      .mockReturnValue(of({ ok: true, amount: 1, balance: 777, earned_today: 1 }) as any);

    const ask = await service.hear('Jarvis, claim le slot courant');
    expect(ask).toContain('Claimer le slot 00:00');
    expect(claimSpy).not.toHaveBeenCalled();

    const done = await service.hear('oui');
    expect(done).toContain('777');
    expect(claimSpy).toHaveBeenCalledWith(fakeSlot.id);
  });

  it('goto un bloc absolu puis le suivant relatif à l’OVNI', async () => {
    TestBed.configureTestingModule({ providers: [StarConquestJarvisService] });
    const service = TestBed.inject(StarConquestJarvisService);
    const bus = TestBed.inject(SpatialBus);
    service.setLang('fr');

    await service.hear('Jarvis, va au bloc 14h05', { speak: false });
    expect(bus.gotoTick()?.slot).toBe(169);

    bus.ovniSlot.set(169);
    await service.hear('Jarvis, bloc suivant', { speak: false });
    expect(bus.gotoTick()?.slot).toBe(170);
  });

  it('exécute plusieurs intentions dans une même phrase', async () => {
    TestBed.configureTestingModule({ providers: [StarConquestJarvisService] });
    const service = TestBed.inject(StarConquestJarvisService);
    service.setLang('fr');

    const reply = await service.hear('Jarvis, bilan et quelle heure est-il ?', { speak: false });
    expect(reply).toContain('quêtes');
    expect(reply).toContain('Il est');
  });

  it('clarifie les quêtes ex æquo avant d’agir', async () => {
    TestBed.configureTestingModule({ providers: [StarConquestJarvisService] });
    const service = TestBed.inject(StarConquestJarvisService);
    service.setLang('fr');
    const base = STAR_CONQUEST_MOCK_QUESTS[0]!;
    const quests: StarQuest[] = [
      { ...base, id: 'q-alpha', title: 'Swap Alpha' },
      { ...base, id: 'q-beta', title: 'Swap Beta' },
    ];
    const focused: (string | null)[] = [];
    service.attach({
      quests: () => quests,
      focusQuest: (id) => focused.push(id),
      setUniverse: () => undefined,
      setVisualizationMode: () => undefined,
      resetView: () => undefined,
      completeQuest: () => 'ok',
      currentUniverseId: () => 'agent-swarm' as never,
      currentVizMode: () => 'hybrid',
      currentQuestId: () => focused[focused.length - 1] ?? null,
    });

    const ask = await service.hear('Jarvis, montre la quête swap', { speak: false });
    expect(ask).toContain('Laquelle');
    expect(focused).toEqual([]);

    const choice = await service.hear('Swap Beta', { speak: false });
    expect(choice).toContain('Swap Beta');
    expect(focused).toEqual(['q-beta']);
    service.detach();
  });

  it('oublie tout sur commande explicite (historique, focus, réglages)', async () => {
    TestBed.configureTestingModule({ providers: [StarConquestJarvisService] });
    const service = TestBed.inject(StarConquestJarvisService);
    service.setLang('fr');
    service.setUiSettings({ proactive: true, rateScale: 1.5 });
    await service.hear('Jarvis, bilan', { speak: false });
    expect(service.history().length).toBeGreaterThan(0);

    const reply = await service.hear('Jarvis, oublie-moi', { speak: false });
    expect(reply).toContain('Mémoire effacée');
    expect(service.history()).toEqual([]);
    expect(service.focus()).toBeNull();
    expect(service.uiSettings().proactive).toBe(false);
    expect(service.uiSettings().rateScale).toBe(1);
  });

  it('verbosité courte tronque la réponse à la première phrase', async () => {
    TestBed.configureTestingModule({ providers: [StarConquestJarvisService] });
    const service = TestBed.inject(StarConquestJarvisService);
    service.setLang('fr');
    service.setUiSettings({ verbosity: 'short' });

    const reply = await service.hear('Jarvis, bilan', { speak: false });
    expect(reply).not.toContain('Vos tâches');
    expect(reply.endsWith('.')).toBe(true);
  });
});
