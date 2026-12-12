import { Injectable, signal } from '@angular/core';

/** Ancienne clé — purgée au boot pour ne plus bloquer un rechargement. */
const LEGACY_STORAGE_KEY = 'r4v3chain.age.ok.v1';

/** Âge minimum : 21 ans et 3 mois. */
export const MIN_AGE_YEARS = 21;
export const MIN_AGE_MONTHS = 3;

/**
 * Appel @R4V3army — composant complet R4V3chain + R4V3chainReview.
 * TreeYear : chaque chargement rejoue la séance (Chain), sans effacer
 * la session déjà ouverte (Review).
 */
export const AGE_CALL_SCENE_ENABLED = true;

@Injectable({ providedIn: 'root' })
export class AgeGateService {
  readonly passed = signal(false);
  readonly active = signal(false);

  constructor() {
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.removeItem(LEGACY_STORAGE_KEY);
      } catch {
        /* ignore */
      }
    }
    if (!this.shouldAsk()) {
      this.passed.set(true);
      return;
    }
    this.begin();
  }

  shouldAsk(): boolean {
    if (!AGE_CALL_SCENE_ENABLED) return false;
    if (typeof window === 'undefined') return false;
    return !this.passed();
  }

  begin(): void {
    if (this.active()) {
      document.documentElement.classList.add('age-gate-active');
      document.body.style.overflow = 'hidden';
      return;
    }
    this.active.set(true);
    document.documentElement.classList.add('age-gate-active');
    document.body.style.overflow = 'hidden';
  }

  markPassed(): void {
    this.passed.set(true);
    this.active.set(false);
  }

  end(): void {
    this.active.set(false);
    document.documentElement.classList.remove('age-gate-active');
    if (!document.documentElement.classList.contains('intro-active')) {
      document.body.style.overflow = '';
    }
  }

  /** Naissance + 21 ans + 3 mois ≤ aujourd’hui. */
  isOldEnough(birthIso: string, now = new Date()): boolean {
    if (!birthIso) return false;
    const birth = new Date(`${birthIso}T12:00:00`);
    if (Number.isNaN(birth.getTime())) return false;
    const unlock = new Date(birth.getTime());
    unlock.setFullYear(unlock.getFullYear() + MIN_AGE_YEARS);
    unlock.setMonth(unlock.getMonth() + MIN_AGE_MONTHS);
    return unlock.getTime() <= now.getTime();
  }
}
