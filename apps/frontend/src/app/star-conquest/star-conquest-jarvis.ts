/**
 * Jarvis Star Conquest — cerveau local, sans aucun visuel.
 *
 * Comme dans la vidéo de référence (« Iron Man Jarvis ») :
 * - on l'appelle par son nom (« Jarvis, … ») ou en mode conversation ;
 * - il comprend la demande, agit, puis répond à voix haute ;
 * - ton : calme, concis, serviable, légèrement sarcastique, « monsieur » en FR ;
 * - émotions demandées à la voix (« avec enthousiasme », « fatigué »…) et
 *   changement de langue (« réponds-moi en anglais ») sont compris.
 *
 * Ce fichier ne fait que parser + formuler. Les effets sur la scène passent
 * par `JarvisGalaxyPort`, branché par l'hôte (`particle-background`) sur les
 * API publiques existantes du graphe — aucun rendu, shader ou layout n'est
 * modifié ici. Le fallback LLM optionnel est dans le service Angular.
 */
import {
  STAR_QUEST_FAMILIES,
  type StarQuestFamily,
} from './star-conquest-families';
import type { StarQuest, StarQuestStatus } from './star-conquest.model';
import type { StarConquestUniverseId } from './star-conquest-universe.types';

export type JarvisLang = 'fr' | 'en';
export type JarvisEmotion = 'calm' | 'enthusiastic' | 'tired' | 'annoyed';
export type JarvisVizMode = 'legacy-particles' | 'knowledge-graph' | 'hybrid';
export type JarvisCompleteOutcome =
  | 'ok'
  | 'locked'
  | 'future'
  | 'already-claimed'
  | 'action-required'
  | 'missing';

/** Port scène branché par l'hôte sur les API publiques du graphe existant. */
export interface JarvisGalaxyPort {
  quests(): readonly StarQuest[];
  focusQuest(questId: string | null): void;
  setUniverse(universeId: StarConquestUniverseId): void;
  setVisualizationMode(mode: JarvisVizMode): void;
  resetView(): void;
  completeQuest(questId: string): JarvisCompleteOutcome;
  currentUniverseId(): StarConquestUniverseId;
  currentVizMode(): JarvisVizMode;
  currentQuestId(): string | null;
}

/** État TreeYear réel injecté par le service (tâches, slot, solde, OVNI). */
export interface JarvisAppContext {
  loggedIn: boolean;
  pseudo?: string | null;
  balanceM4T3R: number;
  earnedToday: number;
  tasksTotal: number;
  tasksByStatus: Record<string, number>;
  tasksOverdue: number;
  nextTaskTitle?: string | null;
  currentSlot?: {
    start: string;
    end: string;
    band: string;
    status: string;
    claimed: boolean;
  } | null;
  claimedToday: number;
  /** Slot exact sous l'O.V.N.I. (case OR), null inconnu/hors carte. */
  ovniSlot?: number | null;
  ovniTime?: string | null;
}

export interface JarvisContext {
  quests: readonly StarQuest[];
  lang: JarvisLang;
  emotion: JarvisEmotion;
  lastReply?: string;
  currentQuestId: string | null;
  universeId: StarConquestUniverseId;
  vizMode: JarvisVizMode;
  now?: Date;
  app?: JarvisAppContext | null;
}

export type JarvisIntent =
  | { kind: 'greet' }
  | { kind: 'present' }
  | { kind: 'help' }
  | { kind: 'status' }
  | { kind: 'rarity-list'; rarity: StarQuest['rarity'] }
  | { kind: 'top-reward'; questId: string }
  | { kind: 'describe'; questId: string }
  | { kind: 'focus'; questId: string }
  | { kind: 'focus-family'; family: StarQuestFamily; questId: string | null; count: number }
  | { kind: 'next'; questId: string }
  | { kind: 'prev'; questId: string }
  | { kind: 'complete'; questId: string }
  | { kind: 'clear-focus' }
  | { kind: 'universe'; universeId: StarConquestUniverseId }
  | { kind: 'viz-mode'; mode: JarvisVizMode }
  | { kind: 'reset-view' }
  | { kind: 'announce'; text: string }
  | { kind: 'repeat' }
  | { kind: 'time' }
  | { kind: 'set-lang'; lang: JarvisLang }
  | { kind: 'stop-speaking' }
  | { kind: 'balance' }
  | { kind: 'current-slot' }
  | { kind: 'day-summary' }
  | { kind: 'goto-block'; slot: number }
  | { kind: 'next-block' }
  | { kind: 'prev-block' }
  | { kind: 'inspect'; entity: string }
  | { kind: 'create-task'; title?: string }
  | { kind: 'claim-slot' }
  | { kind: 'forget' }
  | { kind: 'reset-spatial' }
  | { kind: 'open-panel'; panel: string }
  | { kind: 'navigate'; url: string }
  | { kind: 'unknown' };

export interface JarvisParseResult {
  intent: JarvisIntent;
  reply: string;
  lang: JarvisLang;
  emotion: JarvisEmotion;
  /** Confiance heuristique 0..1 (calibration v1 : par type d'intention, ajustée en cas d'ambiguïté). */
  confidence: number;
  /** Titres des candidates ex æquo quand la cible est ambiguë (à clarifier avant d'agir). */
  ambiguous?: string[];
}

const DEFAULT_CONFIDENCE: Record<JarvisIntent['kind'], number> = {
  'stop-speaking': 0.99,
  'set-lang': 0.95,
  time: 0.95,
  forget: 0.9,
  balance: 0.9,
  'current-slot': 0.9,
  'reset-spatial': 0.9,
  greet: 0.9,
  present: 0.9,
  help: 0.9,
  repeat: 0.9,
  announce: 0.9,
  status: 0.85,
  'day-summary': 0.85,
  'create-task': 0.85,
  'claim-slot': 0.85,
  universe: 0.85,
  'viz-mode': 0.85,
  'goto-block': 0.85,
  inspect: 0.8,
  'next-block': 0.8,
  'prev-block': 0.8,
  'rarity-list': 0.8,
  next: 0.8,
  prev: 0.8,
  'reset-view': 0.8,
  'top-reward': 0.75,
  describe: 0.75,
  focus: 0.75,
  complete: 0.7,
  'focus-family': 0.7,
  'clear-focus': 0.85,
  'open-panel': 0.85,
  navigate: 0.85,
  unknown: 0.15,
};

