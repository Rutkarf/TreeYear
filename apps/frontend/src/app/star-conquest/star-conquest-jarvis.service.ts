/**
 * Jarvis Star Conquest — service Angular (logique seule, zéro visuel).
 *
 * Parole seule, aucune reconnaissance vocale : Jarvis ne micro jamais
 * l'utilisateur. Il parle à voix haute et écrit chaque réponse dans le
 * Shell ; l'utilisateur lui répond par écrit dans le Shell.
 *
 * Activation, sans aucun élément visuel ajouté :
 * - clic physique (micro PillzBot, double-clic scène OVNI) :
 *   `activateFromClick()` — Jarvis salue à voix haute + dans le Shell,
 *   ou se tait s'il est en train de parler ;
 * - clavier : `bindToggleKey()` — Alt+J, même bascule parle/se-taire,
 *   lié par `App` (toujours monté) pour survivre au fond galactique
 *   conditionnel ; le fond ne fait qu'`attach()`/`detachPort()` du port ;
 * - texte : `hear('Jarvis, bilan')` depuis le Shell — réponse parlée
 *   à voix haute ET écrite dans le Shell, avec le vrai état TreeYear
 *   (tâches, slot courant, solde, OVNI) injecté en contexte.
 *
 * Actions sensibles (conquête galaxie, claim, création de tâche) :
 * confirmation tapée obligatoire avant exécution. Mémoire bornée de
 * conversation + focus généralisé (quête/tâche/slot/entité), effaçable
 * (« oublie-moi » / réglages). LLM activé par défaut (désactivable dans
 * les réglages) : `configureLlm(endpoint)` — quand le cerveau local ne
 * comprend pas et qu'un endpoint est configuré, la question part en POST JSON
 * `{ message, context }` **minimisé** (compteurs et horaires, aucun
 * titre de tâche, aucun historique) vers notre proxy serveur
 * (`/api/jarvis/llm`), libre d'accès sans compte : le serveur essaie une
 * chaîne de moteurs **gratuits hébergés** (Groq rapide si une clé gratuite
 * y est posée par l'opérateur, relais anonymes sinon — zéro installation,
 * zéro réglage pour l'utilisateur) ; la réponse `{ reply }` est parlée et
 * écrite. Jamais de clé API côté client.
 */
