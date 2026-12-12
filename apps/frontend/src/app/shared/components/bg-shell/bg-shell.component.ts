import { ChangeDetectionStrategy, Component, Input } from '@angular/core';

/**
 * Independent UI shell on the Baltic rear backdrop (never on the 3D floor,
 * never inside the arena ellipse). Slot places the shell in the ring.
 */
export type BgShellSlot =
  | 'nw'
  | 'ne'
  | 'sw'
  | 'se'
  | 'north'
  | 'south'
  | 'west'
  | 'east'
  | 'dock'
  | 'flow';

@Component({
  selector: 'app-bg-shell',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.Default,
  template: `
    <section class="ty-bg-shell" [attr.aria-label]="label || title || null" [attr.data-slot]="slot">
      @if (title) {
        <header class="ty-bg-shell__chrome">
          <span class="ty-bg-shell__dots" aria-hidden="true">
            <i class="r"></i><i class="y"></i><i class="g"></i>
          </span>
          <h2 class="ty-bg-shell__title">{{ title }}</h2>
          @if (chip) {
            <span class="ty-bg-shell__chip">{{ chip }}</span>
          }
        </header>
      }
      <div class="ty-bg-shell__body">
        <ng-content />
      </div>
    </section>
  `,
  styles: [
    `
      /* First-view default: fill the Bootstrap col without stealing siblings */
      :host {
        display: flex;
        flex-direction: column;
        flex: 1 1 auto;
        align-self: stretch;
        min-width: 0;
        min-height: 0;
        width: 100%;
        pointer-events: auto;
      }

      /* Header / footer shells size to content — never height:100% */
      :host([data-bg-slot='north']),
      :host([data-bg-slot='dock']),
      :host([data-bg-slot='south']) {
        flex: 0 0 auto;
        height: auto;
        max-height: none;
        min-height: 0;
      }

      /* Panel shells fill their grid cell */
      :host([data-bg-slot='west']),
      :host([data-bg-slot='east']),
      :host([data-bg-slot='ne']),
      :host([data-bg-slot='nw']),
      :host([data-bg-slot='sw']),
      :host([data-bg-slot='se']),
      :host([data-bg-slot='flow']) {
        flex: 1 1 auto;
        height: 100%;
        max-height: 100%;
      }

      /* Spatial ring: size comes from global slot rules, not 100% grid fill */
      :host-context(app-root.ty-center-space) {
        flex: 0 0 auto !important;
        height: auto;
        max-height: none;
        width: auto;
      }

      .ty-bg-shell {
        position: relative;
        display: flex;
        flex-direction: column;
        flex: 1 1 auto;
        min-width: 0;
        min-height: 0;
        width: 100%;
        height: 100%;
        pointer-events: auto;
        border-radius: 0.65rem;
        border: 1px solid color-mix(in srgb, var(--ty-or, #d9b340) 28%, transparent);
        background:
          linear-gradient(
            165deg,
            color-mix(in srgb, var(--ty-baltic, #1a598c) 58%, #070b10) 0%,
            color-mix(in srgb, #070b10 86%, var(--ty-baltic, #1a598c)) 100%
          );
        box-shadow:
          0 10px 28px rgba(0, 0, 0, 0.35),
          inset 0 1px 0 rgba(255, 255, 255, 0.06);
        overflow: hidden;
        color: var(--fog-1, #e8eef5);
        transform-style: preserve-3d;
      }

      :host([data-bg-slot='north']) .ty-bg-shell,
      :host([data-bg-slot='dock']) .ty-bg-shell,
      :host([data-bg-slot='south']) .ty-bg-shell {
        height: auto;
        flex: 0 0 auto;
        overflow: visible;
      }

      .ty-bg-shell__chrome {
        display: flex;
        align-items: center;
        gap: 0.45rem;
        flex: 0 0 auto;
        padding: 0.4rem 0.65rem;
        border-bottom: 1px solid rgba(217, 179, 64, 0.22);
        background: color-mix(in srgb, var(--ty-baltic, #1a598c) 38%, rgba(7, 11, 16, 0.88));
      }
      .ty-bg-shell__dots {
        display: inline-flex;
        gap: 0.28rem;
      }
      .ty-bg-shell__dots i {
        width: 0.45rem;
        height: 0.45rem;
        border-radius: 50%;
        display: block;
      }
      .ty-bg-shell__dots .r {
        background: #e35d6a;
      }
      .ty-bg-shell__dots .y {
        background: var(--ty-or, #d9b340);
      }
      .ty-bg-shell__dots .g {
        background: #3dcf8e;
      }
      .ty-bg-shell__title {
        margin: 0;
        font-size: 0.68rem;
        font-weight: 700;
        letter-spacing: 0.08em;
        text-transform: uppercase;
        color: rgba(232, 238, 245, 0.92);
        flex: 1 1 auto;
        min-width: 0;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      .ty-bg-shell__chip {
        flex-shrink: 0;
        font-size: 0.58rem;
        letter-spacing: 0.06em;
        text-transform: uppercase;
        color: var(--ty-or, #d9b340);
        border: 1px solid rgba(217, 179, 64, 0.4);
        border-radius: 0.25rem;
        padding: 0.1rem 0.35rem;
      }

      .ty-bg-shell__body {
        flex: 1 1 auto;
        min-height: 0;
        min-width: 0;
        display: flex;
        flex-direction: column;
        overflow: auto;
        -webkit-overflow-scrolling: touch;
      }

      :host([data-bg-slot='north']) .ty-bg-shell__body,
      :host([data-bg-slot='dock']) .ty-bg-shell__body,
      :host([data-bg-slot='south']) .ty-bg-shell__body {
        flex: 0 0 auto;
        overflow: visible;
        min-height: 0;
        height: auto;
      }

      /* Projected panels fill the body in grid cells */
      .ty-bg-shell__body > :not(style) {
        flex: 1 1 auto;
        min-height: 0;
        min-width: 0;
        width: 100%;
      }

      :host([data-bg-slot='north']) .ty-bg-shell__body > :not(style),
      :host([data-bg-slot='dock']) .ty-bg-shell__body > :not(style),
      :host([data-bg-slot='south']) .ty-bg-shell__body > :not(style) {
        flex: 0 0 auto;
        height: auto;
        min-height: 0;
      }
    `,
  ],
  host: {
    '[attr.data-bg-slot]': 'slot',
    class: 'ty-bg-shell-host',
  },
})
export class BgShellComponent {
  @Input() slot: BgShellSlot = 'flow';
  @Input() title = '';
  @Input() chip = '';
  @Input() label = '';
}
