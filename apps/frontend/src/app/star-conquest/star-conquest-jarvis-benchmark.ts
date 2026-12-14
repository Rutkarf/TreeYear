/**
 * Benchmark reproductible du cerveau local Jarvis (aucun réseau, aucun LLM).
 *
 * Corpus annoté FR/EN d'intentions TreeYear + galaxie ; métriques par
 * intention (support/précision/rappel/F1), exactitude globale et latence
 * moyenne du parseur. Voir `docs/JARVIS_REVIEW_PHD.md` pour le protocole
 * complet (calibration, ablation local vs LLM, étude utilisateur).
 */
import {
  parseJarvisCommand,
  type JarvisAppContext,
  type JarvisContext,
  type JarvisIntent,
} from './star-conquest-jarvis';
import { STAR_CONQUEST_MOCK_QUESTS } from './star-conquest.mock';

export interface JarvisBenchmarkCase {
  text: string;
  lang: 'fr' | 'en';
  expected: JarvisIntent['kind'];
}

export interface JarvisIntentMetrics {
  intent: string;
  support: number;
  precision: number;
  recall: number;
  f1: number;
}

export interface JarvisBenchmarkReport {
  total: number;
  correct: number;
  accuracy: number;
  avgLatencyMs: number;
  perIntent: JarvisIntentMetrics[];
}

const availableQuest = STAR_CONQUEST_MOCK_QUESTS.find((q) => q.status === 'available') ?? STAR_CONQUEST_MOCK_QUESTS[0]!;
const secondQuest = STAR_CONQUEST_MOCK_QUESTS.find((q) => q.id !== availableQuest.id) ?? availableQuest;

export const JARVIS_BENCHMARK_APP: JarvisAppContext = {
  loggedIn: true,
  pseudo: 'Benchmark',
  balanceM4T3R: 1234,
  earnedToday: 7,
  tasksTotal: 5,
  tasksByStatus: { A_FAIRE: 3, EN_COURS: 1, TERMINE: 1 },
  tasksOverdue: 1,
  nextTaskTitle: 'Rendre le rapport',
  currentSlot: { start: '14:05', end: '14:10', band: 'CREATE', status: 'doing', claimed: false },
  claimedToday: 42,
  ovniSlot: 169,
  ovniTime: '14:05',
};

export const JARVIS_BENCHMARK_CORPUS: JarvisBenchmarkCase[] = [
  { text: 'Jarvis, bonjour', lang: 'fr', expected: 'greet' },
  { text: 'Jarvis, qui es-tu ?', lang: 'fr', expected: 'present' },
  { text: 'Jarvis, aide', lang: 'fr', expected: 'help' },
  { text: 'Jarvis, quelle heure est-il ?', lang: 'fr', expected: 'time' },
  { text: 'Jarvis, réponds en anglais', lang: 'fr', expected: 'set-lang' },
  { text: 'Jarvis, tais-toi', lang: 'fr', expected: 'stop-speaking' },
  { text: 'Jarvis, redis la même chose avec enthousiasme', lang: 'fr', expected: 'repeat' },
  { text: 'Jarvis, annonce-moi que je viens de gagner avec enthousiasme', lang: 'fr', expected: 'announce' },
  { text: 'Jarvis, bilan', lang: 'fr', expected: 'status' },
  { text: 'Jarvis, quel est mon solde ?', lang: 'fr', expected: 'balance' },
  { text: 'Jarvis, quel est le slot courant ?', lang: 'fr', expected: 'current-slot' },
  { text: 'Jarvis, résume ma journée', lang: 'fr', expected: 'day-summary' },
  { text: 'Jarvis, quelles sont les quêtes légendaires ?', lang: 'fr', expected: 'rarity-list' },
  { text: 'Jarvis, quelle quête rapporte le plus ?', lang: 'fr', expected: 'top-reward' },
  { text: 'Jarvis, passe en mode nébuleuse', lang: 'fr', expected: 'universe' },
  { text: 'Jarvis, mets le mode hybride', lang: 'fr', expected: 'viz-mode' },
  { text: 'Jarvis, recentre la vue', lang: 'fr', expected: 'reset-view' },
  { text: 'Jarvis, reset spatial', lang: 'fr', expected: 'reset-spatial' },
  { text: 'Jarvis, efface le focus', lang: 'fr', expected: 'clear-focus' },
  { text: `Jarvis, conquiers la quête ${availableQuest.title}`, lang: 'fr', expected: 'complete' },
  { text: 'Jarvis, quelle est la quête suivante ?', lang: 'fr', expected: 'next' },
  { text: 'Jarvis, quelle est la quête précédente ?', lang: 'fr', expected: 'prev' },
  { text: `Jarvis, décris la quête ${availableQuest.title}`, lang: 'fr', expected: 'describe' },
  { text: `Jarvis, montre la quête ${secondQuest.title}`, lang: 'fr', expected: 'focus' },
  { text: 'Jarvis, va au bloc 14h05', lang: 'fr', expected: 'goto-block' },
  { text: 'Jarvis, va au bloc 0', lang: 'fr', expected: 'goto-block' },
  { text: 'Jarvis, bloc suivant', lang: 'fr', expected: 'next-block' },
  { text: 'Jarvis, bloc précédent', lang: 'fr', expected: 'prev-block' },
  { text: 'Jarvis, inspecte SLOT_BLOCK', lang: 'fr', expected: 'inspect' },
  { text: 'Jarvis, crée une tâche', lang: 'fr', expected: 'create-task' },
  { text: 'Jarvis, claim le slot courant', lang: 'fr', expected: 'claim-slot' },
  { text: 'Jarvis, oublie-moi', lang: 'fr', expected: 'forget' },
  { text: 'Jarvis, ouvre les paramètres', lang: 'fr', expected: 'open-panel' },
  { text: 'Jarvis, va au dashboard', lang: 'fr', expected: 'navigate' },

  { text: 'Jarvis, hello', lang: 'en', expected: 'greet' },
  { text: 'Jarvis, help', lang: 'en', expected: 'help' },
  { text: 'Jarvis, what time is it?', lang: 'en', expected: 'time' },
  { text: 'Jarvis, answer in French', lang: 'en', expected: 'set-lang' },
  { text: 'Jarvis, status', lang: 'en', expected: 'status' },
  { text: 'Jarvis, what is my balance?', lang: 'en', expected: 'balance' },
  { text: 'Jarvis, what is the current slot?', lang: 'en', expected: 'current-slot' },
  { text: 'Jarvis, switch to the nebula universe', lang: 'en', expected: 'universe' },
  { text: 'Jarvis, show the hybrid mode', lang: 'en', expected: 'viz-mode' },
  { text: 'Jarvis, next quest', lang: 'en', expected: 'next' },
  { text: `Jarvis, show the quest ${availableQuest.title}`, lang: 'en', expected: 'focus' },
  { text: 'Jarvis, go to block 14:05', lang: 'en', expected: 'goto-block' },
  { text: 'Jarvis, create a task', lang: 'en', expected: 'create-task' },
  { text: 'Jarvis, forget me', lang: 'en', expected: 'forget' },
];

