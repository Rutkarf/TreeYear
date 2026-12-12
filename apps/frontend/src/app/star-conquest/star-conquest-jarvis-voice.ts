/**
 * Entrées/sorties voix de Jarvis Star Conquest — navigateur uniquement,
 * aucune clé, aucun visuel.
 *
 * - Écoute : `SpeechRecognition` (webkit préfixé accepté), wake-word
 *   « Jarvis » + fenêtre de conversation pour les enchaînements, comme dans
 *   la vidéo de référence. La reconnaissance est coupée pendant que Jarvis
 *   parle pour ne pas s'écouter lui-même.
 * - Parole : `speechSynthesis`, langue FR/EN selon la préférence, prosodie
 *   par émotion (enthousiaste / fatigué / énervé…) — l'équivalent local,
 *   sans clé API, du contrôle d'émotion montré dans la vidéo.
 *
 * Si le navigateur n'expose aucune de ces API (Firefox, headless, tests),
 * l'objet reste inerte : le service fonctionne alors en pur texte via hear().
 */
import { JARVIS_WAKE_WORDS, normalizeJarvisText, type JarvisEmotion, type JarvisLang } from './star-conquest-jarvis';

export type JarvisVoiceStateName =
  | 'idle'
  | 'wake-listening'
  | 'listening'
  | 'speaking'
  | 'error';

export interface JarvisProsody {
  rate: number;
  pitch: number;
}

/** Prosodie locale par émotion (mêmes intentions que la démo vidéo). */
export function jarvisEmotionProsody(emotion: JarvisEmotion): JarvisProsody {
  switch (emotion) {
    case 'enthusiastic':
      return { rate: 1.12, pitch: 1.18 };
    case 'tired':
      return { rate: 0.82, pitch: 0.85 };
    case 'annoyed':
      return { rate: 1.05, pitch: 0.9 };
    case 'calm':
    default:
      return { rate: 1, pitch: 1 };
  }
}

export function pickJarvisVoice(voices: readonly SpeechSynthesisVoice[], lang: JarvisLang): SpeechSynthesisVoice | null {
  const prefix = lang === 'en' ? 'en' : 'fr';
  return (
    voices.find((v) => v.lang?.toLowerCase().startsWith(prefix)) ??
    voices.find((v) => v.default) ??
    null
  );
}

