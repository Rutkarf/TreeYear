import { Injectable, signal } from '@angular/core';
import { STAGE_ARRIVE_MS, STAGE_LEAVE_MS, StageEntry, StagePhase } from '../core/services/stage-entry';

export type OvniPhase = StagePhase;
export const OVNI_ARRIVE_MS = STAGE_ARRIVE_MS;
export const OVNI_LEAVE_MS = STAGE_LEAVE_MS;

/** Le tiroir chimère s’ouvre après la préface ToDoList, en navigation spatiale. */
@Injectable({ providedIn: 'root' })
export class OvniEntryService extends StageEntry {
  /**
   * Entrée verrouillée : panneau net et navigable dans la scène d’init,
   * seul « Enter » attend la fin de la séquence.
   * Tombe à false dès qu’une session SaaS est ouverte ou que la préface continue.
   */
  readonly smoked = signal(true);

  showSmoked(): void {
    this.smoked.set(true);
    if (!this.open()) this.openNow();
  }

  unlock(): void {
    this.smoked.set(false);
    if (!this.open()) this.openNow();
  }
}