export function jarvisBenchmarkContext(lang: 'fr' | 'en'): JarvisContext {
  return {
    quests: STAR_CONQUEST_MOCK_QUESTS,
    lang,
    emotion: 'calm',
    lastReply: 'Monsieur, excellente nouvelle.',
    currentQuestId: availableQuest.id,
    universeId: 'agent-swarm',
    vizMode: 'hybrid',
    app: JARVIS_BENCHMARK_APP,
    now: new Date('2026-12-13T12:07:00'),
  };
}

/** Évalue le parseur local sur le corpus (métriques par intention + latence moyenne). */
export function evaluateJarvisBenchmark(
  corpus: readonly JarvisBenchmarkCase[] = JARVIS_BENCHMARK_CORPUS,
): JarvisBenchmarkReport {
  const startedAt = performance.now();
  let correct = 0;
  const support = new Map<string, number>();
  const predicted = new Map<string, number>();
  const truePositives = new Map<string, number>();
  for (const testCase of corpus) {
    const result = parseJarvisCommand(testCase.text, jarvisBenchmarkContext(testCase.lang));
    const pred = result.intent.kind;
    support.set(testCase.expected, (support.get(testCase.expected) ?? 0) + 1);
    predicted.set(pred, (predicted.get(pred) ?? 0) + 1);
    if (pred === testCase.expected) {
      correct += 1;
      truePositives.set(pred, (truePositives.get(pred) ?? 0) + 1);
    }
  }
  const avgLatencyMs = corpus.length ? (performance.now() - startedAt) / corpus.length : 0;
  const intents = new Set([...support.keys(), ...predicted.keys()]);
  const perIntent: JarvisIntentMetrics[] = [...intents].sort().map((intent) => {
    const tp = truePositives.get(intent) ?? 0;
    const sup = support.get(intent) ?? 0;
    const pred = predicted.get(intent) ?? 0;
    const precision = pred > 0 ? tp / pred : 0;
    const recall = sup > 0 ? tp / sup : 0;
    const f1 = precision + recall > 0 ? (2 * precision * recall) / (precision + recall) : 0;
    return { intent, support: sup, precision, recall, f1 };
  });
  return {
    total: corpus.length,
    correct,
    accuracy: corpus.length ? correct / corpus.length : 0,
    avgLatencyMs,
    perIntent,
  };
}