import { Injectable, LOCALE_ID, effect, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';

import {
  JARVIS_LANG_STORAGE_KEY,
  detectJarvisKeyboardLayout,
  detectJarvisLang,
  jarvisCompletionReply,
  jarvisLangFromLocale,
  normalizeJarvisText,
  parseJarvisCommands,
  type JarvisAppContext,
  type JarvisCompleteOutcome,
  type JarvisEmotion,
  type JarvisGalaxyPort,
  type JarvisIntent,
  type JarvisLang,
  type JarvisLanguageSignals,
  type JarvisParseResult,
} from './star-conquest-jarvis';
import {
  JarvisVoiceIO,
  jarvisSpeechSynthesisSupported,
  type JarvisVoiceStateName,
} from './star-conquest-jarvis-voice';
import { SpatialBus } from '../core/services/spatial-bus.service';
import { AnalyticsService } from '../core/services/analytics.service';
import { AuthService } from '../core/services/auth.service';
import { DrawerService } from '../core/services/drawer.service';
import { TasksService } from '../core/services/tasks.service';
import { TreeYearService } from '../core/services/treeyear.service';
import type { DrawerId, TaskPriority, TaskStatus } from '../core/models/models';
import { Router } from '@angular/router';
import { STAR_CONQUEST_MOCK_QUESTS } from './star-conquest.mock';
import { DEFAULT_STAR_CONQUEST_UNIVERSE } from './star-conquest-universes.config';
import { SLOTS_PER_DAY, slotInfo } from '../shared/day-map-layout';

export type JarvisServiceState = JarvisVoiceStateName | 'thinking';

export interface JarvisLlmConfig {
  /** URL d'un proxy serveur renvoyant `{ reply: string }`. */
  endpoint: string;
  timeoutMs?: number;
}

export interface JarvisUiSettings {
  /** Nom de voix TTS préféré (null = automatique par langue). */
  voiceName: string | null;
  /** Multiplicateur manuel du débit de parole. */
  rateScale: number;
  /** Multiplicateur manuel de la hauteur de parole. */
  pitchScale: number;
  /** Réponses courtes (1 phrase) ou détaillées. */
  verbosity: 'short' | 'detailed';
  /** Échelle de police du Shell (CSS var --jarvis-shell-scale). */
  shellScale: number;
  /** Annonces proactives bornées (nouveau slot, claim) — opt-in. */
  proactive: boolean;
  /** Envoi des questions inconnues du cerveau local au proxy LLM serveur — activé par défaut, désactivable (réglages). */
  llmEnabled: boolean;
}

export interface JarvisTurn {
  user: string;
  reply: string;
  intent: string;
  at: number;
}

export type JarvisFocus =
  | { type: 'quest'; id: string; label: string }
  | { type: 'task'; id: string; label: string }
  | { type: 'slot'; id: string; label: string }
  | { type: 'entity'; id: string; label: string };

type ConfirmAction =
  | { type: 'complete-quest'; questId: string; title: string }
  | { type: 'claim-slot'; slotId: string; slotLabel: string }
  | {
      type: 'create-task';
      payload: { title: string; status: TaskStatus; priority: TaskPriority; due_date: string | null };
    };

type PendingDialog =
  | { kind: 'confirm'; action: ConfirmAction; summary: string }
  | {
      kind: 'create-task';
      title?: string;
      status?: TaskStatus;
      priority?: TaskPriority;
      due?: string | null;
      dueSet?: boolean;
    }
  | { kind: 'clarify-quest'; options: { id: string; title: string }[] };

const UI_KEY = 'ty.jarvis.ui.v1';
const MUTED_KEY = 'ty.jarvis.muted.v1';
const DEFAULT_UI_SETTINGS: JarvisUiSettings = {
  voiceName: null,
  rateScale: 1,
  pitchScale: 1,
  verbosity: 'detailed',
  shellScale: 1,
  proactive: false,
  // Défaut true (décision produit 2026-12-14) : Jarvis dans le shell doit
  // pouvoir répondre aux questions ouvertes, pas seulement aux intentions
  // connues du cerveau local — accès libre sans compte, zéro installation
  // pour l'utilisateur (chaîne gratuite hébergée côté proxy serveur) ;
  // désactivable via le réglage « LLM (proxy serveur) ». Un réglage
  // explicitement sauvegardé par l'utilisateur prime toujours
  // (voir loadUiSettings).
  llmEnabled: true,
};
const PROACTIVE_COOLDOWN_MS = 30_000;
const YES_WORDS = /^(oui|yes|confirme|confirmer|valide|valid|ok|daccord|d'accord|go|vas y)\b/;
const NO_WORDS = /^(non|annule|annuler|cancel|stop|arrete|ne fais pas)\b/;

function loadUiSettings(): JarvisUiSettings {
  try {
    if (typeof localStorage === 'undefined') return { ...DEFAULT_UI_SETTINGS };
    const raw = localStorage.getItem(UI_KEY);
    if (!raw) return { ...DEFAULT_UI_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<JarvisUiSettings>;
    const num = (v: unknown, fallback: number, min: number, max: number): number =>
      typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : fallback;
    return {
      voiceName: typeof parsed.voiceName === 'string' && parsed.voiceName ? parsed.voiceName : null,
      rateScale: num(parsed.rateScale, 1, 0.5, 2),
      pitchScale: num(parsed.pitchScale, 1, 0.5, 2),
      verbosity: parsed.verbosity === 'short' ? 'short' : 'detailed',
      shellScale: num(parsed.shellScale, 1, 0.8, 1.6),
      proactive: parsed.proactive === true,
      llmEnabled: typeof parsed.llmEnabled === 'boolean' ? parsed.llmEnabled : DEFAULT_UI_SETTINGS.llmEnabled,
    };
  } catch {
    return { ...DEFAULT_UI_SETTINGS };
  }
}

function loadMuted(): boolean {
  try {
    return typeof localStorage !== 'undefined' && localStorage.getItem(MUTED_KEY) === '1';
  } catch {
    return false;
  }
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
  readonly muted = signal<boolean>(loadMuted());
  /** Réglages Jarvis persistés (voix, débit, verbosité, Shell, proactivité, LLM). */
  readonly uiSettings = signal<JarvisUiSettings>(loadUiSettings());
  /** Historique borné de conversation (50 derniers tours, mémoire interne). */
  readonly history = signal<JarvisTurn[]>([]);
  /** Focus courant généralisé (quête / tâche / slot / entité). */
  readonly focus = signal<JarvisFocus | null>(null);
  /** Dialogue en cours (confirmation, création guidée, clarification). */
  readonly pendingDialog = signal<PendingDialog | null>(null);
  /** Noms des voix TTS disponibles (pour le réglage voix). */
  readonly voiceOptions = signal<string[]>([]);
  /** Compteur d'échecs moteurs TTS observés (télémétrie résilience). */
  readonly ttsErrorCount = signal(0);

  private port: JarvisGalaxyPort | null = null;
  /** Dernière quête focusée par Jarvis (chaînage suivante/précédente hors scène). */
  private lastFocusedId: string | null = null;
  private llm: JarvisLlmConfig | null = null;
  private keyListener: ((event: KeyboardEvent) => void) | null = null;
  private lastProactiveAt = 0;
  private lastSeenSlotId: string | null = null;
  private lastClaimedToday: number | null = null;
  private pendingArrivalSlot: number | null = null;

  private readonly spatial = inject(SpatialBus);
  private readonly auth = inject(AuthService);
  private readonly tasksService = inject(TasksService);
  private readonly ty = inject(TreeYearService);
  private readonly drawer = inject(DrawerService);
  private readonly router = inject(Router);
  private readonly analytics = inject(AnalyticsService);

  private readonly voice = new JarvisVoiceIO({
    onState: (s) => this.state.set(s),
    onError: (code) => {
      this.ttsErrorCount.update((n) => n + 1);
      try {
        this.analytics.track('jarvis_voice_error', { code });
      } catch {
        /* télémétrie best-effort */
      }
    },
    getLang: () => this.lang(),
  });

  /** Écrit une phrase de Jarvis dans le Shell Merise (via SpatialBus) : visible en plus du vocal, à chaque fois. */
  private sayInShell(line: string): void {
    const text = line.trim();
    if (!text) return;
    this.spatial.say([text.startsWith('Jarvis>') ? text : `Jarvis> ${text}`]);
  }

  constructor() {
    void this.probeKeyboardLayout();
    // Langue du navigateur modifiée en cours de session → Jarvis suit.
    if (typeof window !== 'undefined') {
      window.addEventListener('languagechange', () => this.syncLangWithBrowser());
    }
    this.refreshVoiceOptions();
    if (jarvisSpeechSynthesisSupported()) {
      try {
        window.speechSynthesis.addEventListener('voiceschanged', () => this.refreshVoiceOptions());
      } catch {
        /* ignore */
      }
    }
    // Réglages → échelle du Shell + activation LLM (défaut on, réglage off possible).
    effect(() => {
      const settings = this.uiSettings();
      if (typeof document !== 'undefined') {
        document.documentElement.style.setProperty('--jarvis-shell-scale', String(settings.shellScale));
      }
      // Timeout large : le proxy essaie une chaîne de moteurs gratuits
      // (premier succès gagne) — le 1er répond vite, le dernier peut prendre
      // jusqu'à ~40 s au pire cas.
      this.configureLlm(settings.llmEnabled ? { endpoint: '/api/jarvis/llm', timeoutMs: 45_000 } : null);
    });
    // Proactivité bornée (opt-in) : nouveau slot courant.
    effect(() => {
      const slot = this.ty.currentSlot();
      if (!slot) return;
      const previous = this.lastSeenSlotId;
      this.lastSeenSlotId = slot.id;
      if (previous === null || previous === slot.id || !this.uiSettings().proactive) return;
      const info = slotInfo(slot.hour * 12 + slot.block_index);
      this.announce(
        this.lang() === 'en'
          ? `New block ${info.start}–${info.end}, ${slot.band} band.`
          : `Nouveau bloc ${info.start}–${info.end}, bande ${slot.band}.`,
      );
    });
    // Proactivité bornée (opt-in) : claim réussi hors Jarvis (ramassage OVNI, dashboard…).
    effect(() => {
      const claimed = this.ty.claimedToday();
      const previous = this.lastClaimedToday;
      this.lastClaimedToday = claimed;
      if (previous === null || claimed <= previous || !this.uiSettings().proactive) return;
      this.announce(
        this.lang() === 'en'
          ? `+1 M4T3R claimed — ${claimed}/288 today. Well played, sir.`
          : `+1 M4T3R claimé — ${claimed}/288 aujourd’hui. Bien joué, monsieur.`,
      );
    });
    // Arrivée au bloc demandé explicitement (goto) : confirmation vocale+Shell.
    effect(() => {
      const slot = this.spatial.ovniSlot();
      if (slot == null || slot !== this.pendingArrivalSlot) return;
      this.pendingArrivalSlot = null;
      const info = slotInfo(slot);
      this.lastProactiveAt = Date.now();
      this.speakText(
        this.lang() === 'en'
          ? `We are on block ${slot} (${info.start}), sir.`
          : `Nous voici sur le bloc ${slot} (${info.start}), monsieur.`,
      );
    });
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
      // navigator.languages (préférences du navigateur), repli sur
      // navigator.language singulier quand la liste est vide/absente.
      browserLanguages:
        typeof navigator === 'undefined'
          ? undefined
          : navigator.languages && navigator.languages.length > 0
            ? navigator.languages
            : navigator.language
              ? [navigator.language]
              : undefined,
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

  /**
   * Recale la langue sur celle du navigateur — sauf choix explicite
   * stocké (« réponds en anglais/français »), qui reste prioritaire
   * tant qu'il n'est pas effacé (oubli Jarvis). Appelée à chaque tour
   * `hear()` et sur l'événement `languagechange` : changer la langue du
   * navigateur en cours de session est pris en compte sans recharger.
   */
  syncLangWithBrowser(): void {
    try {
      const stored =
        typeof localStorage !== 'undefined' ? localStorage.getItem(JARVIS_LANG_STORAGE_KEY) : null;
      if (stored) return;
    } catch {
      /* stockage indisponible : on suit le navigateur */
    }
    const detected = detectJarvisLang(this.collectLangSignals(), this.lang());
    if (detected !== this.lang()) this.lang.set(detected);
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
    this.focus.set(null);
    this.pendingDialog.set(null);
  }

  /**
   * Débranchement du seul port galaxie (fond démonté) : la parole et la touche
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
    try {
      if (muted) localStorage.setItem(MUTED_KEY, '1');
      else localStorage.removeItem(MUTED_KEY);
    } catch {
      /* stockage indisponible */
    }
    if (muted) this.voice.cancelSpeak();
  }

  /** Met à jour et persiste les réglages Jarvis (voix, verbosité, Shell, proactivité, LLM). */
  setUiSettings(partial: Partial<JarvisUiSettings>): void {
    const next = { ...this.uiSettings(), ...partial };
    next.rateScale = Math.min(2, Math.max(0.5, next.rateScale));
    next.pitchScale = Math.min(2, Math.max(0.5, next.pitchScale));
    next.shellScale = Math.min(1.6, Math.max(0.8, next.shellScale));
    this.uiSettings.set(next);
    try {
      localStorage.setItem(UI_KEY, JSON.stringify(next));
    } catch {
      /* stockage indisponible : session courante seulement */
    }
  }

  /** Rafraîchit la liste des voix TTS disponibles (réglage voix). */
  refreshVoiceOptions(): void {
    if (!jarvisSpeechSynthesisSupported()) return;
    try {
      const names = window.speechSynthesis
        .getVoices()
        .map((v) => v.name)
        .filter(Boolean);
      if (names.length) this.voiceOptions.set(names);
    } catch {
      /* ignore */
    }
  }

  /** Oubli explicite : historique, focus, dialogue en cours, préférences persistées. */
  forgetEverything(): void {
    this.history.set([]);
    this.focus.set(null);
    this.pendingDialog.set(null);
    this.lastFocusedId = null;
    this.lastTranscript.set('');
    this.lastReply.set('');
    this.pendingArrivalSlot = null;
    this.voice.cancelSpeak();
    try {
      localStorage.removeItem(JARVIS_LANG_STORAGE_KEY);
      localStorage.removeItem(UI_KEY);
      localStorage.removeItem(MUTED_KEY);
    } catch {
      /* ignore */
    }
    this.uiSettings.set({ ...DEFAULT_UI_SETTINGS });
    this.muted.set(false);
    // Choix de langue stocké effacé ci-dessus : retour à la langue du navigateur.
    this.syncLangWithBrowser();
  }

  /** Alt+J : Jarvis parle (salut) ou se tait s'il est en train de parler — aucune écoute micro. */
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
      this.toggleSpeech();
    };
    window.addEventListener('keydown', this.keyListener);
  }

  private unbindToggleKey(): void {
    if (this.keyListener && typeof window !== 'undefined') {
      window.removeEventListener('keydown', this.keyListener);
    }
    this.keyListener = null;
  }

  /**
   * Parle un texte court avec la voix/émotion/réglages courants, et l'écrit
   * dans le Shell (sauf `display: false` quand le même message y est déjà
   * affiché). Muet ou TTS indisponible : aucun son, mais le texte reste affiché.
   * Retourne vrai seulement si l'énoncé vocal a bien démarré.
   */
  speakText(text: string, opts?: { display?: boolean }): boolean {
    if (opts?.display !== false) this.sayInShell(text);
    if (this.muted()) return false;
    return this.voice.speak(text, {
      emotion: this.emotion(),
      lang: this.lang(),
      rateScale: this.uiSettings().rateScale,
      pitchScale: this.uiSettings().pitchScale,
      voiceName: this.uiSettings().voiceName,
    });
  }

  /** Coupe immédiatement la parole en cours (bouton « Tais-toi » du Shell). */
  cancelSpeech(): void {
    this.voice.cancelSpeak();
  }

  /** Salut parlé/affiché quand l'utilisateur appelle Jarvis (sans micro). */
  private greetingText(): string {
    return this.lang() === 'en'
      ? 'At your service, sir. Type your request in the Shell — I will answer aloud and in writing.'
      : 'À votre disposition, monsieur. Écrivez votre demande dans le Shell — je vous répondrai à voix haute et par écrit.';
  }

  /**
   * Bascule parole de Jarvis : s'il parle, il se tait ; sinon il salue à
   * voix haute (et dans le Shell). Aucune écoute, aucune reconnaissance.
   */
  toggleSpeech(): 'on' | 'off' {
    if (this.voice.isSpeaking) {
      this.voice.cancelSpeak();
      return 'off';
    }
    this.speakText(this.greetingText());
    return 'on';
  }

  /**
   * Bascule Jarvis depuis un clic physique (micro PillzBot, double-clic
   * scène OVNI) : Jarvis parle/salue, ou se tait s'il est en train de parler.
   */
  activateFromClick(): 'on' | 'off' {
    return this.toggleSpeech();
  }

  /** Contexte TreeYear réel, lu à chaque commande (jamais caché). */
  private appContext(): JarvisAppContext {
    const user = this.auth.user();
    const tasks = this.tasksService.tasks();
    const byStatus: Record<string, number> = {};
    for (const t of tasks) byStatus[t.status] = (byStatus[t.status] ?? 0) + 1;
    const slot = this.ty.currentSlot();
    const slotIdx = slot ? slot.hour * 12 + slot.block_index : null;
    const slotInfoNow = slotIdx != null ? slotInfo(slotIdx) : null;
    const ovni = this.spatial.ovniSlot();
    const nextTask = tasks.find((t) => t.status !== 'TERMINE');
    return {
      loggedIn: this.auth.isLoggedIn(),
      pseudo: user?.pseudo ?? null,
      balanceM4T3R: user?.m4t3r_balance ?? 0,
      earnedToday: user?.m4t3r_earned_today ?? 0,
      tasksTotal: tasks.length,
      tasksByStatus: byStatus,
      tasksOverdue: tasks.filter((t) => this.tasksService.isOverdue(t)).length,
      nextTaskTitle: nextTask?.title ?? null,
      currentSlot: slot && slotInfoNow
        ? {
            start: slotInfoNow.start,
            end: slotInfoNow.end,
            band: slot.band,
            status: slot.status,
            claimed: slot.m4t3r_claimed === 1,
          }
        : null,
      claimedToday: this.ty.claimedToday(),
      ovniSlot: ovni,
      ovniTime: ovni != null ? slotInfo(ovni).start : null,
    };
  }

  /** Annonce proactive bornée (opt-in réglages) : cooldown 30 s anti-spam. */
  private announce(text: string): void {
    const now = Date.now();
    if (now - this.lastProactiveAt < PROACTIVE_COOLDOWN_MS) return;
    this.lastProactiveAt = now;
    this.speakText(text);
  }

  /** Verbatim court/long : en mode court, seule la première phrase est dite/affichée. */
  private applyVerbosity(reply: string): string {
    if (this.uiSettings().verbosity !== 'short' || !reply) return reply;
    const first = reply.split(/(?<=[.!?])\s+/)[0]?.trim() ?? reply;
    return /[.!?]$/.test(first) ? first : `${first}.`;
  }

  /** Enregistre un tour : dernière réponse + historique borné (50). */
  private recordTurn(userText: string, reply: string, intentKind: string): void {
    if (reply) this.lastReply.set(reply);
    this.history.update((h) => [...h, { user: userText, reply, intent: intentKind, at: Date.now() }].slice(-50));
  }

  /** Affiche + parle une réponse finale (respecte `speak:false` des appelants texte seul). */
  private deliver(reply: string, parsed: JarvisParseResult, speak: boolean): string {
    if (reply && speak) this.sayInShell(reply);
    const spoken =
      reply !== '' &&
      speak &&
      !this.muted()
        ? this.voice.speak(reply, {
            emotion: parsed.emotion,
            lang: parsed.lang,
            rateScale: this.uiSettings().rateScale,
            pitchScale: this.uiSettings().pitchScale,
            voiceName: this.uiSettings().voiceName,
          })
        : false;
    if (!spoken && this.state() === 'thinking') this.state.set('idle');
    return reply;
  }

  /**
   * Point d'entrée texte (commande tapée dans le Shell) : comprend, agit sur
   * la scène/app si possible, répond à voix haute ET dans le Shell.
   * Les dialogues en cours (confirmation, création guidée, clarification)
   * consomment d'abord le texte tapé. Sans scène galaxie, Jarvis répond
   * depuis le catalogue source et les actions TreeYear passent par les
   * services réels (drawer, navigation, slot OVNI, tâches, claim).
   */
  async hear(rawText: string, opts?: { speak?: boolean }): Promise<string> {
    const text = rawText.trim();
    if (!text) return '';
    const speak = opts?.speak !== false;
    const normalized = normalizeJarvisText(text);

    // Arrêt immédiat, même en plein dialogue.
    if (/\b(stop|tais toi|taisez vous|silence|arrete de parler|be quiet|shut up)\b/.test(normalized)) {
      this.pendingDialog.set(null);
      this.voice.cancelSpeak();
      this.state.set('idle');
      return '';
    }

    // La réponse part dans la langue du navigateur (sauf choix explicite
    // stocké) — recalculée à chaque tour, pas seulement au démarrage.
    this.syncLangWithBrowser();

    const pending = this.pendingDialog();
    if (pending) {
      const reply = await this.handlePending(text, pending);
      if (reply !== null) return this.deliver(reply.reply, reply.parsed, speak);
    }

    const port = this.port;
    const quests =
      port && port.quests().length > 0 ? port.quests() : STAR_CONQUEST_MOCK_QUESTS;
    const app = this.appContext();

    this.state.set('thinking');
    this.lastTranscript.set(text);

    const results = parseJarvisCommands(text, {
      quests,
      lang: this.lang(),
      emotion: this.emotion(),
      lastReply: this.lastReply() || undefined,
      currentQuestId: port?.currentQuestId() ?? this.lastFocusedId,
      universeId: port?.currentUniverseId() ?? DEFAULT_STAR_CONQUEST_UNIVERSE,
      vizMode: port?.currentVizMode() ?? 'hybrid',
      app,
    });

    const replies: string[] = [];
    let lastParsed = results[0]!;
    let forgot = false;
    for (const parsed of results) {
      lastParsed = parsed;
      this.lang.set(parsed.lang);
      if (parsed.intent.kind === 'set-lang') this.setLang(parsed.lang);
      this.emotion.set(parsed.emotion);
      try {
        this.analytics.track('jarvis_command', {
          intent: parsed.intent.kind,
          confidence: Math.round(parsed.confidence * 100) / 100,
        });
      } catch {
        /* télémétrie best-effort */
      }

      // Ambiguïté ex æquo : on clarifie avant d'agir (prochain tour tranchera).
      if (parsed.ambiguous?.length) {
        const options = parsed.ambiguous
          .map((title) => quests.find((q) => q.title === title))
          .filter((q): q is NonNullable<typeof q> => !!q)
          .map((q) => ({ id: q.id, title: q.title }));
        if (options.length > 1) {
          this.pendingDialog.set({ kind: 'clarify-quest', options });
          replies.push(parsed.reply);
          continue;
        }
      }
      // Politique d'incertitude : jamais d'action sous le seuil de confiance.
      const isActionable =
        parsed.intent.kind === 'complete' ||
        parsed.intent.kind === 'claim-slot' ||
        parsed.intent.kind === 'create-task' ||
        parsed.intent.kind === 'goto-block' ||
        parsed.intent.kind === 'next-block' ||
        parsed.intent.kind === 'prev-block';
      if (isActionable && parsed.confidence < 0.45) {
        replies.push(
          parsed.lang === 'en'
            ? 'I am not sure I understood, sir — could you rephrase?'
            : 'Je ne suis pas sûr d’avoir bien compris, monsieur — pouvez-vous reformuler ?',
        );
        continue;
      }

      const reply = await this.executeIntent(parsed, { port, quests, app, userText: text });
      if (parsed.intent.kind === 'forget') forgot = true;
      if (reply) replies.push(reply);
    }

    let reply = replies.filter(Boolean).join(' ');
    // Réponses courtes seulement hors dialogue en cours (les questions de
    // confirmation/clarification doivent rester complètes).
    if (!this.pendingDialog()) reply = this.applyVerbosity(reply);

    if (!forgot) this.recordTurn(text, reply, lastParsed.intent.kind);
    else if (reply) this.lastReply.set(reply);
    return this.deliver(reply, lastParsed, speak);
  }

  /** Traite le texte tapé dans le cadre d'un dialogue en cours. Retourne null si pas de dialogue actif. */
  private async handlePending(
    text: string,
    pending: PendingDialog,
  ): Promise<{ reply: string; parsed: JarvisParseResult } | null> {
    const lang = this.lang();
    const mk = (reply: string, intentKind: JarvisIntent['kind']): { reply: string; parsed: JarvisParseResult } => ({
      reply,
      parsed: { intent: { kind: intentKind } as JarvisIntent, reply, lang, emotion: this.emotion(), confidence: 0.95 },
    });
    const normalized = normalizeJarvisText(text);

    if (pending.kind === 'confirm') {
      if (YES_WORDS.test(normalized)) {
        this.pendingDialog.set(null);
        const reply = await this.executeConfirm(pending.action, lang);
        this.recordTurn(text, reply, pending.action.type);
        return mk(reply, 'status');
      }
      if (NO_WORDS.test(normalized)) {
        this.pendingDialog.set(null);
        const reply = lang === 'en' ? 'Cancelled, sir. Nothing was done.' : 'Annulé, monsieur. Rien n’a été fait.';
        this.recordTurn(text, reply, 'status');
        return mk(reply, 'status');
      }
      const reply =
        lang === 'en'
          ? `${pending.summary} Reply “yes” to confirm, “no” to cancel.`
          : `${pending.summary} Répondez « oui » pour confirmer, « non » pour annuler.`;
      this.recordTurn(text, reply, 'status');
      return mk(reply, 'status');
    }

    if (pending.kind === 'clarify-quest') {
      const guests = pending.options;
      const pickIdx = /^(1|premier|premiere|first)\b/.test(normalized)
        ? 0
        : /^(2|deuxieme|second|seconde|second)/.test(normalized)
          ? 1
          : guests.findIndex((o) => {
              const titleNorm = normalizeJarvisText(o.title);
              if (!titleNorm) return false;
              if (normalized.includes(titleNorm)) return true;
              const distinctive = titleNorm.split(' ').filter((t) => t.length > 3);
              return distinctive.length > 0 && distinctive.every((t) => normalized.includes(t));
            });
      const choice = pickIdx >= 0 ? guests[pickIdx] : undefined;
      if (!choice) {
        const reply =
          lang === 'en'
            ? `Which one, sir: ${guests.map((o, i) => `${i + 1}. ${o.title}`).join(', ')}?`
            : `Laquelle, monsieur : ${guests.map((o, i) => `${i + 1}. ${o.title}`).join(', ')} ?`;
        this.recordTurn(text, reply, 'focus');
        return mk(reply, 'focus');
      }
      this.pendingDialog.set(null);
      this.lastFocusedId = choice.id;
      this.focus.set({ type: 'quest', id: choice.id, label: choice.title });
      this.port?.focusQuest(choice.id);
      const reply =
        lang === 'en' ? `Very well, sir — ${choice.title}.` : `Très bien, monsieur — ${choice.title}.`;
      this.recordTurn(text, reply, 'focus');
      return mk(reply, 'focus');
    }

    // Création de tâche guidée : remplit le prochain slot manquant.
    return this.handleCreateAnswer(text, pending, lang, mk);
  }

  /** Extraction du prochain champ manquant dans une création guidée. */
  private handleCreateAnswer(
    text: string,
    pending: Extract<PendingDialog, { kind: 'create-task' }>,
    lang: JarvisLang,
    mk: (reply: string, kind: JarvisIntent['kind']) => { reply: string; parsed: JarvisParseResult },
  ): { reply: string; parsed: JarvisParseResult } {
    const normalized = normalizeJarvisText(text);
    const cancelled =
      lang === 'en' ? 'Cancelled, sir. No task created.' : 'Annulé, monsieur. Aucune tâche créée.';
    const isDueStep = !pending.dueSet;

    // « non » ne vaut annulation que hors étape échéance (où il signifie « aucune date »).
    if (!isDueStep && NO_WORDS.test(normalized)) {
      this.pendingDialog.set(null);
      this.recordTurn(text, cancelled, 'create-task');
      return mk(cancelled, 'create-task');
    }

    const next = { ...pending };
    if (!next.title) {
      const title = text
        .trim()
        .replace(/^(jarvis[\s,]+)?(la tache s'appelle|titre\s*[:\-]|appelle[- ]la|nomme[- ]la)\s*/i, '')
        .slice(0, 120);
      if (!title || title.length < 2) {
        const reply = lang === 'en' ? 'What is the task title, sir?' : 'Quel est le titre de la tâche, monsieur ?';
        this.recordTurn(text, reply, 'create-task');
        return mk(reply, 'create-task');
      }
      next.title = title;
    } else if (!next.status) {
      if (/(a faire|todo|to do|a-faire)/.test(normalized)) next.status = 'A_FAIRE';
      else if (/(en cours|doing|in progress)/.test(normalized)) next.status = 'EN_COURS';
      else if (/(termine|terminee|done|fini|finie)/.test(normalized)) next.status = 'TERMINE';
      else {
        const reply =
          lang === 'en'
            ? 'Status, sir: “to do”, “in progress” or “done”?'
            : 'Le statut, monsieur : « à faire », « en cours » ou « terminé » ?';
        this.recordTurn(text, reply, 'create-task');
        return mk(reply, 'create-task');
      }
    } else if (!next.priority) {
      if (/(haute|high|important|urgent)/.test(normalized)) next.priority = 'HAUTE';
      else if (/(moyenne|medium|normal)/.test(normalized)) next.priority = 'MOYENNE';
      else if (/(basse|low|faible)/.test(normalized)) next.priority = 'BASSE';
      else {
        const reply =
          lang === 'en'
            ? 'Priority, sir: “low”, “medium” or “high”?'
            : 'La priorité, monsieur : « basse », « moyenne » ou « haute » ?';
        this.recordTurn(text, reply, 'create-task');
        return mk(reply, 'create-task');
      }
    } else if (!next.dueSet) {
      const iso = text.match(/\d{4}-\d{2}-\d{2}/)?.[0];
      if (iso) {
        next.due = iso;
        next.dueSet = true;
      } else if (/(demain|tomorrow)/.test(normalized)) {
        next.due = this.parisDayOffset(1);
        next.dueSet = true;
      } else if (/(aujourdhui|today)/.test(normalized)) {
        next.due = this.parisDayOffset(0);
        next.dueSet = true;
      } else if (/(aucune|pas de date|non|none|no date)/.test(normalized)) {
        next.due = null;
        next.dueSet = true;
      } else {
        const reply =
          lang === 'en'
            ? 'Due date, sir: YYYY-MM-DD, “tomorrow”, or “none”?'
            : 'L’échéance, monsieur : AAAA-MM-JJ, « demain » ou « aucune » ?';
        this.recordTurn(text, reply, 'create-task');
        return mk(reply, 'create-task');
      }
    }

    if (!next.title || !next.status || !next.priority || !next.dueSet) {
      this.pendingDialog.set(next);
      const reply = this.createQuestion(next, lang);
      this.recordTurn(text, reply, 'create-task');
      return mk(reply, 'create-task');
    }

    const payload = {
      title: next.title,
      status: next.status,
      priority: next.priority,
      due_date: next.due ?? null,
    };
    const summary =
      lang === 'en'
        ? `Create task “${payload.title}” (${payload.status}, ${payload.priority}${payload.due_date ? `, due ${payload.due_date}` : ''})?`
        : `Créer la tâche « ${payload.title} » (${payload.status}, ${payload.priority}${payload.due_date ? `, échéance ${payload.due_date}` : ''}) ?`;
    this.pendingDialog.set({ kind: 'confirm', action: { type: 'create-task', payload }, summary });
    const reply =
      lang === 'en'
        ? `${summary} Reply “yes” to confirm, “no” to cancel.`
        : `${summary} Répondez « oui » pour confirmer, « non » pour annuler.`;
    this.recordTurn(text, reply, 'create-task');
    return mk(reply, 'create-task');
  }

  private createQuestion(p: Extract<PendingDialog, { kind: 'create-task' }>, lang: JarvisLang): string {
    if (!p.title)
      return lang === 'en' ? 'What is the task title, sir?' : 'Quel est le titre de la tâche, monsieur ?';
    if (!p.status)
      return lang === 'en'
        ? 'Status, sir: “to do”, “in progress” or “done”?'
        : 'Le statut, monsieur : « à faire », « en cours » ou « terminé » ?';
    if (!p.priority)
      return lang === 'en'
        ? 'Priority, sir: “low”, “medium” or “high”?'
        : 'La priorité, monsieur : « basse », « moyenne » ou « haute » ?';
    return lang === 'en'
      ? 'Due date, sir: YYYY-MM-DD, “tomorrow”, or “none”?'
      : 'L’échéance, monsieur : AAAA-MM-JJ, « demain » ou « aucune » ?';
  }

  private parisDayOffset(offsetDays: number): string {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Europe/Paris',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(new Date(Date.now() + offsetDays * 86_400_000));
    const get = (t: string): string => parts.find((p) => p.type === t)?.value ?? '';
    return `${get('year')}-${get('month')}-${get('day')}`;
  }

  /** Exécute une action confirmée (conquête, claim, création) — jamais avant confirmation. */
  private async executeConfirm(action: ConfirmAction, lang: JarvisLang): Promise<string> {
    if (action.type === 'complete-quest') {
      const port = this.port;
      const quests =
        port && port.quests().length > 0 ? port.quests() : STAR_CONQUEST_MOCK_QUESTS;
      const quest = quests.find((q) => q.id === action.questId);
      if (!quest) return lang === 'en' ? 'Quest not found, sir.' : 'Quête introuvable, monsieur.';
      if (!port) {
        return lang === 'en'
          ? `I cannot conquer ${quest.title} from here, sir — the galaxy is off-screen on this panel. Open the token scene, then ask me again.`
          : `Je ne peux pas conquérir ${quest.title} depuis ici, monsieur : la galaxie est hors écran sur ce panneau. Ouvrez la scène du jeton, puis redemandez-moi.`;
      }
      const outcome: JarvisCompleteOutcome = port.completeQuest(action.questId);
      this.focus.set({ type: 'quest', id: quest.id, label: quest.title });
      return jarvisCompletionReply(quest, outcome, lang, this.emotion());
    }
    if (action.type === 'claim-slot') {
      const res = await firstValueFrom(this.ty.claim(action.slotId)).catch(() => null);
      if (res && typeof res.balance === 'number') {
        this.auth.setBalance(res.balance);
        return lang === 'en'
          ? `Claimed, sir: +1 M4T3R on ${action.slotLabel}. Balance: ${res.balance} M4T3R.`
          : `Claim confirmé, monsieur : +1 M4T3R sur ${action.slotLabel}. Solde : ${res.balance} M4T3R.`;
      }
      return lang === 'en'
        ? `Claim failed, sir (${this.ty.error() ?? 'unknown error'}). Nothing was taken.`
        : `Échec du claim, monsieur (${this.ty.error() ?? 'erreur inconnue'}). Rien n’a été prélevé.`;
    }
    // create-task
    const res = await firstValueFrom(this.tasksService.create(action.payload)).catch(() => null);
    if (res?.task) {
      this.focus.set({ type: 'task', id: String(res.task.id), label: res.task.title });
      return lang === 'en'
        ? `Task created, sir: “${res.task.title}”.`
        : `Tâche créée, monsieur : « ${res.task.title} ».`;
    }
    return lang === 'en'
      ? `Creation failed, sir (${this.tasksService.error() ?? 'unknown error'}).`
      : `Création impossible, monsieur (${this.tasksService.error() ?? 'erreur inconnue'}).`;
  }

  /** Déplace l'OVNI vers un slot (bus → stairs) et arme l'annonce d'arrivée. */
  private doGotoSlot(slot: number, lang: JarvisLang): string {
    const wrapped = ((slot % SLOTS_PER_DAY) + SLOTS_PER_DAY) % SLOTS_PER_DAY;
    const info = slotInfo(wrapped);
    this.pendingArrivalSlot = wrapped;
    this.spatial.gotoSlot(wrapped);
    this.focus.set({ type: 'slot', id: String(wrapped), label: info.start });
    return lang === 'en'
      ? `Taking the OVNI to block ${wrapped} (${info.start}–${info.end}), sir.`
      : `J’emmène l’OVNI au bloc ${wrapped} (${info.start}–${info.end}), monsieur.`;
  }

  /** Exécute une intention parsée (hors dialogues en cours, déjà arbitrés). */
  private async executeIntent(
    parsed: JarvisParseResult,
    env: {
      port: JarvisGalaxyPort | null;
      quests: readonly import('./star-conquest.model').StarQuest[];
      app: JarvisAppContext;
      userText: string;
    },
  ): Promise<string> {
    const { port, quests, app } = env;
    const intent = parsed.intent;
    const lang = parsed.lang;
    switch (intent.kind) {
      case 'stop-speaking':
        this.voice.cancelSpeak();
        return '';
      case 'focus':
      case 'describe':
      case 'top-reward':
      case 'next':
      case 'prev': {
        this.lastFocusedId = intent.questId;
        const quest = quests.find((q) => q.id === intent.questId);
        if (quest) this.focus.set({ type: 'quest', id: quest.id, label: quest.title });
        port?.focusQuest(intent.questId);
        return parsed.reply;
      }
      case 'focus-family':
        this.lastFocusedId = intent.questId;
        if (intent.questId) {
          const quest = quests.find((q) => q.id === intent.questId);
          if (quest) this.focus.set({ type: 'quest', id: quest.id, label: quest.title });
        }
        port?.focusQuest(intent.questId);
        return parsed.reply;
      case 'clear-focus':
        this.lastFocusedId = null;
        this.focus.set(null);
        port?.focusQuest(null);
        return parsed.reply;
      case 'universe':
        port?.setUniverse(intent.universeId);
        return port
          ? parsed.reply
          : `${parsed.reply} ${lang === 'en' ? '(Galaxy off-screen: noted for the token scene.)' : '(Galaxie hors écran : noté pour la scène du jeton.)'}`;
      case 'viz-mode':
        port?.setVisualizationMode(intent.mode);
        return port
          ? parsed.reply
          : `${parsed.reply} ${lang === 'en' ? '(Galaxy off-screen: noted for the token scene.)' : '(Galaxie hors écran : noté pour la scène du jeton.)'}`;
      case 'reset-view':
        port?.resetView();
        return port
          ? parsed.reply
          : `${parsed.reply} ${lang === 'en' ? '(Galaxy off-screen: noted for the token scene.)' : '(Galaxie hors écran : noté pour la scène du jeton.)'}`;
      case 'reset-spatial':
        this.spatial.requestReset();
        return parsed.reply;
      case 'complete': {
        const quest = quests.find((q) => q.id === intent.questId);
        if (!quest) return lang === 'en' ? 'Quest not found, sir.' : 'Quête introuvable, monsieur.';
        if (!port) {
          return lang === 'en'
            ? `I cannot conquer ${quest.title} from here, sir — the galaxy is off-screen on this panel. Open the token scene, then ask me again.`
            : `Je ne peux pas conquérir ${quest.title} depuis ici, monsieur : la galaxie est hors écran sur ce panneau. Ouvrez la scène du jeton, puis redemandez-moi.`;
        }
        const summary =
          lang === 'en'
            ? `Conquer “${quest.title}” (+${quest.rewardM4T3R} M4T3R)?`
            : `Conquérir « ${quest.title} » (+${quest.rewardM4T3R} M4T3R) ?`;
        this.pendingDialog.set({
          kind: 'confirm',
          action: { type: 'complete-quest', questId: quest.id, title: quest.title },
          summary,
        });
        return lang === 'en'
          ? `${summary} Reply “yes” to confirm, “no” to cancel.`
          : `${summary} Répondez « oui » pour confirmer, « non » pour annuler.`;
      }
      case 'repeat':
        return this.lastReply();
      case 'create-task': {
        if (!this.auth.isLoggedIn()) {
          return lang === 'en'
            ? 'Sign in first, sir — then I will guide the creation here.'
            : 'Connectez-vous d’abord, monsieur — je guiderai ensuite la création ici.';
        }
        const draft: Extract<PendingDialog, { kind: 'create-task' }> = { kind: 'create-task' };
        if (intent.title) draft.title = intent.title;
        this.pendingDialog.set(draft);
        return this.createQuestion(draft, lang);
      }
      case 'claim-slot': {
        if (!this.auth.isLoggedIn()) {
          return lang === 'en'
            ? 'Sign in first, sir — claims need your session.'
            : 'Connectez-vous d’abord, monsieur — le claim exige votre session.';
        }
        const slot = this.ty.claimableSlot();
        if (!slot) {
          return lang === 'en'
            ? 'No claimable slot right now, sir — finish a slot first (+1 M4T3R when done).'
            : 'Aucun slot claimable pour le moment, monsieur — terminez d’abord un slot (+1 M4T3R une fois fait).';
        }
        const info = slotInfo(slot.hour * 12 + slot.block_index);
        const summary =
          lang === 'en'
            ? `Claim slot ${info.start}–${info.end} (${slot.band}) for +1 M4T3R?`
            : `Claimer le slot ${info.start}–${info.end} (bande ${slot.band}) pour +1 M4T3R ?`;
        this.pendingDialog.set({
          kind: 'confirm',
          action: { type: 'claim-slot', slotId: slot.id, slotLabel: `${info.start}–${info.end}` },
          summary,
        });
        return lang === 'en'
          ? `${summary} Reply “yes” to confirm, “no” to cancel.`
          : `${summary} Répondez « oui » pour confirmer, « non » pour annuler.`;
      }
      case 'goto-block':
        return this.doGotoSlot(intent.slot, lang);
      case 'next-block':
      case 'prev-block': {
        const tySlot = this.ty.currentSlot();
        const base =
          app.ovniSlot ??
          this.spatial.ovniSlot() ??
          (tySlot ? tySlot.hour * 12 + tySlot.block_index : 0);
        const delta = intent.kind === 'next-block' ? 1 : -1;
        return this.doGotoSlot(base + delta, lang);
      }
      case 'inspect':
        this.spatial.requestInspect(intent.entity);
        this.focus.set({ type: 'entity', id: intent.entity, label: intent.entity });
        return parsed.reply;
      case 'forget':
        this.forgetEverything();
        return parsed.reply;
      case 'unknown': {
        // LLM (activé par défaut, désactivable, libre d'accès sans compte) :
        // contexte minimisé, aucun historique/titre. Tous moteurs en échec
        // → askLlm rend '' et le cerveau local prend le relais (« reformulez »).
        if (this.llm) {
          const llmReply = await this.askLlm(env.userText, app);
          if (llmReply) return llmReply;
        }
        return parsed.reply;
      }
      case 'open-panel': {
        const panel = intent.panel as DrawerId;
        const edge = panel === 'auth' || panel === 'settings' ? 'top' : 'end';
        this.drawer.show(panel as Exclude<DrawerId, null>, null, edge);
        return parsed.reply;
      }
      case 'navigate':
        void this.router.navigateByUrl(intent.url);
        return parsed.reply;
      default:
        return parsed.reply;
    }
  }

  private async askLlm(message: string, app: JarvisAppContext): Promise<string> {
    if (!this.llm) return '';
    try {
      const timeoutMs = this.llm.timeoutMs ?? 45_000;
      const controller =
        typeof AbortSignal !== 'undefined' && 'timeout' in AbortSignal
          ? AbortSignal.timeout(timeoutMs)
          : undefined;
      // Même pattern CSRF que l'intercepteur de session / le beacon analytics.
      let csrfToken: string | null = null;
      let csrfHeader = 'X-CSRF-TOKEN';
      try {
        const csrfRes = await fetch('/api/auth/csrf', { credentials: 'include' });
        const csrfData = (await csrfRes.json().catch(() => null)) as {
          csrf_token?: unknown;
          csrf_header?: unknown;
        } | null;
        if (typeof csrfData?.csrf_token === 'string') csrfToken = csrfData.csrf_token;
        if (typeof csrfData?.csrf_header === 'string') csrfHeader = csrfData.csrf_header;
      } catch {
        /* repli sans jeton : le proxy répondra son erreur, fallback local */
      }
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (csrfToken) headers[csrfHeader] = csrfToken;
      const response = await fetch(this.llm.endpoint, {
        method: 'POST',
        headers,
        credentials: 'include',
        body: JSON.stringify({
          ...(csrfToken ? { csrf_test_name: csrfToken } : {}),
          message: message.slice(0, 1000),
          // Contexte minimisé (RGPD) : compteurs et horaires seuls — aucun
          // titre de tâche, aucun pseudo, aucun historique de conversation.
          context: {
            lang: this.lang(),
            tasksTotal: app.tasksTotal,
            claimedToday: app.claimedToday,
            currentSlotStart: app.currentSlot?.start ?? null,
            ovniSlotTime: app.ovniTime ?? null,
          },
        }),
        signal: controller,
      });
      if (response.status === 429) {
        // Rate-limit du proxy (accès libre anti-abus) : message explicite
        // plutôt que le repli « je n'ai pas saisi » du cerveau local.
        return this.lang() === 'en'
          ? 'My answers are momentarily saturated, sir — please retry in a moment.'
          : 'Mes réponses sont momentanément saturées, monsieur — réessayez dans un instant.';
      }
      if (!response.ok) return '';
      const data = (await response.json().catch(() => null)) as {
        reply?: unknown;
        response?: unknown;
        text?: unknown;
      } | null;
      const candidate = data?.reply ?? data?.response ?? data?.text;
      return typeof candidate === 'string' ? candidate.trim().slice(0, 2000) : '';
    } catch {
      return '';
    }
  }
}
