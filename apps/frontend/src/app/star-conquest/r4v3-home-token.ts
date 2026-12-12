import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  ElementRef,
  OnDestroy,
  ViewChild,
  effect,
  inject,
  input,
  signal,
} from '@angular/core';
import type {
  BufferGeometry,
  Color,
  Group,
  Mesh,
  MeshPhysicalMaterial,
  PerspectiveCamera,
  Scene,
  WebGLRenderer,
} from 'three';
import { hexToThree } from '../core/constants/palette';
import { LogoStlCacheService } from '../shared/logo-stl-viewer/logo-stl-cache.service';
import {
  LOGO_HOLO,
  LOGO_HOLO_EMISSIVE_HEX,
  LOGO_HOLO_SHEEN_HEX,
  addLogoHoloLights,
  createLogoHoloMaterial,
  tickLogoHoloAppearance,
  type LogoHoloReliefUniforms,
} from '../shared/logo-stl-viewer/logo-stl-holo';
import { LOGO_TIP6_EULER, LOGO_TIP6_PITCH } from '../shared/logo-stl-viewer/logo-stl-orient';
import { R4v3TokenFxService, type TokenFxPulse } from '../core/services/r4v3-token-fx.service';
import { StarConquestJarvisService } from './star-conquest-jarvis.service';

/** Footprint / cadrage du jeton STL central (220px, caméra à 4.2). */
const AVATAR_PX = 220;
const TOKEN_CAM_Z = 4.2;
const TOKEN_MESH_SCALE = 1.45;
/** Spin mesh par frame (orbit caméra en plus, comme l’appel). */
const TOKEN_SPIN_PER_FRAME = 0.018;

type TokenControls = {
  enableDamping: boolean;
  dampingFactor: number;
  enablePan: boolean;
  enableZoom: boolean;
  autoRotate: boolean;
  rotateSpeed: number;
  minPolarAngle: number;
  maxPolarAngle: number;
  target: { set(x: number, y: number, z: number): void };
  enabled: boolean;
  update(): void;
  dispose(): void;
};

/**
 * Jeton R4V3 persistant au centre de l’accueil beside,
 * au milieu du graphe StarConquest / Jarvis (`app-particle-background`).
 *
 * Le fond galactique reste décoratif (`pointer-events: none`, aucun pan) :
 * seul ce jeton capte les pointeurs, dans le couloir central partagé
 * `--ty-beside-corridor`, centré au milieu du graphe. Il est démonté
 * dès que l’accueil beside est quitté (labo O.V.N.I. / dashboard),
 * pour ne pas cumuler les contextes WebGL.
 *
 * OrbitControls est créé sur le canvas du jeton (drag = orbite caméra) ;
 * un tap sans drag (< 6 px) bascule Jarvis, flèches ←/→ tournent le jeton.
 *
 * Chaque action des panneaux voisins (tiroir O.V.N.I. à gauche, préface
 * ToDoList à droite, carrousel 3D) passe par `R4v3TokenFxService` et rejoue
 * ici une célébration visible : spin boosté dans le sens de l'action, pop
 * d'échelle, petit hop, éclair holo et halo CSS teinté de l'accent de l'axe.
 * Le jeton répond aussi à ses propres clics/flèches (origine `token`).
 */
@Component({
  selector: 'app-r4v3-home-token',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './r4v3-home-token.html',
  styleUrl: './r4v3-home-token.css',
})
export class R4v3HomeTokenComponent implements OnDestroy {
  /** Accueil beside actif (voir App) : jeton centré visible immédiatement. */
  readonly show = input(false);

  @ViewChild('token') private tokenRef?: ElementRef<HTMLDivElement>;

  private readonly logoCache = inject(LogoStlCacheService);
  private readonly jarvis = inject(StarConquestJarvisService);
  private readonly tokenFx = inject(R4v3TokenFxService);
  private readonly cdr = inject(ChangeDetectorRef);

  protected readonly ready = signal(false);

  private disposed = false;
  private mounting = false;
  private rafId = 0;
  private renderer?: WebGLRenderer;
  private scene?: Scene;
  private camera?: PerspectiveCamera;
  private pivot?: Group;
  private mesh?: Mesh;
  private material?: MeshPhysicalMaterial;
  private relief?: LogoHoloReliefUniforms;
  private controls?: TokenControls;
  private canvas?: HTMLCanvasElement;
  private reducedMotion = false;

  private emissiveStops: Color[] = [];
  private sheenStops: Color[] = [];
  private scratchA?: Color;
  private scratchB?: Color;
  private edgeBright?: Color;
  private edgeGlow?: Color;

  private boundHost: HTMLElement | null = null;
  private tapStart: { x: number; y: number; id: number } | null = null;

