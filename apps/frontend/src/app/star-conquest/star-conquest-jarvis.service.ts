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
 * - clavier : `bindToggleKey()` — Alt+J bascule l'écoute conversationnelle,
 *   lié par `App` (toujours monté) pour survivre au fond galactique
 *   conditionnel ; le fond ne fait qu'`attach()`/`detachPort()` du port ;
 * - texte : `hear('Jarvis, bilan')` pour tout futur panneau/chat existant.
 *
 * LLM optionnel : `configureLlm(endpoint)` — quand le cerveau local ne
 * comprend pas et qu'un endpoint est configuré, la question part en POST
 * JSON `{ message, context }` et la réponse `{ reply }` est parlée.
 * L'endpoint doit être un proxy serveur (jamais de clé API côté client,
 * contrairement à la démo vidéo qui colle la clé dans la page).
 */
import { Injectable, LOCALE_ID, inject, signal } from '@angular/core';

import {
  JARVIS_LANG_STORAGE_KEY,
  detectJarvisKeyboardLayout,
  detectJarvisLang,
  jarvisCompletionReply,
  jarvisLangFromLocale,
  parseJarvisCommand,
  type JarvisCompleteOutcome,
  type JarvisEmotion,
  type JarvisGalaxyPort,
  type JarvisLang,
  type JarvisLanguageSignals,
} from './star-conquest-jarvis';
import {
  JarvisVoiceIO,
  type JarvisVoiceStateName,
} from './star-conquest-jarvis-voice';
import { STAR_CONQUEST_MOCK_QUESTS } from './star-conquest.mock';
import { DEFAULT_STAR_CONQUEST_UNIVERSE } from './star-conquest-universes.config';

export type JarvisServiceState = JarvisVoiceStateName | 'thinking';

export interface JarvisLlmConfig {
  /** URL d'un proxy serveur renvoyant `{ reply: string }`. */
  endpoint: string;
  timeoutMs?: number;
}

@Injectable({ providedIn: 'root' })
export class StarConquestJarvisService {
  private readonly localeId = inject(LOCALE_ID, { optional: true });

  readonly state = signal<JarvisServiceState>('idle');
  readonly lastTranscript = signal('');
  readonly lastReply = signal('');
  /**
   * Langue de l'utilisateur détectée sur l'hôte (choix stocké → navigateur →
   * OS → session LOCALE_ID → clavier → 'fr' sur TreeYear). Le clavier est
   * sondé en async après construction et ne prime que sans autre signal.
   */
  readonly lang = signal<JarvisLang>(detectJarvisLang(this.collectLangSignals(), 'fr'));
  readonly emotion = signal<JarvisEmotion>('calm');
  readonly muted = signal(false);

  private port: JarvisGalaxyPort | null = null;
  /** Dernière quête focusée par Jarvis (chaînage suivante/précédente hors scène). */
  private lastFocusedId: string | null = null;
  private llm: JarvisLlmConfig | null = null;
  private keyListener: ((event: KeyboardEvent) => void) | null = null;

  private readonly voice = new JarvisVoiceIO({
    onCommand: (text) => this.hear(text),
    onState: (s) => this.state.set(s),
    onError: () => this.state.set('error'),
    getLang: () => this.lang(),
  });

  constructor() {
    void this.probeKeyboardLayout();
  }

  /** Signaux hôte courants, relus à chaque détection (pas de cache). */
  private collectLangSignals(): JarvisLanguageSignals {
    let stored: string | null = null;
    try {
      stored = typeof localStorage !== 'undefined' ? localStorage.getItem(JARVIS_LANG_STORAGE_KEY) : null;
    } catch {
      stored = null;
    }
    return {
      stored,
      browserLanguages: typeof navigator !== 'undefined' ? navigator.languages : undefined,
      osLocale:
        typeof Intl !== 'undefined' ? Intl.DateTimeFormat().resolvedOptions().locale : null,
      sessionLocale:
        this.localeId ??
        (typeof document !== 'undefined' ? document.documentElement.lang : null),
    };
  }

  private hasLangSignal(): boolean {
    const signals = this.collectLangSignals();
    return Boolean(
      signals.stored || signals.browserLanguages?.length || signals.osLocale || signals.sessionLocale,
    );
  }

  /** Clavier (AZERTY/QWERTY) : dernier recours, seulement sans autre signal. */
  private async probeKeyboardLayout(): Promise<void> {
    try {
      const keyboard = (
        navigator as Navigator & {
          keyboard?: { getLayoutMap?: () => Promise<ReadonlyMap<string, string>> };
        }
      ).keyboard;
      if (!keyboard?.getLayoutMap || this.hasLangSignal()) return;
      const fromKeyboard = jarvisLangFromLocale(
        detectJarvisKeyboardLayout(await keyboard.getLayoutMap()),
      );
      if (fromKeyboard) this.lang.set(fromKeyboard);
    } catch {
      /* clavier indisponible : la détection synchrone suffit */
    }
  }

  /** Choix explicite de l'utilisateur : appliqué et persisté (session+). */
  setLang(lang: JarvisLang): void {
    this.lang.set(lang);
    try {
      localStorage.setItem(JARVIS_LANG_STORAGE_KEY, lang);
    } catch {
      /* stockage indisponible : choix pour la session courante seulement */
    }
  }