export const JARVIS_WAKE_WORDS: readonly string[] = ['jarvis'];

/** Choix de langue explicite (« réponds en anglais »), persisté côté client. */
export const JARVIS_LANG_STORAGE_KEY = 'star-conquest-jarvis-lang';

export interface JarvisLanguageSignals {
  /** Choix explicite stocké (localStorage) — prioritaire sur tout. */
  stored?: string | null;
  /** navigator.languages du navigateur hôte. */
  browserLanguages?: readonly string[];
  /** Locale OS résolue par Intl (navigator ≠ toujours l'OS). */
  osLocale?: string | null;
  /** Langue de session de l'app (LOCALE_ID Angular / <html lang>). */
  sessionLocale?: string | null;
  /** Layout clavier détecté ('fr' AZERTY, 'en' QWERTY…) — dernier recours. */
  keyboardLayout?: string | null;
}

export function jarvisLangFromLocale(locale: string | null | undefined): JarvisLang | null {
  if (!locale) return null;
  const primary = locale.toLowerCase().replace(/_/g, '-').split('-')[0];
  if (primary === 'fr') return 'fr';
  if (primary === 'en') return 'en';
  return null;
}

/**
 * Langue de l'utilisateur depuis l'hôte : choix explicite stocké → langue
 * du NAVIGATEUR → OS → session de l'app → clavier → défaut.
 *
 * Le navigateur décide : dès qu'il déclare des langues préférées, Jarvis
 * parle fr si l'une d'elles est fr, en si l'une est en — et en (langue
 * internationale supportée) si le navigateur est dans une autre langue
 * (de, es…), plutôt que de retomber sur la langue de session de l'app
 * (fr-FR codée ici) qui n'a rien à voir avec l'utilisateur. Seul un choix
 * explicite (« réponds en anglais », persisté) prime sur le navigateur.
 */
export function detectJarvisLang(
  signals: JarvisLanguageSignals,
  fallback: JarvisLang = 'fr',
): JarvisLang {
  const stored = jarvisLangFromLocale(signals.stored);
  if (stored) return stored;
  let sawBrowserLanguage = false;
  for (const candidate of signals.browserLanguages ?? []) {
    if (!candidate) continue;
    sawBrowserLanguage = true;
    const fromBrowser = jarvisLangFromLocale(candidate);
    if (fromBrowser) return fromBrowser;
  }
  if (sawBrowserLanguage) return 'en';
  const fromOs = jarvisLangFromLocale(signals.osLocale);
  if (fromOs) return fromOs;
  const fromSession = jarvisLangFromLocale(signals.sessionLocale);
  if (fromSession) return fromSession;
  const fromKeyboard = jarvisLangFromLocale(signals.keyboardLayout);
  if (fromKeyboard) return fromKeyboard;
  return fallback;
}

/**
 * Layout clavier depuis `Keyboard.getLayoutMap()` : AZERTY (KeyQ→a, KeyW→z,
 * KeyA→q) = français, QWERTY anglo-saxon = anglais. Autre layout = null.
 */
export function detectJarvisKeyboardLayout(
  map: ReadonlyMap<string, string> | Record<string, string>,
): string | null {
  const get = (code: string): string | undefined =>
    map instanceof Map ? map.get(code) : (map as Record<string, string>)[code];
  const keyQ = get('KeyQ')?.toLowerCase();
  const keyW = get('KeyW')?.toLowerCase();
  const keyA = get('KeyA')?.toLowerCase();
  if (keyQ === 'a' && keyW === 'z' && keyA === 'q') return 'fr';
  if (keyQ === 'q' && keyW === 'w' && keyA === 'a') return 'en';
  return null;
}

/**
 * Un message de chat parle à Jarvis seulement s'il commence par son nom
 * (« Jarvis, bilan », « /jarvis bilan », « @jarvis bilan ») — jamais les
 * messages des autres, jamais les conversations ordinaires du tchat.
 */
export function isJarvisChatCommand(text: string): boolean {
  const normalized = normalizeJarvisText(text);
  return normalized.split(' ')[0] === 'jarvis';
}

const STATUS_LABEL_FR: Record<StarQuestStatus, string> = {
  available: 'disponible',
  locked: 'verrouillée',
  active: 'en cours',
  completed: 'conquise',
  future: 'à venir',
};

const UNIVERSE_KEYWORDS: readonly {
  id: StarConquestUniverseId;
  tokens: readonly string[];
  distinctive: boolean;
}[] = [
  { id: 'stellar-nebula', tokens: ['nebula', 'nebul'], distinctive: true },
  { id: 'synaptic-cortex', tokens: ['cortex', 'synapti'], distinctive: true },
  { id: 'orbital-p2p', tokens: ['orbital', 'orbit'], distinctive: true },
  { id: 'm4t3r-grid', tokens: ['grille', 'grid'], distinctive: true },
  { id: 'zodiac-constellation', tokens: ['zodiac', 'zodiaque'], distinctive: true },
  { id: 'p2p-aurora', tokens: ['aurora', 'aurore'], distinctive: true },
  { id: 'agent-swarm', tokens: ['swarm', 'essaim', 'ruche'], distinctive: true },
  { id: 'nexus-portal', tokens: ['nexus', 'portail', 'portal'], distinctive: true },
  { id: 'conquest-timeline', tokens: ['timeline', 'chronolog'], distinctive: true },
  { id: 'galaxy-graph', tokens: ['galaxie', 'galaxy', 'galactique'], distinctive: false },
];

const FAMILY_KEYWORDS: readonly { family: StarQuestFamily; tokens: readonly string[] }[] = [
  { family: 'interface', tokens: ['interface'] },
  { family: 'three', tokens: ['three'] },
  { family: 'blockchain', tokens: ['blockchain', 'm4t3r', 'm4t3r'] },
  { family: 'backend', tokens: ['backend'] },
  { family: 'quality', tokens: ['qualite', 'quality'] },
];

