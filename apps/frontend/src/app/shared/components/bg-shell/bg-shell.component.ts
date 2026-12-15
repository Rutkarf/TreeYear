import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  ElementRef,
  HostBinding,
  HostListener,
  Input,
  NgZone,
  OnChanges,
  OnDestroy,
  OnInit,
  SimpleChanges,
  inject,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { DrawerService, type DrawerEdge } from '../../../core/services/drawer.service';
import type { DrawerId } from '../../../core/models/models';

/**
 * Independent UI shell on the Baltic rear backdrop (never on the 3D floor,
 * never inside the arena ellipse). Slot places the shell in the ring until
 * the user drag-drops it freely in spatial mode.
 *
 * Inspect: right-click (desktop) or long-press (mobile touch) opens the
 * matching drawer — native buttons stay clickable (stopPropagation).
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

type FreePos = { left: number; top: number; width: number; height: number };

const STORAGE_PREFIX = 'ty-shell-free:';
const TILT_STORAGE_PREFIX = 'ty-shell-tilt:';
const TRANSLATE_STORAGE_PREFIX = 'ty-shell-translate:';
const DRAG_THRESHOLD_PX = 8;
const LONG_PRESS_MS = 480;

const SLOT_INSPECT: Record<
  BgShellSlot,
  { id: Exclude<DrawerId, null>; edge: DrawerEdge }
> = {
  west: { id: 'task-list', edge: 'start' },
  nw: { id: 'task-list', edge: 'start' },
  ne: { id: 'auth', edge: 'end' },
  east: { id: 'challenge', edge: 'end' },
  sw: { id: 'shell', edge: 'bottom' },
  se: { id: 'slot', edge: 'bottom' },
  north: { id: 'settings', edge: 'top' },
  south: { id: 'apply', edge: 'bottom' },
  dock: { id: 'apply', edge: 'bottom' },
  flow: { id: 'export', edge: 'center' },
};

@Component({
  selector: 'app-bg-shell',
  standalone: true,
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.Default,
  template: `
    <section class="ty-bg-shell" [attr.aria-label]="label || title || null" [attr.data-slot]="slot">
      @if (title) {
        <header
          class="ty-bg-shell__chrome"
          (pointerdown)="onChromePointerDown($event)"
          (contextmenu)="onContextMenu($event)"
          (dblclick)="resetToSlot($event)"
          [attr.title]="chromeTitle"
        >
          @if (!hideGrip) {
            <span
              class="ty-bg-shell__grip"
              tabindex="0"
              role="button"
              aria-label="Déplacer ce panneau — flèches pour déplacer, Maj + flèches = déplacement rapide"
              title="Move panel — drag or arrow keys (Shift = fast)"
              (keydown)="onGripKey($event)"
            >
              <i></i><i></i><i></i>
            </span>
          }
          @if (titleLink) {
            <a
              class="ty-bg-shell__title ty-bg-shell__title-link"
              [class.ty-bg-shell__brand]="brandTitle"
              [routerLink]="titleLink"
              >{{ title }}</a
            >
          } @else {
            <h2 class="ty-bg-shell__title" [class.ty-bg-shell__brand]="brandTitle">{{ title }}</h2>
          }
          @if (chip) {
            <span class="ty-bg-shell__chip">{{ chip }}</span>
          }
          <span class="ty-bg-shell__chrome-actions">
            <ng-content select="[bgChromeActions]" />
          </span>
<button
            type="button"
            class="ty-bg-shell__tilt"
            (pointerdown)="onTiltPointerDown($event)"
            (dblclick)="resetTilt($event)"
            (keydown)="onTiltKey($event)"
            aria-label="Drag to tilt this panel · arrow keys adjust · double-click resets"
            title="Tilt: drag · arrows · double-click = reset"
          >
            <svg aria-hidden="true" focusable="false" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a9 9 0 1 1-2.64-6.36"/><path d="M21 3v6h-6"/></svg>
          </button>
          <button
            type="button"
            class="ty-bg-shell__inspect"
            (click)="inspect($event)"
            (pointerdown)="$event.stopPropagation()"
            aria-label="Inspect this component"
            title="Inspect (right-click / long-press)"
          >
            ⌕
          </button>
          @if ((spatial && free) || translateX !== 0 || translateY !== 0) {
            <button
              type="button"
              class="ty-bg-shell__reset"
              (click)="resetToSlot($event)"
              (pointerdown)="$event.stopPropagation()"
              aria-label="Snap back to the spatial slot"
              title="Snap back"
            >
              ⌖
            </button>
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

      /* Replié (barre dynamique interne) : le cadre se rétracte à la hauteur
         du contenu — sa bordure basse remonte au résumé, sans vide dessous. */
      :host(.ty-shell-collapsed) {
        height: auto !important;
        max-height: none !important;
        flex: 0 0 auto !important;
      }

      :host(.ty-shell-collapsed) .ty-bg-shell {
        height: auto;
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
            color-mix(in srgb, #16324d 48%, transparent) 0%,
            color-mix(in srgb, #070b10 40%, transparent) 100%
          );
        box-shadow:
          0 10px 28px rgba(0, 0, 0, 0.35),
          inset 0 1px 0 rgba(255, 255, 255, 0.06);
        overflow: hidden;
        color: var(--fog-1, #e8eef5);
        transform-style: preserve-3d;
        transform: rotateY(var(--ty-shell-yaw, 0deg)) rotateX(var(--ty-shell-pitch, 0deg));
      }

      :host-context(app-root.ty-center-space) .ty-bg-shell {
        transform: none;
      }

      .ty-bg-shell__tilt {
        cursor: ew-resize;
        touch-action: none;
        color: rgba(255, 224, 138, 0.95);
      }

      /* Arena monitor: chrome stays solid, the body is a window onto the live scene */
      :host([data-bg-slot='se']) .ty-bg-shell {
        background: transparent;
      }

      :host([data-bg-slot='se']) .ty-bg-shell__chrome {
        background: color-mix(in srgb, #101820 92%, var(--ty-baltic, #1a598c));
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
        background: color-mix(in srgb, #101820 58%, transparent);
        cursor: grab;
        user-select: none;
        touch-action: none;
      }

      :host-context(app-root.ty-center-space) .ty-bg-shell__chrome {
        cursor: grab;
      }

      :host-context(app-root.ty-center-space) .ty-bg-shell__chrome:active,
      :host(.is-dragging) .ty-bg-shell__chrome {
        cursor: grabbing;
      }

      .ty-bg-shell__grip {
        flex-shrink: 0;
        display: inline-flex;
        flex-direction: column;
        justify-content: center;
        gap: 0.14rem;
        width: 0.7rem;
        padding: 0.1rem 0;
        opacity: 0.85;
      }
      .ty-bg-shell__grip i {
        display: block;
        height: 0.12rem;
        border-radius: 1px;
        background: rgba(217, 179, 64, 0.75);
      }

      :host-context(app-root.ty-center-space) .ty-bg-shell__grip i {
        background: rgba(255, 224, 138, 0.95);
      }

      @media (max-width: 1399.98px) {
        .ty-bg-shell__chrome {
          padding: 0.22rem 0.45rem;
          gap: 0.3rem;
        }
      }

      /* Marque Fraktur fluidifiée : même ligne unique qu'en desktop,
         taille réduite aux largeurs phone pour laisser la place aux boutons. */
      @media (max-width: 767.98px) {
        .ty-bg-shell__brand {
          font-size: 1.05rem;
        }
      }

      /* Navbar nord resserrée (< xxl, panneau 56vw) : trop étroit pour
         marque + 7 boutons + solde + session + contrôles sur une ligne —
         la marque passait en ellipsis (« R… ») dès 1280px. Le chrome
         passe en repli propre (même ordre, même ligne desktop quand ça
         tient ≥1600px) : marque jamais tronquée, actions ensuite. */
      @media (max-width: 1599.98px) {
        :host([data-bg-slot='north']) .ty-bg-shell__chrome {
          flex-wrap: wrap;
        }

        :host([data-bg-slot='north']) .ty-bg-shell__brand {
          flex: 0 0 auto;
        }
      }

      .ty-bg-shell__title {
        margin: 0;
        font-size: 0.82rem;
        font-weight: 700;
        letter-spacing: 0.08em;
        text-transform: uppercase;
        color: rgba(232, 238, 245, 0.92);
        flex: 1 1 auto;
        min-width: 0;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
        pointer-events: none;
      }
      /* Marque Fraktur à la place du titre Roboto (haut-gauche) : un seul
         « TreeYear Resurgence », cliquable vers l'accueil quand titleLink. */
      /* Actions projetées dans le chrome (ex. boutons de la navbar sur la
         même ligne que la marque) : enrobage flex qui replie si besoin. */
      .ty-bg-shell__chrome-actions {
        display: flex;
        align-items: center;
        gap: 0.45rem;
        flex: 1 1 auto;
        min-width: 0;
        /* Ligne unique chrome + actions projetées (navbar) : pas de repli,
           les enfants se serrent (min-width:0) plutôt que de passer dessous. */
        flex-wrap: nowrap;
      }
      .ty-bg-shell__brand {
        flex: 0 1 auto;
        font-family: var(--font-fraktur, 'UnifrakturMaguntia', serif);
        font-size: 1.35rem;
        font-weight: 400;
        letter-spacing: 0.01em;
        text-transform: none;
        line-height: 1.1;
        color: var(--gold-2, #d9b340);
      }
      .ty-bg-shell__title-link {
        pointer-events: auto;
        text-decoration: none;
        cursor: pointer;
      }
      .ty-bg-shell__brand.ty-bg-shell__title-link:hover,
      .ty-bg-shell__brand.ty-bg-shell__title-link:focus-visible {
        color: #fff;
      }
      .ty-bg-shell__title-link:focus-visible {
        outline: 2px solid var(--ty-or, #d9b340);
        outline-offset: 2px;
        border-radius: 0.2rem;
      }
      .ty-bg-shell__chip {
        flex-shrink: 0;
        font-size: 0.75rem;
        letter-spacing: 0.06em;
        text-transform: uppercase;
        color: var(--ty-or, #d9b340);
        border: 1px solid rgba(217, 179, 64, 0.4);
        border-radius: 0.25rem;
        padding: 0.1rem 0.35rem;
        pointer-events: none;
      }

      .ty-bg-shell__inspect,
      .ty-bg-shell__reset,
      .ty-bg-shell__tilt {
        flex-shrink: 0;
        width: 2.75rem;
        height: 2.75rem;
        min-width: 2.75rem;
        min-height: 2.75rem;
        border-radius: 0.3rem;
        border: 1px solid rgba(75, 163, 227, 0.45);
        background: rgba(10, 18, 32, 0.55);
        color: rgba(75, 163, 227, 0.95);
        font-size: 0.78rem;
        line-height: 1;
        padding: 0;
        cursor: pointer;
        /* Native iOS/Android tap — no 300ms delay, no gesture steal */
        touch-action: manipulation;
        -webkit-tap-highlight-color: transparent;
        user-select: none;
      }
      .ty-bg-shell__inspect:hover,
      .ty-bg-shell__inspect:focus-visible,
      .ty-bg-shell__reset:hover,
      .ty-bg-shell__reset:focus-visible,
      .ty-bg-shell__tilt:hover,
      .ty-bg-shell__tilt:focus-visible {
        border-color: rgba(217, 179, 64, 0.7);
        color: rgba(255, 224, 138, 0.98);
        outline: 2px solid var(--ty-or, #d9b340);
        outline-offset: 1px;
      }
      .ty-bg-shell__inspect:active,
      .ty-bg-shell__reset:active,
      .ty-bg-shell__tilt:active {
        transform: scale(0.94);
      }

      .ty-bg-shell__body {
        flex: 1 1 auto;
        min-height: 0;
        min-width: 0;
        display: flex;
        flex-direction: column;
        overflow: hidden;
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
    '[attr.data-free]': 'free ? "true" : null',
    '[class.is-dragging]': 'dragging',
    '[class.is-free]': 'free',
    '[class.ty-shell-collapsed]': 'collapsed',
    class: 'ty-bg-shell-host',
  },
})
export class BgShellComponent implements OnInit, OnDestroy, OnChanges {
  @Input() slot: BgShellSlot = 'flow';
  @Input() title = '';
  @Input() chip = '';
  @Input() label = '';
  /** Titre cliquable (routerLink) au lieu d'un h2 inerte — ex. marque accueil. */
  @Input() titleLink: string | null = null;
  /** Titre en police Fraktur de la marque, sans uppercase Roboto. */
  @Input() brandTitle = false;
  /** Masque la poignée grip du chrome (navbar fusionnée en une ligne). */
  @Input() hideGrip = false;
  /** Panneau replié (barre dynamique du contenu) : le cadre se rétracte à la
      hauteur du contenu — bordure basse qui remonte, pas de hauteur de slot figée. */
  @Input() collapsed = false;

  free = false;
  dragging = false;
  spatial = false;

  private readonly host = inject(ElementRef<HTMLElement>);
  private readonly zone = inject(NgZone);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly drawer = inject(DrawerService);
  private pointerId: number | null = null;
  private startX = 0;
  private startY = 0;
  private grabDX = 0;
  private grabDY = 0;
  private originLeft = 0;
  private originTop = 0;
  private width = 0;
  private height = 0;
  private pendingDrag = false;
  private pendingNav = false;
  navDragging = false;
  translateX = 0;
  translateY = 0;
  private grabTX = 0;
  private grabTY = 0;
  manualYaw: number | null = null;
  manualPitch: number | null = null;
  private tilting = false;
  private tiltStartX = 0;
  private tiltStartY = 0;
  private tiltBaseYaw = 0;
  private tiltBasePitch = 0;
  private longPressTimer: ReturnType<typeof setTimeout> | null = null;
  private spaceObserver?: MutationObserver;
  private readonly onMove = (e: PointerEvent) => this.onPointerMove(e);
  private readonly onUp = (e: PointerEvent) => this.onPointerUp(e);

  get chromeTitle(): string {
    if (this.spatial) {
      return 'Drag chrome to move · tilt button = inclination · right-click / long-press = inspect · double-click = snap back';
    }
    return 'Clic droit / appui long = inspecter · ' + (this.title || 'composant');
  }

  @HostBinding('style.--ty-free-left')
  get freeLeftCss(): string | null {
    return this.free ? `${this.originLeft}px` : null;
  }

  @HostBinding('style.--ty-free-top')
  get freeTopCss(): string | null {
    return this.free ? `${this.originTop}px` : null;
  }

  @HostBinding('style.--ty-free-width')
  get freeWidthCss(): string | null {
    return this.free ? `${this.width}px` : null;
  }

  @HostBinding('style.--ty-free-height')
  get freeHeightCss(): string | null {
    return this.free ? `${this.height}px` : null;
  }

  @HostBinding('style.--ty-shell-yaw')
  get yawCss(): string | null {
    if (this.manualYaw != null) return `${this.manualYaw.toFixed(2)}deg`;
    if (!this.free || !this.spatial) return null;
    const cx = typeof window !== 'undefined' ? window.innerWidth * 0.5 : 0;
    const dx = (this.originLeft + this.width * 0.5 - cx) / Math.max(1, cx);
    return `${(-dx * 28).toFixed(2)}deg`;
  }

  @HostBinding('style.--ty-shell-pitch')
  get pitchCss(): string | null {
    if (this.manualPitch != null) return `${this.manualPitch.toFixed(2)}deg`;
    if (!this.free || !this.spatial) return null;
    const cy = typeof window !== 'undefined' ? window.innerHeight * 0.48 : 0;
    const dy = (this.originTop + this.height * 0.5 - cy) / Math.max(1, cy);
    return `${(6 + dy * 8).toFixed(2)}deg`;
  }

  @HostBinding('style.--ty-shell-depth')
  get depthCss(): string | null {
    if (!this.free || !this.spatial) return null;
    return this.dragging ? '12px' : '-8px';
  }

  ngOnInit(): void {
    this.refreshSpatial();
    this.restoreFreePos();
    this.restoreTilt();
    this.restoreTranslate();
    if (typeof MutationObserver !== 'undefined' && typeof document !== 'undefined') {
      const root = document.querySelector('app-root');
      if (root) {
        this.spaceObserver = new MutationObserver(() => {
          const was = this.spatial;
          this.refreshSpatial();
          if (!was && this.spatial) this.restoreFreePos();
          if (was && !this.spatial) this.clearInlineFree(false);
        });
        this.spaceObserver.observe(root, { attributes: true, attributeFilter: ['class'] });
      }
    }
  }

  ngOnDestroy(): void {
    this.spaceObserver?.disconnect();
    this.clearLongPress();
    this.unbindWindow();
  }

  /** Hauteur dépliée capturée au passage en replié — restaurée au dépliage
   *  même si aucun drag n'a encore persisté de taille libre (sinon la
   *  mesure repliée ~résumé devient la hauteur libre définitive). */
  private heightBeforeCollapse = 0;

  ngOnChanges(changes: SimpleChanges): void {
    const c = changes['collapsed'];
    if (!c || c.firstChange) return;
    if (c.currentValue) {
      // Capture synchrone AVANT l'application de la classe replié (layout forcé).
      this.heightBeforeCollapse = this.host.nativeElement.clientHeight || this.height;
    }
    // Dépliage après un drag mené en état replié : la taille libre mesurée
    // pendant le drag est celle du résumé — restaure la hauteur d'origine
    // persistée (ou capturée au repli), sinon le panneau déplié reste petit.
    if (!c.currentValue && this.free) {
      let restored = this.heightBeforeCollapse;
      try {
        const raw = localStorage.getItem(STORAGE_PREFIX + this.slot);
        const stored = raw ? (JSON.parse(raw) as FreePos) : null;
        if (stored && typeof stored.height === 'number') restored = stored.height;
      } catch {
        /* ignore */
      }
      if (restored > 0) this.height = restored;
      // Hauteur dépliée restaurée sous une position traînée vers le bas :
      // le bas peut sortir du viewport — remonte le panneau dans le cadre.
      this.clampToViewport();
      this.applyFreeCssVars();
    }
  }

  @HostListener('window:resize')
  onResize(): void {
    if (!this.free || !this.spatial) return;
    this.clampToViewport();
    this.applyFreeCssVars();
    this.persist();
  }

  /** Interaction avec un panneau de l'anneau (clic ou focus clavier) :
      l'anneau passe au premier plan au-dessus des panneaux beside
      O.V.N.I./ToDoList — sinon Tasks/Chat/Championship, spatialement
      sous eux, restent couverts là où ils se chevauchent. Un clic sur un
      panneau beside redescend l'anneau (App.lowerShellRing). */
  @HostListener('pointerdown')
  onRingPointerDown(): void {
    this.raiseRingAboveBesidePanels();
  }

  @HostListener('focusin')
  onRingFocusIn(): void {
    this.raiseRingAboveBesidePanels();
  }

  /** Desktop right-click → inspect drawer. */
  onContextMenu(ev: Event): void {
    const t = ev.target as HTMLElement | null;
    if (t?.closest('button, a, input, textarea, select, label')) return;
    ev.preventDefault();
    ev.stopPropagation();
    this.inspect();
  }

  /** Native-friendly inspect (button / right-click / long-press). */
  inspect(ev?: Event): void {
    ev?.preventDefault();
    ev?.stopPropagation();
    this.clearLongPress();
    const target = SLOT_INSPECT[this.slot] ?? SLOT_INSPECT.flow;
    this.zone.run(() => {
      this.drawer.show(target.id, null, target.edge);
      this.cdr.markForCheck();
    });
  }

  onChromePointerDown(ev: PointerEvent): void {
    // Right / middle click: let contextmenu handle inspect; never start drag
    if (ev.button !== 0) return;
    const t = ev.target as HTMLElement | null;
    // Keep native iOS/Android button taps working
    if (t?.closest('button, a, input, textarea, select, label')) return;

    this.pointerId = ev.pointerId;
    this.startX = ev.clientX;
    this.startY = ev.clientY;
    this.pendingDrag = false;

    // Long-press (touch + stylus) → inspect
    this.clearLongPress();
    this.longPressTimer = setTimeout(() => {
      this.longPressTimer = null;
      if (this.dragging || this.pendingDrag) return;
      this.pointerId = null;
      this.unbindWindow();
      this.inspect();
    }, LONG_PRESS_MS);

    // Spatial: prepare drag after movement threshold
    if (this.isSpatialMode()) {
      const box = this.measureBox();
      this.width = box.width;
      this.height = box.height;
      this.originLeft = box.left;
      this.originTop = box.top;
      this.grabDX = ev.clientX - box.left;
      this.grabDY = ev.clientY - box.top;
      this.pendingDrag = true;
      try {
        this.host.nativeElement.setPointerCapture?.(ev.pointerId);
      } catch {
        /* ignore */
      }
    } else {
      // Vue grille (non spatiale) : drag libre decalé via la propriete CSS translate.
      this.grabTX = this.translateX;
      this.grabTY = this.translateY;
      this.pendingNav = true;
    }

    this.zone.runOutsideAngular(() => {
      window.addEventListener('pointermove', this.onMove, { passive: false });
      window.addEventListener('pointerup', this.onUp);
      window.addEventListener('pointercancel', this.onUp);
    });
  }

  /** Clavier sur la poignée : flèches déplacent le panneau (spatial = vars libres, grille = translate). */
  onGripKey(ev: KeyboardEvent): void {
    const step = ev.shiftKey ? 24 : 8;
    let dx = 0;
    let dy = 0;
    switch (ev.key) {
      case 'ArrowLeft': dx = -step; break;
      case 'ArrowRight': dx = step; break;
      case 'ArrowUp': dy = -step; break;
      case 'ArrowDown': dy = step; break;
      default: return;
    }
    ev.preventDefault();
    // Flèche consommée pour déplacer ce panneau : pas de fuite vers les
    // handlers globaux (ex. carrousel OVNI).
    ev.stopPropagation();
    if (this.isSpatialMode()) {
      if (!this.free) {
        const box = this.measureBox();
        this.width = box.width;
        this.height = box.height;
        this.originLeft = box.left;
        this.originTop = box.top;
        this.zone.run(() => {
          this.free = true;
          this.cdr.markForCheck();
        });
      }
      this.originLeft += dx;
      this.originTop += dy;
      this.clampToViewport();
      this.applyFreeCssVars();
    } else {
      this.translateX = Math.round(this.translateX + dx);
      this.translateY = Math.round(this.translateY + dy);
      this.applyTranslate();
      this.persistTranslate();
    }
  }

  /** Reset global « Accueil spatial » : ce shell revient à sa géométrie
   *  initiale de slot (position libre, inclinaison et translate purgés). */
  @HostListener('window:ty-home-reset-view')
  onHomeResetView(): void {
    this.resetToSlot();
  }

  resetToSlot(ev?: Event): void {
    ev?.preventDefault();
    ev?.stopPropagation();
    this.clearLongPress();
    this.zone.run(() => {
      this.free = false;
      this.dragging = false;
      this.manualYaw = null;
      this.manualPitch = null;
      this.translateX = 0;
      this.translateY = 0;
      this.cdr.markForCheck();
    });
    this.clearInlineFree(true);
    try {
      localStorage.removeItem(STORAGE_PREFIX + this.slot);
      localStorage.removeItem(TILT_STORAGE_PREFIX + this.slot);
      localStorage.removeItem(TRANSLATE_STORAGE_PREFIX + this.slot);
    } catch {
      /* ignore */
    }
  }

  private onPointerMove(ev: PointerEvent): void {
    if (ev.pointerId !== this.pointerId) return;
    const dx = ev.clientX - this.startX;
    const dy = ev.clientY - this.startY;
    const dist = Math.hypot(dx, dy);

    if (this.tilting) {
      ev.preventDefault();
      const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
      let yaw = Math.round(clamp(this.tiltBaseYaw + (ev.clientX - this.tiltStartX) * 0.22, -85, 85) * 10) / 10;
      let pitch = Math.round(clamp(this.tiltBasePitch + (ev.clientY - this.tiltStartY) * 0.12, -60, 60) * 10) / 10;
      if (Math.abs(yaw) < 1.5) yaw = 0;
      if (Math.abs(pitch) < 1) pitch = 0;
      this.manualYaw = yaw;
      this.manualPitch = pitch;
      this.applyManualTilt();
      return;
    }

    if (this.pendingNav && !this.navDragging) {
      if (dist < DRAG_THRESHOLD_PX) return;
      this.clearLongPress();
      this.pendingNav = false;
      this.navDragging = true;
      this.zone.run(() => {
        this.cdr.markForCheck();
      });
    }
    if (this.navDragging) {
      ev.preventDefault();
      this.translateX = Math.round(this.grabTX + dx);
      this.translateY = Math.round(this.grabTY + dy);
      this.applyTranslate();
      return;
    }

    if (this.pendingDrag && !this.dragging) {
      if (dist < DRAG_THRESHOLD_PX) return;
      // Movement cancels long-press inspect → start spatial drag
      this.clearLongPress();
      this.pendingDrag = false;
      this.zone.run(() => {
        this.free = true;
        this.dragging = true;
        this.cdr.markForCheck();
      });
      this.applyFreeCssVars();
      this.bringToFront();
      ev.preventDefault();
      return;
    }

    if (!this.dragging) {
      if (dist >= DRAG_THRESHOLD_PX) this.clearLongPress();
      return;
    }

    ev.preventDefault();
    this.originLeft = ev.clientX - this.grabDX;
    this.originTop = ev.clientY - this.grabDY;
    this.clampToViewport();
    this.applyFreeCssVars();
  }

  private onPointerUp(ev: PointerEvent): void {
    if (ev.pointerId !== this.pointerId) return;
    const wasDragging = this.dragging;
    const wasNav = this.navDragging;
    const wasTilt = this.tilting;
    this.pointerId = null;
    this.pendingDrag = false;
    this.pendingNav = false;
    this.navDragging = false;
    this.tilting = false;
    this.clearLongPress();
    this.unbindWindow();
    const el = this.host.nativeElement;
    try {
      if (el.hasPointerCapture?.(ev.pointerId)) el.releasePointerCapture(ev.pointerId);
    } catch {
      /* ignore */
    }
    if (wasNav) this.persistTranslate();
    if (wasTilt) this.persistTilt();
    if (wasDragging) {
      this.zone.run(() => {
        this.dragging = false;
        this.cdr.markForCheck();
      });
      this.applyFreeCssVars();
      this.persist();
    }
  }

  private clearLongPress(): void {
    if (this.longPressTimer != null) {
      clearTimeout(this.longPressTimer);
      this.longPressTimer = null;
    }
  }

  private unbindWindow(): void {
    window.removeEventListener('pointermove', this.onMove);
    window.removeEventListener('pointerup', this.onUp);
    window.removeEventListener('pointercancel', this.onUp);
  }

  private isSpatialMode(): boolean {
    return !!document.querySelector('app-root.ty-center-space');
  }

  private refreshSpatial(): void {
    this.spatial = this.isSpatialMode();
  }

  private restoreFreePos(): void {
    if (!this.isSpatialMode()) return;
    try {
      const raw = localStorage.getItem(STORAGE_PREFIX + this.slot);
      if (!raw) return;
      const pos = JSON.parse(raw) as FreePos;
      if (
        typeof pos.left !== 'number' ||
        typeof pos.top !== 'number' ||
        typeof pos.width !== 'number' ||
        typeof pos.height !== 'number'
      ) {
        return;
      }
      this.originLeft = pos.left;
      this.originTop = pos.top;
      this.width = pos.width;
      this.height = pos.height;
      if (this.slot === 'north') {
        // Une ancienne position libre a pu figer la taille contractée
        // d'un drag : la topbar repart toujours de sa taille de base
        // mesurée (longue et fine), jamais de la valeur stockée.
        const box = this.measureBox();
        if (box.width > 0) {
          this.width = box.width;
          this.height = box.height;
        }
      }
      this.free = true;
      this.clampToViewport();
      this.applyFreeCssVars();
    } catch {
      /* ignore */
    }
  }

  /** Inclinaison a la souris : glisser la poignee tilt (yaw/pitch manuels, persists). */
  onTiltPointerDown(ev: PointerEvent): void {
    if (ev.button !== 0) return;
    ev.preventDefault();
    ev.stopPropagation();
    this.clearLongPress();
    this.pointerId = ev.pointerId;
    this.tilting = true;
    this.tiltStartX = ev.clientX;
    this.tiltStartY = ev.clientY;
    this.tiltBaseYaw = this.manualYaw ?? this.autoYaw();
    this.tiltBasePitch = this.manualPitch ?? this.autoPitch();
    this.manualYaw = this.tiltBaseYaw;
    this.manualPitch = this.tiltBasePitch;
    try {
      (ev.currentTarget as HTMLElement).setPointerCapture?.(ev.pointerId);
    } catch {
      /* ignore */
    }
    this.zone.runOutsideAngular(() => {
      window.addEventListener('pointermove', this.onMove, { passive: false });
      window.addEventListener('pointerup', this.onUp);
      window.addEventListener('pointercancel', this.onUp);
    });
  }

  onTiltKey(ev: KeyboardEvent): void {
    const step = ev.shiftKey ? 8 : 2;
    const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
    const yaw = this.manualYaw ?? this.autoYaw();
    const pitch = this.manualPitch ?? this.autoPitch();
    if (ev.key === 'ArrowRight') this.manualYaw = clamp(yaw + step, -85, 85);
    else if (ev.key === 'ArrowLeft') this.manualYaw = clamp(yaw - step, -85, 85);
    else if (ev.key === 'ArrowDown') this.manualPitch = clamp(pitch + step / 2, -60, 60);
    else if (ev.key === 'ArrowUp') this.manualPitch = clamp(pitch - step / 2, -60, 60);
    else return;
    ev.preventDefault();
    ev.stopPropagation();
    this.applyManualTilt();
    this.persistTilt();
    this.zone.run(() => this.cdr.markForCheck());
  }

  resetTilt(ev?: Event): void {
    ev?.preventDefault();
    ev?.stopPropagation();
    this.manualYaw = null;
    this.manualPitch = null;
    const el = this.host.nativeElement;
    el.style.removeProperty('--ty-shell-yaw');
    el.style.removeProperty('--ty-shell-pitch');
    try {
      localStorage.removeItem(TILT_STORAGE_PREFIX + this.slot);
    } catch {
      /* ignore */
    }
    this.zone.run(() => this.cdr.markForCheck());
    if (this.free) this.applyFreeCssVars();
  }

  private autoYaw(): number {
    if (!this.width) return 0;
    const cx = window.innerWidth * 0.5;
    const dx = (this.originLeft + this.width * 0.5 - cx) / Math.max(1, cx);
    return -dx * 28;
  }

  private autoPitch(): number {
    if (!this.height) return 4;
    const cy = window.innerHeight * 0.48;
    const dy = (this.originTop + this.height * 0.5 - cy) / Math.max(1, cy);
    return 6 + dy * 8;
  }

  private applyManualTilt(): void {
    if (this.manualYaw == null || this.manualPitch == null) return;
    const el = this.host.nativeElement;
    el.style.setProperty('--ty-shell-yaw', `${this.manualYaw.toFixed(2)}deg`);
    el.style.setProperty('--ty-shell-pitch', `${this.manualPitch.toFixed(2)}deg`);
    el.style.setProperty('--drag-yaw', `${this.manualYaw.toFixed(2)}deg`);
    el.style.setProperty('--drag-pitch', `${this.manualPitch.toFixed(2)}deg`);
    const btn = el.querySelector('.ty-bg-shell__tilt');
    btn?.setAttribute(
      'title',
      `Tilt ${this.manualYaw.toFixed(0)}° / ${this.manualPitch.toFixed(0)}° — drag · arrows · double-click = reset`
    );
  }

  private persistTilt(): void {
    if (this.manualYaw == null || this.manualPitch == null) return;
    try {
      localStorage.setItem(
        TILT_STORAGE_PREFIX + this.slot,
        JSON.stringify({ yaw: this.manualYaw, pitch: this.manualPitch })
      );
    } catch {
      /* ignore */
    }
  }

  private restoreTilt(): void {
    try {
      const raw = localStorage.getItem(TILT_STORAGE_PREFIX + this.slot);
      if (!raw) return;
      const saved = JSON.parse(raw) as { yaw?: number; pitch?: number };
      if (typeof saved.yaw === 'number') this.manualYaw = saved.yaw;
      if (typeof saved.pitch === 'number') this.manualPitch = saved.pitch;
      if (this.manualYaw != null) this.applyManualTilt();
    } catch {
      /* ignore */
    }
  }

  private applyTranslate(): void {
    this.host.nativeElement.style.setProperty('translate', `${this.translateX}px ${this.translateY}px`);
  }

  private persistTranslate(): void {
    try {
      localStorage.setItem(
        TRANSLATE_STORAGE_PREFIX + this.slot,
        JSON.stringify({ x: this.translateX, y: this.translateY })
      );
    } catch {
      /* ignore */
    }
  }

  private restoreTranslate(): void {
    try {
      const raw = localStorage.getItem(TRANSLATE_STORAGE_PREFIX + this.slot);
      if (!raw) return;
      const saved = JSON.parse(raw) as { x?: number; y?: number };
      if (typeof saved.x === 'number') this.translateX = saved.x;
      if (typeof saved.y === 'number') this.translateY = saved.y;
      if (this.translateX || this.translateY) this.applyTranslate();
    } catch {
      /* ignore */
    }
  }

  private persist(): void {
    if (!this.free) return;
    // Replié : ne jamais persister la hauteur réduite du résumé (drag mené
    // en état replié) — elle écraserait la taille libre d'origine et le
    // panneau resterait bloqué petit au dépliage.
    let height = this.height;
    if (this.collapsed) {
      try {
        const raw = localStorage.getItem(STORAGE_PREFIX + this.slot);
        const stored = raw ? (JSON.parse(raw) as FreePos) : null;
        if (stored && typeof stored.height === 'number') height = stored.height;
        else if (this.heightBeforeCollapse > 0) height = this.heightBeforeCollapse;
      } catch {
        /* ignore */
      }
    }
    const pos: FreePos = {
      left: this.originLeft,
      top: this.originTop,
      width: this.width,
      height,
    };
    try {
      localStorage.setItem(STORAGE_PREFIX + this.slot, JSON.stringify(pos));
    } catch {
      /* ignore */
    }
  }

  /**
   * Layout size via offsetWidth (ignores rotateY AABB inflation from
   * getBoundingClientRect). Position corrected to visual top-left.
   */
  private measureBox(): { left: number; top: number; width: number; height: number } {
    const el = this.host.nativeElement;
    const rect = el.getBoundingClientRect();
    let width = el.offsetWidth || Number.parseFloat(getComputedStyle(el).width) || 0;
    let height = el.offsetHeight || Number.parseFloat(getComputedStyle(el).height) || 0;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    // Chat (sw) fait ×3 en largeur, réduit d'un tiers (46vw) : plafond relevé pour ce slot seul.
    const wideChat = this.slot === 'sw';
    // Topbar (north) : longue horizontalement et fine verticalement de base
    // (width min(72vw,70rem), hauteur auto — cf. styles.css). Ne jamais la
    // rabattre au plafond 22vw/256px des panneaux latéraux : au drag, elle
    // se contractait en rectangle vertical (contenu wrappé sur la hauteur).
    // Sa taille mesurée est conservée telle quelle (bornée au viewport).
    const isNorth = this.slot === 'north';
    const maxWidth = isNorth ? vw * 0.92 : wideChat ? vw * 0.48 : vw * 0.55;
    if (!width || width > maxWidth)
      width = isNorth
        ? Math.min(vw * 0.72, 70 * 16)
        : wideChat
          ? Math.min(vw * 0.46, 35 * 16)
          : Math.min(vw * 0.22, 16 * 16);
    if (!height || height > vh * 0.55) height = Math.min(vh * 0.28, 16 * 14);
    width = Math.max(120, width);
    height = Math.max(48, height);
    // Correct AABB inflation from CSS 3D yaw/pitch
    const left = rect.left + (rect.width - width) / 2;
    const top = rect.top + (rect.height - height) / 2;
    return { left, top, width, height };
  }

  private clampToViewport(): void {
    const pad = 8;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    // Keep a usable free size even if a bad measure slipped through
    // (chat sw : largeur ×3 réduite d'un tiers — plafond 92vw au lieu de 50vw ;
    //  topbar north : pleine largeur mesurée autorisée, bornée au viewport)
    const maxWidth = this.slot === 'north' ? vw - 2 * pad : this.slot === 'sw' ? vw * 0.92 : vw * 0.5;
    this.width = Math.min(this.width, maxWidth);
    this.height = Math.min(this.height, vh * 0.5);
    const maxL = Math.max(pad, vw - this.width - pad);
    const maxT = Math.max(pad, vh - this.height - pad);
    this.originLeft = Math.min(maxL, Math.max(pad, this.originLeft));
    this.originTop = Math.min(maxT, Math.max(pad, this.originTop));
  }

  private applyFreeCssVars(): void {
    const el = this.host.nativeElement;
    el.style.setProperty('--ty-free-left', `${this.originLeft}px`);
    el.style.setProperty('--ty-free-top', `${this.originTop}px`);
    el.style.setProperty('--ty-free-width', `${this.width}px`);
    el.style.setProperty('--ty-free-height', `${this.height}px`);
    // Spatial 3D tilt from free position (toward arena center)
    const cx = window.innerWidth * 0.5;
    const cy = window.innerHeight * 0.48;
    const dx = (this.originLeft + this.width * 0.5 - cx) / Math.max(1, cx);
    const dy = (this.originTop + this.height * 0.5 - cy) / Math.max(1, cy);
    if (this.manualYaw != null && this.manualPitch != null) {
      el.style.setProperty('--ty-shell-yaw', `${this.manualYaw.toFixed(2)}deg`);
      el.style.setProperty('--ty-shell-pitch', `${this.manualPitch.toFixed(2)}deg`);
    } else {
      el.style.setProperty('--ty-shell-yaw', `${(-dx * 28).toFixed(2)}deg`);
      el.style.setProperty('--ty-shell-pitch', `${(6 + dy * 8).toFixed(2)}deg`);
    }
    el.style.setProperty('--ty-shell-depth', this.dragging ? '12px' : '-8px');
  }

  private clearInlineFree(clearVars: boolean): void {
    const el = this.host.nativeElement;
    if (!clearVars) return;
    el.style.removeProperty('--ty-free-left');
    el.style.removeProperty('--ty-free-top');
    el.style.removeProperty('--ty-free-width');
    el.style.removeProperty('--ty-free-height');
    el.style.removeProperty('--ty-shell-yaw');
    el.style.removeProperty('--ty-shell-pitch');
    el.style.removeProperty('--ty-shell-depth');
    el.style.removeProperty('translate');
    el.style.removeProperty('z-index');
  }

  /** Lève tout l'anneau (app-shell) au-dessus des panneaux beside
      (z 70 O.V.N.I. / 30000 préface) tant qu'un beside est présent.
      L'hôte app-shell est transparent et pointer-events:none : le lever
      ne masque les beside que sur les rectangles des panneaux eux-mêmes. */
  private raiseRingAboveBesidePanels(): void {
    this.bringToFront();
    if (!document.querySelector('.ty-preface--beside, .fond--beside')) return;
    const ring = this.host.nativeElement.closest('app-shell') as HTMLElement | null;
    /* 'important' : prioritaire sur le palier tablette/mobile de
       styles.css (anneau à 10012 !important sous 1200px). */
    if (ring) ring.style.setProperty('z-index', '31000', 'important');
  }

  private bringToFront(): void {
    const el = this.host.nativeElement;
    const root = document.querySelector('app-root.ty-center-space');
    let maxZ = 20;
    if (root) {
      root.querySelectorAll('app-bg-shell').forEach((node) => {
        const z = Number.parseInt(getComputedStyle(node as HTMLElement).zIndex || '0', 10);
        if (Number.isFinite(z)) maxZ = Math.max(maxZ, z);
      });
    }
    el.style.zIndex = String(maxZ + 1);
  }
}