  attach(port: JarvisGalaxyPort): void {
    this.port = port;
  }

  detach(): void {
    this.voice.stop();
    this.unbindToggleKey();
    this.port = null;
    this.lastFocusedId = null;
  }

  /**
   * Débranchement du seul port galaxie (fond démonté) : la voix et la touche
   * Alt+J survivent — leur cycle de vie appartient à `App`, qui est toujours
   * monté, plus au fond galactique conditionnel.
   */
  detachPort(): void {
    this.port = null;
    this.lastFocusedId = null;
  }

  configureLlm(config: JarvisLlmConfig | null): void {
    this.llm = config;
  }

  setMuted(muted: boolean): void {
    this.muted.set(muted);
    if (muted) this.voice.cancelSpeak();
  }

  /** Alt+J : bascule l'écoute « Jarvis, … » (conversation suivie). Aucune UI requise. */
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
    return this.toggleVoiceMode() === 'on';
  }

  toggleVoiceMode(): 'on' | 'off' | 'unsupported' {
    if (this.voice.activeMode !== 'off') {
      this.voice.stop();
      return 'off';
    }
    return this.voice.startWakeLoop() ? 'on' : 'unsupported';
  }

  /** Parle un texte court (salut au clic) avec la voix/émotion courantes. */
  speakText(text: string): boolean {
    if (this.muted()) return false;
    return this.voice.speak(text, { emotion: this.emotion(), lang: this.lang() });
  }

  /**
   * Bascule Jarvis depuis un clic physique (token écran d'appel, cerceau
   * PillzBot) : activation → salut vocal, coupure → silence.
   */
  activateFromClick(): 'on' | 'off' | 'unsupported' {
    const mode = this.toggleVoiceMode();
    if (mode === 'on') {
      this.speakText(
        this.lang() === 'en' ? 'At your service, sir.' : 'À votre disposition, monsieur.',
      );
    } else if (mode === 'unsupported') {
      this.speakText(
        this.lang() === 'en'
          ? 'Voice recognition is unavailable in this browser, sir.'
          : 'Reconnaissance vocale indisponible dans ce navigateur, monsieur.',
      );
    }
    return mode;
  }

  startWakeWord(): boolean {
    return this.voice.startWakeLoop();
  }

  stopVoice(): void {
    this.voice.stop();
  }

  /**
   * Point d'entrée texte et voix : comprend, agit sur la scène si elle est
   * montée, répond (et parle, sauf `speak: false` depuis un tchat).
   * Sans scène (panneau desktop TreeYear, galaxy démontée), Jarvis répond
   * depuis le catalogue source et les actions de scène sont différées.
   */
  async hear(rawText: string, opts?: { speak?: boolean }): Promise<string> {
    const text = rawText.trim();
    if (!text) return '';
    const port = this.port;
    const quests =
      port && port.quests().length > 0 ? port.quests() : STAR_CONQUEST_MOCK_QUESTS;

    this.state.set('thinking');
    this.lastTranscript.set(text);

    const parsed = parseJarvisCommand(text, {
      quests,
      lang: this.lang(),
      emotion: this.emotion(),
      lastReply: this.lastReply() || undefined,
      currentQuestId: port?.currentQuestId() ?? this.lastFocusedId,
      universeId: port?.currentUniverseId() ?? DEFAULT_STAR_CONQUEST_UNIVERSE,
      vizMode: port?.currentVizMode() ?? 'hybrid',
    });
    this.lang.set(parsed.lang);
    if (parsed.intent.kind === 'set-lang') this.setLang(parsed.lang);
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
        this.lastFocusedId = intent.questId;
        port?.focusQuest(intent.questId);
        break;
      case 'focus-family':
        this.lastFocusedId = intent.questId;
        port?.focusQuest(intent.questId);
        break;
      case 'clear-focus':
        this.lastFocusedId = null;
        port?.focusQuest(null);
        break;
      case 'universe':
        port?.setUniverse(intent.universeId);
        break;
      case 'viz-mode':
        port?.setVisualizationMode(intent.mode);
        break;
      case 'reset-view':
        port?.resetView();
        break;
      case 'complete': {
        const quest = quests.find((q) => q.id === intent.questId);
        if (!quest) {
          reply = parsed.lang === 'en' ? 'Quest not found, sir.' : 'Quête introuvable, monsieur.';
          break;
        }
        if (!port) {
          reply =
            parsed.lang === 'en'
              ? `I cannot conquer ${quest.title} from here, sir — the galaxy is off-screen on this panel. Open the token scene, then ask me again.`
              : `Je ne peux pas conquérir ${quest.title} depuis ici, monsieur : la galaxie est hors écran sur ce panneau. Ouvrez la scène du jeton, puis redemandez-moi.`;
          break;
        }
        const outcome: JarvisCompleteOutcome = port.completeQuest(intent.questId);
        reply = jarvisCompletionReply(quest, outcome, parsed.lang, parsed.emotion);
        break;
      }
      case 'repeat':
        reply = this.lastReply();
        break;
      case 'unknown':
        if (this.llm && port) {
          const llmReply = await this.askLlm(text, port);
          if (llmReply) reply = llmReply;
        }
        break;
      default:
        break;
    }

    if (reply) this.lastReply.set(reply);
    const spoken =
      reply !== '' && opts?.speak !== false && !this.muted()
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
