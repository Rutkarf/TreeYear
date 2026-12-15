import { Directive, ElementRef, Input, OnDestroy, OnInit, inject } from '@angular/core';

type DragTiltState = { x?: number; y?: number; yaw?: number; pitch?: number; bias50?: boolean };

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** Inclinaison yaw maximale : 75° (panneau jamais ferme a plat a 90°). */
const MAX_TILT_YAW = 75;

/**
 * Drag & drop au clic-glisser + inclinaison à la souris pour panneaux.
 *
 * - Glisser un descendant `[data-drag-handle]` : déplace le panneau
 *   (propriété CSS `translate`, indépendante du `transform` incliné).
 * - Glisser un descendant `[data-tilt-handle]` : règle l'inclinaison
 *   souris (droite = yaw+, bas = pitch+), variables CSS sur l'hôte.
 * - Poignées focusables : flèches clavier (Shift = pas large).
 * - Double-clic sur une poignée : réinitialise position + inclinaison.
 * - Bouton [data-reset-view] : bascule entre deux états à chaque clic —
 *   (1) position initiale : à ras du bord du navigateur, même angle et
 *   même taille que le panneau en miroir (inclinaison par défaut du
 *   thème, charnière au bord, aucun translate) ;
 *   (2) en biais à 50° (yaw ±50°, pitch d'origine, charnière au bord).
 * - État persisté en localStorage (`ty-dragtilt:<id>`).
 */
@Directive({ selector: '[appDragTilt]', standalone: true })
export class DragTiltDirective implements OnInit, OnDestroy {
  @Input('appDragTilt') dragId = 'panel';
  @Input() tiltYawVar = '--ty-beside-yaw';
  @Input() tiltPitchVar = '--ty-beside-pitch';
  @Input() tiltDefaultYaw: number | string = 12;
  @Input() tiltDefaultPitch: number | string = 3;

  private readonly el = inject(ElementRef<HTMLElement>).nativeElement;
  private state: DragTiltState = {};
  private mode: 'move' | 'tilt' | null = null;
  private active = false;
  private pointerId: number | null = null;
  private startX = 0;
  private startY = 0;
  private baseX = 0;
  private baseY = 0;
  private baseYaw = 0;
  private captureEl: HTMLElement | null = null;
  private basePitch = 0;

  ngOnInit(): void {
    this.restore();
  }

  ngOnDestroy(): void {
    this.endPointer();
    this.el.removeEventListener('pointerdown', this.onPointerDown);
    this.el.removeEventListener('click', this.onResetClick);
    this.el.removeEventListener('dblclick', this.onDblClick);
    this.el.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('ty-home-reset-view', this.onHomeResetView);
  }

  private get storageKey(): string {
    return `ty-dragtilt:${this.dragId}`;
  }

  private restore(): void {
    try {
      const raw = localStorage.getItem(this.storageKey);
      if (!raw) return;
      const saved = JSON.parse(raw) as DragTiltState & { flat?: boolean };
      // Ancien état plat (version précédente du bouton) : purgé pour
      // repartir sur la position initiale en miroir de l'autre panneau.
      if (saved.flat) {
        localStorage.removeItem(this.storageKey);
        return;
      }
      if (typeof saved.x === 'number') this.state.x = saved.x;
      if (typeof saved.y === 'number') this.state.y = saved.y;
      if (typeof saved.yaw === 'number') this.state.yaw = clamp(saved.yaw, -MAX_TILT_YAW, MAX_TILT_YAW);
      if (typeof saved.pitch === 'number') this.state.pitch = clamp(saved.pitch, -60, 60);
      if (typeof saved.bias50 === 'boolean') this.state.bias50 = saved.bias50;
      this.apply();
    } catch {
      /* stockage indisponible */
    }
  }

  private apply(): void {
    if (this.state.x != null || this.state.y != null) {
      this.el.style.setProperty('translate', `${this.state.x ?? 0}px ${this.state.y ?? 0}px`);
    }
    if (this.state.yaw != null) {
      this.el.style.setProperty(this.tiltYawVar, `${this.state.yaw}deg`);
      this.el.style.setProperty('--drag-yaw', `${this.state.yaw}deg`);
    }
    if (this.state.pitch != null) {
      this.el.style.setProperty(this.tiltPitchVar, `${this.state.pitch}deg`);
      this.el.style.setProperty('--drag-pitch', `${this.state.pitch}deg`);
    }
    if (this.state.yaw != null || this.state.pitch != null) {
      const label = this.state.bias50
        ? 'Biais 50° — Reset view = position initiale (à ras du bord, comme l’autre panneau) · drag · arrows · double-click = reset'
        : `Tilt ${this.state.yaw ?? 0}° / ${this.state.pitch ?? 0}° — drag · arrows · double-click = reset`;
      this.el.querySelectorAll('[data-tilt-handle]').forEach((h: Element) => h.setAttribute('title', label));
    }
  }