const STOPWORDS = new Set([
  'le', 'la', 'les', 'de', 'des', 'du', 'un', 'une', 'et', 'en', 'au', 'aux', 'a',
  'the', 'of', 'and', 'to', 'on', 'in', 'is', 'me', 'moi', 'je', 'tu', 'il',
  'jarvis', 'star', 'conquest', 'quete', 'quest', 'les', 'sur', 'pour',
  'montre', 'montes', 'affiche', 'show', 'focus', 'selectionne', 'select',
  'ouvre', 'open', 'zoom', 'vais', 'go', 'va', 'ou', 'est', 'se', 'trouve',
  'dis', 'dit', 'says', 'tell', 'parle', 'about', 'decris', 'describe',
  'conquiers', 'complete', 'completes', 'valide', 'claim', 'termine',
  'accomplis', 'marque', 'comme', 'plus', 'quel', 'quelle', 'quelles',
  'which', 'what', 'find', 'trouv', 'trouve',
]);

/** minuscules, sans accents, ponctuation → espaces. */
export function normalizeJarvisText(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[’']/g, ' ')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function splitCamel(text: string): string {
  return text
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2');
}

function tokenize(text: string): string[] {
  return normalizeJarvisText(splitCamel(text)).split(' ').filter(Boolean);
}

function stem(token: string): string {
  return token.length > 3 && token.endsWith('s') ? token.slice(0, -1) : token;
}

function tokenSet(text: string): Set<string> {
  const set = new Set<string>();
  for (const token of tokenize(text)) {
    set.add(token);
    set.add(stem(token));
  }
  return set;
}

function questHaystack(quest: StarQuest): { tokens: Set<string>; phrase: string } {
  const family = STAR_QUEST_FAMILIES[quest.family];
  const tokens = new Set<string>();
  const add = (text: string, weight: number): void => {
    void weight;
    for (const token of tokenSet(text)) tokens.add(token);
  };
  add(quest.title, 3);
  add(quest.id, 3);
  add(quest.category, 1);
  add(family.id, 2);
  add(family.label, 2);
  add(quest.description, 1);
  return { tokens, phrase: tokenize(quest.title).join(' ') };
}

export interface JarvisQuestCandidate {
  quest: StarQuest;
  score: number;
}

/** Quêtes candidates scorées, triées par score décroissant (score ≥ 1). */
export function findJarvisQuestCandidates(
  normalizedText: string,
  quests: readonly StarQuest[],
): JarvisQuestCandidate[] {
  const wanted = new Set(
    normalizedText.split(' ').filter((t) => t && !STOPWORDS.has(t) && !STOPWORDS.has(stem(t))),
  );
  if (wanted.size === 0) return [];
  const scored: JarvisQuestCandidate[] = [];
  for (const quest of quests) {
    const hay = questHaystack(quest);
    let score = 0;
    for (const token of wanted) {
      if (hay.tokens.has(token) || hay.tokens.has(stem(token))) score += 1;
    }
    if (hay.phrase && normalizedText.includes(hay.phrase)) score += 5;
    if (score >= 1) scored.push({ quest, score });
  }
  return scored.sort((a, b) => b.score - a.score);
}

/** Meilleure quête citée dans le texte, ou null si rien d'assez net. */
export function findJarvisQuest(
  normalizedText: string,
  quests: readonly StarQuest[],
): StarQuest | null {
  return findJarvisQuestCandidates(normalizedText, quests)[0]?.quest ?? null;
}

export function detectJarvisEmotion(normalized: string): JarvisEmotion | null {
  if (/(enthousi|excited|excit|avec joie|joyeusement)/.test(normalized)) return 'enthusiastic';
  if (/(fatigue|tired|exhaust|epuise)/.test(normalized)) return 'tired';
  if (/(enerve|angry|furious|comme si tu etais)/.test(normalized)) return 'annoyed';
  if (/(chuchot|whisper)/.test(normalized)) return 'tired';
  return null;
}

function statusLabel(quest: StarQuest, lang: JarvisLang): string {
  if (lang === 'en') {
    return (
      { available: 'available', locked: 'locked', active: 'in progress', completed: 'conquered', future: 'soon' } as Record<
        StarQuestStatus,
        string
      >
    )[quest.status];
  }
  return STATUS_LABEL_FR[quest.status];
}

function questLine(quest: StarQuest, lang: JarvisLang): string {
  const family = STAR_QUEST_FAMILIES[quest.family].label;
  return lang === 'en'
    ? `${quest.title} — ${statusLabel(quest, lang)}, ${quest.rewardM4T3R} M4T3R, ${family} family`
    : `${quest.title} — ${statusLabel(quest, lang)}, ${quest.rewardM4T3R} M4T3R, famille ${family}`;
}

function describeReply(quest: StarQuest, lang: JarvisLang): string {
  return lang === 'en'
    ? `${questLine(quest, lang)}. ${quest.description}`
    : `${questLine(quest, lang)}. ${quest.description}`;
}

/** Phrase d'état TreeYear réel (tâches/solde/slot/OVNI), '' sans contexte app. */
function appStatusSentence(ctx: JarvisContext, lang: JarvisLang): string {
  const app = ctx.app;
  if (!app) return '';
  const by = (k: string): number => app.tasksByStatus[k] ?? 0;
  const slotPart = app.currentSlot
    ? lang === 'en'
      ? ` Current slot ${app.currentSlot.start} (${app.currentSlot.band}, ${app.currentSlot.status}), ${app.claimedToday}/288 claimed today.`
      : ` Slot courant ${app.currentSlot.start} (bande ${app.currentSlot.band}, ${app.currentSlot.status}), ${app.claimedToday}/288 claimés aujourd’hui.`
    : lang === 'en'
      ? ' No current slot loaded.'
      : ' Aucun slot courant chargé.';
  const ovniPart = app.ovniTime
    ? lang === 'en'
      ? ` The OVNI sits on block ${app.ovniTime}.`
      : ` L’OVNI est sur le bloc ${app.ovniTime}.`
    : '';
  return lang === 'en'
    ? ` Your tasks: ${app.tasksTotal} (${by('A_FAIRE')} to do, ${by('EN_COURS')} in progress, ${by('TERMINE')} done${app.tasksOverdue ? `, ${app.tasksOverdue} overdue` : ''}). Balance: ${app.balanceM4T3R} M4T3R.${slotPart}${ovniPart}`
    : ` Vos tâches : ${app.tasksTotal} (${by('A_FAIRE')} à faire, ${by('EN_COURS')} en cours, ${by('TERMINE')} terminées${app.tasksOverdue ? `, ${app.tasksOverdue} en retard` : ''}). Solde : ${app.balanceM4T3R} M4T3R.${slotPart}${ovniPart}`;
}

function statusReply(ctx: JarvisContext, lang: JarvisLang): string {
  const quests = ctx.quests;
  const count = (s: StarQuestStatus): number => quests.filter((q) => q.status === s).length;
  const earned = quests
    .filter((q) => q.status === 'completed')
    .reduce((sum, q) => sum + q.rewardM4T3R, 0);
  const appPart = appStatusSentence(ctx, lang);
  if (lang === 'en') {
    return (
      `Star Conquest: ${quests.length} quests, sir. ${count('completed')} conquered, ` +
      `${count('available') + count('active')} available, ${count('locked')} locked. ` +
      `${earned} M4T3R earned so far.${appPart} The galaxy won't conquer itself — well, almost.`
    );
  }
  return (
    `Star Conquest : ${quests.length} quêtes, monsieur. ${count('completed')} conquises, ` +
    `${count('available') + count('active')} disponibles, ${count('locked')} verrouillées. ` +
    `${earned} M4T3R engrangés.${appPart} La galaxie ne se conquiert pas toute seule — quoique, presque.`
  );
}

function helpReply(lang: JarvisLang): string {
  if (lang === 'en') {
    return (
      'Say my name, then a command: show quest…, describe…, complete…, next quest, ' +
      'status, switch to Nebula universe, hybrid mode, recenter view. ' +
      'You can also ask me to speak with enthusiasm, or answer in French. Sir.'
    );
  }
  return (
    'Dites mon nom, puis une commande : « montre la quête… », « décris… », « conquiers… », ' +
    '« quête suivante », « bilan », « passe en mode nébuleuse », « mode hybride », « recentre la vue ». ' +
    'Je peux aussi parler avec enthousiasme, ou répondre en anglais. Monsieur.'
  );
}

function unknownReply(lang: JarvisLang): string {
  return lang === 'en'
    ? 'I did not quite catch that, sir. Try “show the swap quest”, “status”, or say “help”.'
    : 'Je n’ai pas bien saisi, monsieur. Essayez « montre la quête swap », « bilan », ou dites « aide ».';
}

export function jarvisCompletionReply(
  quest: StarQuest,
  outcome: JarvisCompleteOutcome,
  lang: JarvisLang,
  emotion: JarvisEmotion,
): string {
  void emotion;
  if (outcome === 'ok') {
    return lang === 'en'
      ? `Conquered, sir: ${quest.title}. +${quest.rewardM4T3R} M4T3R. The galaxy approves.`
      : `Conquise, monsieur : ${quest.title}. +${quest.rewardM4T3R} M4T3R. La galaxie approuve.`;
  }
  if (outcome === 'already-claimed') {
    return lang === 'en'
      ? `Already conquered, sir: ${quest.title}. Even I cannot conquer it twice.`
      : `Déjà conquise, monsieur : ${quest.title}. Même moi, je ne peux pas la conquérir deux fois.`;
  }
  if (outcome === 'locked' || outcome === 'future') {
    return lang === 'en'
      ? `${quest.title} is ${outcome === 'locked' ? 'locked' : 'not available yet'}, sir. Patience is also a quest, apparently.`
      : `${quest.title} est ${outcome === 'locked' ? 'verrouillée' : 'pas encore disponible'}, monsieur. La patience aussi est une quête, visiblement.`;
  }
  if (outcome === 'action-required') {
    return lang === 'en'
      ? `That one, sir, must be earned in person first — open the related panel, then ask me again.`
      : `Celle-là, monsieur, se gagne d’abord en vrai : ouvrez le panneau lié, puis redemandez-moi.`;
  }
  return lang === 'en' ? 'Quest not found, sir.' : 'Quête introuvable, monsieur.';
}

function cleanAnnounceText(raw: string): string {
  let text = raw.trim();
  text = text.replace(/^jarvis[\s,]+/i, '');
  text = text.replace(
    /\s+(avec (beaucoup d')?enthousiasme|avec enthousiasme|with enthusiasm|enthusiastically)\s*\.?$/i,
    '',
  );
  text = text.replace(/\s+(comme si tu étais (fatigué|énervé|enthousiaste).*)$/i, '');
  text = text.replace(/[.\s]+$/, '');
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** Parse une commande Jarvis (texte reconnu ou tapé) en intent + réponse. */
export function parseJarvisCommand(rawText: string, ctx: JarvisContext): JarvisParseResult {
  const raw = rawText.trim();
  let lang: JarvisLang = ctx.lang;
  let emotion: JarvisEmotion = ctx.emotion;
  let n = normalizeJarvisText(raw);

  const finish = (
    intent: JarvisIntent,
    reply: string,
    opts?: { confidence?: number; ambiguous?: string[] },
  ): JarvisParseResult => ({
    intent,
    reply,
    lang,
    emotion,
    confidence: opts?.confidence ?? DEFAULT_CONFIDENCE[intent.kind],
    ...(opts?.ambiguous?.length ? { ambiguous: opts.ambiguous } : {}),
  });

  if (!raw) return finish({ kind: 'unknown' }, unknownReply(lang));

  // Arrêt immédiat de la voix.
  if (/\b(stop|tais toi|taisez vous|silence|arrete de parler|be quiet|shut up)\b/.test(n)) {
    return finish({ kind: 'stop-speaking' }, '');
  }

  // Oubli explicite de la mémoire Jarvis (historique, focus, préférences).
  if (/(oublie|oublier|efface ta memoire|efface la memoire|forget me|forget everything|reinitialise ta memoire)/.test(n)) {
    return finish(
      { kind: 'forget' },
      lang === 'en' ? 'Memory erased, sir. We start fresh.' : 'Mémoire effacée, monsieur. On repart de zéro.',
    );
  }

  // Bascule de langue (« réponds en anglais »…).
  const langMatch = n.match(/(en anglais|in english|parle anglais|speak english)\b/)
    ? ('en' as JarvisLang)
    : n.match(/(en francais|in french|parle francais|speak french)\b/)
      ? ('fr' as JarvisLang)
      : null;
  if (langMatch) {
    lang = langMatch;
    n = n
      .replace(/en anglais|in english|parle anglais|speak english/g, ' ')
      .replace(/en francais|in french|parle francais|speak french/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    const rest = n.replace(/jarvis/g, '').trim();
    if (!rest || /^(reponds|repond|dis|dit|parle|respond|answer|say|mets|passe)/.test(rest) && rest.split(' ').length <= 3) {
      return finish(
        { kind: 'set-lang', lang },
        lang === 'en' ? 'Very well, sir. English it is.' : 'Très bien, monsieur. En français.',
      );
    }
  }

  const detectedEmotion = detectJarvisEmotion(n);
  if (detectedEmotion) emotion = detectedEmotion;

  // Annonce à la manière de la vidéo, avec l'émotion demandée.
  const announce = raw.match(/annonce(?:-moi|-le| me| nous)?(?:\s+que|\s+that)?\s+(.+)/is);
  if (announce?.[1]) {
    const text = cleanAnnounceText(announce[1]);
    if (text) {
      const spoken =
        lang === 'fr' && !/^monsieur/i.test(text) ? `Monsieur, ${text.charAt(0).toLowerCase()}${text.slice(1)}.` : `${text}.`;
      return finish({ kind: 'announce', text: spoken }, spoken);
    }
  }

  // « Redis la même chose avec enthousiasme ».
  if (
    detectedEmotion &&
    ctx.lastReply &&
    /(meme chose|meme phrase|redis|repeat|say it again|dis la|avec enthousiasme|fatigue|enerve)/.test(n)
  ) {
    return finish({ kind: 'repeat' }, ctx.lastReply);
  }

  // Heure / date.
  if (/(quelle heure|what time|quel jour|what day|date du jour|what.*date)/.test(n)) {
    const now = ctx.now ?? new Date();
    const locale = lang === 'en' ? 'en-GB' : 'fr-FR';
    const reply =
      lang === 'en'
        ? `It is ${new Intl.DateTimeFormat(locale, { hour: '2-digit', minute: '2-digit' }).format(now)}, sir, ${new Intl.DateTimeFormat(locale, { weekday: 'long', day: 'numeric', month: 'long' }).format(now)}.`
        : `Il est ${new Intl.DateTimeFormat(locale, { hour: '2-digit', minute: '2-digit' }).format(now)}, monsieur, ${new Intl.DateTimeFormat(locale, { weekday: 'long', day: 'numeric', month: 'long' }).format(now)}.`;
    return finish({ kind: 'time' }, reply);
  }

  if (/(presente toi|qui es tu|who are you|introduce yourself)/.test(n)) {
    return finish(
      { kind: 'present' },
      lang === 'en'
        ? 'I am Jarvis, your Star Conquest assistant, sir. I pilot the galaxy around the token — quests, universes, display modes. At your service.'
        : 'Je suis Jarvis, votre assistant Star Conquest, monsieur. Je pilote la galaxie autour du jeton — quêtes, univers, modes d’affichage. À votre disposition.',
    );
  }

  if (/(aide|help|que peux tu faire|what can you do|commandes|fonctions)/.test(n)) {
    return finish({ kind: 'help' }, helpReply(lang));
  }

  const shortText = n.replace(/jarvis/g, '').trim();

  if (/^(bonjour|salut|bonsoir|hello|hi|hey)\b/.test(shortText) && shortText.split(' ').length <= 3) {
    return finish(
      { kind: 'greet' },
      lang === 'en' ? 'At your service, sir.' : 'À votre disposition, monsieur.',
    );
  }

  // Listes par rareté et « la plus rémunératrice ».
  const rarityMatch = n.match(/\b(legendaire|legendary|epique|epic|rare)\b/);
  if (rarityMatch && /(quete|quest|liste|les|which|quelles)/.test(n)) {
    const rarity: StarQuest['rarity'] =
      rarityMatch[1] === 'rare'
        ? 'rare'
        : rarityMatch[1] === 'epique' || rarityMatch[1] === 'epic'
          ? 'epic'
          : 'legendary';
    const items = ctx.quests.filter((q) => q.rarity === rarity);
    const names = items.slice(0, 5).map((q) => q.title).join(', ');
    return finish(
      { kind: 'rarity-list', rarity },
      items.length === 0
        ? lang === 'en'
          ? `No ${rarity} quest in the galaxy, sir.`
          : `Aucune quête ${rarity === 'legendary' ? 'légendaire' : rarity} dans la galaxie, monsieur.`
        : lang === 'en'
          ? `${items.length} ${rarity} quest${items.length > 1 ? 's' : ''}, sir: ${names}${items.length > 5 ? ', and others' : ''}.`
          : `${items.length} quête${items.length > 1 ? 's' : ''} ${rarity === 'legendary' ? 'légendaires' : rarity}, monsieur : ${names}${items.length > 5 ? ', et d’autres' : ''}.`,
    );
  }

  if (/(plus remuner|rapporte le plus|highest reward|most rewarding|plus gros gain|la plus riche)/.test(n)) {
    const top = [...ctx.quests].sort((a, b) => b.rewardM4T3R - a.rewardM4T3R)[0];
    if (top) return finish({ kind: 'top-reward', questId: top.id }, describeReply(top, lang));
  }

  // État TreeYear réel (solde, slot courant, résumé du jour) — avant « bilan ».
  if (/(solde|balance|combien de m4t3r|ton compte|ton solde|my balance)/.test(n)) {
    const app = ctx.app;
    return finish(
      { kind: 'balance' },
      app
        ? lang === 'en'
          ? `Your balance, sir: ${app.balanceM4T3R} M4T3R (${app.earnedToday} earned today).`
          : `Votre solde, monsieur : ${app.balanceM4T3R} M4T3R (${app.earnedToday} gagnés aujourd’hui).`
        : lang === 'en'
          ? 'I have no account context here, sir — sign in and ask again.'
          : 'Je n’ai pas votre contexte de compte ici, monsieur — connectez-vous puis redemandez.',
    );
  }

  if (/(slot courant|bloc actuel|bloc courant|quel bloc|current slot|what slot)/.test(n) && !/(claim|clame|recolte|recupere)/.test(n)) {
    const app = ctx.app;
    return finish(
      { kind: 'current-slot' },
      app?.currentSlot
        ? lang === 'en'
          ? `Current slot, sir: ${app.currentSlot.start}–${app.currentSlot.end}, ${app.currentSlot.band} band, ${app.currentSlot.status}${app.currentSlot.claimed ? ', already claimed' : ''}.`
          : `Slot courant, monsieur : ${app.currentSlot.start}–${app.currentSlot.end}, bande ${app.currentSlot.band}, ${app.currentSlot.status}${app.currentSlot.claimed ? ', déjà claimé' : ''}.`
        : lang === 'en'
          ? 'No current slot is loaded here, sir.'
          : 'Aucun slot courant n’est chargé ici, monsieur.',
    );
  }

  if (/(resume.*journee|ma journee|resume moi|recap de (la|ma) journee|day summary|summary of my day)/.test(n)) {
    const app = ctx.app;
    return finish(
      { kind: 'day-summary' },
      app
        ? lang === 'en'
          ? `Your day so far, sir:${appStatusSentence(ctx, lang)}${app.nextTaskTitle ? ` Next up: ${app.nextTaskTitle}.` : ''}`
          : `Votre journée jusqu’ici, monsieur :${appStatusSentence(ctx, lang)}${app.nextTaskTitle ? ` Prochaine tâche : ${app.nextTaskTitle}.` : ''}`
        : lang === 'en'
          ? 'No day context here, sir — sign in and ask again.'
          : 'Pas de contexte de journée ici, monsieur — connectez-vous puis redemandez.',
    );
  }

  // Bilan / progression.
  if (/(bilan|statut|status|progression|recap|combien|ou en est|resume)/.test(n) && !/(univers|mode)/.test(n)) {
    return finish({ kind: 'status' }, statusReply(ctx, lang));
  }

  // Univers spatial (existe déjà dans le graphe : setUniverse).
  const universeHit = UNIVERSE_KEYWORDS.find((u) => u.tokens.some((t) => n.includes(t)));
  const universeContext = /(univers|mode|passe|change|switch|mets|go|bascule)/.test(n);
  if (universeHit && (universeHit.distinctive || universeContext)) {
    const label = universeHit.id.replace(/-/g, ' ');
    return finish(
      { kind: 'universe', universeId: universeHit.id },
      lang === 'en'
        ? `Universe change noted, sir: ${label}. Same galaxy, different light.`
        : `Changement d’univers noté, monsieur : ${label}. Même galaxie, autre lumière.`,
    );
  }

  // Mode de visualisation (existe déjà : setVisualizationMode).
  const vizMode: JarvisVizMode | null = /particule|legacy/.test(n)
    ? 'legacy-particles'
    : /connaissance|knowledge/.test(n)
      ? 'knowledge-graph'
      : /hybride|hybrid/.test(n)
        ? 'hybrid'
        : null;
  if (vizMode && /(mode|affichage|passe|switch|active|active|mets|affiche|show)/.test(n)) {
    return finish(
      { kind: 'viz-mode', mode: vizMode },
      lang === 'en'
        ? `Display mode, sir: ${vizMode === 'hybrid' ? 'hybrid' : vizMode === 'knowledge-graph' ? 'knowledge graph' : 'particles'}.`
        : `Mode d’affichage, monsieur : ${vizMode === 'hybrid' ? 'hybride' : vizMode === 'knowledge-graph' ? 'graphe de connaissances' : 'particules'}.`,
    );
  }

  // Reset Spatial complet (panneaux + caméra + OVNI au bloc 0), distinct du recentrage galaxie.
  if (/(reset spatial|reinitialise la vue|remets la vue a zero|retour a l accueil spatial|home reset)/.test(n)) {
    return finish(
      { kind: 'reset-spatial' },
      lang === 'en'
        ? 'Spatial reset, sir — panels back in place, camera reframed, the OVNI returns to block 0 (00:00).'
        : 'Reset Spatial, monsieur — panneaux remis en place, caméra recadrée, l’OVNI retourne au bloc 0 (00:00).',
    );
  }

  if (/(recentre|recentre|reset|remets la vue|centre la vue|recenter)/.test(n)) {
    return finish(
      { kind: 'reset-view' },
      lang === 'en' ? 'View recentered, sir. Everything back in its orbit.' : 'Vue recentrée, monsieur. Tout est revenu en orbite.',
    );
  }

  if (/(efface le focus|retire le focus|clear focus|desactive|reviens en arriere|enleve la selection)/.test(n)) {
    return finish(
      { kind: 'clear-focus' },
      lang === 'en' ? 'Focus cleared, sir. The whole galaxy, again.' : 'Focus effacé, monsieur. Toute la galaxie, à nouveau.',
    );
  }

  const questCandidates = findJarvisQuestCandidates(n, ctx.quests);
  const quest = questCandidates[0]?.quest ?? null;
  /** Candidates ex æquo avec la cible retenue → clarification avant d'agir. */
  const ambiguousOf = (questId: string): string[] | undefined =>
    questCandidates.length > 1 &&
    questCandidates[0]!.quest.id === questId &&
    questCandidates[1]!.score === questCandidates[0]!.score
      ? questCandidates.slice(0, 2).map((c) => c.quest.title)
      : undefined;
  const ambiguousSuffix = (titles: string[] | undefined): string =>
    titles
      ? lang === 'en'
        ? ` Which one: “${titles[0]}” or “${titles[1]}”?`
        : ` Laquelle : « ${titles[0]} » ou « ${titles[1]} » ?`
      : '';
  const currentById = (id: string | null): StarQuest | undefined =>
    id ? ctx.quests.find((q) => q.id === id) : undefined;

  // Ouverture de panneaux app (drawer) et navigation — actions TreeYear réelles côté service.
  const panelHit: { panel: string; labelFr: string; labelEn: string } | undefined =
    /(parametres|settings|reglages)/.test(n)
      ? { panel: 'settings', labelFr: 'les paramètres', labelEn: 'settings' }
      : /(connexion|login|auth|session)/.test(n)
        ? { panel: 'auth', labelFr: 'l’authentification', labelEn: 'auth' }
        : /(liste des taches|mes taches|task list)/.test(n)
          ? { panel: 'task-list', labelFr: 'la liste des tâches', labelEn: 'the task list' }
          : /(arene|challenge|defi)/.test(n)
            ? { panel: 'challenge', labelFr: 'l’arène', labelEn: 'the arena' }
            : /(claim|recompense|faucet)/.test(n)
              ? { panel: 'claim', labelFr: 'le panneau claim', labelEn: 'the claim panel' }
              : /(export)/.test(n)
                ? { panel: 'export', labelFr: 'l’export', labelEn: 'export' }
                : /(skuad|ligue|league)/.test(n)
                  ? { panel: 'skuad', labelFr: 'le panneau skuad', labelEn: 'the skuad panel' }
                  : /(shell|console)/.test(n)
                    ? { panel: 'shell', labelFr: 'le Shell', labelEn: 'the Shell' }
                    : /(slot|creneau)/.test(n)
                      ? { panel: 'slot', labelFr: 'le panneau slot', labelEn: 'the slot panel' }
                      : undefined;
  if (panelHit && /(ouvre|open|affiche|show|montre|va dans|go to)/.test(n)) {
    return finish(
      { kind: 'open-panel', panel: panelHit.panel },
      lang === 'en' ? `Opening ${panelHit.labelEn}, sir.` : `J’ouvre ${panelHit.labelFr}, monsieur.`,
    );
  }
  const navHit: { url: string; labelFr: string; labelEn: string } | undefined =
    /(dashboard|tableau de bord)/.test(n)
      ? { url: '/dashboard', labelFr: 'le dashboard', labelEn: 'the dashboard' }
      : /(confidentialite|privacy|mentions)/.test(n)
        ? { url: '/confidentialite', labelFr: 'la confidentialité', labelEn: 'privacy' }
        : /(inscription|register)/.test(n)
          ? { url: '/register', labelFr: 'l’inscription', labelEn: 'registration' }
          : undefined;
  if (navHit && /(va |aller|ouvre|open|amene|go)/.test(n)) {
    return finish(
      { kind: 'navigate', url: navHit.url },
      lang === 'en' ? `Taking you to ${navHit.labelEn}, sir.` : `Je vous emmène sur ${navHit.labelFr}, monsieur.`,
    );
  }

  // Création de tâche guidée (dialogue par slots côté service, confirmation avant création).
  if (/(cree|creer|nouvelle tache|nouveau tache|ajoute|ajouter|note)\b.*\b(tache|task)\b/.test(n) || /^(tache|task)\s*:/.test(n)) {
    const titleMatch = raw.match(/(?:t[âa]che|task)\s*:\s*(.+)$/i);
    const title = titleMatch?.[1]?.trim().slice(0, 120) || undefined;
    return finish(
      { kind: 'create-task', ...(title ? { title } : {}) },
      lang === 'en'
        ? 'Very well, sir. I will guide you: what is the task title?'
        : 'Très bien, monsieur. Je vous guide : quel est le titre de la tâche ?',
    );
  }

  // Claim du slot courant (confirmation côté service avant tout appel faucet).
  if (/(claim|clame|recolte|recupere)/.test(n) && /(slot|m4t3r|bloc|jeton|reward|piece)/.test(n)) {
    return finish(
      { kind: 'claim-slot' },
      lang === 'en'
        ? 'I can claim the current slot for +1 M4T3R — shall I?'
        : 'Je peux claimer le slot courant pour +1 M4T3R — dois-je y aller ?',
    );
  }

  // Conquérir / valider une quête (persistance propre à chaque hôte).
  if (/(conquiers|conquer|complete|completes|valide|claim|termine la quete|accomplis|marque.*terminee)/.test(n)) {
    const target = quest ?? currentById(ctx.currentQuestId);
    if (target) {
      const ambiguous = ambiguousOf(target.id);
      return finish(
        { kind: 'complete', questId: target.id },
        jarvisCompletionReply(target, target.status === 'completed' ? 'already-claimed' : 'ok', lang, emotion) +
          ambiguousSuffix(ambiguous),
        { ambiguous, ...(ambiguous ? { confidence: 0.35 } : {}) },
      );
    }
  }

  // Navigation spatiale TreeYear : bloc absolu (heure ou numéro), suivant/précédent relatifs à l'OVNI.
  const blocNumMatch = n.match(/\b(?:bloc|block|case|slot)\s*(\d{1,3})\b/);
  const blocNum = blocNumMatch ? Number(blocNumMatch[1]) : null;
  const timeMatch = raw.match(/(\d{1,2})\s*h\s*(\d{0,2})/i);
  const gotoSlotFromTime =
    timeMatch && Number(timeMatch[1]) <= 23 && Number(timeMatch[2] || 0) <= 59
      ? Math.floor((Number(timeMatch[1]) * 60 + Number(timeMatch[2] || 0)) / 5)
      : null;
  const gotoSlot =
    gotoSlotFromTime ??
    (blocNum != null && blocNum <= 287 && (blocNum === 0 || blocNum > 11) ? blocNum : null);
  if (
    gotoSlot != null &&
    /(va |aller|amene|emmene|deplace|positionne|go to|bring|envoie)/.test(n)
  ) {
    const hh = String(Math.floor(gotoSlot / 12)).padStart(2, '0');
    const mm = String((gotoSlot % 12) * 5).padStart(2, '0');
    return finish(
      { kind: 'goto-block', slot: gotoSlot },
      lang === 'en'
        ? `On my way, sir — taking the OVNI to block ${gotoSlot} (${hh}:${mm}).`
        : `En route, monsieur — j’emmène l’OVNI au bloc ${gotoSlot} (${hh}:${mm}).`,
    );
  }
  if (/(bloc|case|slot)\s+(suivant|suivante)/.test(n) || /suivant.*(bloc|case|slot)/.test(n)) {
    return finish(
      { kind: 'next-block' },
      lang === 'en' ? 'To the next block, sir.' : 'Au bloc suivant, monsieur.',
    );
  }
  if (/(bloc|case|slot)\s+(precedent|precedente)/.test(n) || /precedent.*(bloc|case|slot)/.test(n)) {
    return finish(
      { kind: 'prev-block' },
      lang === 'en' ? 'To the previous block, sir.' : 'Au bloc précédent, monsieur.',
    );
  }

  // Quête suivante / précédente.
  const neighborDirection: 'next' | 'prev' | null =
    /(suivante|next quest|la suivante)/.test(n) && /(quete|quest)/.test(n)
      ? 'next'
      : /(precedente|precedent|previous)/.test(n) && /(quete|quest)/.test(n)
        ? 'prev'
        : null;
  if (neighborDirection) {
    const neighbor = jarvisNeighborQuest(neighborDirection, ctx.quests, ctx.currentQuestId);
    if (neighbor) {
      return finish(
        { kind: neighborDirection, questId: neighbor.id },
        lang === 'en'
          ? `Next stop, sir: ${questLine(neighbor, lang)}.`
          : `Prochain arrêt, monsieur : ${questLine(neighbor, lang)}.`,
      );
    }
  }

  // Famille complète.
  const familyHit = FAMILY_KEYWORDS.find((f) => f.tokens.some((t) => n.includes(t)));
  if (familyHit && /(montre|affiche|focus|show|les quetes|family|famille)/.test(n) && !quest) {
    const inFamily = ctx.quests.filter((q) => q.family === familyHit.family);
    const candidate =
      inFamily.find((q) => q.status === 'available' || q.status === 'active') ?? inFamily[0] ?? null;
    const label = STAR_QUEST_FAMILIES[familyHit.family].label;
    return finish(
      { kind: 'focus-family', family: familyHit.family, questId: candidate?.id ?? null, count: inFamily.length },
      candidate
        ? lang === 'en'
          ? `${inFamily.length} ${label} quests, sir. I focus on ${candidate.title}.`
          : `${inFamily.length} quêtes ${label}, monsieur. Je focus sur ${candidate.title}.`
        : lang === 'en'
          ? `No ${label} quest found, sir.`
          : `Aucune quête ${label} trouvée, monsieur.`,
    );
  }

  // Inspection d'une entité du Shell (réponse via le Shell Merise).
  const entityMatch = raw.match(/\b([A-Z][A-Z0-9_]{2,})\b/);
  if (entityMatch && /(inspect|examine|explique|definition|decis|definis|c.est quoi)/.test(n) && (!quest || entityMatch[1]!.includes('_'))) {
    return finish(
      { kind: 'inspect', entity: entityMatch[1]! },
      lang === 'en'
        ? `Inspecting ${entityMatch[1]} in the Shell, sir.`
        : `J’inspecte ${entityMatch[1]} dans le Shell, monsieur.`,
    );
  }

  // Décrire une quête.
  if (quest && /(decris|describe|details|parle moi de|tell me about|c.est quoi|what is)/.test(n)) {
    const ambiguous = ambiguousOf(quest.id);
    return finish(
      { kind: 'describe', questId: quest.id },
      describeReply(quest, lang) + ambiguousSuffix(ambiguous),
      { ambiguous, ...(ambiguous ? { confidence: 0.35 } : {}) },
    );
  }

  // Focus explicite, ou mention courte après le nom (conversation Jarvis).
  const focusVerb = /(montre|affiche|focus|selectionne|select|zoom|ouvre|open|va a|go to|show|localise|ou est|where is)/.test(n);
  const bareMention = shortText.length > 0 && shortText.split(' ').length <= 6 && !!quest;
  if (quest && (focusVerb || bareMention)) {
    const ambiguous = ambiguousOf(quest.id);
    return finish(
      { kind: 'focus', questId: quest.id },
      (lang === 'en' ? `On it, sir. ${questLine(quest, lang)}.` : `Bien reçu, monsieur. ${questLine(quest, lang)}.`) +
        ambiguousSuffix(ambiguous),
      { ambiguous, ...(ambiguous ? { confidence: 0.35 } : {}) },
    );
  }

  return finish({ kind: 'unknown' }, unknownReply(lang));
}

/** Cible suivante/précédente (ordre du catalogue), pour les intents next/prev. */
export function jarvisNeighborQuest(
  direction: 'next' | 'prev',
  quests: readonly StarQuest[],
  currentQuestId: string | null,
): StarQuest | null {
  if (quests.length === 0) return null;
  const idx = currentQuestId ? quests.findIndex((q) => q.id === currentQuestId) : -1;
  if (idx < 0) {
    return quests.find((q) => q.status === 'available' || q.status === 'active') ?? quests[0] ?? null;
  }
  const step = direction === 'next' ? 1 : -1;
  const len = quests.length;
  return quests[((idx + step) % len + len) % len] ?? null;
}

/**
 * Parse multi-intentions : découpe sur « et / puis / ensuite / and then / then »
 * et parse chaque clause. Retombe sur le parse mono complet si une clause est
 * inconnue (évite les découpes hasardeuses dans les titres/annonces).
 */
export function parseJarvisCommands(rawText: string, ctx: JarvisContext): JarvisParseResult[] {
  const single = parseJarvisCommand(rawText, ctx);
  const clauses = rawText
    .split(/\s+(?:et|puis|ensuite|and then|then)\s+/i)
    .map((c) => c.trim())
    .filter(Boolean);
  if (clauses.length < 2) return [single];
  const results = clauses.map((clause) => parseJarvisCommand(clause, ctx));
  if (results.some((r) => r.intent.kind === 'unknown' || r.intent.kind === 'stop-speaking')) {
    return [single];
  }
  return results;
}
