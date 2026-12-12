import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  EventEmitter,
  Input,
  NgZone,
  OnDestroy,
  Output,
  ViewChild,
  inject,
} from '@angular/core';
import {
  isJoystickPointerStart,
  JoystickEmitCoalescer,
  latestPointerSample,
} from './virtual-joystick.pointer';

export interface JoystickVector {
  x: number;
  y: number;
}

/**
 * Virtual joystick — R4V3chain metaverseBB port, TreeYear Baltique/Or skin.
 * DOM updates outside NgZone (no CD per move). Touch + mouse via Pointer Events.
 */
@Component({
  selector: 'app-virtual-joystick',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div #zone class="vj-zone" [attr.aria-label]="ariaLabel" role="application">
      <div
        class="vj-base"
        [class.vj-base-walk-run]="walkRunRings"
        [class.vj-base-boost]="walkRunRings && boostActive"
      >
        @if (walkRunRings) {
          <div
            class="vj-ring vj-ring-run"
            [class.vj-ring-run--boost]="boostActive"
            aria-hidden="true"
          ></div>
          <div class="vj-ring vj-ring-walk" aria-hidden="true"></div>
        }
      </div>
      <div #knob class="vj-knob" [class.vj-knob--boost]="boostActive"></div>
    </div>
  `,
  styles: [
    `
      :host {
        display: block;
        width: var(--vj-size, 120px);
        height: var(--vj-size, 120px);
        pointer-events: auto;
        touch-action: none;
        user-select: none;
        -webkit-user-select: none;
        -webkit-touch-callout: none;
        -webkit-tap-highlight-color: transparent;
        overscroll-behavior: none;
      }
      .vj-zone {
        position: relative;
        width: 100%;
        height: 100%;
        border-radius: 50%;
        overflow: hidden;
        cursor: grab;
      }
      .vj-zone:active {
        cursor: grabbing;
      }
      .vj-base {
        position: absolute;
        inset: var(--vj-face-inset, 0px);
        border-radius: 50%;
        background: radial-gradient(
          circle at 35% 30%,
          rgba(217, 179, 64, 0.28),
          rgba(10, 18, 32, 0.78) 55%,
          rgba(10, 18, 32, 0.88)
        );
        border: 1px solid rgba(75, 163, 227, 0.45);
        box-shadow: inset 0 0 10px rgba(10, 18, 32, 0.2);
      }
      .vj-ring {
        position: absolute;
        border-radius: 50%;
        pointer-events: none;
        box-sizing: border-box;
      }
      .vj-ring-walk {
        inset: 19%;
        border: 1px solid rgba(75, 163, 227, 0.85);
        box-shadow: 0 0 4px rgba(75, 163, 227, 0.35);
      }
      .vj-ring-run {
        inset: 4%;
        border: 1px dashed rgba(217, 179, 64, 0.55);
        transition:
          border-color 0.12s ease,
          box-shadow 0.12s ease,
          opacity 0.12s ease;
      }
      /* R4V3chain boost: outer dashed ring lights up past walkRing */
      .vj-ring-run--boost {
        border-color: rgba(255, 96, 64, 0.95);
        border-style: solid;
        box-shadow:
          0 0 8px rgba(255, 96, 64, 0.65),
          0 0 16px rgba(217, 179, 64, 0.45);
        animation: vj-boost-pulse 0.55s ease-in-out infinite;
      }
      .vj-base-boost {
        border-color: rgba(255, 120, 72, 0.75);
        box-shadow:
          inset 0 0 12px rgba(255, 96, 64, 0.22),
          0 0 10px rgba(217, 179, 64, 0.35);
      }
      .vj-knob {
        position: absolute;
        left: 50%;
        top: 50%;
        width: var(--vj-knob-size, 36%);
        height: var(--vj-knob-size, 36%);
        margin-left: calc(var(--vj-knob-size, 36%) / -2);
        margin-top: calc(var(--vj-knob-size, 36%) / -2);
        border-radius: 50%;
        background: radial-gradient(
          circle at 30% 25%,
          rgba(255, 224, 138, 0.95),
          rgba(26, 89, 140, 0.75) 70%
        );
        border: 1px solid rgba(217, 179, 64, 0.45);
        box-shadow: 0 1px 4px rgba(10, 18, 32, 0.35);
        will-change: transform;
        transform: translate(0px, 0px);
      }
      .vj-knob--boost {
        background: radial-gradient(
          circle at 30% 25%,
          rgba(255, 236, 180, 1),
          rgba(255, 96, 64, 0.85) 72%
        );
        border-color: rgba(255, 140, 80, 0.9);
        box-shadow:
          0 0 10px rgba(255, 96, 64, 0.55),
          0 1px 4px rgba(10, 18, 32, 0.35);
      }
      @keyframes vj-boost-pulse {
        0%,
        100% {
          opacity: 1;
          transform: scale(1);
        }
        50% {
          opacity: 0.78;
          transform: scale(1.04);
        }
      }
    `,
  ],
})
export class VirtualJoystickComponent implements AfterViewInit, OnDestroy {
  @ViewChild('zone', { static: true }) zoneRef!: ElementRef<HTMLElement>;
  @ViewChild('knob', { static: true }) knobRef!: ElementRef<HTMLElement>;
  @Input() ariaLabel = 'Joystick';
  /** R4V3chain MOVE: inner walk ring + outer run/boost ring. */
  @Input() walkRunRings = false;
  /** True while stick magnitude ≥ walkRing (boost gait active). */
  @Input() boostActive = false;
  @Output() readonly vectorChange = new EventEmitter<JoystickVector>();

  private readonly zone = inject(NgZone);
  private readonly host = inject(ElementRef<HTMLElement>);

  private activePointer: number | null = null;
  private radius = 48;
  private originX = 0;
  private originY = 0;
  private guardsBound = false;
  private readonly coalescer = new JoystickEmitCoalescer((x, y) =>
    this.vectorChange.emit({ x, y }),
  );
  private readonly onDown = (e: PointerEvent): void => this.onPointerDown(e);
  private readonly onMove = (e: PointerEvent): void => this.onPointerMove(e);
  private readonly onUp = (e: PointerEvent): void => this.onPointerUp(e);
  private readonly onLostCapture = (e: Event): void => this.onLostPointerCapture(e);
  private readonly onWindowBlur = (): void => this.resetToNeutral();
  private readonly onContextMenu = (e: Event): void => {
    e.preventDefault();
  };
  private readonly onLayout = (): void => {
    this.measure();
    this.cacheOrigin();
  };
  private readonly onVisibilityChange = (): void => {
    if (typeof document !== 'undefined' && document.hidden) {
      this.resetToNeutral();
    }
  };

  ngAfterViewInit(): void {
    this.measure();
    this.cacheOrigin();
    this.bindGuards();
  }

  ngOnDestroy(): void {
    this.unbindGuards();
    this.resetToNeutral();
    this.coalescer.dispose();
  }

  /**
   * Drive knob visuals from keyboard / star-key joystick mode (no emit —
   * consumer already merges key vectors into move/view).
   */
  setKnobVisual(x: number, y: number): void {
    this.measure();
    const max = this.radius || 48;
    const cx = Math.max(-1, Math.min(1, x));
    const cy = Math.max(-1, Math.min(1, y));
    this.setKnob(cx * max, -cy * max);
  }

  private onPointerDown(event: PointerEvent): void {
    if (!isJoystickPointerStart(event, this.activePointer)) return;
    event.preventDefault();
    this.measure();
    this.cacheOrigin();
    this.activePointer = event.pointerId;
    this.zoneRef.nativeElement.setPointerCapture?.(event.pointerId);
    this.zone.runOutsideAngular(() => {
      window.addEventListener('pointermove', this.onMove, { passive: false });
      window.addEventListener('pointerup', this.onUp);
      window.addEventListener('pointercancel', this.onUp);
    });
    this.updateFromEvent(event, true);
  }

  private onPointerMove(event: PointerEvent): void {
    if (event.pointerId !== this.activePointer) return;
    event.preventDefault();
    this.updateFromEvent(latestPointerSample(event), false);
  }

  private onPointerUp(event: PointerEvent): void {
    if (event.pointerId !== this.activePointer) return;
    this.resetToNeutral();
  }

  private onLostPointerCapture(event: Event): void {
    if (!(event instanceof PointerEvent)) return;
    if (event.pointerId !== this.activePointer) return;
    this.resetToNeutral();
  }

  private resetToNeutral(): void {
    const pointerId = this.activePointer;
    this.activePointer = null;
    this.unbindWindow();
    if (pointerId !== null) {
      const el = this.zoneRef?.nativeElement;
      if (el?.hasPointerCapture?.(pointerId)) {
        try {
          el.releasePointerCapture(pointerId);
        } catch {
          /* already released */
        }
      }
    }
    this.setKnob(0, 0);
    this.coalescer.now(0, 0);
  }

  private updateFromEvent(event: PointerEvent, immediate: boolean): void {
    let dx = event.clientX - this.originX;
    let dy = event.clientY - this.originY;
    const len = Math.hypot(dx, dy) || 1;
    const max = this.radius;
    if (len > max) {
      dx = (dx / len) * max;
      dy = (dy / len) * max;
    }
    this.setKnob(dx, dy);
    const x = dx / max;
    const y = -dy / max;
    if (immediate) this.coalescer.now(x, y);
    else this.coalescer.later(x, y);
  }

  private setKnob(dx: number, dy: number): void {
    const knob = this.knobRef?.nativeElement;
    if (!knob) return;
    knob.style.transform = `translate(${dx}px, ${dy}px)`;
  }

  private measure(): void {
    const el = this.zoneRef.nativeElement;
    const size = el.clientWidth;
    const styles = getComputedStyle(this.host.nativeElement);
    const inset = Number.parseFloat(styles.getPropertyValue('--vj-face-inset')) || 0;
    const knobRaw = styles.getPropertyValue('--vj-knob-size').trim();
    const knobRatio = knobRaw.endsWith('%')
      ? Number.parseFloat(knobRaw) / 100
      : Number.parseFloat(knobRaw) / Math.max(1, size);
    const faceRadius = Math.max(8, size * 0.5 - inset);
    const knobRadius = (Number.isFinite(knobRatio) ? knobRatio : 0.36) * size * 0.5;
    this.radius = Math.max(6, faceRadius - knobRadius - 1);
  }

  private cacheOrigin(): void {
    const rect = this.zoneRef.nativeElement.getBoundingClientRect();
    this.originX = rect.left + rect.width / 2;
    this.originY = rect.top + rect.height / 2;
  }

  private bindGuards(): void {
    if (this.guardsBound || typeof window === 'undefined') return;
    this.guardsBound = true;
    const zoneEl = this.zoneRef.nativeElement;
    this.zone.runOutsideAngular(() => {
      zoneEl.addEventListener('pointerdown', this.onDown, { passive: false });
      zoneEl.addEventListener('lostpointercapture', this.onLostCapture);
      zoneEl.addEventListener('contextmenu', this.onContextMenu);
      window.addEventListener('blur', this.onWindowBlur);
      window.addEventListener('pagehide', this.onWindowBlur);
      window.addEventListener('resize', this.onLayout);
      window.addEventListener('orientationchange', this.onLayout);
      window.visualViewport?.addEventListener('resize', this.onLayout);
      document.addEventListener('visibilitychange', this.onVisibilityChange);
    });
  }

  private unbindGuards(): void {
    if (!this.guardsBound) return;
    this.guardsBound = false;
    this.zoneRef?.nativeElement?.removeEventListener('pointerdown', this.onDown);
    this.zoneRef?.nativeElement?.removeEventListener('lostpointercapture', this.onLostCapture);
    this.zoneRef?.nativeElement?.removeEventListener('contextmenu', this.onContextMenu);
    window.removeEventListener('blur', this.onWindowBlur);
    window.removeEventListener('pagehide', this.onWindowBlur);
    window.removeEventListener('resize', this.onLayout);
    window.removeEventListener('orientationchange', this.onLayout);
    window.visualViewport?.removeEventListener('resize', this.onLayout);
    document.removeEventListener('visibilitychange', this.onVisibilityChange);
  }

  private unbindWindow(): void {
    window.removeEventListener('pointermove', this.onMove);
    window.removeEventListener('pointerup', this.onUp);
    window.removeEventListener('pointercancel', this.onUp);
  }
}
