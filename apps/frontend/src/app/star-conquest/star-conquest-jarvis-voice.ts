/**
 * Sortie vocale de Jarvis — navigateur uniquement, aucune clé, aucun visuel.
 *
 * Jarvis **parle** à l'utilisateur (`speechSynthesis`, langue FR/EN selon la
 * préférence, prosodie par émotion × réglages manuels) ; il n'écoute jamais :
 * aucune reconnaissance vocale, aucun micro. L'utilisateur lui répond par
 * écrit dans le Shell, et chaque réponse de Jarvis est à la fois parlée et
 * écrite dans le Shell (via SpatialBus, côté service).
 *
 * Robustesse : file d'énoncés (une nouvelle réponse ne coupe pas la
 * précédente, elle s'enchaîne), découpage des longs textes en phrases
 * (Chrome coupe les énoncés longs), départ différé après `cancel()` (Chrome
 * avale l'énoncé dans le même tick), attente brève de `voiceschanged`.
 * Si le navigateur n'expose pas `speechSynthesis`, l'objet reste inerte :
 * la réponse reste lisible dans le Shell.
 */
import type { JarvisEmotion, JarvisLang } from './star-conquest-jarvis';

export type JarvisVoiceStateName = 'idle' | 'speaking';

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

/** Voix nommée préférée si elle parle la langue demandée, sinon repli standard. */
export function pickJarvisVoiceNamed(
  voices: readonly SpeechSynthesisVoice[],
  lang: JarvisLang,
  voiceName?: string | null,
): SpeechSynthesisVoice | null {
  const prefix = lang === 'en' ? 'en' : 'fr';
  if (voiceName) {
    const named = voices.find((v) => v.name === voiceName);
    if (named?.lang?.toLowerCase().startsWith(prefix)) return named;
    if (named) return named;
  }
  return pickJarvisVoice(voices, lang);
}

export const jarvisSpeechSynthesisSupported = (): boolean =>
  typeof window !== 'undefined' && 'speechSynthesis' in window;

/**
 * Découpe un long texte en phrases ≤ maxChars (Chrome coupe les énoncés
 * longs vers ~15 s) : les phrases sont regroupées, les phrases géantes
 * sont coupées par les mots.
 */
export function chunkJarvisSpeechText(text: string, maxChars = 180): string[] {
  const clean = text.trim();
  if (!clean) return [];
  const sentences = clean.match(/[^.!?…]+[.!?…]*\s*/g) ?? [clean];
  const chunks: string[] = [];
  let current = '';
  const flush = (): void => {
    if (current) chunks.push(current);
    current = '';
  };
  for (const sentence of sentences) {
    const piece = sentence.trim();
    if (!piece) continue;
    if (piece.length > maxChars) {
      flush();
      for (const word of piece.split(/\s+/)) {
        if (current && current.length + 1 + word.length > maxChars) flush();
        current = current ? `${current} ${word}` : word;
      }
      continue;
    }
    if (current && current.length + 1 + piece.length > maxChars) flush();
    current = current ? `${current} ${piece}` : piece;
  }
  flush();
  return chunks;
}

export interface JarvisVoiceCallbacks {
  /** État de parole (`speaking` pendant l'énoncé, puis retour `idle`). */
  onState?: (state: JarvisVoiceStateName) => void;
  /** Échec moteur TTS observé (code court, hors annulations volontaires). */
  onError?: (code: string) => void;
  getLang: () => JarvisLang;
}

export interface JarvisSpeakOptions {
  emotion: JarvisEmotion;
  lang: JarvisLang;
  /** Multiplicateur manuel du débit (prosodie émotion × réglage), borné 0.5–2. */
  rateScale?: number;
  /** Multiplicateur manuel de la hauteur, borné 0.5–2. */
  pitchScale?: number;
  /** Nom de voix préféré (persisté côté réglages Jarvis). */
  voiceName?: string | null;
}

interface QueuedChunk {
  text: string;
  opts: JarvisSpeakOptions;
}

const clampScale = (v: number): number => Math.min(2, Math.max(0.5, v));

export class JarvisVoiceIO {
  private speaking = false;
  private queue: QueuedChunk[] = [];
  /** Vrai dès que le premier chunk du run courant est parti (busy externe ≠ le nôtre). */
  private runStarted = false;
  private speakTimer: ReturnType<typeof setTimeout> | null = null;
  private speakStartTimer: ReturnType<typeof setTimeout> | null = null;
  private voiceWaitTimer: ReturnType<typeof setTimeout> | null = null;
  private destroyed = false;

  constructor(private readonly callbacks: JarvisVoiceCallbacks) {}

  get isSpeaking(): boolean {
    return this.speaking;
  }

