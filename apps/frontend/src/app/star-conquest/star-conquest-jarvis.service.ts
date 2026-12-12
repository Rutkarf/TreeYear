/**
 * Jarvis Star Conquest — service Angular (logique seule, zéro visuel).
 *
 * Branche le cerveau local (`star-conquest-jarvis`) et la voix
 * (`star-conquest-jarvis-voice`) sur la scène existante via
 * `JarvisGalaxyPort`. L'hôte (`particle-background`) appelle `attach()`
 * après l'init WebGL et `detach()` à la destruction.
 *
 * Activation, sans aucun élément visuel ajouté :
 * - voix : `startWakeWord()` (« Jarvis, … » + conversation suivie) ;
 * - clavier : `bindToggleKey()` — Alt+J lance un ordre vocal unique ;
 * - texte : `hear('Jarvis, bilan')` pour tout futur panneau/chat existant.
 *
 * LLM optionnel : `configureLlm(endpoint)` — quand le cerveau local ne
 * comprend pas et qu'un endpoint est configuré, la question part en POST
 * JSON `{ message, context }` et la réponse `{ reply }` est parlée.
 * L'endpoint doit être un proxy serveur (jamais de clé API côté client,
 * contrairement à la démo vidéo qui colle la clé dans la page).
 */
import { Injectable, signal } from '@angular/core';

import {
  jarvisCompletionReply,
  parseJarvisCommand,
  type JarvisCompleteOutcome,
  type JarvisEmotion,
  type JarvisGalaxyPort,
  type JarvisLang,
} from './star-conquest-jarvis';
import {
  JarvisVoiceIO,
  type JarvisVoiceStateName,
} from './star-conquest-jarvis-voice';

export type JarvisServiceState = JarvisVoiceStateName | 'thinking';

export interface JarvisLlmConfig {
  /** URL d'un proxy serveur renvoyant `{ reply: string }`. */
  endpoint: string;
  timeoutMs?: number;
}

@Injectable({ providedIn: 'root' })
export class StarConquestJarvisService {
  readonly state = signal<JarvisServiceState>('idle');
  readonly lastTranscript = signal('');
  readonly lastReply = signal('');
  readonly lang = signal<JarvisLang>('fr');
  readonly emotion = signal<JarvisEmotion>('calm');
  readonly muted = signal(false);

  private port: JarvisGalaxyPort | null = null;
  private llm: JarvisLlmConfig | null = null;
  private keyListener: ((event: KeyboardEvent) => void) | null = null;

  private readonly voice = new JarvisVoiceIO({
    onCommand: (text) => this.hear(text),
    onState: (s) => this.state.set(s),
    onError: () => this.state.set('error'),
    getLang: () => this.lang(),
  });

  attach(port: JarvisGalaxyPort): void {
    this.port = port;
  }

  detach(): void {
    this.voice.stop();
    this.unbindToggleKey();
    this.port = null;
  }

  configureLlm(config: JarvisLlmConfig | null): void {
    this.llm = config;
  }

  setMuted(muted: boolean): void {
    this.muted.set(muted);
    if (muted) this.voice.cancelSpeak();
  }

  /** Alt+J : un ordre vocal, puis retour au calme. Aucune UI requise. */
  bindToggleKey(): void {
    if (this.keyListener || typeof window === 'undefined') return;
    this.keyListener = (event: KeyboardEvent): void => {
      if (!event.altKey || event.code !== 'KeyJ' || event.repeat) return;
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)
      ) {
        return;
      }
      event.preventDefault();
      this.toggleVoice();
    };
    window.addEventListener('keydown', this.keyListener);
  }

  private unbindToggleKey(): void {
    if (this.keyListener && typeof window !== 'undefined') {
      window.removeEventListener('keydown', this.keyListener);
    }
    this.keyListener = null;
  }

  toggleVoice(): boolean {
    if (this.voice.activeMode !== 'off') {
      this.voice.stop();
      return false;
    }
    return this.voice.startOneShot();
  }

  startWakeWord(): boolean {
    return this.voice.startWakeLoop();
  }

  stopVoice(): void {
    this.voice.stop();
  }

  /** Point d'entrée texte : comprend, agit sur la scène, répond (et parle). */
  async hear(rawText: string): Promise<string> {
    const text = rawText.trim();
    const port = this.port;
    if (!text || !port) return '';

    this.state.set('thinking');
    this.lastTranscript.set(text);

    const parsed = parseJarvisCommand(text, {
      quests: port.quests(),
      lang: this.lang(),
      emotion: this.emotion(),
      lastReply: this.lastReply() || undefined,
      currentQuestId: port.currentQuestId(),
      universeId: port.currentUniverseId(),
      vizMode: port.currentVizMode(),
    });
    this.lang.set(parsed.lang);
    this.emotion.set(parsed.emotion);
    const { intent } = parsed;
    let reply = parsed.reply;

    switch (intent.kind) {
      case 'stop-speaking':
        this.voice.cancelSpeak();
        this.state.set('idle');
        return '';
      case 'focus':
      case 'describe':
      case 'top-reward':
      case 'next':
      case 'prev':
        port.focusQuest(intent.questId);
        break;
      case 'focus-family':
        port.focusQuest(intent.questId);
        break;
      case 'clear-focus':
        port.focusQuest(null);
        break;
      case 'universe':
        port.setUniverse(intent.universeId);
        break;
      case 'viz-mode':
        port.setVisualizationMode(intent.mode);
        break;
      case 'reset-view':
        port.resetView();
        break;
      case 'complete': {
        const quest = port.quests().find((q) => q.id === intent.questId);
        const outcome: JarvisCompleteOutcome = quest
          ? port.completeQuest(intent.questId)
          : 'missing';
        reply = quest
          ? jarvisCompletionReply(quest, outcome, parsed.lang, parsed.emotion)
          : parsed.lang === 'en'
            ? 'Quest not found, sir.'
            : 'Quête introuvable, monsieur.';
        break;
      }
      case 'repeat':
        reply = this.lastReply();
        break;
      case 'unknown':
        if (this.llm) {
          const llmReply = await this.askLlm(text, port);
          if (llmReply) reply = llmReply;
        }
        break;
      default:
        break;
    }

    if (reply) this.lastReply.set(reply);
    const spoken =
      reply !== '' && !this.muted()
        ? this.voice.speak(reply, { emotion: parsed.emotion, lang: parsed.lang })
        : false;
    if (!spoken) this.state.set('idle');
    return reply;
  }

  private async askLlm(message: string, port: JarvisGalaxyPort): Promise<string> {
    if (!this.llm) return '';
    try {
      const timeoutMs = this.llm.timeoutMs ?? 8000;
      const controller =
        typeof AbortSignal !== 'undefined' && 'timeout' in AbortSignal
          ? AbortSignal.timeout(timeoutMs)
          : undefined;
      const response = await fetch(this.llm.endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message,
          context: {
            lang: this.lang(),
            questCount: port.quests().length,
            universe: port.currentUniverseId(),
            vizMode: port.currentVizMode(),
            currentQuestId: port.currentQuestId(),
          },
        }),
        signal: controller,
      });
      if (!response.ok) return '';
      const data = (await response.json().catch(() => null)) as {
        reply?: unknown;
        response?: unknown;
        text?: unknown;
      } | null;
      const candidate = data?.reply ?? data?.response ?? data?.text;
      return typeof candidate === 'string' ? candidate.trim() : '';
    } catch {
      return '';
    }
  }
}
