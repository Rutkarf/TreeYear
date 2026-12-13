import { Injectable, signal } from '@angular/core';

/** Nature de l'action qui doit animer le jeton R4V3. */
export type TokenFxKind =
  | 'axis'
  | 'step'
  | 'dice'
  | 'validate'
  | 'enter'
  | 'clear'
  | 'pick'
  | 'plan'
  | 'token';

/** Panneau d'origine : `ovni` (tiroir O.V.N.I.), `token` (jeton d'accueil),
 *  `preface` (panneau ToDoList), `carousel` (carrousel 3D lui-même). */
export type TokenFxOrigin = 'ovni' | 'token' | 'preface' | 'carousel';

export interface TokenFxPulse {
  /** Incrémenté à chaque célébration — les écouteurs réagissent au changement. */
  seq: number;
  kind: TokenFxKind;
  origin: TokenFxOrigin;
  /** Teinte du jeton (accent de l'item/axe concerné), si connue. */
  accent?: number;
  /** Sens de rotation impulsé (−1 / +1). */
  dir?: 1 | -1;
  /** Grande célébration (validation finale, entrée au laboratoire, claim…). */
  big: boolean;
}

/**
 * Relais d'animation OVNI ↔ PillzBot (ex-jeton R4V3 central, supprimé).
 *
 * Le tiroir O.V.N.I. (gauche), le panneau ToDoList (droite) et le carrousel 3D
 * publient leurs actions ici ; PillzBot (l'O.V.N.I. 3D de la scène sol) et la
 * scène OVNI du tiroir les rejouent en spin boosté + pop + hop + éclair,
 * et le tiroir fait écho aux pulses venus de la préface
 * (halo de la scène). Avant ce relais, seule la descente du bouton vert
 * de l'écran d'appel animait un jeton : les actions OVNI ne le touchaient pas.
 */
@Injectable({ providedIn: 'root' })
export class R4v3TokenFxService {
  readonly pulse = signal<TokenFxPulse | null>(null);

  private seq = 0;

  celebrate(
    kind: TokenFxKind,
    opts?: { origin?: TokenFxOrigin; accent?: number; dir?: 1 | -1; big?: boolean },
  ): void {
    this.seq += 1;
    this.pulse.set({
      seq: this.seq,
      kind,
      origin: opts?.origin ?? 'ovni',
      accent: opts?.accent,
      dir: opts?.dir,
      big: opts?.big ?? false,
    });
  }
}
