import { ChangeDetectionStrategy, Component } from '@angular/core';

/**
 * Indicateur « grabber » repris du mini-bar-slide-indicator DartChainz :
 * chevrons haut/bas + pastille centrale, animation « breathe »,
 * `pointer-events: none` (simple affordance visuelle de glissement pour
 * la barre dynamique repliée — le bouton Replier/Déplier reste l'action).
 */
@Component({
  selector: 'app-mini-bar-slide-indicator',
  template: `
    <span
      class="mini-bar-grabber"
      role="img"
      aria-label="Glisser pour déplier ou replier"
    >
      <span class="mini-bar-grabber__chevron mini-bar-grabber__chevron--up" aria-hidden="true"></span>
      <span class="mini-bar-grabber__handle" aria-hidden="true"></span>
      <span class="mini-bar-grabber__chevron mini-bar-grabber__chevron--down" aria-hidden="true"></span>
    </span>
  `,
  styleUrl: './mini-bar-slide-indicator.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MiniBarSlideIndicatorComponent {}
