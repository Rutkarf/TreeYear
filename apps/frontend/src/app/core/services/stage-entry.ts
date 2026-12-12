import { signal } from '@angular/core';

/**
 * staged   : écran peint hors champ (profondeur), invisible.
 * arriving : vol caméra → l’écran vient se poser face utilisateur.
 * settled  : au repos, interactif.
 * leaving  : vol arrière (l’écran repart dans la profondeur).
 */
export type StagePhase = 'staged' | 'arriving' | 'settled' | 'leaving';

export const STAGE_ARRIVE_MS = 980;
export const STAGE_LEAVE_MS = 520;
const STAGE_FAILSAFE_MS = 5000;

/** Machine d’états commune des écrans globaux navigués spatialement. */
export abstract class StageEntry {
  readonly open = signal(false);
  readonly phase = signal<StagePhase>('settled');

  private timer = 0;

  /** Peint l’écran en coulisse ; `arrive()` lance le vol. */
  reveal(): void {
    this.clearTimer();
    this.phase.set(this.prefersReducedMotion() ? 'settled' : 'staged');
    this.open.set(true);
    if (this.phase() === 'staged') {
      this.timer = window.setTimeout(() => this.arrive(), STAGE_FAILSAFE_MS);
    }
  }

  arrive(): void {
    if (!this.open() || this.phase() !== 'staged') return;
    this.clearTimer();
    this.phase.set('arriving');
    this.timer = window.setTimeout(() => this.phase.set('settled'), STAGE_ARRIVE_MS);
  }

  openNow(): void {
    this.clearTimer();
    this.phase.set('settled');
    this.open.set(true);
  }

  close(): void {
    if (!this.open()) return;
    this.clearTimer();
    if (this.prefersReducedMotion() || this.phase() === 'staged') {
      this.finishClose();
      return;
    }
    this.phase.set('leaving');
    this.timer = window.setTimeout(() => this.finishClose(), STAGE_LEAVE_MS);
  }

  private finishClose(): void {
    this.clearTimer();
    this.open.set(false);
    this.phase.set('settled');
  }

  private clearTimer(): void {
    if (this.timer) window.clearTimeout(this.timer);
    this.timer = 0;
  }

  private prefersReducedMotion(): boolean {
    return (
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    );
  }
}
