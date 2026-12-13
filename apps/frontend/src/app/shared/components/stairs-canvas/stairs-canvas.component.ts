import {
  AfterViewInit,
  Component,
  ElementRef,
  EventEmitter,
  Input,
  OnDestroy,
  Output,
  ViewChild,
  effect,
  inject,
  signal,
  viewChildren,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { TreeYearService } from '../../../core/services/treeyear.service';
import { AuthService } from '../../../core/services/auth.service';
import { BlockHistory, blockHistory } from '../../minute-block';
import {
  VirtualJoystickComponent,
  type JoystickVector,
} from '../joystick/virtual-joystick.component';
import { mapMoveJoystickVector, type MoveInput } from '../joystick/move-joystick.input';
import {
  mapViewJoystickVector,
  ViewJoystickSmoother,
  type ViewInput,
} from '../joystick/view-joystick.input';
import {
  R4v3TokenField,
  TY_CELL_SIZE,
  TY_GROUND_RADIUS,
  TY_GROUND_Y,
  TY_GRID_DIVISIONS,
} from './r4v3-token-field';
import { isLowPerf } from '../../../core/perf-profile';
import { InstrumentStore } from '../../../core/instrument.store';
import { findOrganism } from '../../../organism-select/organism-catalog';
import { findBrain, findMotif } from '../../../organism-select/hybrid-composition';
import { buildScientificAvatar } from '../../../organism-select/kingdom-avatars';
import { StarConquestJarvisService } from '../../../star-conquest/star-conquest-jarvis.service';
import { SpatialBus } from '../../../core/services/spatial-bus.service';
import {
  R4v3TokenFxService,
  type TokenFxPulse,
} from '../../../core/services/r4v3-token-fx.service';

export interface SpatialNode {
  id: string;
  kind: 'step' | 'minotor' | 'ring' | 'light' | 'ground' | 'beacon' | 'dust' | 'block' | 'jarvis';
  label: string;
  meta: string;
  index?: number;
  history?: BlockHistory;
}

type StepTone = 'past' | 'now' | 'next';
type BuildPiece = 'floor' | 'wall' | 'stair' | 'pyramid';

const BUILD_PIECES: BuildPiece[] = ['floor', 'wall', 'stair', 'pyramid'];
const GRID = 0.74;
const PLACE_COOLDOWN_S = 0.12;
const MOVE_DEAD = 0.08; // R4V3chain MOVE_JOYSTICK_CONFIG.deadZone
/** R4V3chain walkRing — past this magnitude = boost/run gait. */
const WALK_RING = 0.62;
const RUN_MULTIPLIER = 3; // R4V3chain MOVE_JOYSTICK_CONFIG.runMultiplier
const WALK_SPEED = 1.55;
const RUN_SPEED = WALK_SPEED * RUN_MULTIPLIER;
const FOOT_Y = 0.58;
const JUMP_SPEED = 5.4;
const GRAVITY = 18;
/** Mini stick offset from PillzBot projected head (px). */
const BOT_STICK_OFFSET_X = 36;
const BOT_STICK_OFFSET_Y = 28;

@Component({
  selector: 'app-stairs-canvas',
  standalone: true,
  imports: [CommonModule, VirtualJoystickComponent],
  templateUrl: './stairs-canvas.component.html',
  styleUrl: './stairs-canvas.component.css',
})
export class StairsCanvasComponent implements AfterViewInit, OnDestroy {
  @ViewChild('canvas') canvasRef?: ElementRef<HTMLCanvasElement>;
  @Input() compact = false;
  @Output() nodeSelect = new EventEmitter<SpatialNode>();
  @Output() openDetail = new EventEmitter<SpatialNode>();
  @Output() frameToggle = new EventEmitter<void>();

  readonly ty = inject(TreeYearService);
  private readonly auth = inject(AuthService);

  readonly selected = signal<SpatialNode | null>(null);
  readonly hint = signal(
    'Mini stick on PillzBot · boost · C incarnate · * keyboard · Space jumps',
  );
  readonly modifyMode = signal(false);
  readonly autoOrbit = signal(false);
  /** * / NumpadMultiply — keyboard drives virtual joysticks */
  readonly starJoystick = signal(false);
  readonly history = signal<BlockHistory | null>(null);
  readonly slotHud = signal('Slot · —');
  readonly buildPiece = signal<BuildPiece>('floor');
  /** Mini MOVE stick projected onto PillzBot. */
  readonly botStickX = signal(0);
  readonly botStickY = signal(0);
  readonly botStickVisible = signal(false);
  /** Ancrage projeté de la bulle verbale BD sur la tête de PillzBot. */
  readonly bubbleX = signal(0);
  readonly bubbleY = signal(0);
  readonly bubbleVisible = signal(false);
  /** R4V3chain boost: stick past walkRing. */
  readonly boostActive = signal(false);
  /** Vue déplaçable de l'O.V.N.I. (chase quasi-FPS / 3e personne derrière PillzBot) :
   *  seule vue où le menu nav et les joysticks MOVE/VIEW sont affichés/accessibles.
   *  Hors de cette vue — page d'accueil/dashboard — ils restent cachés. */
  readonly ovniMoveView = signal(false);

  private readonly joysticks = viewChildren(VirtualJoystickComponent);
  private readonly botStickNdc = new THREE.Vector3();

  private raf = 0;
  private renderer?: THREE.WebGLRenderer;
  private scene?: THREE.Scene;
  private camera?: THREE.PerspectiveCamera;
  private controls?: OrbitControls;
  private resizeObs?: ResizeObserver;
  private raycaster = new THREE.Raycaster();
  private pointer = new THREE.Vector2();
  private pickables: THREE.Object3D[] = [];
  private nodeMap = new Map<string, { obj: THREE.Object3D; node: SpatialNode }>();
  private focusTarget = new THREE.Vector3(-0.15, 0.15, -0.85);
  private focusCam = new THREE.Vector3(-3.1, 2.4, 4.8);
  private steps: THREE.Mesh[] = [];
  private stepTones: StepTone[] = [];
  private mino?: THREE.Group;
  /** Dernière chimère montée sur le PillzBot, pour ne pas reconstruire à chaque frame. */
  private chimeraKey = '';
  private readonly instrument = inject(InstrumentStore);
  private readonly jarvis = inject(StarConquestJarvisService);
  private readonly spatialBus = inject(SpatialBus);
  private lastSlotDialogueKey = '';
  /** Cerceau Jarvis autour de PillzBot (enfant du groupe mino : il le suit). */
  private jarvisHoopSpin?: THREE.Group;
  private jarvisHoopMat?: THREE.MeshStandardMaterial;
  private pillzHoopAngle = 0;
  /** Pivot visuel de célébration (ex-jeton R4V3 central) : sous-groupe du
   *  PillzBot portant corps/cerceau/chimère — le groupe `mino` reste dédié
   *  au gameplay (facing, squash de saut, caméra chase), jamais touché par
   *  les pulses. */
  private pillzPivot?: THREE.Group;
  private readonly tokenFx = inject(R4v3TokenFxService);
  private pillzPulseSeq = 0;
  private pillzSpinFrom = 0;
  private pillzSpinTo = 0;
  private pillzSpinCurrent = 0;
  private pillzSpinStart = 0;
  private pillzSpinMs = 620;
  private pillzPopT = 0;
  private pillzBright = 0;
  private pillzHopStart = 0;
  private pillzHopMs = 520;
  private pillzHopAmp = 0;
  private pillzAccentHex = 0xd9b340;
  private readonly pillzAccentColor = new THREE.Color(0xd9b340);
  private readonly pillzReducedMotion = (() => {
    try {
      return (
        typeof window !== 'undefined' &&
        typeof window.matchMedia === 'function' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches
      );
    } catch {
      return false;
    }
  })();
  private glow?: THREE.PointLight;
  private ring?: THREE.Mesh;
  private current = 4;
  private home = 4;
  private outline?: THREE.LineSegments;
  private disposed = false;
  /** Integrated GPU / ≤4 cores / ≤4 GB / data-saver: drop shadows, tokens, and blur. */
  private readonly lite = isLowPerf;
  private lastGpu = 0;
  private holdTimer = 0;
  private resumeFrame: (() => void) | null = null;
  /**
   * Modales PLEIN ÉCRAN uniquement : ne pas animer ni peindre la scène
   * cachée. Les panneaux beside/smoked sont EXCLUS : ce sont des panneaux
   * latéraux inclinés avec un couloir central libre — le sol (PillzBot,
   * R4V3tokens, paliers) doit rester peint et animé derrière/dans le
   * couloir de l'Accueil spatial unique. Les geler (ancien sélecteur
   * `.fond, .ty-preface:not(--cover)`) laissait le canvas blanc au boot.
   */
  private sceneOccluded(): boolean {
    return !!document.querySelector(
      '.fond:not(.fond--beside):not(.fond--smoked), .ty-preface:not(.ty-preface--cover):not(.ty-preface--beside)',
    );
  }
  private readonly onVis = () => {
    if (document.hidden || this.disposed || this.raf) return;
    if (this.holdTimer) {
      window.clearTimeout(this.holdTimer);
      this.holdTimer = 0;
    }
    this.resumeFrame?.();
  };
  private flying = false;
  private gesturing = false;
  private pointerDown: { x: number; y: number; alt: boolean } | null = null;
  private hover?: THREE.Object3D;
  private textures: THREE.Texture[] = [];
  private particles?: THREE.Points;
  private readonly timer = new THREE.Timer();
  private beacons: THREE.Mesh[] = [];
  private gltfRoots: THREE.Object3D[] = [];
  /** R4V3chain standing hexagonal coins — one per floor grid square */
  private r4v3Tokens = new R4v3TokenField();
  private collectX = Number.NaN;
  private collectZ = Number.NaN;
  private ground?: THREE.Mesh;
  private readonly chaseCamDesired = new THREE.Vector3();
  private readonly chaseLookAt = new THREE.Vector3();
  /** Egg Hunt–style chase cam when PillzBot is incarnated (free move). */
  private incarnateChase = false;
  /** Session incarnée ouverte (clic PillzBot / C), fermée par resetView (R/Home/⌖). */
  private incarnateEntered = false;
  private mats = {
    past: null as THREE.MeshStandardMaterial | null,
    now: null as THREE.MeshStandardMaterial | null,
    next: null as THREE.MeshStandardMaterial | null,
  };

  /** R4V3chain dual-stick + keyboard + gamepad (merged each frame) */
  private stickMove: MoveInput = { x: 0, y: 0, magnitude: 0, active: false };
  private stickView: ViewInput = { yaw: 0, pitch: 0, magnitude: 0, active: false };
  private moveInput: MoveInput = { x: 0, y: 0, magnitude: 0, active: false };
  private viewInput: ViewInput = { yaw: 0, pitch: 0, magnitude: 0, active: false };
  private readonly viewSmoother = new ViewJoystickSmoother();
  private readonly camFwd = new THREE.Vector3();
  private readonly camRight = new THREE.Vector3();
  private readonly moveTmp = new THREE.Vector3();
  private readonly viewOffset = new THREE.Vector3();
  private readonly viewSpherical = new THREE.Spherical();
  private readonly groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 1.42);
  private readonly groundHit = new THREE.Vector3();
  private minoFree = false;
  /** Stays on the gold coin until the player walks or picks a stair. */
  private atPickup = true;
  private stairCarry = 0;
  private jumpVel = 0;
  private grounded = true;

  /** Click / pad / key destination with ripple marker */
  private moveTarget: THREE.Vector3 | null = null;
  private posMarker?: THREE.Group;
  private posRipple?: THREE.Mesh;
  private posPulse = 0;

  private readonly keys = {
    w: false,
    a: false,
    s: false,
    d: false,
    up: false,
    down: false,
    left: false,
    right: false,
    lookUp: false,
    lookDown: false,
    lookLeft: false,
    lookRight: false,
  };
  private gamepadIndex: number | null = null;
  private padEdges = { place: false, break: false, cycle: false };

  /** Minecraft / Fortnite quick-build */
  private ghost?: THREE.Mesh;
  private ghostKey = '';
  private userBlocks = new Map<string, THREE.Mesh>();
  private placeCooldown = 0;
  private aimYaw = 0;

  private readonly PAST = 0x5c6670;
  private readonly NOW = 0xd9b340;
  private readonly NEXT = 0x4ba3e3;
  private readonly BALTIC = 0x1a598c;

  constructor() {
    effect(() => {
      const slot = this.ty.currentSlot();
      const claimedToday = this.ty.claimedToday();
      if (!this.steps.length) return;
      if (!slot) {
        this.slotHud.set('Slot · —');
        this.lastSlotDialogueKey = '';
        return;
      }
      const line =
        `${slot.band} · h${String(slot.hour).padStart(2, '0')}b${slot.block_index} · ${slot.status}` +
        (slot.m4t3r_claimed ? ' · claimed' : '') +
        ` · Claim ${claimedToday}/240`;
      this.slotHud.set(line);
      // Ligne de slot intégrée au `$ dialogue` du shell Ubuntu (plus de HUD
      // bas-gauche : l'affichage vit dans le panneau Championship).
      const dialogueKey = `${slot.id}|${slot.status}|${slot.m4t3r_claimed}|${claimedToday}`;
      if (dialogueKey !== this.lastSlotDialogueKey) {
        this.lastSlotDialogueKey = dialogueKey;
        this.spatialBus.say([`$ ${line}`]);
      }
      const idx = this.ty.stairIndexForCurrent(this.steps.length);
      if (idx !== this.current) this.occupy(idx);
      this.paintClaimGlow(!!slot.m4t3r_claimed || slot.status === 'done');
    });
    effect(() => {
      this.instrument.pillzCommitted();
      this.instrument.selectedOrganismId();
      this.instrument.selectedMotifId();
      this.instrument.selectedBrainAtlasId();
      this.applyChimeraPillz();
    });
    // Relais FX du jeton central R4V3 : PillzBot (l'O.V.N.I. 3D) rejoue
    // désormais les mêmes célébrations (spin/pop/hop/éclair teinté) que le
    // jeton d'accueil — même table d'intensités, sur son pivot visuel.
    effect(() => {
      const pulse = this.tokenFx.pulse();
      if (!pulse || pulse.seq === this.pillzPulseSeq) return;
      this.pillzPulseSeq = pulse.seq;
      this.triggerPillzPulse(pulse);
    });
  }

  ngAfterViewInit() {
    // init() measures the canvas (clientWidth/Height via ResizeObserver +
    // immediate resize). Reading layout before the page/stylesheets have
    // loaded makes Firefox log "Layout was forced before the page was
    // fully loaded" (FOUC warning). Waiting for `load` + fonts avoids
    // measuring before webfonts settle.
    const start = () => {
      if (!this.disposed) this.init();
    };
    if (document.readyState === 'complete') {
      queueMicrotask(start);
    } else {
      // `load` only fires once stylesheets (incl. webfonts) are in.
      window.addEventListener('load', start, { once: true });
    }
  }

  ngOnDestroy() {
    this.disposed = true;
    cancelAnimationFrame(this.raf);
    if (this.holdTimer) window.clearTimeout(this.holdTimer);
    this.clearInspectLongPress();
    this.resizeObs?.disconnect();
    this.controls?.removeEventListener('start', this.onControlsStart);
    this.controls?.removeEventListener('end', this.onControlsEnd);
    this.controls?.dispose();
    this.textures.forEach((t) => t.dispose());
    this.userBlocks.clear();
    this.ghost = undefined;
    this.r4v3Tokens.dispose();
    this.disposeObject3D(this.scene);
    this.gltfRoots = [];
    const canvas = this.canvasRef?.nativeElement;
    canvas?.removeEventListener('pointerdown', this.onPointerDown);
    canvas?.removeEventListener('pointerup', this.onPointerUp);
    canvas?.removeEventListener('pointermove', this.onPointerMove);
    canvas?.removeEventListener('dblclick', this.onDblClick);
    canvas?.removeEventListener('contextmenu', this.onContextMenu);
    this.renderer?.dispose();
    this.renderer?.forceContextLoss();
    document.removeEventListener('visibilitychange', this.onVis);
    this.resumeFrame = null;
    window.removeEventListener('keydown', this.onKey);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('gamepadconnected', this.onGamepadConnected);
    window.removeEventListener('gamepaddisconnected', this.onGamepadDisconnected);
    window.removeEventListener('wheel', this.onWheel, true);
    this.timer.dispose();
  }

  focusNext(dir: 1 | -1) {
    this.occupy(this.current + dir);
  }

  /** Place PillzBot on a landing. Gold = current floor, gray = past socle. */
  occupy(index: number) {
    if (!this.steps.length) return;
    const next = Math.min(Math.max(index, 0), this.steps.length - 1);
    const moved = next !== this.current;
    this.current = next;
    if (!this.moveInput.active && !this.atPickup) this.minoFree = false;
    this.paintSteps();
    const history = blockHistory(next - this.home, next + 1);
    this.history.set(history);
    const entry = this.nodeMap.get(`step-${next}`);
    if (entry) {
      const node = { ...entry.node, history };
      entry.node = node;
      this.selectObject(entry.obj, node, moved && !this.atPickup);
    }
    const live = history.minutes.find((minute) => minute.state === 'in progress');
    this.hint.set(
      `Step ${next + 1} · ${history.hour}h block ${history.block + 1} · ${live ? live.from + ' in progress' : '6 minutes'}`,
    );
    // Bulle verbale → `$ dialogue` du shell Ubuntu : détail des minutes du palier.
    if (moved) {
      this.spatialBus.say(
        history.minutes.map(
          (m) => `$ min ${m.n} · ${m.from}–${m.to} · ${m.role} · ${m.state}`,
        ),
      );
    }
  }

  resetView() {
    this.focusCam.set(this.compact ? -2.2 : -3.1, this.compact ? 2.2 : 2.4, this.compact ? 4.4 : 4.8);
    this.focusTarget.set(-0.15, 0.15, -0.85);
    this.flying = true;
    this.incarnateEntered = false;
    this.setOvniMoveView(false);
    this.hint.set('Overview · immersive spatial browsing');
  }

  zoomBy(factor: number) {
    if (!this.camera || !this.controls) return;
    const origin = this.flying ? this.focusCam : this.camera.position;
    const offset = origin.clone().sub(this.controls.target);
    const current = offset.length();
    if (current < 0.001) return;
    const dist = Math.min(this.controls.maxDistance, Math.max(this.controls.minDistance, current * factor));
    offset.setLength(dist);
    this.focusCam.copy(this.controls.target).add(offset);
    this.focusTarget.copy(this.controls.target);
    this.flying = true;
    this.hint.set(factor > 1 ? 'Zoom out · PillzBit' : 'Zoom in · PillzBit');
  }

  toggleModify() {
    this.modifyMode.update((v) => !v);
    const on = this.modifyMode();
    if (this.ghost) this.ghost.visible = on;
    this.hint.set(
      on
        ? 'Build · sticks centre · AIM vise · place rapide · clic pose le ghost'
        : 'Sticks centre · clic positionne · WASD / pad / souris · B build',
    );
  }

  toggleOrbit() {
    this.autoOrbit.update((v) => !v);
    if (this.controls) this.controls.autoRotate = this.autoOrbit();
  }

  toggleStarJoystick() {
    this.starJoystick.update((v) => !v);
    const on = this.starJoystick();
    this.hint.set(
      on
        ? 'Keyboard joystick ON · WASD/arrows = MOVE · IJKL = VIEW · * to turn off'
        : 'Joystick clavier OFF · * pour activer · sticks / pad / souris',
    );
    if (!on) this.syncJoystickVisuals(0, 0, 0, 0);
  }

  onMoveStick(vector: JoystickVector) {
    if (!this.ovniMoveView()) {
      this.stickMove = { x: 0, y: 0, magnitude: 0, active: false };
      return;
    }
    this.stickMove = mapMoveJoystickVector(vector);
    const boosting =
      this.stickMove.active && this.stickMove.magnitude >= WALK_RING;
    this.boostActive.set(boosting);
    if (this.stickMove.active) this.clearMoveTarget();
  }

  onViewStick(vector: JoystickVector) {
    if (!this.ovniMoveView()) {
      this.stickView = { yaw: 0, pitch: 0, magnitude: 0, active: false };
      return;
    }
    const mapped = mapViewJoystickVector(vector);
    this.stickView = this.viewSmoother.push(mapped, performance.now());
  }

  cycleBuildPiece() {
    const i = BUILD_PIECES.indexOf(this.buildPiece());
    const next = BUILD_PIECES[(i + 1) % BUILD_PIECES.length];
    this.buildPiece.set(next);
    this.hint.set(`Piece · ${this.buildPieceLabel()}`);
    this.refreshGhostGeometry();
  }

  buildPieceLabel(): string {
    switch (this.buildPiece()) {
      case 'wall':
        return 'wall';
      case 'stair':
        return 'stair';
      case 'pyramid':
        return 'pyramid';
      default:
        return 'floor';
    }
  }

  buildPieceGlyph(): string {
    switch (this.buildPiece()) {
      case 'wall':
        return '▮';
      case 'stair':
        return '▤';
      case 'pyramid':
        return '▲';
      default:
        return '▬';
    }
  }

  placeBuildBlock() {
    this.commitGhost(true);
  }

  breakBuildBlock() {
    const key = this.ghostKey;
    if (!key) return;
    const mesh = this.userBlocks.get(key);
    if (mesh) {
      this.removeUserBlock(key, mesh);
      this.hint.set('Block broken · Minecraft break');
      return;
    }
    const stepHit = this.nearestStepToGhost();
    if (stepHit != null) {
      this.cycleStepTone(stepHit);
    }
  }

  private init() {
    const canvas = this.canvasRef?.nativeElement;
    if (!canvas || this.disposed) return;

    const texMetal = this.makeNoiseTexture(128, this.NOW, 0.35);
    const texBaltic = this.makeNoiseTexture(128, this.BALTIC, 0.45);
    const texStone = this.makeNoiseTexture(128, this.PAST, 0.55);
    const texGrid = this.makeEggHuntPlayGridTexture(512);
    // Pas de texture ciel : renderer alpha + scene.background null — le sol
    // PillzBot s'étale sur le fond blanc de la vue d'initialisation
    // (--ty-white du body / backdrop centre), comme les panneaux autour.

    this.mats.past = new THREE.MeshStandardMaterial({
      map: texStone,
      color: 0xb7bdc4,
      metalness: 0.08,
      roughness: 0.94,
    });
    this.mats.now = new THREE.MeshStandardMaterial({
      map: texMetal,
      color: 0xffffff,
      metalness: 0.78,
      roughness: 0.22,
      emissive: new THREE.Color(this.NOW),
      emissiveIntensity: 0.18,
    });
    this.mats.next = new THREE.MeshStandardMaterial({
      map: texBaltic,
      color: 0xffffff,
      metalness: 0.42,
      roughness: 0.34,
      emissive: new THREE.Color(this.NEXT),
      emissiveIntensity: 0.08,
    });

    const scene = new THREE.Scene();
    this.scene = scene;
    // Brume claire alignée sur le blanc d'initialisation (--ty-white) :
    // le quadrillage du sol se perd dans le blanc à l'horizon au lieu d'un ciel sombre.
    scene.fog = new THREE.FogExp2(0xe9eff5, 0.028);
    scene.background = null;

    const camera = new THREE.PerspectiveCamera(this.compact ? 50 : 58, 1, 0.08, 120);
    this.camera = camera;

    const renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: false,
      alpha: true,
      stencil: false,
      depth: true,
      powerPreference: 'low-power',
      precision: 'mediump',
    });
    this.renderer = renderer;
    renderer.setClearColor(0x000000, 0);
    renderer.setPixelRatio(1);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.NoToneMapping;
    renderer.shadowMap.enabled = false;

    scene.add(new THREE.HemisphereLight(0xc8dcff, 0x1a2430, 0.55));
    const key = new THREE.DirectionalLight(0xfff1d0, 1.45);
    key.position.set(6, 12, 7);
    key.castShadow = false;
    scene.add(key);
    if (!this.lite) {
      const fill = new THREE.DirectionalLight(0x4ba3e3, 0.55);
      fill.position.set(-6, 3, -3);
      scene.add(fill);
    }
    const rim = new THREE.PointLight(0xd9b340, 0.7, 18);
    rim.position.set(2, 4, -4);
    rim.name = 'light-rim';
    rim.userData['pick'] = true;
    scene.add(rim);
    this.registerPick(rim, {
      id: 'light-rim',
      kind: 'light',
      label: 'Gold light',
      meta: 'Key light · Or #D9B340',
    });

    /*
      Egg Hunt–style playfield (egghunt.merci-michel.com / webgpu showcase):
      high-contrast navy/teal checkerboard, one square = one R4V3token cell.
      Square plane for readable quadrillage in first-view incarnation.
    */
    // Flat-shaded Egg Hunt tiles (Basic = true navy/teal, no PBR washout)
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(TY_GROUND_RADIUS * 2, TY_GROUND_RADIUS * 2, 1, 1),
      new THREE.MeshBasicMaterial({
        map: texGrid,
        color: 0xffffff,
        toneMapped: false,
      }),
    );
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = TY_GROUND_Y;
    ground.receiveShadow = false;
    ground.name = 'ground';
    ground.userData['pick'] = true;
    this.ground = ground;
    scene.add(ground);
    // Thin luminous grid overlay (Egg Hunt tile edges)
    const gridHelper = new THREE.GridHelper(
      TY_GROUND_RADIUS * 2,
      this.lite ? 32 : TY_GRID_DIVISIONS,
      0x8b9dad,
      0x39424d,
    );
    gridHelper.position.y = TY_GROUND_Y + 0.012;
    const gMat = gridHelper.material;
    const mats = Array.isArray(gMat) ? gMat : [gMat];
    for (const m of mats) {
      m.transparent = true;
      m.opacity = 0.45;
      m.depthWrite = false;
    }
    gridHelper.raycast = () => {};
    scene.add(gridHelper);
    this.registerPick(ground, {
      id: 'ground',
      kind: 'ground',
      label: 'Sol gameplay Egg Hunt',
      meta: `Quadrillage ${TY_GRID_DIVISIONS}² · R4V3token / case · cell ${TY_CELL_SIZE.toFixed(3)}`,
    });

    // R4V3chain hexagonal standing coins — one InstancedMesh cell per floor square
    this.r4v3Tokens.attach(scene, TY_GROUND_Y, {
      stride: this.lite ? 4 : 1,
      motion: !this.lite,
    });
    this.hint.set(
      `R4V3token ×${this.r4v3Tokens.tokenCount()} · C first view · * clavier · Espace saute · B build`,
    );

    const N = this.compact ? 8 : 11;
    this.current = this.compact ? 3 : 4;
    this.home = this.current;

    for (let i = 0; i < N; i++) {
      const tone: StepTone = i < this.current ? 'past' : i === this.current ? 'now' : 'next';
      this.stepTones.push(tone);
      const geo = new THREE.BoxGeometry(1.48, 0.28, 1.22);
      const mat = (this.mats[tone] as THREE.MeshStandardMaterial).clone();
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(i * 0.54 - 2.45, i * 0.38 - 1.18, -i * 0.34);
      mesh.name = `step-${i}`;
      mesh.userData['pick'] = true;
      mesh.userData['tone'] = tone;
      mesh.castShadow = !this.lite;
      mesh.receiveShadow = !this.lite;
      scene.add(mesh);
      this.steps.push(mesh);
      this.registerPick(mesh, {
        id: mesh.name,
        kind: 'step',
        index: i,
        label: `Marche ${i + 1}`,
        meta: this.stepMeta(i, tone),
      });
      const edge = new THREE.LineSegments(
        new THREE.EdgesGeometry(geo),
        new THREE.LineBasicMaterial({
          color: 0xffffff,
          transparent: true,
          opacity: tone === 'now' ? 0.45 : 0.1,
        }),
      );
      mesh.add(edge);

      if (i % 2 === 0 || i === this.current) {
        const beacon = new THREE.Mesh(
          new THREE.OctahedronGeometry(0.09, 0),
          new THREE.MeshStandardMaterial({
            color: tone === 'now' ? this.NOW : this.NEXT,
            emissive: tone === 'now' ? this.NOW : this.NEXT,
            emissiveIntensity: 0.65,
            metalness: 0.6,
            roughness: 0.25,
          }),
        );
        beacon.position.set(mesh.position.x + 0.55, mesh.position.y + 0.45, mesh.position.z);
        beacon.name = `beacon-${i}`;
        beacon.userData['pick'] = true;
        beacon.castShadow = !this.lite;
        scene.add(beacon);
        this.beacons.push(beacon);
        this.registerPick(beacon, {
          id: beacon.name,
          kind: 'beacon',
          index: i,
          label: `Balise ${i + 1}`,
          meta: 'BAND marker · spatial browsing',
        });
      }
    }

    const body = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.18, 0.36, this.lite ? 3 : 8, this.lite ? 6 : 16),
      new THREE.MeshStandardMaterial({
        map: texBaltic,
        color: 0xffffff,
        metalness: 0.55,
        roughness: 0.3,
        emissive: this.BALTIC,
        emissiveIntensity: 0.12,
      }),
    );
    body.name = 'pillz-body';
    body.castShadow = !this.lite;
    const mkHorn = () =>
      new THREE.Mesh(
        new THREE.ConeGeometry(0.058, 0.3, this.lite ? 5 : 14),
        new THREE.MeshStandardMaterial({
          map: texMetal,
          color: 0xffffff,
          metalness: 0.82,
          roughness: 0.18,
          emissive: this.NOW,
          emissiveIntensity: 0.2,
        }),
      );
    const hornL = mkHorn();
    const hornR = mkHorn();
    hornL.name = 'pillz-horn-l';
    hornL.position.set(-0.14, 0.44, 0);
    hornL.rotation.z = 0.42;
    hornR.name = 'pillz-horn-r';
    hornR.position.set(0.14, 0.44, 0);
    hornR.rotation.z = -0.42;
    const mino = new THREE.Group();
    // Pivot de célébration ex-jeton central : identité au repos, il ne reçoit
    // que spin/pop/hop des pulses FX (le facing gameplay reste sur `mino`).
    const pillzPivot = new THREE.Group();
    pillzPivot.name = 'pillz-celebration-pivot';
    pillzPivot.add(body, hornL, hornR);
    mino.add(pillzPivot);
    this.pillzPivot = pillzPivot;
    mino.name = 'minotor';
    this.mino = mino;
    const cur = this.steps[this.current];
    const pickup = this.r4v3Tokens.pickupCell();
    const spawnX = pickup?.x ?? cur.position.x;
    const spawnZ = pickup?.z ?? cur.position.z;
    const spawnY = TY_GROUND_Y + FOOT_Y;
    mino.position.set(spawnX - 0.42, spawnY, spawnZ);
    mino.rotation.y = Math.PI;
    this.minoFree = true;
    scene.add(mino);
    this.spawnGhost(scene);
    this.spawnPosMarker(scene);
    const proxy = new THREE.Mesh(
      new THREE.SphereGeometry(0.5, 16, 16),
      new THREE.MeshBasicMaterial({ visible: false }),
    );
    proxy.name = 'minotor';
    proxy.userData['pick'] = true;
    mino.add(proxy);
    this.registerPick(proxy, {
      id: 'minotor',
      kind: 'minotor',
      label: 'PillzBit',
      meta: 'Coach safe_kind · Apply · claim · weekly dim. 20h',
    });

    // Cerceau Jarvis : enfant du groupe PillzBot, il se transporte avec lui
    // et l'entoure comme un anneau incliné. Le tube de pick invisible (large)
    // rend le clic fiable sans voler les clics corps (incarnation inchangée).
    const hoopSpin = new THREE.Group();
    hoopSpin.name = 'jarvis-hoop-spin';
    hoopSpin.position.set(0, 0.12, 0);
    const hoopTilt = Math.PI / 2 - 0.45;
    const hoopMesh = new THREE.Mesh(
      new THREE.TorusGeometry(0.46, 0.035, this.lite ? 6 : 12, this.lite ? 32 : 64),
      new THREE.MeshStandardMaterial({
        color: 0xffd98a,
        emissive: this.NOW,
        emissiveIntensity: 0.7,
        metalness: 0.85,
        roughness: 0.25,
        transparent: true,
        opacity: 0.95,
      }),
    );
    hoopMesh.name = 'jarvis-hoop';
    hoopMesh.userData['pick'] = true;
    hoopMesh.userData['jarvisHoop'] = true;
    const hoopHit = new THREE.Mesh(
      new THREE.TorusGeometry(0.46, 0.17, 6, 24),
      new THREE.MeshBasicMaterial({ visible: false }),
    );
    hoopHit.name = 'jarvis-hoop';
    hoopHit.userData['pick'] = true;
    hoopHit.userData['jarvisHoop'] = true;
    // Plan incliné de l'anneau : tore + étoiles orbitantes. Sans les étoiles,
    // la rotation du tore uniforme sur son axe est invisible (« ne tourne pas ») ;
    // les perles asymétriques rendent l'orbite lisible autour de PillzBot.
    const hoopPlane = new THREE.Group();
    hoopPlane.rotation.x = hoopTilt;
    hoopPlane.add(hoopMesh, hoopHit);
    const starCount = this.lite ? 5 : 10;
    for (let i = 0; i < starCount; i++) {
      const a = (i / starCount) * Math.PI * 2;
      const star = new THREE.Mesh(
        new THREE.SphereGeometry(i % 2 === 0 ? 0.055 : 0.04, 8, 6),
        new THREE.MeshStandardMaterial({
          color: i % 2 === 0 ? 0xffd98a : 0xf4f7fb,
          emissive: i % 2 === 0 ? 0xffd98a : 0xbfd9ff,
          emissiveIntensity: 1.4,
          metalness: 0.4,
          roughness: 0.3,
        }),
      );
      star.name = 'jarvis-hoop-star';
      star.position.set(Math.cos(a) * 0.46, Math.sin(a) * 0.46, 0);
      star.userData['jarvisHoop'] = true;
      hoopPlane.add(star);
    }
    hoopSpin.add(hoopPlane);
    pillzPivot.add(hoopSpin);
    this.jarvisHoopSpin = hoopSpin;
    this.jarvisHoopMat = hoopMesh.material as THREE.MeshStandardMaterial;
    this.registerPick(hoopHit, {
      id: 'jarvis-hoop',
      kind: 'jarvis',
      label: 'Jarvis',
      meta: 'Clic sur le cerceau · mode Jarvis',
    });
    this.pickables.push(hoopMesh);
    this.applyChimeraPillz();

    if (!this.lite) {
      const glow = new THREE.PointLight(this.NOW, 1.8, 6);
      glow.position.copy(mino.position);
      glow.name = 'glow';
      this.glow = glow;
      scene.add(glow);
    }

    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.62, 0.045, this.lite ? 6 : 16, this.lite ? 24 : 64),
      new THREE.MeshStandardMaterial({
        map: texMetal,
        color: 0xffffff,
        metalness: 0.9,
        roughness: 0.15,
        emissive: this.NOW,
        emissiveIntensity: 0.35,
        transparent: true,
        opacity: 0.9,
      }),
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.set(spawnX, TY_GROUND_Y + 0.05, spawnZ);
    ring.name = 'ring';
    ring.userData['pick'] = true;
    ring.castShadow = !this.lite;
    this.ring = ring;
    scene.add(ring);
    this.registerPick(ring, {
      id: 'ring',
      kind: 'ring',
      label: 'Anneau claim',
      meta: 'NBR_REWARD_M4T3R = 1 · R4V3chain',
    });

    if (!this.lite) this.spawnDust(scene);
    if (!this.lite) void this.loadGltfDecor(scene);

    this.focusTarget.set(spawnX, spawnY + 0.4, spawnZ);
    this.focusCam.set(spawnX + 0.2, spawnY + 1.45, spawnZ - 2.6);
    camera.position.copy(this.focusCam);
    camera.lookAt(this.focusTarget);

    const controls = new OrbitControls(camera, canvas);
    this.controls = controls;
    controls.enableDamping = true;
    controls.dampingFactor = 0.07;
    controls.enablePan = true;
    controls.enableZoom = true;
    controls.enableRotate = true;
    controls.screenSpacePanning = true;
    controls.zoomToCursor = true;
    controls.minDistance = 1.6;
    controls.maxDistance = 18;
    controls.maxPolarAngle = Math.PI * 0.495;
    controls.minPolarAngle = 0.12;
    controls.zoomSpeed = 1.15;
    controls.rotateSpeed = 0.85;
    controls.panSpeed = 0.9;
    controls.autoRotate = false;
    controls.autoRotateSpeed = 0.55;
    controls.mouseButtons.LEFT = -1 as never;
    controls.mouseButtons.RIGHT = THREE.MOUSE.ROTATE;
    controls.touches.ONE = -1 as never;
    controls.touches.TWO = THREE.TOUCH.DOLLY_PAN;
    controls.target.copy(this.focusTarget);
    controls.addEventListener('start', this.onControlsStart);
    controls.addEventListener('end', this.onControlsEnd);
    controls.update();

    let lastW = 0;
    let lastH = 0;
    const resize = () => {
      const w = Math.round(canvas.clientWidth);
      const h = Math.round(canvas.clientHeight);
      if (!w || !h || (w === lastW && h === lastH)) return;
      lastW = w;
      lastH = h;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    };
    this.resizeObs = new ResizeObserver(resize);
    this.resizeObs.observe(canvas);
    resize();

    canvas.addEventListener('pointerdown', this.onPointerDown);
    canvas.addEventListener('pointerup', this.onPointerUp);
    canvas.addEventListener('pointermove', this.onPointerMove);
    canvas.addEventListener('dblclick', this.onDblClick);
    canvas.addEventListener('contextmenu', this.onContextMenu);
    window.addEventListener('wheel', this.onWheel, { passive: false, capture: true });
    window.addEventListener('keydown', this.onKey);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('gamepadconnected', this.onGamepadConnected);
    window.addEventListener('gamepaddisconnected', this.onGamepadDisconnected);
    this.probeGamepads();

    const animate = () => {
      if (this.disposed) return;
      if (this.holdTimer) {
        window.clearTimeout(this.holdTimer);
        this.holdTimer = 0;
      }
      if (document.hidden || this.sceneOccluded()) {
        cancelAnimationFrame(this.raf);
        this.raf = 0;
        this.holdTimer = window.setTimeout(animate, 480);
        return;
      }
      cancelAnimationFrame(this.raf);
      this.raf = requestAnimationFrame(animate);
      this.timer.update();
      const dt = Math.min(0.05, this.timer.getDelta());
      const t = this.timer.getElapsed();
      this.placeCooldown = Math.max(0, this.placeCooldown - dt);

      this.mergeControlInputs();
      this.applyViewStick(dt);
      this.applyMoveStick(dt, t);
      this.applyMoveTarget(dt, t);
      this.applyJump(dt, t);
      this.updatePosMarker(t);
      this.updateGhost(t);
      this.harvestTokens();
      this.r4v3Tokens.tick(dt);
      this.applyPillzCelebration(dt);
      this.applyIncarnateChaseCam(dt);
      this.updateBotStickAnchor();
      const boosting =
        this.moveInput.active && this.moveInput.magnitude >= WALK_RING;
      if (this.boostActive() !== boosting) this.boostActive.set(boosting);

      if (this.mino && this.glow) {
        this.glow.position.copy(this.mino.position);
        // R4V3chain-style boost glow when past walkRing
        this.glow.intensity =
          (boosting ? 3.2 + Math.sin(t * 14) * 0.85 : 1.4 + Math.sin(t * 3.1) * 0.4) +
          this.pillzBright * 2.2;
        if (this.pillzBright > 0.05) {
          this.glow.color.copy(this.pillzAccentColor);
        } else {
          this.glow.color.setHex(boosting ? 0xff6040 : this.NOW);
        }
      }
      if (this.ring && this.steps[this.current]) {
        const base = this.steps[this.current];
        if (!this.minoFree) {
          this.ring.position.x = THREE.MathUtils.lerp(this.ring.position.x, base.position.x, 0.1);
          this.ring.position.z = THREE.MathUtils.lerp(this.ring.position.z, base.position.z, 0.1);
        } else if (this.mino) {
          this.ring.position.x = THREE.MathUtils.lerp(this.ring.position.x, this.mino.position.x, 0.12);
          this.ring.position.z = THREE.MathUtils.lerp(this.ring.position.z, this.mino.position.z, 0.12);
        }
        this.ring.position.y = (this.mino?.position.y ?? base.position.y) - 0.4;
        this.ring.rotation.z = t * (boosting ? 2.4 : 0.7);
        if (!this.lite) {
          const rm = this.ring.material as THREE.MeshStandardMaterial;
          if (boosting) {
            this.ring.scale.setScalar(1.18 + Math.sin(t * 10) * 0.1);
            rm.emissiveIntensity = 0.9 + Math.sin(t * 12) * 0.35;
            rm.emissive.setHex(0xff6040);
          } else {
            this.ring.scale.setScalar(1 + Math.sin(t * 2.1) * 0.05);
            rm.emissiveIntensity = 0.28 + Math.sin(t * 2.4) * 0.18 + this.pillzBright * 1.2;
            if (this.pillzBright > 0.05) {
              rm.emissive.copy(this.pillzAccentColor);
            } else {
              rm.emissive.setHex(this.NOW);
            }
          }
        }
      }
      if (this.jarvisHoopSpin) {
        // Cerceau Jarvis : les étoiles orbitent autour de PillzBot, vitesse et
        // éclat suivent l'état vocal (écoute/speech/thinking/erreur) — l'écho
        // visuel de l'activation Jarvis, comme le halo du jeton central.
        const st = this.jarvis.state();
        let speed = 0.9;
        let inten = 0.7;
        if (st === 'wake-listening' || st === 'listening') {
          speed = 2.4;
          inten = 1.5 + Math.sin(t * 6) * 0.4;
        } else if (st === 'speaking') {
          speed = 1.6;
          inten = 1.25 + Math.sin(t * 10) * 0.5;
        } else if (st === 'thinking') {
          speed = 0.4;
          inten = 0.95;
        } else if (st === 'error') {
          speed = 0.2;
          inten = 0.5;
        }
        if (this.jarvis.muted()) {
          speed *= 0.35;
          inten *= 0.5;
        }
        this.pillzHoopAngle += dt * speed;
        this.jarvisHoopSpin.rotation.y = this.pillzHoopAngle;
        const hoopMat = this.jarvisHoopMat;
        if (hoopMat) {
          if (this.pillzBright > 0.05) {
            hoopMat.emissive.copy(this.pillzAccentColor);
            hoopMat.emissiveIntensity = inten + this.pillzBright * 1.5;
          } else {
            hoopMat.emissive.setHex(st === 'error' ? 0xff5040 : this.NOW);
            hoopMat.emissiveIntensity = inten;
          }
        }
      }
      for (let i = 0; i < this.steps.length; i++) {
        const step = this.steps[i];
        const baseY = i * 0.38 - 1.18;
        if (i > this.current) {
          step.position.y = baseY + 0.12 + Math.sin(t * 1.4 + i) * 0.05;
        } else {
          step.position.y = baseY;
        }
        if (!this.lite && this.stepTones[i] === 'now') {
          const mat = step.material as THREE.MeshStandardMaterial;
          mat.emissiveIntensity = 0.16 + Math.sin(t * 2.5) * 0.08;
        }
      }
      for (let i = 0; i < this.beacons.length; i++) {
        const b = this.beacons[i];
        b.rotation.y = t * 1.2 + i;
        b.position.y =
          (this.steps[b.userData['index'] ?? i]?.position.y ?? b.position.y) +
          0.45 +
          Math.sin(t * 2 + i) * 0.04;
      }
      if (this.particles) {
        this.particles.rotation.y = t * 0.05;
      }
      if (this.camera && this.controls) {
        if (
          this.flying &&
          !this.incarnateChase &&
          !this.gesturing &&
          !this.controls.autoRotate &&
          !this.viewInput.active
        ) {
          const damping = this.controls.enableDamping;
          this.controls.enableDamping = false;
          this.camera.position.lerp(this.focusCam, 0.08);
          this.controls.target.lerp(this.focusTarget, 0.1);
          this.controls.update();
          this.controls.enableDamping = damping;
          if (
            this.camera.position.distanceTo(this.focusCam) < 0.03 &&
            this.controls.target.distanceTo(this.focusTarget) < 0.03
          ) {
            this.flying = false;
          }
        } else if (!this.incarnateChase) {
          this.controls.update();
          this.focusCam.copy(this.camera.position);
          this.focusTarget.copy(this.controls.target);
        }
      }
      const now = performance.now();
      if (!this.lite || now - this.lastGpu >= 32) {
        this.lastGpu = now;
        renderer.render(scene, camera);
      }
    };
    this.resumeFrame = animate;
    document.addEventListener('visibilitychange', this.onVis);
    animate();
  }

  private stepMeta(i: number, tone: StepTone) {
    const kind = tone === 'past' ? 'past' : tone === 'now' ? 'now' : 'soon';
    return `SLOT_BLOCK · ${kind} · band ${tone === 'now' ? 'RESURGENCES' : '—'} · #${i}`;
  }

  private registerPick(obj: THREE.Object3D, node: SpatialNode) {
    this.pickables.push(obj);
    this.nodeMap.set(node.id, { obj, node });
    if (node.index != null) obj.userData['index'] = node.index;
  }

  private spawnDust(scene: THREE.Scene) {
    const count = this.compact ? 80 : 160;
    const geo = new THREE.BufferGeometry();
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 14;
      positions[i * 3 + 1] = Math.random() * 5 - 1;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 14;
    }
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({
      color: this.NOW,
      size: 0.035,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
      sizeAttenuation: true,
    });
    const pts = new THREE.Points(geo, mat);
    pts.name = 'dust';
    pts.userData['pick'] = true;
    this.particles = pts;
    scene.add(pts);
    this.registerPick(pts, {
      id: 'dust',
      kind: 'dust',
      label: 'M4T3R dust',
      meta: 'Particules immersives · Or / Baltique',
    });
  }

  private makeNoiseTexture(size: number, base: number, contrast: number) {
    const c = document.createElement('canvas');
    c.width = c.height = size;
    const ctx = c.getContext('2d')!;
    const img = ctx.createImageData(size, size);
    const r0 = (base >> 16) & 255;
    const g0 = (base >> 8) & 255;
    const b0 = base & 255;
    for (let i = 0; i < size * size; i++) {
      const n = (Math.random() * 2 - 1) * contrast * 255;
      const o = i * 4;
      img.data[o] = Math.min(255, Math.max(0, r0 + n));
      img.data[o + 1] = Math.min(255, Math.max(0, g0 + n * 0.85));
      img.data[o + 2] = Math.min(255, Math.max(0, b0 + n * 0.7));
      img.data[o + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    // brushed streaks
    ctx.globalAlpha = 0.12;
    for (let y = 0; y < size; y += 3) {
      ctx.fillStyle = y % 6 === 0 ? '#fff' : '#000';
      ctx.fillRect(0, y, size, 1);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.anisotropy = 4;
    this.textures.push(tex);
    return tex;
  }

  private makeGridTexture(size: number) {
    return this.makeEggHuntPlayGridTexture(size);
  }

  /**
   * Egg Hunt / Merci-Michel playfield: navy↔teal macro checker + cell lines.
   * Macro tiles stay readable under dense R4V3tokens; GridHelper marks cells.
   * Ref: https://webgpu.com/showcase/addictive-egg-hunt-game/
   */
  private makeEggHuntPlayGridTexture(size: number) {
    const c = document.createElement('canvas');
    c.width = c.height = size;
    const ctx = c.getContext('2d')!;
    // Large Egg Hunt tiles (8×8 in atlas × 2 UV repeats = 16 macros across plane)
    const cells = 8;
    const step = size / cells;
    const navy = '#041628';
    const teal = '#3af0e8';
    for (let y = 0; y < cells; y++) {
      for (let x = 0; x < cells; x++) {
        ctx.fillStyle = (x + y) % 2 === 0 ? navy : teal;
        ctx.fillRect(x * step, y * step, step + 0.5, step + 0.5);
      }
    }
    // Inner cell quadrillage (token alignment cue)
    const sub = 4;
    ctx.strokeStyle = 'rgba(244, 247, 251, 0.28)';
    ctx.lineWidth = Math.max(1, size / 512);
    for (let i = 0; i <= cells * sub; i++) {
      const p = (i * step) / sub;
      ctx.beginPath();
      ctx.moveTo(p, 0);
      ctx.lineTo(p, size);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, p);
      ctx.lineTo(size, p);
      ctx.stroke();
    }
    // Bold macro edges
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
    ctx.lineWidth = Math.max(2, size / 160);
    for (let i = 0; i <= cells; i++) {
      const p = i * step;
      ctx.beginPath();
      ctx.moveTo(p, 0);
      ctx.lineTo(p, size);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, p);
      ctx.lineTo(size, p);
      ctx.stroke();
    }
    // Gold play-boundary (TreeYear Or)
    ctx.strokeStyle = 'rgba(217, 179, 64, 0.7)';
    ctx.lineWidth = Math.max(3, size / 96);
    ctx.strokeRect(step * 0.08, step * 0.08, size - step * 0.16, size - step * 0.16);

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(2, 2);
    tex.anisotropy = 8;
    tex.magFilter = THREE.NearestFilter;
    tex.minFilter = THREE.NearestMipmapLinearFilter;
    this.textures.push(tex);
    return tex;
  }

  /**
   * First-view incarnation (Egg Hunt chase): camera behind/above PillzBot
   * while free-moving on the token grid. VIEW stick still overrides.
   */
  private applyIncarnateChaseCam(dt: number) {
    if (!this.mino || !this.camera || !this.controls) {
      this.incarnateChase = false;
      this.setOvniMoveView(false);
      return;
    }
    const chasing =
      this.minoFree &&
      !this.viewInput.active &&
      !this.gesturing &&
      !this.controls.autoRotate &&
      !this.flying;

    if (!chasing) {
      if (this.incarnateChase) {
        this.incarnateChase = false;
        this.controls.enableDamping = true;
        this.camera.fov = this.compact ? 50 : 58;
        this.camera.updateProjectionMatrix();
        if (this.scene) this.scene.fog = new THREE.FogExp2(0xe9eff5, 0.028);
      }
      // Pas de fermeture auto ici : reposé sur un socle, PillzBot peut repartir
      // (WASD/pad/clic) — la session déplaçable ne se ferme que via resetView (R/Home/⌖).
      return;
    }

    if (!this.incarnateChase) {
      this.incarnateChase = true;
      // Ré-engagement après re-libération (WASD/pad/clic) : rouvre menu + joysticks,
      // sauf au spawn (session jamais incarnée explicitement).
      if (this.incarnateEntered) this.setOvniMoveView(true);
      this.controls.enableDamping = false;
      this.controls.autoRotate = false;
      // Egg Hunt–like wider gameplay FOV (chase / near first-view)
      this.camera.fov = this.compact ? 62 : 72;
      this.camera.updateProjectionMatrix();
      if (this.scene) this.scene.fog = new THREE.FogExp2(0xe9eff5, 0.018);
      this.hint.set('First view · PillzBot · gridded floor · R4V3token');
    }

    const yaw = this.mino.rotation.y;
    // Tight over-shoulder chase (Merci-Michel Egg Hunt feel)
    const behind = 1.85;
    const height = 1.12;
    const lookAhead = 1.35;
    const lookY = 0.55;
    this.chaseCamDesired.set(
      this.mino.position.x - Math.sin(yaw) * behind,
      this.mino.position.y + height,
      this.mino.position.z - Math.cos(yaw) * behind,
    );
    this.chaseLookAt.set(
      this.mino.position.x + Math.sin(yaw) * lookAhead,
      this.mino.position.y + lookY,
      this.mino.position.z + Math.cos(yaw) * lookAhead,
    );

    const camAlpha = 1 - Math.exp(-8.5 * dt);
    const lookAlpha = 1 - Math.exp(-11 * dt);
    this.camera.position.lerp(this.chaseCamDesired, camAlpha);
    this.controls.target.lerp(this.chaseLookAt, lookAlpha);
    this.camera.lookAt(this.controls.target);
    this.controls.update();
    this.focusCam.copy(this.camera.position);
    this.focusTarget.copy(this.controls.target);
  }

  private onControlsStart = () => {
    this.gesturing = true;
    this.flying = false;
  };

  private onControlsEnd = () => {
    this.gesturing = false;
  };

  private slideLast = { x: 0, y: 0 };
  private slideCarry = 0;

  private inspectLongPress: ReturnType<typeof setTimeout> | null = null;
  private inspectPointer: { id: number; x: number; y: number } | null = null;

  private onPointerDown = (ev: PointerEvent) => {
    if (ev.button !== 0) return;
    this.pointerDown = { x: ev.clientX, y: ev.clientY, alt: ev.altKey || this.modifyMode() };
    this.slideLast = { x: ev.clientX, y: ev.clientY };
    this.slideCarry = 0;
    // Touch / stylus long-press → inspect (same as right-click)
    this.clearInspectLongPress();
    this.inspectPointer = { id: ev.pointerId, x: ev.clientX, y: ev.clientY };
    this.inspectLongPress = setTimeout(() => {
      this.inspectLongPress = null;
      const p = this.inspectPointer;
      this.inspectPointer = null;
      if (!p) return;
      this.inspectAt(p.x, p.y);
      this.pointerDown = null;
      this.hint.set('Inspect · appui long');
    }, 480);
  };

  private onPointerUp = (ev: PointerEvent) => {
    if (this.inspectPointer?.id === ev.pointerId) {
      this.clearInspectLongPress();
      this.inspectPointer = null;
    }
    if (ev.button !== 0 || !this.pointerDown) return;
    const dx = Math.abs(ev.clientX - this.pointerDown.x);
    const dy = Math.abs(ev.clientY - this.pointerDown.y);
    const alt = this.pointerDown.alt;
    this.pointerDown = null;
    if (dx > 7 || dy > 7) return;
    if (this.inOuterBorder(ev)) {
      this.frameToggle.emit();
      return;
    }
    const hit = this.pick(ev);
    if (!hit) {
      this.tryClickPosition(ev);
      return;
    }
    if (this.isJarvisHoopHit(hit)) {
      this.toggleJarvisFromHoop();
      return;
    }
    const name = this.resolveName(hit);
    const entry = this.nodeMap.get(name);
    if (!entry) {
      this.tryClickPosition(ev);
      return;
    }
    if (entry.node.kind === 'ground' || entry.node.kind === 'dust') {
      this.tryClickPosition(ev);
      this.selectObject(entry.obj, entry.node, false);
      return;
    }
    if (alt && entry.node.kind === 'step' && entry.node.index != null) {
      this.cycleStepTone(entry.node.index);
      return;
    }
    if (
      (entry.node.kind === 'step' || entry.node.kind === 'beacon') &&
      entry.node.index != null &&
      !alt
    ) {
      const step = this.steps[entry.node.index];
      this.setMoveTarget(step.position.x, step.position.y + 0.14, step.position.z, entry.node.index);
      return;
    }
    if (entry.node.kind === 'block') {
      this.setMoveTarget(hit.position.x, this.groundYAt(hit.position.x, hit.position.z) + 0.14, hit.position.z);
      this.selectObject(entry.obj, entry.node, false);
      return;
    }
    this.selectObject(entry.obj, entry.node, true);
    if (entry.node.kind === 'beacon' && entry.node.index != null) {
      const step = this.nodeMap.get(`step-${entry.node.index}`);
      if (step) this.selectObject(step.obj, step.node, true);
    }
  };

  private inOuterBorder(ev: PointerEvent): boolean {
    const mx = window.innerWidth * 0.1;
    const my = window.innerHeight * 0.1;
    return (
      ev.clientX <= mx ||
      ev.clientX >= window.innerWidth - mx ||
      ev.clientY <= my ||
      ev.clientY >= window.innerHeight - my
    );
  }

  private onPointerMove = (ev: PointerEvent) => {
    if (this.inspectPointer && ev.pointerId === this.inspectPointer.id) {
      const dx = Math.abs(ev.clientX - this.inspectPointer.x);
      const dy = Math.abs(ev.clientY - this.inspectPointer.y);
      if (dx > 8 || dy > 8) {
        this.clearInspectLongPress();
        this.inspectPointer = null;
      }
    }
    if (this.pointerDown) {
      const dx = ev.clientX - this.slideLast.x;
      const dy = this.slideLast.y - ev.clientY;
      this.slideLast = { x: ev.clientX, y: ev.clientY };
      this.slideCarry += dx + dy;
      const stepPx = 72;
      while (this.slideCarry >= stepPx) {
        this.slideCarry -= stepPx;
        this.focusNext(1);
      }
      while (this.slideCarry <= -stepPx) {
        this.slideCarry += stepPx;
        this.focusNext(-1);
      }
    }
    const hit = this.pick(ev);
    const canvas = this.canvasRef?.nativeElement;
    if (canvas) canvas.style.cursor = hit ? 'pointer' : 'grab';
    if (this.hover && this.hover !== hit) this.setHoverEmissive(this.hover, false);
    this.hover = hit ?? undefined;
    if (hit) this.setHoverEmissive(hit, true);
  };

  private onWheel = (ev: WheelEvent) => {
    const target = ev.target instanceof Element ? ev.target : null;
    const canvas = this.canvasRef?.nativeElement;
    const overCanvas = !!(canvas && target && (target === canvas || canvas.contains(target) || target.closest('app-stairs-canvas')));
    if (!overCanvas) return;
    if (target?.closest('input, textarea, select, .offcanvas-body, .panel, .panel-b, .task-board, .drawer-panel, .shell, .dock')) {
      return;
    }
    ev.preventDefault();
    ev.stopPropagation();
    if (ev.deltaY === 0) return;
    this.zoomBy(ev.deltaY > 0 ? 1.14 : 0.88);
  };

  private onDblClick = (ev: MouseEvent) => {
    const hit = this.pick(ev);
    if (!hit) return;
    if (this.isJarvisHoopHit(hit)) {
      this.hint.set('Jarvis · cliquez le cerceau pour activer');
      return;
    }
    const name = this.resolveName(hit);
    const entry = this.nodeMap.get(name);
    if (!entry) return;
    this.selectObject(entry.obj, entry.node, true);
    if (entry.node.kind === 'ground' || entry.node.kind === 'dust') return;
    this.openDetail.emit(entry.node);
  };

  /** Desktop right-click → inspect spatial node (drawer). */
  private onContextMenu = (ev: MouseEvent) => {
    ev.preventDefault();
    this.inspectAt(ev.clientX, ev.clientY);
  };

  private inspectAt(clientX: number, clientY: number) {
    const fake = {
      clientX,
      clientY,
      target: this.canvasRef?.nativeElement,
    } as unknown as PointerEvent;
    const hit = this.pick(fake);
    if (!hit) {
      this.hint.set('Inspect · aucun objet');
      return;
    }
    if (this.isJarvisHoopHit(hit)) {
      this.hint.set('Jarvis · cliquez le cerceau pour activer');
      return;
    }
    const name = this.resolveName(hit);
    const entry = this.nodeMap.get(name);
    if (!entry) {
      this.hint.set('Inspect · aucun nœud');
      return;
    }
    this.selectObject(entry.obj, entry.node, false);
    this.openDetail.emit(entry.node);
    this.hint.set(`Inspect · ${entry.node.label}`);
  }

  private clearInspectLongPress() {
    if (this.inspectLongPress != null) {
      clearTimeout(this.inspectLongPress);
      this.inspectLongPress = null;
    }
  }

  private onKey = (ev: KeyboardEvent) => {
    if (this.isTypingTarget(ev.target)) return;
    const k = ev.key;
    if (this.bindMoveKey(k, true)) {
      ev.preventDefault();
      this.clearMoveTarget();
      return;
    }
    if (this.bindLookKey(k, true)) {
      ev.preventDefault();
      return;
    }
    if (k === 'Home' || k === 'r' || k === 'R') {
      this.resetView();
    } else if (k === '+' || k === '=' || k === 'NumpadAdd') {
      ev.preventDefault();
      this.zoomBy(0.85);
    } else if (k === '-' || k === '_' || k === '6' || k === 'NumpadSubtract') {
      ev.preventDefault();
      this.zoomBy(1.18);
    } else if (k === 'PageUp') {
      ev.preventDefault();
      this.focusNext(1);
    } else if (k === 'PageDown') {
      ev.preventDefault();
      this.focusNext(-1);
    } else if (k === 'm' || k === 'M' || k === 'b' || k === 'B') {
      this.toggleModify();
    } else if (k === 'o' || k === 'O') {
      this.toggleOrbit();
    } else if (k === '*' || k === 'NumpadMultiply' || ev.code === 'NumpadMultiply') {
      ev.preventDefault();
      if (!ev.repeat) this.toggleStarJoystick();
    } else if ((k === 'c' || k === 'C') && !ev.repeat && !this.modifyMode()) {
      // Incarnate chase (IJKL reserved for VIEW look)
      ev.preventDefault();
      this.enterIncarnateChase();
    } else if (k === 'q' || k === 'Q') {
      if (this.modifyMode()) this.cycleBuildPiece();
    } else if (k === ' ') {
      ev.preventDefault();
      if (!ev.repeat) this.triggerJump();
    } else if (k === 'f' || k === 'F') {
      if (this.modifyMode()) {
        ev.preventDefault();
        this.placeBuildBlock();
      }
    } else if (k === 'x' || k === 'X' || k === 'Backspace') {
      if (this.modifyMode()) {
        ev.preventDefault();
        this.breakBuildBlock();
      }
    } else if (k === 'Enter' && this.selected()) {
      this.openDetail.emit(this.selected()!);
    }
  };

  private onKeyUp = (ev: KeyboardEvent) => {
    if (this.isTypingTarget(ev.target)) return;
    this.bindMoveKey(ev.key, false);
    this.bindLookKey(ev.key, false);
  };

  private onGamepadConnected = (ev: GamepadEvent) => {
    this.gamepadIndex = ev.gamepad.index;
    this.hint.set(`Gamepad connected · ${ev.gamepad.id || 'gamepad'} · sticks + A to place`);
  };

  private onGamepadDisconnected = (ev: GamepadEvent) => {
    if (this.gamepadIndex === ev.gamepad.index) this.gamepadIndex = null;
    this.probeGamepads();
  };

  private resolveName(hit: THREE.Object3D): string {
    if (hit.name === 'minotor' || hit.parent?.name === 'minotor') return 'minotor';
    if (hit.name) return hit.name;
    return hit.parent?.name || '';
  }

  private pick(ev: PointerEvent | MouseEvent): THREE.Object3D | null {
    const canvas = this.canvasRef?.nativeElement;
    const camera = this.camera;
    if (!canvas || !camera) return null;
    const rect = canvas.getBoundingClientRect();
    this.pointer.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.pointer, camera);
    const hits = this.raycaster.intersectObjects(this.pickables, true);
    for (const h of hits) {
      let o: THREE.Object3D | null = h.object;
      while (o) {
        if (o.userData['pick']) return o;
        o = o.parent;
      }
    }
    return null;
  }

  private setHoverEmissive(obj: THREE.Object3D, on: boolean) {
    const mesh = obj instanceof THREE.Mesh ? obj : null;
    const mat = mesh?.material;
    if (mat && !Array.isArray(mat) && 'emissiveIntensity' in mat) {
      const m = mat as THREE.MeshStandardMaterial;
      if (on) {
        if (m.userData['ei'] == null) m.userData['ei'] = m.emissiveIntensity;
        m.emissiveIntensity = (m.userData['ei'] as number) + 0.25;
      } else if (m.userData['ei'] != null) {
        m.emissiveIntensity = m.userData['ei'] as number;
      }
    }
  }

  private paintSteps() {
    for (let i = 0; i < this.steps.length; i++) {
      const tone: StepTone = i < this.current ? 'past' : i === this.current ? 'now' : 'next';
      if (this.stepTones[i] !== tone) this.paintStep(i, tone);
    }
  }

  /** Claim / done → gold ring + glow intensity (immersion feedback). */
  private paintClaimGlow(active: boolean) {
    if (this.ring) {
      const rm = this.ring.material as THREE.MeshStandardMaterial;
      rm.emissive = new THREE.Color(active ? this.NOW : this.NEXT);
      rm.emissiveIntensity = active ? 0.85 : 0.2;
      rm.color = new THREE.Color(active ? this.NOW : this.NEXT);
    }
    if (this.glow) {
      this.glow.color = new THREE.Color(active ? this.NOW : this.BALTIC);
      this.glow.intensity = active ? 2.2 : 1.2;
    }
  }

  /** Place CDC GLTF silhouettes (tree / claim star / leaderboard column). */
  private async loadGltfDecor(scene: THREE.Scene) {
    const loader = new GLTFLoader();
    const jobs: Array<{ url: string; pos: THREE.Vector3; scale: number; label: string; kind: SpatialNode['kind'] }> = [
      {
        url: '/assets/gltf/07_arbre_year.gltf',
        pos: new THREE.Vector3(4.2, -0.6, -3.2),
        scale: 1.8,
        label: 'Arbre Year',
        kind: 'beacon',
      },
      {
        url: '/assets/gltf/03_etoile_claim.gltf',
        pos: new THREE.Vector3(-3.4, 1.2, -1.2),
        scale: 0.55,
        label: 'Claim star',
        kind: 'ring',
      },
      {
        url: '/assets/gltf/06_colonne_leaderboard.gltf',
        pos: new THREE.Vector3(-4.6, -1.0, -2.4),
        scale: 1.1,
        label: 'Colonne leaderboard',
        kind: 'beacon',
      },
      {
        url: '/assets/gltf/05_capsule_chrono.gltf',
        pos: new THREE.Vector3(2.8, 0.2, 1.6),
        scale: 0.7,
        label: 'Capsule chrono',
        kind: 'minotor',
      },
    ];

    for (const job of jobs) {
      if (this.disposed) return;
      try {
        const gltf = await loader.loadAsync(job.url);
        if (this.disposed) return;
        const root = gltf.scene;
        root.position.copy(job.pos);
        root.scale.setScalar(job.scale);
        root.traverse((obj) => {
          const mesh = obj as THREE.Mesh;
          if (mesh.isMesh) {
            mesh.castShadow = !this.lite;
            mesh.receiveShadow = !this.lite;
            mesh.userData['pick'] = true;
          }
        });
        root.name = job.label;
        scene.add(root);
        this.gltfRoots.push(root);
        this.registerPick(root, {
          id: `gltf-${job.label}`,
          kind: job.kind,
          label: job.label,
          meta: 'ASSET_3D · GLTF CDC',
        });
      } catch {
        /* procedural scene remains if asset missing */
      }
    }
    this.hint.set(
      `GLTF TreeYear · R4V3token ×${this.r4v3Tokens.tokenCount()} · orbite · claim sur l’anneau`,
    );
  }

  /**
   * La chimère validée (hôte × motif ROI × atlas) remplace le corps du PillzBot.
   * Le proxy de sélection et les déplacements restent ceux du bot.
   */
  private applyChimeraPillz(): void {
    const mino = this.mino;
    if (!mino || !this.instrument.pillzCommitted()) return;
    const org = findOrganism(this.instrument.selectedOrganismId());
    const motif = findMotif(this.instrument.selectedMotifId());
    const brain = findBrain(this.instrument.selectedBrainAtlasId());
    if (!org || !motif || !brain || org.status === 'locked') return;
    const key = `${org.id}|${motif.id}|${brain.key}`;
    if (key === this.chimeraKey) return;

    const previous = mino.getObjectByName('pillz-chimera');
    if (previous) {
      // Parent réel (pivot de célébration) : remove() direct ne détacherait pas.
      previous.parent?.remove(previous);
      this.disposeObject3D(previous);
    }
    for (const name of ['pillz-body', 'pillz-horn-l', 'pillz-horn-r']) {
      const part = mino.getObjectByName(name);
      if (!part) continue;
      part.parent?.remove(part);
      this.disposeObject3D(part);
    }

    const host = buildScientificAvatar(org.mesh, org.accent, org.status, org.id, 'organism');
    const hostBox = new THREE.Box3().setFromObject(host);
    const hostH = Math.max(0.05, hostBox.max.y - hostBox.min.y);
    const fit = 0.85 / hostH;
    host.scale.setScalar(fit);
    host.position.y = -0.36 - hostBox.min.y * fit;

    const circuit = buildScientificAvatar(motif.mesh, motif.accent, motif.status, motif.id, 'motif');
    circuit.scale.setScalar(0.22);
    circuit.position.set(0, 0.05, -0.02);
    const mind = new THREE.Mesh(
      new THREE.SphereGeometry(0.07, this.lite ? 8 : 14, this.lite ? 6 : 10),
      new THREE.MeshStandardMaterial({
        color: 0xc8e0f0,
        emissive: brain.accent,
        emissiveIntensity: 0.55,
        transparent: true,
        opacity: 0.72,
        roughness: 0.2,
        metalness: 0.35,
      }),
    );
    mind.name = 'pillz-atlas';
    mind.position.set(0, 0.28, 0.06);

    const chimera = new THREE.Group();
    chimera.name = 'pillz-chimera';
    chimera.add(host, circuit, mind);
    chimera.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (mesh.isMesh) mesh.castShadow = !this.lite;
    });
    // La chimère monte sur le pivot visuel : elle hérite spin/pop/hop des pulses.
    (this.pillzPivot ?? mino).add(chimera);
    this.chimeraKey = key;

    const entry = this.nodeMap.get('minotor');
    if (entry) {
      entry.node.label = `PillzBot · ${org.scientificName}`;
      entry.node.meta = `${motif.name} × ${brain.name}`;
      if (this.selected()?.id === 'minotor') this.selected.set(entry.node);
    }
    this.hint.set(`PillzBot · ${org.scientificName} × ${motif.name} × ${brain.name}`);
  }

  private disposeObject3D(root?: THREE.Object3D) {
    if (!root) return;
    root.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (mesh.isMesh) {
        mesh.geometry?.dispose();
        const mat = mesh.material;
        if (Array.isArray(mat)) mat.forEach((m) => m.dispose());
        else mat?.dispose();
      }
    });
  }

  private paintStep(index: number, tone: StepTone) {
    this.stepTones[index] = tone;
    const mesh = this.steps[index];
    const old = mesh.material as THREE.MeshStandardMaterial;
    const neu = (this.mats[tone] as THREE.MeshStandardMaterial).clone();
    mesh.material = neu;
    old.dispose();
    mesh.userData['tone'] = tone;
    const node: SpatialNode = {
      id: `step-${index}`,
      kind: 'step',
      index,
      label: `Palier ${index + 1}`,
      meta: this.stepMeta(index, tone),
    };
    this.nodeMap.set(node.id, { obj: mesh, node });
  }

  private cycleStepTone(index: number) {
    const order: StepTone[] = ['past', 'now', 'next'];
    const cur = this.stepTones[index];
    const next = order[(order.indexOf(cur) + 1) % order.length];
    this.stepTones[index] = next;
    const mesh = this.steps[index];
    const old = mesh.material as THREE.MeshStandardMaterial;
    const neu = (this.mats[next] as THREE.MeshStandardMaterial).clone();
    mesh.material = neu;
    old.dispose();
    mesh.userData['tone'] = next;
    const node: SpatialNode = {
      id: `step-${index}`,
      kind: 'step',
      index,
      label: `Marche ${index + 1}`,
      meta: this.stepMeta(index, next) + ' · edited',
    };
    this.nodeMap.set(node.id, { obj: mesh, node });
    this.selectObject(mesh, node, true);
    this.hint.set(`Edited · ${node.meta}`);
  }

  private isTypingTarget(target: EventTarget | null): boolean {
    const el = target as HTMLElement | null;
    return !!(
      el &&
      (el.tagName === 'INPUT' ||
        el.tagName === 'TEXTAREA' ||
        el.tagName === 'SELECT' ||
        el.isContentEditable)
    );
  }

  private bindMoveKey(key: string, down: boolean): boolean {
    const k = this.keys;
    switch (key) {
      case 'w':
      case 'W':
      case 'z':
      case 'Z':
        k.w = down;
        return true;
      case 's':
      case 'S':
        k.s = down;
        return true;
      case 'a':
      case 'A':
      case 'q':
      case 'Q':
        // Q/A strafe — Q also cycles build when modify + no hold; only bind as move if not modify solo tap
        if (key === 'q' || key === 'Q') {
          if (this.modifyMode() && !down) return false;
          if (this.modifyMode() && down && !k.a && !k.d && !k.w && !k.s) return false;
        }
        k.a = down;
        return true;
      case 'd':
      case 'D':
        k.d = down;
        return true;
      case 'ArrowUp':
        k.up = down;
        return true;
      case 'ArrowDown':
        k.down = down;
        return true;
      case 'ArrowLeft':
        k.left = down;
        return true;
      case 'ArrowRight':
        k.right = down;
        return true;
      default:
        return false;
    }
  }

  private bindLookKey(key: string, down: boolean): boolean {
    const k = this.keys;
    switch (key) {
      case 'i':
      case 'I':
        k.lookUp = down;
        return true;
      case 'k':
      case 'K':
        k.lookDown = down;
        return true;
      case 'j':
      case 'J':
        k.lookLeft = down;
        return true;
      case 'l':
      case 'L':
        k.lookRight = down;
        return true;
      default:
        return false;
    }
  }

  private syncJoystickVisuals(mx: number, my: number, vx: number, vy: number) {
    const sticks = this.joysticks();
    // Template order: bot MOVE, then VIEW
    sticks[0]?.setKnobVisual(mx, my);
    sticks[1]?.setKnobVisual(vx, vy);
    const mag = Math.hypot(mx, my);
    this.boostActive.set(mag >= WALK_RING);
  }

  /** Project PillzBot head → screen : bulle verbale sur la tête (toujours),
   *  mini MOVE stick par-dessus (vue OVNI incarnée uniquement). */
  private updateBotStickAnchor() {
    if (!this.mino || !this.camera || !this.canvasRef) {
      this.botStickVisible.set(false);
      this.bubbleVisible.set(false);
      return;
    }
    const canvas = this.canvasRef.nativeElement;
    const host = canvas.parentElement;
    if (!host) {
      this.botStickVisible.set(false);
      this.bubbleVisible.set(false);
      return;
    }
    this.botStickNdc.set(
      this.mino.position.x,
      this.mino.position.y + 0.72,
      this.mino.position.z,
    );
    this.botStickNdc.project(this.camera);
    const inFront = this.botStickNdc.z > -1 && this.botStickNdc.z < 1;
    const onScreen =
      this.botStickNdc.x > -1.15 &&
      this.botStickNdc.x < 1.15 &&
      this.botStickNdc.y > -1.2 &&
      this.botStickNdc.y < 1.2;
    if (!inFront || !onScreen) {
      this.botStickVisible.set(false);
      this.bubbleVisible.set(false);
      return;
    }
    const hostRect = host.getBoundingClientRect();
    const canvasRect = canvas.getBoundingClientRect();
    const sx = (this.botStickNdc.x * 0.5 + 0.5) * canvasRect.width;
    const sy = (-this.botStickNdc.y * 0.5 + 0.5) * canvasRect.height;
    // Bulle verbale : posée sur la tête projetée (le template la remonte
    // au-dessus avec sa queue vers le bot), visible même hors incarnation.
    this.bubbleX.set(sx + (canvasRect.left - hostRect.left));
    this.bubbleY.set(sy + (canvasRect.top - hostRect.top));
    this.bubbleVisible.set(true);
    if (!this.ovniMoveView()) {
      this.botStickVisible.set(false);
      return;
    }
    const x = sx + (canvasRect.left - hostRect.left) + BOT_STICK_OFFSET_X;
    const y = sy + (canvasRect.top - hostRect.top) + BOT_STICK_OFFSET_Y;
    this.botStickX.set(x);
    this.botStickY.set(y);
    this.botStickVisible.set(true);
  }

  private probeGamepads() {
    if (typeof navigator === 'undefined' || !navigator.getGamepads) return;
    const pads = navigator.getGamepads();
    for (const pad of pads) {
      if (pad) {
        this.gamepadIndex = pad.index;
        return;
      }
    }
    this.gamepadIndex = null;
  }

  private mergeControlInputs() {
    let mx = 0;
    let my = 0;
    let vx = 0;
    let vy = 0;
    const star = this.starJoystick();

    if (!star && this.stickMove.active) {
      mx = this.stickMove.x;
      my = this.stickMove.y;
    }
    if (!star && this.stickView.active) {
      vx = this.stickView.yaw;
      vy = this.stickView.pitch;
    }

    const k = this.keys;
    const keyMx = (k.d || k.right ? 1 : 0) + (k.a || k.left ? -1 : 0);
    const keyMy = (k.w || k.up ? 1 : 0) + (k.s || k.down ? -1 : 0);
    const keyVx = (k.lookRight ? 1 : 0) + (k.lookLeft ? -1 : 0);
    const keyVy = (k.lookUp ? 1 : 0) + (k.lookDown ? -1 : 0);

    // * mode: keyboard fully owns the virtual joysticks
    if (star) {
      if (keyMx || keyMy) {
        const len = Math.hypot(keyMx, keyMy) || 1;
        mx = keyMx / len;
        my = keyMy / len;
      }
      if (keyVx || keyVy) {
        const len = Math.hypot(keyVx, keyVy) || 1;
        vx = keyVx / len;
        vy = keyVy / len;
      }
      this.syncJoystickVisuals(mx, my, vx, vy);
    } else if (!this.stickMove.active && (keyMx || keyMy)) {
      const len = Math.hypot(keyMx, keyMy) || 1;
      mx = keyMx / len;
      my = keyMy / len;
    }
    if (!star && !this.stickView.active && (keyVx || keyVy)) {
      const len = Math.hypot(keyVx, keyVy) || 1;
      vx = keyVx / len;
      vy = keyVy / len;
    }

    const pad = this.readGamepad();
    if (pad) {
      if (!this.stickMove.active && !(keyMx || keyMy) && pad.move.active) {
        mx = pad.move.x;
        my = pad.move.y;
      }
      if (!this.stickView.active && !(keyVx || keyVy) && pad.view.active) {
        vx = pad.view.yaw;
        vy = pad.view.pitch;
      }
      if (pad.place) {
        if (this.modifyMode()) {
          if (this.placeCooldown <= 0) this.placeBuildBlock();
        } else {
          this.triggerJump();
        }
      }
      if (pad.break && this.modifyMode()) this.breakBuildBlock();
      if (pad.cycle && this.modifyMode()) this.cycleBuildPiece();
    }

    const moveMag = Math.hypot(mx, my);
    this.moveInput =
      moveMag > 0.001
        ? { x: mx, y: my, magnitude: Math.min(1, moveMag), active: true }
        : { x: 0, y: 0, magnitude: 0, active: false };
    const viewMag = Math.hypot(vx, vy);
    this.viewInput =
      viewMag > 0.001
        ? { yaw: vx, pitch: vy, magnitude: Math.min(1, viewMag), active: true }
        : { yaw: 0, pitch: 0, magnitude: 0, active: false };
  }

  private readGamepad(): {
    move: MoveInput;
    view: ViewInput;
    place: boolean;
    break: boolean;
    cycle: boolean;
  } | null {
    if (typeof navigator === 'undefined' || !navigator.getGamepads) return null;
    if (this.gamepadIndex == null) this.probeGamepads();
    if (this.gamepadIndex == null) return null;
    const pad = navigator.getGamepads()[this.gamepadIndex];
    if (!pad) return null;

    const dead = 0.18;
    const ax = (i: number) => {
      const v = pad.axes[i] ?? 0;
      return Math.abs(v) < dead ? 0 : v;
    };
    // Standard mapping: 0/1 left stick, 2/3 right stick
    let lx = ax(0);
    let ly = -ax(1);
    let rx = ax(2);
    let ry = -ax(3);
    const moveMag = Math.hypot(lx, ly);
    const viewMag = Math.hypot(rx, ry);
    if (moveMag > 1) {
      lx /= moveMag;
      ly /= moveMag;
    }
    if (viewMag > 1) {
      rx /= viewMag;
      ry /= viewMag;
    }

    const pressed = (i: number) => !!pad.buttons[i]?.pressed;
    const edge = (name: 'place' | 'break' | 'cycle', down: boolean) => {
      const was = this.padEdges[name];
      this.padEdges[name] = down;
      return down && !was;
    };
    const place = edge('place', pressed(0)); // A / cross
    const brk = edge('break', pressed(1)); // B / circle
    const cycle = edge('cycle', pressed(3)); // Y / triangle
    if (moveMag > dead) this.clearMoveTarget();

    return {
      move:
        moveMag > dead
          ? { x: lx, y: ly, magnitude: Math.min(1, moveMag), active: true }
          : { x: 0, y: 0, magnitude: 0, active: false },
      view:
        viewMag > dead
          ? { yaw: rx, pitch: ry, magnitude: Math.min(1, viewMag), active: true }
          : { yaw: 0, pitch: 0, magnitude: 0, active: false },
      place,
      break: brk,
      cycle,
    };
  }

  private tryClickPosition(ev: PointerEvent | MouseEvent) {
    const point = this.raycastGround(ev);
    if (!point) return;
    this.setMoveTarget(point.x, point.y, point.z);
  }

  private raycastGround(ev: PointerEvent | MouseEvent): THREE.Vector3 | null {
    const canvas = this.canvasRef?.nativeElement;
    const camera = this.camera;
    if (!canvas || !camera) return null;
    const rect = canvas.getBoundingClientRect();
    this.pointer.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.pointer, camera);

    // Prefer mesh hits (steps / ground / blocks)
    const hits = this.raycaster.intersectObjects(
      [...this.steps, ...this.userBlocks.values(), ...(this.nodeMap.get('ground') ? [this.nodeMap.get('ground')!.obj] : [])],
      true,
    );
    for (const h of hits) {
      return h.point.clone();
    }

    // Fallback infinite plane at ground height
    const y = this.steps[this.current]?.position.y ?? -1.42;
    this.groundPlane.constant = -y;
    if (this.raycaster.ray.intersectPlane(this.groundPlane, this.groundHit)) {
      return this.groundHit.clone();
    }
    return null;
  }

  private setMoveTarget(x: number, y: number, z: number, stepIndex?: number) {
    const gy = this.groundYAt(x, z);
    this.moveTarget = new THREE.Vector3(x, Math.max(y, gy + 0.14), z);
    this.minoFree = true;
    this.atPickup = false;
    this.posPulse = 0;
    if (this.posMarker) {
      this.posMarker.visible = true;
      this.posMarker.position.set(x, gy + 0.02, z);
    }
    if (stepIndex != null) {
      // Soft occupy for HUD without snapping body yet
      if (stepIndex !== this.current) {
        this.current = stepIndex;
        this.paintSteps();
      }
    }
    this.hint.set('Positionnement · PillzBot en route');
  }

  private clearMoveTarget() {
    this.moveTarget = null;
    if (this.posMarker) this.posMarker.visible = false;
  }

  private spawnPosMarker(scene: THREE.Scene) {
    const group = new THREE.Group();
    group.name = 'pos-marker';
    group.visible = false;
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.18, 0.32, 48),
      new THREE.MeshBasicMaterial({
        color: this.NOW,
        transparent: true,
        opacity: 0.85,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    ring.rotation.x = -Math.PI / 2;
    const ripple = new THREE.Mesh(
      new THREE.RingGeometry(0.2, 0.26, 48),
      new THREE.MeshBasicMaterial({
        color: this.NEXT,
        transparent: true,
        opacity: 0.55,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    ripple.rotation.x = -Math.PI / 2;
    ripple.position.y = 0.01;
    const core = new THREE.Mesh(
      new THREE.CircleGeometry(0.08, 24),
      new THREE.MeshBasicMaterial({
        color: this.NOW,
        transparent: true,
        opacity: 0.9,
        depthWrite: false,
      }),
    );
    core.rotation.x = -Math.PI / 2;
    core.position.y = 0.015;
    group.add(ring, ripple, core);
    scene.add(group);
    this.posMarker = group;
    this.posRipple = ripple;
  }

  private updatePosMarker(t: number) {
    if (!this.posMarker?.visible || !this.posRipple) return;
    this.posPulse += 0.016;
    const wave = (this.posPulse % 1.1) / 1.1;
    const s = 1 + wave * 2.4;
    this.posRipple.scale.setScalar(s);
    const mat = this.posRipple.material as THREE.MeshBasicMaterial;
    mat.opacity = 0.55 * (1 - wave);
    this.posMarker.rotation.y = t * 1.4;
  }

  /** Traînée R4V3chain : l’O.V.N.I. (PillzBot) ramasse les jetons qu’il traverse. */
  private harvestTokens(): void {
    const body = this.mino;
    if (!body) return;
    const x = body.position.x;
    const z = body.position.z;
    if (!Number.isFinite(this.collectX)) {
      this.collectX = x;
      this.collectZ = z;
      return;
    }
    const n = this.r4v3Tokens.collectAlong(this.collectX, this.collectZ, x, z);
    this.collectX = x;
    this.collectZ = z;
    if (n <= 0) return;
    this.hint.set(n > 1 ? `+${n} M4T3R · R4V3 tokens picked up` : '+1 M4T3R · R4V3 token picked up');
    const bal = this.auth.user()?.m4t3r_balance;
    if (bal != null) this.auth.setBalance(bal + n);
  }

  private applyMoveTarget(dt: number, t: number) {
    if (!this.moveTarget || !this.mino) return;
    if (this.moveInput.active && this.moveInput.magnitude >= MOVE_DEAD) {
      this.clearMoveTarget();
      return;
    }
    const target = this.moveTarget;
    const dx = target.x - this.mino.position.x;
    const dz = target.z - this.mino.position.z;
    const dist = Math.hypot(dx, dz);
    if (dist < 0.08) {
      this.mino.position.x = target.x;
      this.mino.position.z = target.z;
      this.clearMoveTarget();
      if (this.grounded) this.snapToNearestStepIfClose();
      this.hint.set('Position atteinte · sticks / WASD / pad · Espace saute');
      return;
    }
    const speed = dist > 1.5 ? RUN_SPEED : WALK_SPEED * 1.15;
    const step = Math.min(dist, speed * dt);
    this.mino.position.x += (dx / dist) * step;
    this.mino.position.z += (dz / dist) * step;
    this.mino.rotation.y = Math.atan2(dx, dz);
    this.aimYaw = this.mino.rotation.y;
  }

  private spawnGhost(scene: THREE.Scene) {
    const geo = this.geometryForPiece('floor');
    const mat = new THREE.MeshStandardMaterial({
      color: this.NOW,
      emissive: this.NOW,
      emissiveIntensity: 0.35,
      metalness: 0.35,
      roughness: 0.4,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    });
    const ghost = new THREE.Mesh(geo, mat);
    ghost.name = 'build-ghost';
    ghost.visible = false;
    ghost.renderOrder = 5;
    scene.add(ghost);
    this.ghost = ghost;
  }

  private refreshGhostGeometry() {
    if (!this.ghost) return;
    const old = this.ghost.geometry;
    this.ghost.geometry = this.geometryForPiece(this.buildPiece());
    old.dispose();
  }

  private geometryForPiece(piece: BuildPiece): THREE.BufferGeometry {
    switch (piece) {
      case 'wall':
        return new THREE.BoxGeometry(GRID * 0.92, GRID * 1.15, GRID * 0.22);
      case 'stair':
        return new THREE.BoxGeometry(GRID * 0.92, GRID * 0.42, GRID * 0.92);
      case 'pyramid':
        return new THREE.ConeGeometry(GRID * 0.55, GRID * 0.95, 4);
      default:
        return new THREE.BoxGeometry(GRID * 0.92, GRID * 0.28, GRID * 0.92);
    }
  }

  private applyViewStick(dt: number) {
    if (!this.controls || !this.camera || !this.viewInput.active) return;
    this.flying = false;
    if (this.autoOrbit()) {
      this.autoOrbit.set(false);
      this.controls.autoRotate = false;
    }
    const yawSpeed = 2.6;
    const pitchSpeed = 1.7;
    this.viewOffset.copy(this.camera.position).sub(this.controls.target);
    this.viewSpherical.setFromVector3(this.viewOffset);
    this.viewSpherical.theta -= this.viewInput.yaw * yawSpeed * dt;
    this.viewSpherical.phi = THREE.MathUtils.clamp(
      this.viewSpherical.phi - this.viewInput.pitch * pitchSpeed * dt,
      this.controls.minPolarAngle,
      this.controls.maxPolarAngle,
    );
    this.viewSpherical.makeSafe();
    this.viewOffset.setFromSpherical(this.viewSpherical);
    this.camera.position.copy(this.controls.target).add(this.viewOffset);
    this.camera.lookAt(this.controls.target);
    this.aimYaw = this.viewSpherical.theta;
  }

  private triggerJump() {
    if (!this.mino || !this.grounded) return;
    this.grounded = false;
    this.jumpVel = JUMP_SPEED;
    this.minoFree = true;
    this.hint.set('Saut · PillzBot');
  }

  /** Vertical jump + gravity; call after horizontal move each frame. */
  private applyJump(dt: number, t: number) {
    if (!this.mino) return;
    const floor = this.groundYAt(this.mino.position.x, this.mino.position.z) + FOOT_Y;

    if (!this.grounded) {
      this.jumpVel -= GRAVITY * dt;
      this.mino.position.y += this.jumpVel * dt;
      // squash/stretch feel
      this.mino.scale.set(1, Math.max(0.82, 1 + this.jumpVel * 0.02), 1);
      if (this.mino.position.y <= floor) {
        this.mino.position.y = floor;
        this.jumpVel = 0;
        this.grounded = true;
        this.mino.scale.set(1, 1, 1);
      }
      return;
    }

    this.mino.scale.set(1, 1, 1);
    const bob = Math.sin(t * 2.2) * (this.moveInput.active ? 0.04 : 0.06);
    this.mino.position.y = floor + bob;
  }

  private applyMoveStick(dt: number, t: number) {
    if (!this.mino || !this.camera || !this.steps[this.current]) return;
    const base = this.steps[this.current];
    const move = this.moveInput;

    if (!move.active || move.magnitude < MOVE_DEAD) {
      if (this.moveTarget) {
        this.stairCarry = 0;
        return;
      }
      if (!this.minoFree) {
        this.mino.position.x = THREE.MathUtils.lerp(this.mino.position.x, base.position.x, 0.1);
        this.mino.position.z = THREE.MathUtils.lerp(this.mino.position.z, base.position.z, 0.1);
        if (this.grounded) {
          this.mino.rotation.y = Math.sin(t * 0.9) * 0.22;
        }
      } else if (this.grounded) {
        this.snapToNearestStepIfClose();
      }
      this.stairCarry = 0;
      return;
    }

    this.minoFree = true;
    this.atPickup = false;
    this.camera.getWorldDirection(this.camFwd);
    this.camFwd.y = 0;
    if (this.camFwd.lengthSq() < 1e-6) this.camFwd.set(0, 0, -1);
    this.camFwd.normalize();
    this.camRight.set(this.camFwd.z, 0, -this.camFwd.x);

    // R4V3chain gait: past walkRing → runMultiplier boost
    const speed = move.magnitude >= WALK_RING ? RUN_SPEED : WALK_SPEED;
    this.moveTmp
      .set(0, 0, 0)
      .addScaledVector(this.camRight, move.x)
      .addScaledVector(this.camFwd, move.y)
      .multiplyScalar(speed * dt);
    this.mino.position.x += this.moveTmp.x;
    this.mino.position.z += this.moveTmp.z;
    if (this.moveTmp.lengthSq() > 1e-8) {
      this.mino.rotation.y = Math.atan2(this.moveTmp.x, this.moveTmp.z);
      this.aimYaw = this.mino.rotation.y;
    }

    // Stair axis snap: accumulate along staircase diagonal when stick aligns
    const stairDir = new THREE.Vector3(0.54, 0, -0.34).normalize();
    const along = this.moveTmp.clone().normalize().dot(stairDir);
    this.stairCarry += along * move.magnitude * dt;
    if (this.stairCarry > 0.55) {
      this.stairCarry = 0;
      this.occupy(this.current + 1);
      this.minoFree = false;
    } else if (this.stairCarry < -0.55) {
      this.stairCarry = 0;
      this.occupy(this.current - 1);
      this.minoFree = false;
    }

    // Fortnite-style auto place while sprinting in build mode
    if (this.modifyMode() && move.magnitude > 0.82 && this.placeCooldown <= 0) {
      this.commitGhost(false);
    }
  }

  private groundYAt(x: number, z: number): number {
    const reach = 0.82;
    let bestY = TY_GROUND_Y;
    let best = reach * reach;
    for (const step of this.steps) {
      const dx = step.position.x - x;
      const dz = step.position.z - z;
      const d = dx * dx + dz * dz;
      if (d < best) {
        best = d;
        bestY = step.position.y;
      }
    }
    for (const mesh of this.userBlocks.values()) {
      if (mesh.userData['piece'] === 'wall') continue;
      const dx = mesh.position.x - x;
      const dz = mesh.position.z - z;
      const d = dx * dx + dz * dz;
      if (d < best && d < GRID * GRID) {
        best = d;
        bestY = mesh.position.y + (mesh.userData['top'] as number);
      }
    }
    return bestY;
  }

  private snapToNearestStepIfClose() {
    if (!this.mino) return;
    let best = -1;
    let bestD = 0.55 * 0.55;
    for (let i = 0; i < this.steps.length; i++) {
      const s = this.steps[i];
      const dx = s.position.x - this.mino.position.x;
      const dz = s.position.z - this.mino.position.z;
      const d = dx * dx + dz * dz;
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    }
    if (best >= 0 && best !== this.current) {
      this.occupy(best);
      this.minoFree = false;
    }
  }

  private updateGhost(t: number) {
    if (!this.ghost || !this.mino) return;
    if (!this.modifyMode()) {
      this.ghost.visible = false;
      return;
    }
    this.ghost.visible = true;
    const yaw = this.viewInput.active ? this.aimYaw : this.mino.rotation.y;
    const fx = Math.sin(yaw);
    const fz = Math.cos(yaw);
    const piece = this.buildPiece();
    const ox = this.mino.position.x + fx * GRID;
    const oz = this.mino.position.z + fz * GRID;
    const gx = Math.round(ox / GRID) * GRID;
    const gz = Math.round(oz / GRID) * GRID;
    let gy = this.groundYAt(gx, gz);
    if (piece === 'floor') gy += GRID * 0.14;
    else if (piece === 'wall') gy += GRID * 0.58;
    else if (piece === 'stair') gy += GRID * 0.28;
    else gy += GRID * 0.48;

    this.ghost.position.set(gx, gy, gz);
    this.ghost.rotation.y = Math.round(yaw / (Math.PI / 2)) * (Math.PI / 2);
    if (piece === 'pyramid') this.ghost.rotation.y += Math.PI / 4;
    const mat = this.ghost.material as THREE.MeshStandardMaterial;
    mat.opacity = 0.35 + Math.sin(t * 6) * 0.08;
    this.ghostKey = `${Math.round(gx / GRID)}:${Math.round(gy / GRID)}:${Math.round(gz / GRID)}:${piece}`;

    // AIM stick in build: rotate piece + rapid place when pushed hard
    if (this.viewInput.active && this.viewInput.magnitude > 0.85 && this.placeCooldown <= 0) {
      this.commitGhost(false);
    }
  }

  private commitGhost(force: boolean) {
    if (!this.modifyMode() || !this.ghost || !this.scene) return;
    if (!force && this.placeCooldown > 0) return;
    const key = this.ghostKey;
    if (!key) return;
    if (this.userBlocks.has(key)) {
      if (force) this.hint.set('Already placed · aim at an empty cell');
      return;
    }
    const piece = this.buildPiece();
    const mat = (this.mats.now as THREE.MeshStandardMaterial).clone();
    mat.transparent = false;
    mat.opacity = 1;
    mat.emissiveIntensity = 0.12;
    const mesh = new THREE.Mesh(this.geometryForPiece(piece), mat);
    mesh.position.copy(this.ghost.position);
    mesh.rotation.copy(this.ghost.rotation);
    mesh.castShadow = !this.lite;
    mesh.receiveShadow = !this.lite;
    mesh.name = `block-${key}`;
    mesh.userData['pick'] = true;
    mesh.userData['piece'] = piece;
    mesh.userData['top'] =
      piece === 'wall' ? GRID * 0.55 : piece === 'pyramid' ? GRID * 0.45 : GRID * 0.2;
    this.scene.add(mesh);
    this.userBlocks.set(key, mesh);
    this.registerPick(mesh, {
      id: mesh.name,
      kind: 'block',
      label: `Block ${this.buildPieceLabel()}`,
      meta: `Build · ${piece} · Fortnite rapide`,
    });
    this.placeCooldown = PLACE_COOLDOWN_S;
    this.hint.set(`Placed · ${this.buildPieceLabel()} · hold the stick to build fast`);
    this.selectObject(mesh, this.nodeMap.get(mesh.name)!.node, false);
  }

  private removeUserBlock(key: string, mesh: THREE.Mesh) {
    this.scene?.remove(mesh);
    mesh.geometry.dispose();
    (mesh.material as THREE.Material).dispose();
    this.userBlocks.delete(key);
    this.nodeMap.delete(mesh.name);
    const idx = this.pickables.indexOf(mesh);
    if (idx >= 0) this.pickables.splice(idx, 1);
  }

  private nearestStepToGhost(): number | null {
    if (!this.ghost) return null;
    let best = -1;
    let bestD = GRID * GRID * 1.6;
    for (let i = 0; i < this.steps.length; i++) {
      const s = this.steps[i];
      const dx = s.position.x - this.ghost.position.x;
      const dz = s.position.z - this.ghost.position.z;
      const d = dx * dx + dz * dz;
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    }
    return best >= 0 ? best : null;
  }

  private isJarvisHoopHit(hit: THREE.Object3D | null): boolean {
    let node: THREE.Object3D | null = hit;
    while (node) {
      if (node.userData['jarvisHoop']) return true;
      node = node.parent;
    }
    return false;
  }

  /**
   * Célébration ex-jeton central R4V3, même table que `triggerPulse` du jeton :
   * spin (tours entiers, retour à l'orientation de base), pop, hop, éclair
   * teinté de l'accent — appliqués au pivot visuel, jamais au groupe gameplay.
   */
  private triggerPillzPulse(pulse: TokenFxPulse): void {
    if (this.disposed || this.pillzReducedMotion) return;
    const dir = pulse.dir ?? 1;
    const base =
      pulse.kind === 'step'
        ? 0.1
        : pulse.kind === 'validate' || pulse.kind === 'dice' || pulse.kind === 'plan'
          ? 0.3
          : pulse.kind === 'axis' || pulse.kind === 'pick'
            ? 0.2
            : 0.16;
    const turns = Math.min(3, base * 5 * (pulse.big ? 2.1 : 1));
    const now = performance.now();
    this.pillzSpinFrom = this.pillzSpinCurrent;
    this.pillzSpinTo = this.pillzSpinFrom + dir * turns * Math.PI * 2;
    this.pillzSpinStart = now;
    this.pillzSpinMs = pulse.big ? 850 : 620;
    this.pillzPopT = 1;
    this.pillzBright = pulse.big ? 1.4 : 0.8;
    this.pillzHopStart = now;
    this.pillzHopMs = pulse.big ? 850 : 520;
    this.pillzHopAmp = pulse.big ? 0.3 : 0.15;
    if (pulse.accent !== undefined) {
      this.pillzAccentHex = pulse.accent;
      this.pillzAccentColor.setHex(pulse.accent);
    }
  }

  /** Joue spin/pop/hop du pivot PillzBot (appelé chaque frame, avant glow/anneau/cerceau). */
  private applyPillzCelebration(dt: number): void {
    const pivot = this.pillzPivot;
    if (!pivot || this.pillzReducedMotion) return;
    const now = performance.now();
    if (this.pillzSpinStart > 0) {
      const u = Math.min(1, (now - this.pillzSpinStart) / this.pillzSpinMs);
      const eased = 1 - Math.pow(1 - u, 3);
      const ang = this.pillzSpinFrom + (this.pillzSpinTo - this.pillzSpinFrom) * eased;
      pivot.rotation.y = ang;
      this.pillzSpinCurrent = ang;
      if (u >= 1) {
        // Tours entiers : retour exact à l'orientation de base (2π ≡ 0).
        const twoPi = Math.PI * 2;
        const norm = ((this.pillzSpinTo % twoPi) + twoPi) % twoPi;
        pivot.rotation.y = norm;
        this.pillzSpinCurrent = norm;
        this.pillzSpinFrom = norm;
        this.pillzSpinTo = norm;
        this.pillzSpinStart = 0;
      }
    }
    if (this.pillzPopT > 0.01) {
      pivot.scale.setScalar(1 + this.pillzPopT * 0.16);
      this.pillzPopT *= Math.pow(0.9, dt * 60);
    } else if (pivot.scale.x !== 1) {
      pivot.scale.setScalar(1);
    }
    const hopU = this.pillzHopStart > 0 ? (now - this.pillzHopStart) / this.pillzHopMs : 1;
    pivot.position.y = hopU < 1 ? Math.sin(hopU * Math.PI) * this.pillzHopAmp : 0;
    if (this.pillzBright > 0.01) this.pillzBright *= Math.pow(0.92, dt * 60);
  }

  /** Clic sur le cerceau autour de PillzBot = mode Jarvis on/off. */
  private toggleJarvisFromHoop(): void {
    const mode = this.jarvis.activateFromClick();
    this.hint.set(
      mode === 'on'
        ? 'Jarvis · à votre disposition, monsieur'
        : mode === 'off'
          ? 'Jarvis · mode coupé'
          : 'Jarvis · voix indisponible ici',
    );
  }

  private selectObject(obj: THREE.Object3D, node: SpatialNode, fly = false) {
    this.selected.set(node);
    this.nodeSelect.emit(node);
    this.hint.set(`${node.label} · ${node.meta}`);
    // Bulle verbale de PillzBot → `$ dialogue` du shell Ubuntu.
    this.spatialBus.say([
      `$ ${node.kind.toUpperCase()} · ${node.label}`,
      `$ ${node.meta}`,
    ]);

    // Le cerceau ne s'ouvre pas en drawer : seul le tap direct bascule Jarvis.
    if (node.kind === 'jarvis') {
      this.hint.set('Jarvis · cliquez le cerceau autour de PillzBot');
      return;
    }

    if (this.outline) {
      this.outline.parent?.remove(this.outline);
      this.outline.geometry.dispose();
      (this.outline.material as THREE.Material).dispose();
      this.outline = undefined;
    }
    const targetMesh =
      obj instanceof THREE.Mesh
        ? obj
        : (obj.children.find((c) => c instanceof THREE.Mesh) as THREE.Mesh | undefined);
    if (targetMesh?.geometry && node.kind !== 'dust' && node.kind !== 'ground') {
      const outline = new THREE.LineSegments(
        new THREE.EdgesGeometry(targetMesh.geometry),
        new THREE.LineBasicMaterial({ color: 0xffe08a, transparent: true, opacity: 0.95 }),
      );
      outline.scale.setScalar(1.045);
      targetMesh.add(outline);
      this.outline = outline;
    }

    // Incarnate PillzBot → Egg Hunt first-view chase on the token grid
    if (node.kind === 'minotor') {
      this.enterIncarnateChase();
      return;
    }

    if (fly && node.kind !== 'dust') {
      const world = new THREE.Vector3();
      obj.getWorldPosition(world);
      this.focusTarget.copy(world);
      const offset = new THREE.Vector3(1.7, 1.9, 2.9);
      if (node.kind === 'ring') offset.set(1.05, 2.1, 2.5);
      if (node.kind === 'beacon') offset.set(1.1, 1.6, 2.2);
      if (node.kind === 'light') offset.set(2.2, 2.5, 3.2);
      this.focusCam.copy(world).add(offset);
      this.flying = true;
    }
  }

  /** Bascule la vue déplaçable OVNI : menu nav + joysticks visibles seulement quand elle est active. */
  private setOvniMoveView(on: boolean) {
    if (this.ovniMoveView() === on) return;
    this.ovniMoveView.set(on);
    if (!on) {
      this.botStickVisible.set(false);
      this.boostActive.set(false);
      this.stickMove = { x: 0, y: 0, magnitude: 0, active: false };
      this.stickView = { yaw: 0, pitch: 0, magnitude: 0, active: false };
    }
  }

  /** Embody PillzBot: free roam on Egg Hunt quadrillé + chase / first-view cam. */
  private enterIncarnateChase() {
    if (!this.mino || !this.camera || !this.controls) return;
    this.clearMoveTarget();
    this.minoFree = true;
    this.flying = false;
    this.gesturing = false;
    this.controls.autoRotate = false;
    this.controls.enableDamping = false;
    this.camera.fov = this.compact ? 62 : 72;
    this.camera.updateProjectionMatrix();
    if (this.scene) this.scene.fog = new THREE.FogExp2(0xe9eff5, 0.018);
    const yaw = this.mino.rotation.y;
    this.camera.position.set(
      this.mino.position.x - Math.sin(yaw) * 1.85,
      this.mino.position.y + 1.12,
      this.mino.position.z - Math.cos(yaw) * 1.85,
    );
    this.controls.target.set(
      this.mino.position.x + Math.sin(yaw) * 1.35,
      this.mino.position.y + 0.55,
      this.mino.position.z + Math.cos(yaw) * 1.35,
    );
    this.camera.lookAt(this.controls.target);
    this.controls.update();
    this.focusCam.copy(this.camera.position);
    this.focusTarget.copy(this.controls.target);
    this.incarnateChase = true;
    this.incarnateEntered = true;
    this.setOvniMoveView(true);
    this.hint.set('First view · PillzBot · gridded floor · R4V3token');
  }
}