  /** Coupe toute parole en cours (ainsi que la file et les départs différés). */
  stop(): void {
    this.cancelSpeak();
  }

  dispose(): void {
    this.destroyed = true;
    this.stop();
  }

  /**
   * Met le texte en file (découpé en phrases) : si Jarvis parle déjà, l'énoncé
   * s'enchaîne au lieu de couper le précédent. Retourne vrai si la file a
   * accepté le texte (moteur présent), faux sinon.
   */
  speak(text: string, opts: JarvisSpeakOptions): boolean {
    if (!jarvisSpeechSynthesisSupported() || !text.trim()) return false;
    const chunks = chunkJarvisSpeechText(text);
    if (chunks.length === 0) return false;
    for (const chunk of chunks) this.queue.push({ text: chunk, opts });
    if (!this.speaking) this.startNextChunk();
    return true;
  }

  cancelSpeak(): void {
    this.queue = [];
    this.runStarted = false;
    this.clearAllTimers();
    this.speaking = false;
    this.callbacks.onState?.('idle');
    if (jarvisSpeechSynthesisSupported()) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        /* rien à annuler */
      }
    }
  }

  private clearAllTimers(): void {
    for (const timer of [this.speakTimer, this.speakStartTimer, this.voiceWaitTimer]) {
      if (timer) clearTimeout(timer);
    }
    this.speakTimer = this.speakStartTimer = this.voiceWaitTimer = null;
  }

  private startNextChunk(): void {
    const item = this.queue.shift();
    if (!item || this.destroyed) {
      this.queue = [];
      this.runStarted = false;
      this.speaking = false;
      this.callbacks.onState?.('idle');
      return;
    }
    this.speaking = true;
    this.callbacks.onState?.('speaking');
    const synth = window.speechSynthesis;
    // Premier chunk d'un run seulement : si le moteur parle déjà (autre énoncé),
    // cancel + départ différé — Chrome avale l'énoncé si speak suit cancel au même tick.
    const externalBusy = !this.runStarted && (synth.speaking || synth.pending);
    if (externalBusy) {
      synth.cancel();
      this.speakStartTimer = setTimeout(() => this.speakChunk(item), 60);
      return;
    }
    this.speakChunk(item);
  }

  private speakChunk(item: QueuedChunk): void {
    if (this.destroyed) return;
    const synth = window.speechSynthesis;
    const utter = new SpeechSynthesisUtterance(item.text);
    utter.lang = item.opts.lang === 'en' ? 'en-US' : 'fr-FR';
    const prosody = jarvisEmotionProsody(item.opts.emotion);
    utter.rate = clampScale(prosody.rate * (item.opts.rateScale ?? 1));
    utter.pitch = clampScale(prosody.pitch * (item.opts.pitchScale ?? 1));
    const done = (): void => {
      if (this.speakTimer) {
        clearTimeout(this.speakTimer);
        this.speakTimer = null;
      }
      this.startNextChunk();
    };
    utter.onend = done;
    utter.onerror = (event: { error?: string }) => {
      const code = event?.error ?? 'speech-error';
      if (code !== 'canceled' && code !== 'cancelled' && code !== 'interrupted') {
        try {
          this.callbacks.onError?.(code);
        } catch {
          /* télémétrie best-effort */
        }
      }
      done();
    };
    let started = false;
    const startUtterance = (): void => {
      if (started || this.destroyed) return;
      started = true;
      this.runStarted = true;
      const voice = pickJarvisVoiceNamed(synth.getVoices(), item.opts.lang, item.opts.voiceName);
      if (voice) utter.voice = voice;
      synth.speak(utter);
      // Filet : certains moteurs ne déclenchent jamais onend.
      const expectedMs = Math.min(30_000, 1200 + item.text.length * 90);
      this.speakTimer = setTimeout(done, expectedMs);
    };
    // Voix asynchrones (Chrome) : attendre brièvement `voiceschanged`
    // plutôt que de parler avec la voix par défaut sans rapport.
    if (synth.getVoices().length > 0) {
      startUtterance();
      return;
    }
    let settled = false;
    const go = (): void => {
      if (settled) return;
      settled = true;
      try {
        synth.removeEventListener('voiceschanged', go);
      } catch {
        /* ignore */
      }
      if (this.voiceWaitTimer) {
        clearTimeout(this.voiceWaitTimer);
        this.voiceWaitTimer = null;
      }
      startUtterance();
    };
    try {
      synth.addEventListener('voiceschanged', go, { once: true });
    } catch {
      /* repli sur le timeout ci-dessous */
    }
    this.voiceWaitTimer = setTimeout(go, 250);
  }
}