type RecognitionCtor = new () => {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  maxAlternatives: number;
  onresult: ((event: JarvisRecognitionEvent) => void) | null;
  onerror: ((event: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
};

interface JarvisRecognitionEvent {
  resultIndex: number;
  results: ArrayLike<{ isFinal: boolean; [index: number]: { transcript: string } }>;
}

function recognitionCtor(): RecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as Record<string, unknown>;
  const ctor = w['SpeechRecognition'] ?? w['webkitSpeechRecognition'];
  return typeof ctor === 'function' ? (ctor as RecognitionCtor) : null;
}

export const jarvisSpeechRecognitionSupported = (): boolean => recognitionCtor() !== null;
export const jarvisSpeechSynthesisSupported = (): boolean =>
  typeof window !== 'undefined' && 'speechSynthesis' in window;

export interface JarvisVoiceCallbacks {
  /** Traite la commande et parle éventuellement la réponse. */
  onCommand: (text: string) => Promise<string>;
  onState?: (state: JarvisVoiceStateName) => void;
  onError?: (message: string) => void;
  getLang: () => JarvisLang;
}

type JarvisListenMode = 'off' | 'wake' | 'oneshot';

const FOLLOW_UP_WINDOW_MS = 12_000;
const INTERIM_DEBOUNCE_MS = 900;

export class JarvisVoiceIO {
  private mode: JarvisListenMode = 'off';
  private recognition: InstanceType<RecognitionCtor> | null = null;
  private speaking = false;
  private speakTimer: ReturnType<typeof setTimeout> | null = null;
  private restartTimer: ReturnType<typeof setTimeout> | null = null;
  private debounceTimer: ReturnType<typeof setTimeout> | null = null;
  private conversationUntil = 0;
  private pendingInterim = '';
  private destroyed = false;

  constructor(private readonly callbacks: JarvisVoiceCallbacks) {}

  get activeMode(): JarvisListenMode {
    return this.mode;
  }

  get isSpeaking(): boolean {
    return this.speaking;
  }

  /** Boucle wake-word : « Jarvis, … » puis conversation suivie ~12 s. */
  startWakeLoop(): boolean {
    if (!jarvisSpeechRecognitionSupported()) {
      this.callbacks.onError?.('Reconnaissance vocale non disponible dans ce navigateur.');
      return false;
    }
    this.mode = 'wake';
    this.conversationUntil = 0;
    this.startRecognition();
    this.callbacks.onState?.('wake-listening');
    return true;
  }

  /** Un seul ordre, puis retour au calme (Alt+J). */
  startOneShot(): boolean {
    if (!jarvisSpeechRecognitionSupported()) {
      this.callbacks.onError?.('Reconnaissance vocale non disponible dans ce navigateur.');
      return false;
    }
    this.mode = 'oneshot';
    this.conversationUntil = Number.POSITIVE_INFINITY;
    this.startRecognition();
    this.callbacks.onState?.('listening');
    return true;
  }

  stop(): void {
    this.mode = 'off';
    this.clearTimers();
    try {
      this.recognition?.abort();
    } catch {
      /* déjà arrêté */
    }
    this.recognition = null;
    this.cancelSpeak();
    this.callbacks.onState?.('idle');
  }

  dispose(): void {
    this.destroyed = true;
    this.stop();
  }

  /** À appeler après une commande sans parole (muet/LLM vide) en mode wake. */
  resumeAfterCommand(): void {
    if (this.destroyed || this.mode === 'off' || this.speaking) return;
    if (this.mode === 'wake') {
      this.conversationUntil = Date.now() + FOLLOW_UP_WINDOW_MS;
      this.startRecognition();
      this.callbacks.onState?.('wake-listening');
    } else {
      this.mode = 'off';
      this.callbacks.onState?.('idle');
    }
  }

  speak(text: string, opts: { emotion: JarvisEmotion; lang: JarvisLang }): boolean {
    if (!jarvisSpeechSynthesisSupported() || !text.trim()) return false;
    const synth = window.speechSynthesis;
    synth.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = opts.lang === 'en' ? 'en-US' : 'fr-FR';
    const voice = pickJarvisVoice(synth.getVoices(), opts.lang);
    if (voice) utter.voice = voice;
    const prosody = jarvisEmotionProsody(opts.emotion);
    utter.rate = prosody.rate;
    utter.pitch = prosody.pitch;
    this.speaking = true;
    this.callbacks.onState?.('speaking');
    // Ne pas s'écouter parler.
    try {
      this.recognition?.stop();
    } catch {
      /* déjà arrêté */
    }
    const done = (): void => {
      if (this.speakTimer) {
        clearTimeout(this.speakTimer);
        this.speakTimer = null;
      }
      this.speaking = false;
      if (this.mode === 'wake') this.resumeAfterCommand();
      else if (this.mode === 'oneshot') {
        this.mode = 'off';
        this.callbacks.onState?.('idle');
      } else {
        this.callbacks.onState?.('idle');
      }
    };
    utter.onend = done;
    utter.onerror = done;
    synth.speak(utter);
    // Filet : certains moteurs ne déclenchent jamais onend.
    const expectedMs = Math.min(30_000, 1200 + text.length * 90);
    this.speakTimer = setTimeout(done, expectedMs);
    return true;
  }

  cancelSpeak(): void {
    if (this.speakTimer) {
      clearTimeout(this.speakTimer);
      this.speakTimer = null;
    }
    this.speaking = false;
    if (jarvisSpeechSynthesisSupported()) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        /* rien à annuler */
      }
    }
  }

  private clearTimers(): void {
    for (const timer of [this.speakTimer, this.restartTimer, this.debounceTimer]) {
      if (timer) clearTimeout(timer);
    }
    this.speakTimer = this.restartTimer = this.debounceTimer = null;
  }

  private startRecognition(): void {
    if (this.destroyed || this.mode === 'off' || this.speaking) return;
    const Ctor = recognitionCtor();
    if (!Ctor) return;
    if (!this.recognition) {
      this.recognition = new Ctor();
      this.recognition.continuous = true;
      this.recognition.interimResults = true;
      this.recognition.maxAlternatives = 1;
      this.recognition.onresult = (event) => this.onResult(event);
      this.recognition.onerror = (event) => this.onError(event);
      this.recognition.onend = () => this.onRecognitionEnd();
    }
    this.recognition.lang = this.callbacks.getLang() === 'en' ? 'en-US' : 'fr-FR';
    try {
      this.recognition.start();
    } catch {
      /* déjà démarré */
    }
  }

  private onRecognitionEnd(): void {
    if (this.destroyed || this.mode === 'off' || this.speaking) return;
    // Chrome coupe la session après silence : on relance doucement.
    if (this.restartTimer) clearTimeout(this.restartTimer);
    this.restartTimer = setTimeout(() => this.startRecognition(), 350);
  }

  private onError(event: { error?: string }): void {
    const error = event.error ?? '';
    if (error === 'aborted') return;
    if (error === 'not-allowed' || error === 'service-not-allowed') {
      this.callbacks.onError?.('Microphone refusé : Jarvis ne peut pas écouter, monsieur.');
      this.mode = 'off';
      this.callbacks.onState?.('error');
      return;
    }
    if (error === 'network' && this.mode === 'wake') {
      if (this.restartTimer) clearTimeout(this.restartTimer);
      this.restartTimer = setTimeout(() => this.startRecognition(), 1200);
    }
  }

  private fireCommand(text: string): void {
    const command = text.trim();
    if (!command) return;
    try {
      this.recognition?.stop();
    } catch {
      /* déjà arrêté */
    }
    void this.callbacks
      .onCommand(command)
      .then(() => {
        if (!this.speaking) this.resumeAfterCommand();
      })
      .catch(() => {
        if (!this.speaking) this.resumeAfterCommand();
      });
  }

  private onResult(event: JarvisRecognitionEvent): void {
    if (this.mode === 'off' || this.speaking) return;
    let interim = '';
    let finalText = '';
    for (let i = event.resultIndex; i < event.results.length; i++) {
      const result = event.results[i];
      if (!result) continue;
      const alt = result[0];
      if (!alt) continue;
      if (result.isFinal) finalText += alt.transcript;
      else interim += alt.transcript;
    }
    finalText = finalText.trim();
    interim = interim.trim();

    if (this.mode === 'oneshot') {
      if (finalText) this.fireCommand(finalText);
      return;
    }

    const inConversation = Date.now() < this.conversationUntil;
    if ((finalText || interim) && !inConversation) {
      const heard = `${finalText} ${interim}`;
      const normalized = normalizeJarvisText(heard);
      const wakeAt = JARVIS_WAKE_WORDS.findIndex((w) => normalized.includes(w));
      if (wakeAt < 0) return; // pas appelé : on continue d'écouter le wake-word.
      const afterWakeRaw = heard.slice(heard.toLowerCase().lastIndexOf(JARVIS_WAKE_WORDS[wakeAt] ?? 'jarvis') + 6).trim();
      if (afterWakeRaw.replace(/^[\s,.:;]+/, '').length >= 2) {
        this.pendingInterim = afterWakeRaw;
        if (finalText) {
          this.fireCommand(afterWakeRaw);
        } else {
          // Laisser finir la phrase, comme un humain qui écoute.
          if (this.debounceTimer) clearTimeout(this.debounceTimer);
          this.debounceTimer = setTimeout(() => {
            if (this.pendingInterim) this.fireCommand(this.pendingInterim);
            this.pendingInterim = '';
          }, INTERIM_DEBOUNCE_MS);
        }
        return;
      }
      // « Jarvis » seul : ouvrir la fenêtre de conversation.
      this.conversationUntil = Date.now() + FOLLOW_UP_WINDOW_MS;
      this.callbacks.onState?.('listening');
      return;
    }

    if (inConversation && finalText) {
      this.conversationUntil = Date.now() + FOLLOW_UP_WINDOW_MS;
      this.fireCommand(finalText);
    }
  }
}