  // Célébration pilotée par le relais OVNI ↔ jeton (R4v3TokenFxService).
  private lastPulseSeq = 0;
  private spinBoost = 0;
  private spinDir: 1 | -1 = 1;
  private popT = 0;
  private brightBoost = 0;
  private hopStart = 0;
  private hopMs = 550;
  private hopAmp = 0;
  private pulseTimer = 0;

  constructor() {
    effect(() => {
      if (this.show()) {
        void this.mountWhenSlotReady();
      } else {
        this.teardown();
      }
    });
    effect(() => {
      const pulse = this.tokenFx.pulse();
      if (!pulse || pulse.seq === this.lastPulseSeq) return;
      this.lastPulseSeq = pulse.seq;
      this.triggerPulse(pulse);
    });
  }

  /** Rejoue une célébration OVNI/préface/carrousel sur le jeton central. */
  private triggerPulse(pulse: TokenFxPulse): void {
    if (this.disposed || !this.show() || this.reducedMotion) return;
    this.spinDir = pulse.dir ?? 1;
    const base =
      pulse.kind === 'step'
        ? 0.1
        : pulse.kind === 'validate' || pulse.kind === 'dice' || pulse.kind === 'plan'
          ? 0.3
          : pulse.kind === 'axis' || pulse.kind === 'pick'
            ? 0.2
            : 0.16;
    this.spinBoost = Math.min(0.85, Math.max(this.spinBoost, base * (pulse.big ? 2.1 : 1)));
    this.popT = 1;
    this.brightBoost = pulse.big ? 1.4 : 0.8;
    this.hopStart = performance.now();
    this.hopMs = pulse.big ? 850 : 520;
    this.hopAmp = pulse.big ? 0.3 : 0.15;

    const slot = this.tokenRef?.nativeElement;
    if (slot) {
      if (pulse.accent !== undefined) {
        slot.style.setProperty('--r4v3-token-accent', `#${pulse.accent.toString(16).padStart(6, '0')}`);
      }
      window.clearTimeout(this.pulseTimer);
      slot.classList.remove('is-pulsed');
      // Reflow forcé : relance la keyframe même sur pulses rapprochés.
      void slot.offsetWidth;
      slot.classList.add('is-pulsed');
      this.pulseTimer = window.setTimeout(() => slot.classList.remove('is-pulsed'), pulse.big ? 850 : 620);
    }
  }

  ngOnDestroy(): void {
    this.disposed = true;
    this.teardown();
  }

  /** Le slot `@if(show())` n’existe qu’après le rendu : on attend sa présence. */
  private mountWhenSlotReady(attempt = 0): void {
    if (this.disposed || this.renderer || this.mounting || !this.show()) return;
    if (!this.tokenRef?.nativeElement) {
      if (attempt < 60) {
        requestAnimationFrame(() => this.mountWhenSlotReady(attempt + 1));
      }
      return;
    }
    void this.mount(this.tokenRef.nativeElement);
  }