  private persist(): void {
    try {
      localStorage.setItem(this.storageKey, JSON.stringify(this.state));
    } catch {
      /* ignore */
    }
  }

  /** Borne le déplacement : toujours ≥120px du panneau visibles dans le viewport. */
  private clampMove(nx: number, ny: number): { x: number; y: number } {
    const rect = this.el.getBoundingClientRect();
    const curX = this.state.x ?? 0;
    const curY = this.state.y ?? 0;
    let x = nx;
    let y = ny;
    const keep = 120;
    const newLeft = rect.left + (x - curX);
    const newTop = rect.top + (y - curY);
    if (newLeft > window.innerWidth - keep) x -= newLeft - (window.innerWidth - keep);
    if (newLeft < -(rect.width - keep)) x -= newLeft + (rect.width - keep);
    if (newTop > window.innerHeight - keep) y -= newTop - (window.innerHeight - keep);
    if (newTop < -(rect.height - keep)) y -= newTop + (rect.height - keep);
    return { x: Math.round(x), y: Math.round(y) };
  }

  private resetAll(): void {
    this.state = {};
    this.el.style.removeProperty('translate');
    this.el.style.removeProperty(this.tiltYawVar);
    this.el.style.removeProperty(this.tiltPitchVar);
    this.el.style.removeProperty('--drag-yaw');
    this.el.style.removeProperty('--drag-pitch');
    try {
      localStorage.removeItem(this.storageKey);
    } catch {
      /* ignore */
    }
  }

  private readonly onPointerDown = (ev: PointerEvent): void => {
    if (ev.button !== 0) return;
    const target = ev.target as HTMLElement | null;
    if (!target || !this.el.contains(target)) return;
    const tiltHandle = target.closest('[data-tilt-handle]');
    const dragHandle = target.closest('[data-drag-handle]');
    if (!tiltHandle && !dragHandle) return;
    // Les autres boutons de la poignée (ex. CTA) restent cliquables — sauf un
    // bouton qui EST la poignée de drag ([data-drag-handle] sur le bouton).
    const interactive = target.closest('button, a, input, select, textarea, label');
    if (!tiltHandle && interactive && interactive !== dragHandle) return;

    this.mode = tiltHandle ? 'tilt' : 'move';
    this.active = false;
    this.pointerId = ev.pointerId;
    this.startX = ev.clientX;
    this.startY = ev.clientY;
    this.baseX = this.state.x ?? 0;
    this.baseY = this.state.y ?? 0;
    this.baseYaw = this.state.yaw ?? (Number(this.tiltDefaultYaw) || 0);
    this.basePitch = this.state.pitch ?? (Number(this.tiltDefaultPitch) || 0);
    // Capture sur la poignée (pas l'hôte) : click/dblclick restent sur la poignée.
    const handleEl = (tiltHandle || dragHandle) as HTMLElement;
    this.captureEl = handleEl;
    try {
      handleEl.setPointerCapture?.(ev.pointerId);
    } catch {
      /* ignore */
    }
    window.addEventListener('pointermove', this.onMove, { passive: false });
    window.addEventListener('pointerup', this.onUp);
    window.addEventListener('pointercancel', this.onUp);
  };

  private readonly onMove = (ev: PointerEvent): void => {
    if (!this.mode || ev.pointerId !== this.pointerId) return;
    const dx = ev.clientX - this.startX;
    const dy = ev.clientY - this.startY;
    if (!this.active && Math.hypot(dx, dy) < 6) return;
    this.active = true;
    ev.preventDefault();
    // Mouvement manuel : on quitte l'état biais 50°.
    delete this.state.bias50;
    if (this.mode === 'move') {
      const clamped = this.clampMove(this.baseX + dx, this.baseY + dy);
      this.state.x = clamped.x;
      this.state.y = clamped.y;
    } else {
      // Vrai reglage d'angle : yaw borne a +-75° max (panneau jamais ferme
      // a plat — charniere au bord navigateur toujours visible), pitch +-60°.
      let yaw = Math.round(clamp(this.baseYaw + dx * 0.22, -MAX_TILT_YAW, MAX_TILT_YAW) * 10) / 10;
      let pitch = Math.round(clamp(this.basePitch + dy * 0.12, -60, 60) * 10) / 10;
      if (Math.abs(yaw) < 1.5) yaw = 0;
      if (Math.abs(yaw) > MAX_TILT_YAW - 1.5) yaw = Math.sign(yaw) * MAX_TILT_YAW;
      if (Math.abs(pitch) < 1) pitch = 0;
      this.state.yaw = yaw;
      this.state.pitch = pitch;
    }
    this.apply();
  };

