import { Injectable, signal } from '@angular/core';
import { StageEntry } from '../core/services/stage-entry';

/** Préface ToDoList : première destination après le jeton d’appel @R4V3army. */
@Injectable({ providedIn: 'root' })
export class PrefaceEntryService extends StageEntry {
  /** Une fois quittée, la préface reste la cover visible sous le fond semi-opaque. */
  readonly cover = signal(false);
  /** Plan des offres à droite du jeton, dans la scène d’initialisation. */
  readonly beside = signal(false);

  /** Plan SaaS lisible à droite du jeton @R4V3army, sans modal plein écran. */
  showBeside(): void {
    this.cover.set(false);
    this.beside.set(true);
    this.phase.set('settled');
    this.open.set(true);
  }

  parkAsCover(): void {
    this.beside.set(false);
    this.cover.set(true);
    this.phase.set('settled');
    this.open.set(true);
  }
}