  private async mount(host: HTMLElement): Promise<void> {
    if (this.mounting || this.renderer || this.disposed) return;
    this.mounting = true;
    // Pulse émis avant le montage (OVNI cliqué pendant l'intro) : gardé,
    // rejoué dès le premier frame — pas de pop fantôme au boot sans action.
    const pendingPulse = this.tokenFx.pulse();
    this.lastPulseSeq = pendingPulse?.seq ?? 0;
    this.spinBoost = 0;
    this.popT = 0;
    this.brightBoost = 0;
    this.hopStart = 0;
    try {
      this.logoCache.prefetchRuntime();
      const [THREE, geometry] = await Promise.all([import('three'), this.logoCache.load()]);
      if (this.disposed || !this.show() || !host.isConnected) {
        geometry.dispose();
        return;
      }

      const canvas = document.createElement('canvas');
      canvas.width = AVATAR_PX;
      canvas.height = AVATAR_PX;
      canvas.setAttribute('aria-hidden', 'true');
      this.bindCanvasStyles(canvas, host);
      host.replaceChildren(canvas);
      this.canvas = canvas;

      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 40);
      camera.position.set(0, 0, TOKEN_CAM_Z);
      camera.lookAt(0, 0, 0);

      const renderer = new THREE.WebGLRenderer({
        canvas,
        antialias: false,
        alpha: true,
        premultipliedAlpha: false,
        powerPreference: 'low-power',
      });
      renderer.setPixelRatio(1);
      renderer.setSize(AVATAR_PX, AVATAR_PX, false);
      renderer.setClearColor(0x000000, 0);
      renderer.toneMapping = THREE.NoToneMapping;
      renderer.outputColorSpace = THREE.SRGBColorSpace;

      const lights = addLogoHoloLights(THREE, scene, 1);
      lights.ambient.intensity = 0.55;

      const radius = Math.max(geometry.boundingSphere?.radius ?? 1, 1);
      const { material, relief } = createLogoHoloMaterial(THREE, geometry);
      const mesh = new THREE.Mesh(geometry as BufferGeometry, material);
      mesh.renderOrder = 2;
      mesh.rotation.set(LOGO_TIP6_EULER.x, LOGO_TIP6_EULER.y, LOGO_TIP6_EULER.z);
      mesh.position.set(0, 0.02, 0);
      mesh.scale.setScalar(TOKEN_MESH_SCALE / (radius * 2));

      const pivot = new THREE.Group();
      pivot.add(mesh);
      const launch = new THREE.Group();
      launch.rotation.x = LOGO_TIP6_PITCH;
      launch.add(pivot);
      scene.add(launch);

      this.emissiveStops = LOGO_HOLO_EMISSIVE_HEX.map((hex) => new THREE.Color(hexToThree(hex)));
      this.sheenStops = LOGO_HOLO_SHEEN_HEX.map((hex) => new THREE.Color(hexToThree(hex)));
      this.scratchA = new THREE.Color();
      this.scratchB = new THREE.Color();
      this.edgeBright = new THREE.Color(LOGO_HOLO.edgeBright);
      this.edgeGlow = new THREE.Color(LOGO_HOLO.edgeGlow);

      this.scene = scene;
      this.camera = camera;
      this.renderer = renderer;
      this.mesh = mesh;
      this.material = material;
      this.relief = relief;
      this.pivot = pivot;
      this.reducedMotion =
        typeof window.matchMedia === 'function' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;

      renderer.render(scene, camera);
      this.ready.set(true);
      this.cdr.detectChanges();

      this.bindJarvisTap(host);
      this.rafId = requestAnimationFrame(this.tick);
      if (pendingPulse) this.triggerPulse(pendingPulse);

      // OrbitControls après le 1er frame — même réglage que le jeton d’appel.
      void import('three/examples/jsm/controls/OrbitControls.js').then(({ OrbitControls }) => {
        if (this.disposed || !this.show() || !this.camera || this.controls) return;
        if (!canvas.isConnected) return;
        const controls = new OrbitControls(this.camera, canvas);
        controls.enableDamping = true;
        controls.dampingFactor = 0.06;
        controls.enablePan = false;
        controls.enableZoom = false;
        controls.autoRotate = false;
        controls.rotateSpeed = 0.75;
        controls.minPolarAngle = Math.PI * 0.32;
        controls.maxPolarAngle = Math.PI * 0.68;
        controls.target.set(0, 0, 0);
        controls.update();
        this.controls = controls as unknown as TokenControls;
      });
    } catch (err) {
      // Repli visible : le centre ne doit jamais rester vide.
      console.warn('[r4v3-home-token] Token 3D indisponible, repli visuel affiché.', err);
      if (host.isConnected && !host.querySelector('.r4v3-home-token__fallback')) {
        const fallback = document.createElement('span');
        fallback.className = 'r4v3-home-token__fallback';
        fallback.setAttribute('aria-hidden', 'true');
        fallback.textContent = '⬢';
        host.appendChild(fallback);
      }
      this.ready.set(true);
      this.cdr.detectChanges();
    } finally {
      this.mounting = false;
    }
  }

  private tick = (): void => {
    if (this.disposed || !this.renderer || !this.scene || !this.camera) return;

    this.controls?.update();
    if (this.pivot && !this.reducedMotion) {
      this.pivot.rotation.y += TOKEN_SPIN_PER_FRAME;
      // Célébration : spin boosté qui retombe, pop d'échelle, hop sinusoïdal.
      if (this.spinBoost > 0.001) {
        this.pivot.rotation.y += this.spinDir * this.spinBoost;
        this.spinBoost *= 0.94;
      }
      if (this.popT > 0.01) {
        this.pivot.scale.setScalar(1 + this.popT * 0.16);
        this.popT *= 0.9;
      } else if (this.pivot.scale.x !== 1) {
        this.pivot.scale.setScalar(1);
      }
      const hopU = this.hopStart > 0 ? (performance.now() - this.hopStart) / this.hopMs : 1;
      this.pivot.position.y =
        hopU < 1 ? Math.sin(hopU * Math.PI) * this.hopAmp : 0;
      if (this.brightBoost > 0.01) this.brightBoost *= 0.92;
    }
    if (this.material && this.scratchA && this.scratchB && this.edgeBright && this.edgeGlow) {
      tickLogoHoloAppearance({
        material: this.material,
        relief: this.relief,
        emissiveStops: this.emissiveStops,
        sheenStops: this.sheenStops,
        scratchA: this.scratchA,
        scratchB: this.scratchB,
        edgeBright: this.edgeBright,
        edgeGlow: this.edgeGlow,
        elapsed: performance.now() / 1000,
        bright: 0.55 + (this.reducedMotion ? 0 : this.brightBoost),
      });
    }

    this.renderer.render(this.scene, this.camera);
    this.rafId = requestAnimationFrame(this.tick);
  };

  /** Tap (sans drag OrbitControls) → Jarvis ; flèches → rotation du jeton. */
  private readonly onPointerDown = (ev: PointerEvent): void => {
    this.tapStart = { x: ev.clientX, y: ev.clientY, id: ev.pointerId };
  };

  private readonly onPointerUp = (ev: PointerEvent): void => {
    const start = this.tapStart;
    this.tapStart = null;
    if (!start || start.id !== ev.pointerId) return;
    if (Math.hypot(ev.clientX - start.x, ev.clientY - start.y) > 6) return;
    // Le jeton se célèbre lui-même, puis bascule Jarvis.
    this.tokenFx.celebrate('token', { origin: 'token' });
    this.jarvis.activateFromClick();
  };

  private readonly onKeyDown = (ev: KeyboardEvent): void => {
    if (ev.key === 'ArrowLeft' || ev.key === 'ArrowRight') {
      ev.preventDefault();
      const dir: 1 | -1 = ev.key === 'ArrowRight' ? 1 : -1;
      if (this.pivot) this.pivot.rotation.y += dir * 0.25;
      this.tokenFx.celebrate('step', { origin: 'token', dir });
    } else if (ev.key === 'Enter' || ev.key === ' ') {
      ev.preventDefault();
      this.tokenFx.celebrate('token', { origin: 'token' });
      this.jarvis.activateFromClick();
    }
  };

  private bindJarvisTap(host: HTMLElement): void {
    if (this.boundHost) return;
    host.addEventListener('pointerdown', this.onPointerDown);
    host.addEventListener('pointerup', this.onPointerUp);
    host.addEventListener('keydown', this.onKeyDown);
    this.boundHost = host;
  }

  private unbindJarvisTap(): void {
    if (!this.boundHost) return;
    this.boundHost.removeEventListener('pointerdown', this.onPointerDown);
    this.boundHost.removeEventListener('pointerup', this.onPointerUp);
    this.boundHost.removeEventListener('keydown', this.onKeyDown);
    this.boundHost = null;
    this.tapStart = null;
  }

  /**
   * Canvas créé en JS : hérite `_ngcontent` du slot + styles inline
   * (sinon le CSS encapsulé ne matche pas) — comme le jeton d’appel.
   */
  private bindCanvasStyles(canvas: HTMLCanvasElement, host: HTMLElement): void {
    for (const attr of Array.from(host.attributes)) {
      if (attr.name.startsWith('_ngcontent')) {
        canvas.setAttribute(attr.name, '');
      }
    }
    canvas.style.position = 'absolute';
    canvas.style.inset = '0';
    canvas.style.left = '0';
    canvas.style.top = '0';
    canvas.style.right = '0';
    canvas.style.bottom = '0';
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.style.maxWidth = 'none';
    canvas.style.maxHeight = 'none';
    canvas.style.margin = '0';
    canvas.style.padding = '0';
    canvas.style.display = 'block';
    canvas.style.touchAction = 'none';
    canvas.style.background = 'transparent';
    canvas.style.transform = 'none';
    canvas.style.border = 'none';
    canvas.style.outline = 'none';
    canvas.style.boxShadow = 'none';
    canvas.style.filter = 'none';
  }

  private teardown(): void {
    cancelAnimationFrame(this.rafId);
    this.rafId = 0;
    window.clearTimeout(this.pulseTimer);
    this.pulseTimer = 0;
    this.spinBoost = 0;
    this.popT = 0;
    this.brightBoost = 0;
    this.hopStart = 0;
    this.tokenRef?.nativeElement?.classList.remove('is-pulsed');
    this.unbindJarvisTap();
    this.controls?.dispose();
    this.controls = undefined;
    if (this.mesh) {
      this.mesh.geometry.dispose();
      this.material?.dispose();
    }
    this.renderer?.dispose();
    this.mesh = undefined;
    this.material = undefined;
    this.relief = undefined;
    this.pivot = undefined;
    this.scene = undefined;
    this.camera = undefined;
    this.renderer = undefined;
    this.canvas = undefined;
    this.emissiveStops = [];
    this.sheenStops = [];
    this.scratchA = undefined;
    this.scratchB = undefined;
    this.edgeBright = undefined;
    this.edgeGlow = undefined;
    this.ready.set(false);
  }
}