  private readonly onUp = (ev: PointerEvent): void => {
    if (ev.pointerId !== this.pointerId) return;
    const wasActive = this.active;
    this.endPointer();
    if (wasActive) this.persist();
    this.mode = null;
  };

  private endPointer(): void {
    if (this.captureEl && this.pointerId != null) {
      try {
        if (this.captureEl.hasPointerCapture?.(this.pointerId)) this.captureEl.releasePointerCapture(this.pointerId);
      } catch {
        /* ignore */
      }
      this.captureEl = null;
    }
    this.active = false;
    this.pointerId = null;
    window.removeEventListener('pointermove', this.onMove);
    window.removeEventListener('pointerup', this.onUp);
    window.removeEventListener('pointercancel', this.onUp);
  }

  /**
   * Bascule Reset view à deux états (à chaque clic, l’autre état) :
   * - position initiale : aucun état inline (resetAll) — géométrie du
   *   thème à ras du bord du navigateur, même angle et même taille
   *   que le panneau en miroir (charnière au bord) ;
   * - biais à 50° : yaw ±50° (signe du thème via la variable CSS),
   *   pitch d’origine, translate à 0 : le bord externe reste plaqué
   *   au bord du navigateur, parallèle à celui-ci.
   */
  private toggleResetView(): void {
    if (this.state.bias50) {
      this.resetAll();
    } else {
      this.state = {
        x: 0,
        y: 0,
        yaw: 50,
        pitch: Number(this.tiltDefaultPitch) || 0,
        bias50: true,
      };
      this.apply();
      this.persist();
    }
  }

  /** Reset global « Accueil spatial » : toujours la position initiale
   *  (contrairement au bouton par panneau qui bascule biais 50°). */
  private readonly onHomeResetView = (): void => this.resetAll();

  /** Bouton visible [data-reset-view] : bascule initiale <-> biais 50°. */
  private readonly onResetClick = (ev: MouseEvent): void => {
    const target = ev.target as HTMLElement | null;
    if (target?.closest('[data-reset-view]')) this.toggleResetView();
  };

  private readonly onDblClick = (ev: MouseEvent): void => {
    const target = ev.target as HTMLElement | null;
    if (target?.closest('[data-tilt-handle], [data-drag-handle]')) this.resetAll();
  };

  private readonly onKeyDown = (ev: KeyboardEvent): void => {
    const target = ev.target as HTMLElement | null;
    if (!target) return;
    const step = ev.shiftKey ? 8 : 2;
    if (target.closest('[data-tilt-handle]')) {
      const yaw = this.state.yaw ?? (Number(this.tiltDefaultYaw) || 0);
      const pitch = this.state.pitch ?? (Number(this.tiltDefaultPitch) || 0);
      if (ev.key === 'ArrowRight') this.state.yaw = clamp(yaw + step, -MAX_TILT_YAW, MAX_TILT_YAW);
      else if (ev.key === 'ArrowLeft') this.state.yaw = clamp(yaw - step, -MAX_TILT_YAW, MAX_TILT_YAW);
      else if (ev.key === 'ArrowDown') this.state.pitch = clamp(pitch + step / 2, -60, 60);
      else if (ev.key === 'ArrowUp') this.state.pitch = clamp(pitch - step / 2, -60, 60);
      else return;
    } else if (target.closest('[data-drag-handle]')) {
      const move = step * 4;
      let nx = this.state.x ?? 0;
      let ny = this.state.y ?? 0;
      if (ev.key === 'ArrowRight') nx += move;
      else if (ev.key === 'ArrowLeft') nx -= move;
      else if (ev.key === 'ArrowDown') ny += move;
      else if (ev.key === 'ArrowUp') ny -= move;
      else return;
      const clamped = this.clampMove(nx, ny);
      this.state.x = clamped.x;
      this.state.y = clamped.y;
    } else {
      return;
    }
    ev.preventDefault();
    // Touche consommée pour déplacer/incliner : ne pas la laisser fuiter
    // vers les handlers globaux (ex. carrousel OVNI sur les flèches).
    ev.stopPropagation();
    delete this.state.bias50;
    this.apply();
    this.persist();
  };

  // Enregistrement via écouteurs natifs dans le constructeur (host listeners
  // déclaratifs indisponibles pour les directives sans template).
  constructor() {
    this.el.addEventListener('pointerdown', this.onPointerDown);
    this.el.addEventListener('click', this.onResetClick);
    this.el.addEventListener('dblclick', this.onDblClick);
    this.el.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('ty-home-reset-view', this.onHomeResetView);
  }
}
