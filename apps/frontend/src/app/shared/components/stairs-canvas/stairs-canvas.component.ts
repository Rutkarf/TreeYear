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
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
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
import { R4v3TokenField, TY_GROUND_Y } from './r4v3-token-field';
import {
  DAY_CELL_SIZE,
  MAP_COLS,
  MAP_HEIGHT,
  MAP_ROWS,
  MAP_WIDTH,
  SLOTS_PER_DAY,
  currentSlotIndex,
  parisDayKey,
  reliefHeightAtWorld,
  slotIdFor,
  slotIndexFromCell,
  slotInfo,
  slotReliefHeightM,
  slotToWorld,
  worldToSlot,
} from '../../day-map-layout';
import { isLowPerf } from '../../../core/perf-profile';
import { InstrumentStore } from '../../../core/instrument.store';
import { findOrganism } from '../../../organism-select/organism-catalog';
import { findBrain, findMotif } from '../../../organism-select/hybrid-composition';
import { buildScientificAvatar } from '../../../organism-select/kingdom-avatars';
import { SpatialBus } from '../../../core/services/spatial-bus.service';
import {
  R4v3TokenFxService,
  type TokenFxPulse,
} from '../../../core/services/r4v3-token-fx.service';
import { StarConquestJarvisService } from '../../../star-conquest/star-conquest-jarvis.service';

export interface SpatialNode {
  id: string;
  kind: 'minotor' | 'ring' | 'light' | 'ground' | 'beacon' | 'dust' | 'block' | 'jarvis';
  label: string;
  meta: string;
  index?: number;
  history?: BlockHistory;
}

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
/**
 * OVNI visuel : volume global −1/3 (échelle uniforme ∛(2/3) ≈ 0,874).
 * On ne touche qu'au pivot visuel : le proxy de clic, la lumière et les
 * déplacements (racine `mino`) restent inchangés.
 */
const PILLZ_VISUAL_SCALE = Math.cbrt(2 / 3);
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
    'Mini stick on PillzBot · mic grafted on PillzBot = Jarvis voice · C incarnate · * keyboard · Space jumps',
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
  private mino?: THREE.Group;
  /** Dernière chimère montée sur le PillzBot, pour ne pas reconstruire à chaque frame. */
  private chimeraKey = '';
  private readonly instrument = inject(InstrumentStore);
  private readonly spatialBus = inject(SpatialBus);
  private lastSlotDialogueKey = '';
  /** Pivot visuel de célébration (ex-jeton central) : sous-groupe du
   *  PillzBot portant corps/chimère — le groupe `mino` reste dédié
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
  /** Bouton vocal greffé physiquement sur PillzBot : groupe micro + matériaux live. */
  private readonly jarvis = inject(StarConquestJarvisService);
  private micGraft?: THREE.Group;
  private micRing?: THREE.Mesh;
  private micHeadMat?: THREE.MeshStandardMaterial;
  private micRingMat?: THREE.MeshStandardMaterial;
  private micLedMat?: THREE.MeshStandardMaterial;
  private micLive = false;
  /** Onde vocale du micro greffé : arcs ))) + ripple, teinte pilotée par l'état Jarvis. */
  private micWaveArcs: THREE.Mesh[] = [];
  private micWaveMats: THREE.MeshBasicMaterial[] = [];
  private micRipple?: THREE.Mesh;
  private micRippleMat?: THREE.MeshBasicMaterial;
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
  private readonly timer = new THREE.Timer();
  /** R4V3chain standing hexagonal coins — one per floor grid square */
  private r4v3Tokens = new R4v3TokenField();
  private collectX = Number.NaN;
  private collectZ = Number.NaN;
  private ground?: THREE.Mesh;
  /** Instanced day-map slabs (288 × 5mn) — repainted on minute/claim change and when the OVNI crosses a tile. */
  private dayTiles?: THREE.InstancedMesh;
  /** Étiquettes HH:MM fusionnées (4 sommets par carreau, dans l'ordre des slots) — leurs Y suivent la respiration à ~30 Hz. */
  private dayLabels?: THREE.Mesh;
  /** Horloge de la vague des carreaux (secondes, posée chaque frame de la boucle animate). */
  private waveTime = 0;
  /** Accumulateur du rafraîchissement vague à ~30 Hz (le souffle est lent : 60 Hz est du gaspillage CPU). */
  private waveUpdateAcc = 0;
  /** Cache monde par slot (rempli une fois) : la boucle vague ne doit pas allouer d'objet par slot. */
  private readonly dayTileWorldX = new Float32Array(SLOTS_PER_DAY);
  private readonly dayTileWorldZ = new Float32Array(SLOTS_PER_DAY);
  private dayTileWorldReady = false;
  private readonly dayTileDummy = new THREE.Object3D();
  private readonly dayTileColor = new THREE.Color();
  private dayNowSlot = -1;
  /** Slot exact sous l'O.V.N.I. (sa case est OR) ; -1 = hors carte / pas encore posé. */
  private dayOvniSlot = -1;
  /** Élévation au double-clic : hauteur bonus (m) du carreau surélevé. */
  private readonly tileElevationM = 0.45;
  private elevSlot = -1;
  private elevFromM = 0;
  private elevStartS = 0;
  private prevElevSlot = -1;
  private prevElevFromM = 0;
  private prevElevStartS = 0;
  /** Slot de spawn : référence « home » de l'historique (ex-palier central, transféré aux carreaux). */
  private homeSlot = -1;
  private seenGotoSeq = 0;
  private dayClockAcc = 0;
  /** Slots of today already claimed on the backend (`m4t3r_claimed`). */
  private claimedDaySlots = new Set<number>();
  private readonly inflightClaims = new Set<number>();
  private readonly chaseCamDesired = new THREE.Vector3();
  private readonly chaseLookAt = new THREE.Vector3();
  /** Zoom de la chase cam : molette (desktop) + pincement deux doigts (mobile). */
  private chaseZoom = 1;
  private readonly chaseBaseBehind = 3.15;
  private readonly chaseBaseHeight = 1.85;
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
  /** Déplacement clavier OVNI : une case 5 min à la fois (glisse 25 %/frame). */
  private gridMove: { from: THREE.Vector3; to: THREE.Vector3 } | null = null;
  /** Curseur de case : carreau doré devant PillzBot, orienté par la caméra. */
  private gridCursor?: THREE.Group;
  private gridCursorMat?: THREE.MeshBasicMaterial;
  private gridCursorEdgeMat?: THREE.LineBasicMaterial;
  private readonly gridFwd = new THREE.Vector3();
  private readonly gridRight = new THREE.Vector3();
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
  /** Stays on the gold coin until the player walks. */
  private atPickup = true;
  private jumpVel = 0;
  private grounded = true;

  /** Click / pad / key destination with ripple marker */
  private moveTarget: THREE.Vector3 | null = null;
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
      if (!this.dayTiles) return;
      if (!slot) {
        this.slotHud.set('Slot · —');
        this.lastSlotDialogueKey = '';
        return;
      }
      const line =
        `${slot.band} · h${String(slot.hour).padStart(2, '0')}b${slot.block_index} · ${slot.status}` +
        (slot.m4t3r_claimed ? ' · claimed' : '') +
        ` · Claim ${claimedToday}/${SLOTS_PER_DAY}`;
      this.slotHud.set(line);
      // Ligne de slot intégrée au `$ dialogue` du shell Ubuntu (plus de HUD
      // bas-gauche : l'affichage vit dans le panneau Championship).
      const dialogueKey = `${slot.id}|${slot.status}|${slot.m4t3r_claimed}|${claimedToday}`;
      if (dialogueKey !== this.lastSlotDialogueKey) {
        this.lastSlotDialogueKey = dialogueKey;
        this.spatialBus.say([`$ ${line}`]);
      }
      this.paintClaimGlow(!!slot.m4t3r_claimed || slot.status === 'done');
    });
    // Slots claimés du jour (backend) → pièces cachées + dalles marquées.
    effect(() => {
      const slots = this.ty.slots();
      const today = parisDayKey();
      const claimed = new Set<number>();
      for (const s of slots) {
        if (s.slot_date === today && s.m4t3r_claimed) {
          claimed.add(s.hour * 12 + s.block_index);
        }
      }
      this.claimedDaySlots = claimed;
      if (this.dayTiles) {
        this.r4v3Tokens.setClaimed(claimed);
        this.repaintDayTiles();
      }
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
    // Jarvis → OVNI : goto demandé (bloc absolu/suivant/précédent).
    effect(() => {
      const tick = this.spatialBus.gotoTick();
      if (!tick || tick.seq === this.seenGotoSeq) return;
      this.seenGotoSeq = tick.seq;
      this.goToSlot(tick.slot);
    });
    // Micro greffé sur PillzBot : même état que l'ancien bouton du bandeau
    // O.V.N.I. (speaking = Jarvis est en train de parler).
    effect(() => {
      const state = this.jarvis.state();
      const muted = this.jarvis.muted();
      this.micLive = state === 'speaking';
      this.paintMicGraft(muted);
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
    if (this.frametimeTimer) clearInterval(this.frametimeTimer);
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
    const canvas = this.canvasRef?.nativeElement;
    canvas?.removeEventListener('pointerdown', this.onPointerDown);
    canvas?.removeEventListener('pointerup', this.onPointerUp);
    canvas?.removeEventListener('pointercancel', this.onPointerCancel);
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

  /**
   * Navigation de palier en palier, transférée aux carreaux : avance/
   * recule d'un slot (5 mn) et marche le PillzBot vers son centre.
   * L'arrivée sur le carreau (refreshOvniTileColors → occupyTile)
   * applique les tons past/now/next et l'historique du bloc.
   */
  focusNext(dir: 1 | -1) {
    const from = this.dayOvniSlot >= 0 ? this.dayOvniSlot : this.dayNowSlot >= 0 ? this.dayNowSlot : 0;
    const target = Math.min(SLOTS_PER_DAY - 1, Math.max(0, from + dir));
    if (target === from && this.dayOvniSlot >= 0) return;
    const { x, z } = slotToWorld(target);
    this.setMoveTarget(x, TY_GROUND_Y + slotReliefHeightM(target, this.waveTime) + 0.14, z);
  }

  /**
   * Effet/logique des anciennes marches centrales, appliqués au carreau
   * que l'O.V.N.I. vient d'occuper : historique 5+1 du bloc (offset
   * depuis le slot de spawn), hint du palier-carreau et dialogue des
   * minutes. Les tons sont repeints par repaintDayTiles (or/baltique/
   * granit) et la montée est le relief même du floor (+1 cm/slot).
   */
  private occupyTile(slot: number) {
    if (slot < 0) return;
    if (this.homeSlot < 0) this.homeSlot = slot;
    const history = blockHistory(slot - this.homeSlot, slot + 1);
    this.history.set(history);
    const info = slotInfo(slot);
    const live = history.minutes.find((minute) => minute.state === 'in progress');
    this.hint.set(
      `Carreau ${slot + 1}/288 · ${info.hour}h bloc ${info.sub + 1}/12 · ${info.start} · relief +${slot} cm · ${live ? live.from + ' in progress' : '5 minutes'}`,
    );
    this.spatialBus.say(
      history.minutes.map((m) => `$ min ${m.n} · ${m.from}–${m.to} · ${m.role} · ${m.state}`),
    );
  }

  resetView() {
    this.focusCam.set(this.compact ? -2.2 : -3.1, this.compact ? 2.2 : 2.4, this.compact ? 4.4 : 4.8);
    this.focusTarget.set(-0.15, 0.15, -0.85);
    this.flying = true;
    this.incarnateEntered = false;
    this.setOvniMoveView(false);
    // Vue saine d'accueil : ni orbite automatique, ni mode build fantôme.
    if (this.autoOrbit()) this.autoOrbit.set(false);
    if (this.controls) this.controls.autoRotate = false;
    if (this.modifyMode()) {
      this.modifyMode.set(false);
      if (this.ghost) this.ghost.visible = false;
    }
    this.hint.set('Overview · immersive spatial browsing');
  }

  /**
   * Reset Spatial (bouton « Reset Spatial » de l'Accueil spatial) :
   * PillzBot reposé sur le bloc 0 (00:00–00:05, slot 0 = premier carreau
   * de la carte 24 h), caméra cadrée dessus. Le spawn du premier
   * affichage (`init`, slot courant) ne change pas ; le ⌖/R/Home
   * (`resetView`) ne téléporte pas le bot, ce reset-ci si.
   */
  resetHomeView() {
    this.resetView();
    if (!this.mino) return;
    const { x: spawnX, z: spawnZ } = slotToWorld(0);
    this.clearMoveTarget();
    this.gridMove = null;
    this.mino.position.set(spawnX, TY_GROUND_Y + reliefHeightAtWorld(spawnX, spawnZ, this.waveTime) + FOOT_Y, spawnZ);
    // Cadrage du bloc 0 : on translate le cadrage overview posé par
    // resetView (focusCam/focusTarget + flying) du centre de carte
    // vers le bloc 0 — sinon l'O.V.N.I. reposé dans le coin partirait
    // hors champ. En chase incarnée, applyIncarnateChaseCam suit déjà
    // le bot reposé.
    const dy =
      TY_GROUND_Y + reliefHeightAtWorld(spawnX, spawnZ, this.waveTime) + FOOT_Y + 0.4 - this.focusTarget.y;
    const dx = spawnX - this.focusTarget.x;
    const dz = spawnZ - this.focusTarget.z;
    this.focusTarget.x += dx;
    this.focusTarget.y += dy;
    this.focusTarget.z += dz;
    this.focusCam.x += dx;
    this.focusCam.y += dy;
    this.focusCam.z += dz;
    this.mino.rotation.y = Math.PI;
    this.mino.scale.set(1, 1, 1);
    this.minoFree = true;
    this.atPickup = true;
    this.jumpVel = 0;
    this.grounded = true;
    this.aimYaw = Math.PI;
    // Le bloc 0 passe OR (suivant baltique, précédent — slot 287 — granit).
    // occupyTile (historique du carreau) tourne ici : le hint du reset,
    // plus spécifique, est posé après pour ne pas être écrasé.
    this.refreshOvniTileColors(true);
    this.hint.set('Reset Spatial · OVNI sur le bloc 0 (00:00–00:05)');
    // Pas de ramassage de jetons fantôme entre l'ancienne et la nouvelle position.
    this.collectX = Number.NaN;
    this.collectZ = Number.NaN;
    if (this.glow) this.glow.position.copy(this.mino.position);
  }

  /** Déplace instantanément l'OVNI sur un slot (demande Jarvis) — pas de ramassage fantôme en route. */
  goToSlot(slot: number) {
    if (!this.mino) return;
    const wrapped = ((Math.trunc(slot) % SLOTS_PER_DAY) + SLOTS_PER_DAY) % SLOTS_PER_DAY;
    const { x, z } = slotToWorld(wrapped);
    this.clearMoveTarget();
    this.gridMove = null;
    this.mino.position.set(x, TY_GROUND_Y + reliefHeightAtWorld(x, z, this.waveTime) + FOOT_Y, z);
    this.mino.rotation.y = Math.PI;
    this.mino.scale.set(1, 1, 1);
    this.minoFree = true;
    this.atPickup = false;
    this.jumpVel = 0;
    this.grounded = true;
    this.aimYaw = Math.PI;
    this.collectX = Number.NaN;
    this.collectZ = Number.NaN;
    this.refreshOvniTileColors(true);
    const info = slotInfo(wrapped);
    this.hint.set(`OVNI · bloc ${wrapped} (${info.start}–${info.end})`);
    if (this.glow) this.glow.position.copy(this.mino.position);
  }

  zoomBy(factor: number) {
    if (!this.camera || !this.controls) return;
    // Vue OVNI (PillzBot libre sur la grille / chase cam) : le zoom passe par
    // `chaseZoom`. Un dolly `flying` serait annulé au ré-engagement de la
    // chase (retour à la distance de base) — boutons +/− et touches +/− semblaient morts.
    if (this.incarnateChase || this.minoFree) {
      this.zoomChase(factor);
      return;
    }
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

  /** Molette / pincement en vue OVNI : éloigne ou rapproche la chase cam. */
  private zoomChase(factor: number): void {
    this.chaseZoom = THREE.MathUtils.clamp(this.chaseZoom * factor, 0.6, 2.8);
    this.hint.set(
      `Vue OVNI · ${this.chaseZoom < 1 ? 'zoom in' : 'zoom out'} · ${Math.round(this.chaseZoom * 100)} %`,
    );
  }

  /** Pincement hors chase : dolly manuel autour de la cible OrbitControls. */
  private zoomCameraBy(ratio: number): void {
    if (!this.camera || !this.controls) return;
    const offset = this.camera.position.clone().sub(this.controls.target);
    const current = offset.length();
    if (current < 0.001) return;
    const dist = THREE.MathUtils.clamp(
      current * ratio,
      this.controls.minDistance,
      this.controls.maxDistance,
    );
    offset.setLength(dist);
    this.camera.position.copy(this.controls.target).add(offset);
    this.focusCam.copy(this.camera.position);
    this.focusTarget.copy(this.controls.target);
    this.flying = false;
    this.hint.set(ratio < 1 ? 'Pinch · zoom in' : 'Pinch · zoom out');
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
  }

  private init() {
    const canvas = this.canvasRef?.nativeElement;
    if (!canvas || this.disposed) return;

    const texMetal = this.makeNoiseTexture(128, this.NOW, 0.35);
    const texBaltic = this.makeNoiseTexture(128, this.BALTIC, 0.45);
    const texStone = this.makeNoiseTexture(128, this.PAST, 0.55);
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
      Day map (see day-map-layout): 1 map = 24 h, 288 small tiles of 5 mn
      grouped in 24 large tiles of 1 h. Relief mosaïque : chaque carreau
      est +1 cm plus haut que le précédent (est/sud), les slabs reposent
      tous sur le même socle (plan de base) et groundYAt() suit le sommet
      du carreau sous le bot ; le plan sombre de base montre dans les joints.
    */
    this.dayNowSlot = currentSlotIndex();
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(MAP_WIDTH, MAP_HEIGHT, 1, 1),
      new THREE.MeshBasicMaterial({ color: 0x0d2239, toneMapped: false }),
    );
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = TY_GROUND_Y - 0.07;
    ground.receiveShadow = false;
    ground.name = 'ground';
    ground.userData['pick'] = true;
    this.ground = ground;
    scene.add(ground);
    this.registerPick(ground, {
      id: 'ground',
      kind: 'ground',
      label: 'Carte du jour · 24 h',
      meta: `288 carreaux de 5mn en relief (+1 cm/carreau) · 24 carreaux d'1h · cliquez un carreau`,
    });

    // Instanced slabs — one per 5mn slot, per-instance colour by state.
    // Géométrie unitaire en Y : l'épaisseur de chaque instance (repaintDayTiles)
    // descend jusqu'au socle commun, le sommet suit le relief du carreau.
    const slabGeo = new THREE.BoxGeometry(
      DAY_CELL_SIZE * 0.94,
      1,
      DAY_CELL_SIZE * 0.94,
    );
    const slabMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      metalness: 0.08,
      roughness: 0.55,
    });
    const dayTiles = new THREE.InstancedMesh(slabGeo, slabMat, SLOTS_PER_DAY);
    dayTiles.name = 'day-tiles';
    dayTiles.instanceColor = new THREE.InstancedBufferAttribute(
      new Float32Array(SLOTS_PER_DAY * 3),
      3,
    );
    dayTiles.castShadow = false;
    dayTiles.receiveShadow = false;
    dayTiles.raycast = () => {};
    this.dayTiles = dayTiles;
    scene.add(dayTiles);
    this.repaintDayTiles();

    // Hour labels + large-tile borders, drawn on a transparent overlay.
    // Relief mosaïque oblige : un plan plat traverserait les carreaux
    // hauts. Chaque étiquette est donc un petit plan posé sur le sommet
    // de son carreau (+1,5 cm), UV découpées dans la texture atlas de la
    // carte, le tout fusionné en un seul mesh (1 draw call).
    const labelGeos: THREE.BufferGeometry[] = [];
    for (let slot = 0; slot < SLOTS_PER_DAY; slot++) {
      const info = slotInfo(slot);
      const { x, z } = slotToWorld(slot);
      const g = new THREE.PlaneGeometry(DAY_CELL_SIZE, DAY_CELL_SIZE);
      const uv = g.getAttribute('uv');
      for (let vi = 0; vi < uv.count; vi++) {
        uv.setXY(
          vi,
          (info.col + uv.getX(vi)) / MAP_COLS,
          1 - (info.row + 1) / MAP_ROWS + uv.getY(vi) / MAP_ROWS,
        );
      }
      uv.needsUpdate = true;
      g.rotateX(-Math.PI / 2);
      g.translate(x, TY_GROUND_Y + slotReliefHeightM(slot) + 0.015, z);
      labelGeos.push(g);
    }
    const labelsGeo = mergeGeometries(labelGeos) ?? new THREE.BufferGeometry();
    for (const g of labelGeos) g.dispose();
    const labels = new THREE.Mesh(
      labelsGeo,
      new THREE.MeshBasicMaterial({
        map: this.makeDayLabelsTexture(),
        transparent: true,
        toneMapped: false,
        depthWrite: false,
      }),
    );
    labels.name = 'day-labels';
    labels.renderOrder = 1;
    // Les Y bougent chaque frame (vague) : la sphère englobante initiale
    // ne doit pas décider de la visibilité.
    labels.frustumCulled = false;
    labels.raycast = () => {};
    this.dayLabels = labels;
    scene.add(labels);

    // Curseur de case : carreau doré qui illumine la case devant PillzBot.
    const cursor = new THREE.Group();
    cursor.name = 'grid-cursor';
    const cursorGeo = new THREE.PlaneGeometry(DAY_CELL_SIZE * 0.9, DAY_CELL_SIZE * 0.9);
    this.gridCursorMat = new THREE.MeshBasicMaterial({
      color: 0xffd764,
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
      side: THREE.DoubleSide,
    });
    const cursorPlane = new THREE.Mesh(cursorGeo, this.gridCursorMat);
    cursorPlane.renderOrder = 3;
    cursorPlane.raycast = () => {};
    this.gridCursorEdgeMat = new THREE.LineBasicMaterial({
      color: 0xffe7a8,
      transparent: true,
      opacity: 0.8,
      depthWrite: false,
      toneMapped: false,
    });
    const cursorEdges = new THREE.LineSegments(
      new THREE.EdgesGeometry(cursorGeo),
      this.gridCursorEdgeMat,
    );
    cursorEdges.renderOrder = 4;
    cursorEdges.raycast = () => {};
    cursor.add(cursorPlane, cursorEdges);
    cursor.rotation.x = -Math.PI / 2;
    cursor.position.y = TY_GROUND_Y + 0.035;
    cursor.visible = false;
    scene.add(cursor);
    this.gridCursor = cursor;

    // R4V3 standing coins — one per 5mn slot, gold on the current slot.
    this.r4v3Tokens.attach(scene, TY_GROUND_Y, {
      motion: !this.lite,
      nowSlot: this.dayNowSlot,
    });
    if (this.claimedDaySlots.size) this.r4v3Tokens.setClaimed(this.claimedDaySlots);
    this.hint.set(
      `R4V3token ×${this.r4v3Tokens.tokenCount()} · carte 24h · C first view · * clavier · Espace saute · B build`,
    );

    // Plus de marches centrales : l'escalier 5+1 est devenu le relief
    // du floor lui-même — chaque carreau monte de 1 cm par slot, chaque
    // carré d'1 h démarre 12 cm plus haut (voir day-map-layout). Le
    // centre de la carte est libre : aucun jeton n'est masqué.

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
    pillzPivot.scale.setScalar(PILLZ_VISUAL_SCALE);
    pillzPivot.add(body, hornL, hornR);
    mino.add(pillzPivot);
    this.pillzPivot = pillzPivot;
    // Le bouton vocal (ex-bandeau « Choose Your O.V.N.I. ») est greffé
    // physiquement sur ce PillzBot du floor : voir buildMicGraft.
    this.buildMicGraft(pillzPivot);
    mino.name = 'minotor';
    this.mino = mino;
    // Spawn = current-time slot (centre libre : plus de marches à éviter).
    const pickup = this.r4v3Tokens.spawnCell() ?? this.r4v3Tokens.pickupCell();
    const fallback = slotToWorld(0);
    const spawnX = pickup?.x ?? fallback.x;
    const spawnZ = pickup?.z ?? fallback.z;
    const footX = spawnX - 0.42;
    const spawnY = TY_GROUND_Y + reliefHeightAtWorld(footX, spawnZ, this.waveTime) + FOOT_Y;
    mino.position.set(footX, spawnY, spawnZ);
    mino.rotation.y = Math.PI;
    this.minoFree = true;
    scene.add(mino);
    // Sa case de spawn passe OR (suivante baltique, précédente granit).
    this.refreshOvniTileColors(true);
    this.spawnGhost(scene);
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

    this.applyChimeraPillz();

    if (!this.lite) {
      const glow = new THREE.PointLight(this.NOW, 1.8, 6);
      glow.position.copy(mino.position);
      glow.name = 'glow';
      this.glow = glow;
      scene.add(glow);
    }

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
    // Pinch custom (zoom chase + free cam) : OrbitControls ne doit pas dolly.
    controls.touches.TWO = -1 as never;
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
    canvas.addEventListener('pointercancel', this.onPointerCancel);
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
      this.waveTime = t;
      this.placeCooldown = Math.max(0, this.placeCooldown - dt);

      this.mergeControlInputs();
      this.applyViewStick(dt);
      this.applyGridStep(dt);
      this.applyMoveStick(dt, t);
      this.applyMoveTarget(dt, t);
      this.applyJump(dt, t);
      this.updateGhost(t);
      this.updateGridCursor(t);
      this.harvestTokens();
      this.refreshOvniTileColors();
      // Respiration « mer » : slabs + étiquettes montent/descendent, jetons
      // synchronisés sur la même horloge. Souffle lent (16 s) : ~30 Hz suffit
      // et divise par deux le coût CPU de la vague (le bot, lui, suit l'horloge
      // continue via groundYAt — écart max ~5 mm, invisible).
      this.waveUpdateAcc += dt;
      if (this.waveUpdateAcc >= 1 / 30) {
        this.waveUpdateAcc = 0;
        this.updateDayTileHeights(t);
      }
      this.r4v3Tokens.tick(dt, t);
      this.refreshDayClockIfNeeded(dt);
      this.applyPillzCelebration(dt);
      this.applyMicPulse(t);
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

  private registerPick(obj: THREE.Object3D, node: SpatialNode) {
    this.pickables.push(obj);
    this.nodeMap.set(node.id, { obj, node });
    if (node.index != null) obj.userData['index'] = node.index;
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

  /**
   * Recolour the 288 slabs. Priorité aux couleurs relatives à l'O.V.N.I. :
   * sa case exacte en OR, la suivante (slot +1, cyclique sur 288) en bleu
   * baltique, la précédente (slot −1) en gris granit — y compris sur un
   * slot claimé, le trio reste lisible. Hors trio : claimés (vert), passés
   * (gris-bleu), futurs (damier bleu/vert-bleu) selon l'heure courante.
   */
  private repaintDayTiles(): void {
    const tiles = this.dayTiles;
    if (!tiles) return;
    this.ensureDayTileWorldCache();
    const now = this.dayNowSlot >= 0 ? this.dayNowSlot : currentSlotIndex();
    const ovni = this.dayOvniSlot;
    const next = ovni >= 0 ? (ovni + 1) % SLOTS_PER_DAY : -1;
    const prev = ovni >= 0 ? (ovni - 1 + SLOTS_PER_DAY) % SLOTS_PER_DAY : -1;
    for (let slot = 0; slot < SLOTS_PER_DAY; slot++) {
      const info = slotInfo(slot);
      const x = this.dayTileWorldX[slot];
      const z = this.dayTileWorldZ[slot];
      let hex: number;
      if (slot === ovni) hex = this.NOW;
      else if (slot === next) hex = this.BALTIC;
      else if (slot === prev) hex = this.PAST;
      else if (this.claimedDaySlots.has(slot)) hex = 0x2f4f3e;
      else if (slot < now) hex = 0x63798a;
      else hex = (info.grandCol + info.grandRow) % 2 === 0 ? 0x16456f : 0x146b76;
      this.dayTileColor.setHex(hex);
      tiles.setColorAt(slot, this.dayTileColor);
      // Relief mosaïque animé (vague) : sommet = TY_GROUND_Y + relief du
      // carreau au temps courant, base commune au socle (TY_GROUND_Y − 0,07)
      // — le slab est plein, jamais flottant.
      const thick = 0.07 + slotReliefHeightM(slot, this.waveTime) + this.elevationOffsetM(slot, this.waveTime);
      this.dayTileDummy.position.set(x, TY_GROUND_Y - 0.07 + thick / 2, z);
      this.dayTileDummy.rotation.set(0, 0, 0);
      this.dayTileDummy.scale.set(1, thick, 1);
      this.dayTileDummy.updateMatrix();
      tiles.setMatrixAt(slot, this.dayTileDummy.matrix);
    }
    tiles.instanceMatrix.needsUpdate = true;
    if (tiles.instanceColor) tiles.instanceColor.needsUpdate = true;
  }

  /** Remplit le cache monde par slot une seule fois (zéro allocation ensuite). */
  private ensureDayTileWorldCache(): void {
    if (this.dayTileWorldReady) return;
    for (let slot = 0; slot < SLOTS_PER_DAY; slot++) {
      const { x, z } = slotToWorld(slot);
      this.dayTileWorldX[slot] = x;
      this.dayTileWorldZ[slot] = z;
    }
    this.dayTileWorldReady = true;
  }

  /**
   * Respiration des carreaux (appelée à ~30 Hz depuis animate) : les
   * 288 slabs montent/descendent (épaisseur jusqu'au socle commun) et
   * les étiquettes fusionnées suivent le sommet de leur carreau.
   * Une seule hauteur calculée par slot, appliquée aux deux.
   */
  private updateDayTileHeights(timeSeconds: number): void {
    this.waveTime = timeSeconds;
    this.ensureDayTileWorldCache();
    const tiles = this.dayTiles;
    const labels = this.dayLabels;
    const pos = labels
      ? (labels.geometry.getAttribute('position') as THREE.BufferAttribute)
      : null;
    for (let slot = 0; slot < SLOTS_PER_DAY; slot++) {
      const relief = slotReliefHeightM(slot, timeSeconds) + this.elevationOffsetM(slot, timeSeconds);
      if (tiles) {
        const thick = 0.07 + relief;
        this.dayTileDummy.position.set(
          this.dayTileWorldX[slot],
          TY_GROUND_Y - 0.07 + thick / 2,
          this.dayTileWorldZ[slot],
        );
        this.dayTileDummy.rotation.set(0, 0, 0);
        this.dayTileDummy.scale.set(1, thick, 1);
        this.dayTileDummy.updateMatrix();
        tiles.setMatrixAt(slot, this.dayTileDummy.matrix);
      }
      if (pos) {
        // Géométries fusionnées dans l'ordre des slots, 4 sommets par carreau.
        const y = TY_GROUND_Y + relief + 0.015;
        pos.setY(slot * 4, y);
        pos.setY(slot * 4 + 1, y);
        pos.setY(slot * 4 + 2, y);
        pos.setY(slot * 4 + 3, y);
      }
    }
    if (tiles) tiles.instanceMatrix.needsUpdate = true;
    if (pos) pos.needsUpdate = true;
  }

  /** Slot exact sous l'O.V.N.I. d'après sa position XZ, -1 hors carte. */
  private ovniSlotNow(): number {
    if (!this.mino) return -1;
    return worldToSlot(this.mino.position.x, this.mino.position.z) ?? -1;
  }

  /**
   * Si l'O.V.N.I. est passé sur une autre case, repeint le trio
   * (or / baltique / granit) sur la nouvelle case. Appelé chaque frame
   * après les déplacements, et en force après spawn/téléport (init/Reset).
   */
  private refreshOvniTileColors(force = false): void {
    const slot = this.ovniSlotNow();
    if (!force && slot === this.dayOvniSlot) return;
    this.dayOvniSlot = slot;
    // Grounding Jarvis : le slot exact de l'OVNI est publié en continu.
    this.spatialBus.ovniSlot.set(slot >= 0 ? slot : null);
    this.repaintDayTiles();
    // Palier occupé = carreau occupé : historique + hint du bloc (ex-marches).
    this.occupyTile(slot);
  }

  /** Minute tick: recompute the current slot and repaint (no teleport). */
  private refreshDayClockIfNeeded(dt: number): void {
    this.dayClockAcc += dt;
    if (this.dayClockAcc < 5) return;
    this.dayClockAcc = 0;
    const slot = currentSlotIndex();
    if (slot === this.dayNowSlot) return;
    this.dayNowSlot = slot;
    this.r4v3Tokens.setNowSlot(slot);
    this.repaintDayTiles();
  }

  /**
   * Transparent overlay: thick gold border per large tile + the HH:MM
   * start time written on every small tile (its 5mn slot), centred.
   */
  private makeDayLabelsTexture(): THREE.Texture {
    const px = 128; // px per small tile
    const c = document.createElement('canvas');
    c.width = 16 * px;
    c.height = 18 * px;
    const ctx = c.getContext('2d')!;
    ctx.clearRect(0, 0, c.width, c.height);
    // Small-tile joints (light line over the slab gaps)
    ctx.strokeStyle = 'rgba(255,255,255,0.16)';
    ctx.lineWidth = 2;
    for (let i = 0; i <= 16; i++) {
      ctx.beginPath();
      ctx.moveTo(i * px, 0);
      ctx.lineTo(i * px, c.height);
      ctx.stroke();
    }
    for (let i = 0; i <= 18; i++) {
      ctx.beginPath();
      ctx.moveTo(0, i * px);
      ctx.lineTo(c.width, i * px);
      ctx.stroke();
    }
    // Large tiles: thick gold border (1 h)
    for (let hour = 0; hour < 24; hour++) {
      const info = slotInfo(hour * 12);
      const x = info.col * px;
      const y = info.row * px;
      ctx.strokeStyle = 'rgba(217,179,64,0.55)';
      ctx.lineWidth = 10;
      ctx.strokeRect(x + 5, y + 5, 4 * px - 10, 3 * px - 10);
    }
    // Every small tile carries its slot start time (HH:MM, 5mn). Dark
    // stroke under white fill keeps it readable on gold/baltic/granite.
    ctx.font = `700 ${Math.round(px * 0.28)}px Roboto, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = Math.max(3, Math.round(px * 0.045));
    ctx.strokeStyle = 'rgba(4,18,32,0.6)';
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    for (let slot = 0; slot < SLOTS_PER_DAY; slot++) {
      const info = slotInfo(slot);
      const x = (info.col + 0.5) * px;
      const y = (info.row + 0.5) * px;
      ctx.strokeText(info.start, x, y);
      ctx.fillText(info.start, x, y);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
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
      this.hint.set('First view · PillzBot · carte 24h (288×5mn) · R4V3token');
    }

    const yaw = this.mino.rotation.y;
    // Troisième personne large : OVNI entier visible au-dessus de la grille.
    const behind = this.chaseBaseBehind * this.chaseZoom;
    const height = this.chaseBaseHeight * this.chaseZoom;
    const lookAhead = 1.05;
    const lookY = 0.5;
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

  /** Deux doigts : pinch zoom (mobile), indépendant d'OrbitControls. */
  private readonly pinchPoints = new Map<number, { x: number; y: number }>();
  private pinchDistance = 0;
  private pinching = false;

  private inspectLongPress: ReturnType<typeof setTimeout> | null = null;
  private inspectPointer: { id: number; x: number; y: number } | null = null;

  private pinchSpan(): number {
    const pts = [...this.pinchPoints.values()];
    if (pts.length < 2) return 0;
    return Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
  }

  private onPointerDown = (ev: PointerEvent) => {
    if (ev.pointerType === 'touch') {
      this.pinchPoints.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
      if (this.pinchPoints.size >= 2) {
        this.pinching = true;
        this.pinchDistance = this.pinchSpan();
        this.clearInspectLongPress();
        this.inspectPointer = null;
        this.pointerDown = null;
        this.gesturing = false;
        this.hint.set('Pinch · rapprochez/écartez les doigts pour zoomer');
        ev.preventDefault();
        return;
      }
    }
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
    const wasPinch = this.pinching || this.pinchPoints.size > 1;
    if (this.pinchPoints.delete(ev.pointerId)) {
      if (this.pinchPoints.size < 2) {
        this.pinching = false;
        this.pinchDistance = 0;
      }
      if (wasPinch) {
        this.pointerDown = null;
        this.clearInspectLongPress();
        this.inspectPointer = null;
        return;
      }
    }
    if (this.inspectPointer?.id === ev.pointerId) {
      this.clearInspectLongPress();
      this.inspectPointer = null;
    }
    if (ev.button !== 0 || !this.pointerDown) return;
    const dx = Math.abs(ev.clientX - this.pointerDown.x);
    const dy = Math.abs(ev.clientY - this.pointerDown.y);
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
    const name = this.resolveName(hit);
    const entry = this.nodeMap.get(name);
    if (!entry) {
      this.tryClickPosition(ev);
      return;
    }
    if (entry.node.kind === 'jarvis') {
      // Clic sur le micro greffé à PillzBot : Jarvis parle (salut + Shell)
      // ou se tait s'il est en train de parler — jamais d'écoute micro.
      const mode = this.jarvis.activateFromClick();
      this.tokenFx.celebrate('token', { origin: 'ovni', accent: this.NOW });
      this.selectObject(entry.obj, entry.node, false);
      this.hint.set(
        mode === 'off'
          ? 'Micro O.V.N.I. · Jarvis se tait'
          : 'Micro O.V.N.I. · Jarvis vous parle — répondez-lui dans le Shell',
      );
      return;
    }
    if (entry.node.kind === 'ground') {
      this.tryClickPosition(ev);
      const point = this.raycastGround(ev);
      const slotNode = point ? this.daySlotNodeAt(point.x, point.z) : null;
      this.selectObject(entry.obj, slotNode ?? entry.node, false);
      return;
    }
    if (entry.node.kind === 'block') {
      this.setMoveTarget(hit.position.x, this.groundYAt(hit.position.x, hit.position.z) + 0.14, hit.position.z);
      this.selectObject(entry.obj, entry.node, false);
      return;
    }
    this.selectObject(entry.obj, entry.node, true);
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

  private onPointerCancel = (ev: PointerEvent) => {
    this.pinchPoints.delete(ev.pointerId);
    if (this.pinchPoints.size < 2) {
      this.pinching = false;
      this.pinchDistance = 0;
    }
    this.pointerDown = null;
    this.clearInspectLongPress();
    this.inspectPointer = null;
  };

  private onPointerMove = (ev: PointerEvent) => {
    if (this.pinchPoints.has(ev.pointerId)) {
      this.pinchPoints.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
      if (this.pinching && this.pinchPoints.size >= 2) {
        const span = this.pinchSpan();
        if (this.pinchDistance > 4 && span > 4) {
          const ratio = this.pinchDistance / span;
          this.pinchDistance = span;
          if (this.incarnateChase || this.minoFree) this.zoomChase(ratio);
          else this.zoomCameraBy(ratio);
        }
        ev.preventDefault();
        ev.stopImmediatePropagation();
        return;
      }
    }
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
    const canvas = this.canvasRef?.nativeElement;
    if (!canvas) return;
    // Le wheel vise la map si le canvas est dans la pile de hit-test au pointeur.
    // Les hosts plein écran transparents (drawer OVNI beside, préface cover)
    // restent au-dessus du canvas dans le corridor central : s'en tenir à
    // `ev.target` laisserait l'événement mourir sur le host du drawer, sans
    // jamais atteindre ni ce handler ni OrbitControls (canvas hors du chemin).
    const stack = document.elementsFromPoint(ev.clientX, ev.clientY);
    const canvasIndex = stack.indexOf(canvas);
    if (canvasIndex < 0) return;
    // Au-dessus du canvas : seuls les vrais interactifs bloquent le zoom
    // (panneaux shell/dock, boutons, sticks, bulle, tiroir OVNI et son
    // carrousel, préface). Le host transparent lui-même au-dessus ne bloque pas.
    const ovniHost = document.querySelector('app-organism-select-drawer');
    const prefaceHost = document.querySelector('app-todolist-preface');
    const blocked = stack.slice(0, canvasIndex).some(
      (el) =>
        el.closest(
          'input, textarea, select, button, a[href], .joy-stick-slot, .stairs-canvas__bubble, .offcanvas-body, .panel, .panel-b, .task-board, .drawer-panel, .shell, .dock, .tiroir',
        ) ||
        (el !== ovniHost && !!el.closest('app-organism-select-drawer')) ||
        (el !== prefaceHost && !!el.closest('app-todolist-preface')),
    );
    if (blocked) return;
    ev.preventDefault();
    ev.stopPropagation();
    if (ev.deltaY === 0) return;
    if (this.incarnateChase) {
      this.zoomChase(ev.deltaY > 0 ? 1.12 : 0.9);
      return;
    }
    this.zoomBy(ev.deltaY > 0 ? 1.14 : 0.88);
  };

  private onDblClick = (ev: MouseEvent) => {
    const hit = this.pick(ev);
    if (!hit) return;
    const name = this.resolveName(hit);
    const entry = this.nodeMap.get(name);
    if (!entry) return;
    if (entry.node.kind === 'jarvis') {
      // Les deux clics simples ont déjà basculé Jarvis : sélectionner +
      // surélever le carreau de l'O.V.N.I. avec son frametime.
      this.selectObject(entry.obj, entry.node, false);
      this.raiseOvniTileFrametime();
      return;
    }
    const point = entry.node.kind === 'ground' ? this.raycastGround(ev) : null;
    const slotNode = point ? this.daySlotNodeAt(point.x, point.z) : null;
    this.selectObject(entry.obj, slotNode ?? entry.node, true);
    if (entry.node.kind === 'ground') {
      // Double-clic sur un carreau du floor : il se surélève, frametime affiché.
      if (slotNode && slotNode.index != null && slotNode.index >= 0) {
        this.raiseSlotTile(slotNode.index);
        this.showFrametime(slotNode.index);
      }
      return;
    }
    if (entry.node.kind === 'minotor') {
      // Double-clic sur l'O.V.N.I. du floor : son carreau se surélève,
      // frametime affiché — pas d'ouverture du détail dans ce geste.
      this.raiseOvniTileFrametime();
      return;
    }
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
    const name = this.resolveName(hit);
    const entry = this.nodeMap.get(name);
    if (!entry) {
      this.hint.set('Inspect · aucun nœud');
      return;
    }
    const point = entry.node.kind === 'ground' ? this.raycastGround(fake) : null;
    const slotNode = point ? this.daySlotNodeAt(point.x, point.z) : null;
    const node = slotNode ?? entry.node;
    this.selectObject(entry.obj, node, false);
    this.openDetail.emit(node);
    this.hint.set(`Inspect · ${node.label}`);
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
    // Hors build : flèches / WASD = déplacement OVNI case par case.
    if (!this.modifyMode()) {
      const cell = this.keyGridDir(k);
      if (cell) {
        ev.preventDefault();
        if (!ev.repeat) this.stepGridCell(cell.dc, cell.dr);
        return;
      }
    }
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

  /** Claim / done → glow intensity (immersion feedback). */
  private paintClaimGlow(active: boolean) {
    if (this.glow) {
      this.glow.color = new THREE.Color(active ? this.NOW : this.BALTIC);
      this.glow.intensity = active ? 2.2 : 1.2;
    }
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

  /**
   * Greffe physique du bouton vocal sur l'O.V.N.I. du floor (PillzBot) :
   * plaque boulonnée au flanc du torse, port de câble, bras articulé,
   * micro studio dans son anneau anti-choc, câble branché dans le torse.
   * Enfant du pivot de célébration (comme corps/chimère) : il suit facing,
   * saut et pulses, et survit aux changements de chimère (`applyChimeraPillz`
   * ne retire que `pillz-chimera`/`pillz-body`/cornes). Cliquer la tête du
   * micro = le bouton parole Jarvis, allumé doré quand Jarvis parle.
   */
  private buildMicGraft(pivot: THREE.Group): void {
    const seg = this.lite ? 6 : 12;
    const darkMetal = new THREE.MeshStandardMaterial({
      color: 0x232a33,
      metalness: 0.85,
      roughness: 0.35,
    });
    const gold = new THREE.MeshStandardMaterial({
      color: 0xd9b340,
      metalness: 0.7,
      roughness: 0.3,
      emissive: 0xd9b340,
      emissiveIntensity: 0.25,
    });
    const headMat = new THREE.MeshStandardMaterial({
      color: 0xaec6da,
      metalness: 0.55,
      roughness: 0.45,
      emissive: 0xd9b340,
      emissiveIntensity: 0.15,
    });
    const ringMat = new THREE.MeshStandardMaterial({
      color: 0x2b333d,
      metalness: 0.8,
      roughness: 0.3,
      emissive: 0xd9b340,
      emissiveIntensity: 0.3,
    });
    const ledMat = new THREE.MeshStandardMaterial({
      color: 0x111111,
      emissive: 0x1a598c,
      emissiveIntensity: 0.7,
      roughness: 0.4,
    });
    const cableMat = new THREE.MeshStandardMaterial({
      color: 0x11151a,
      metalness: 0.2,
      roughness: 0.65,
    });
    this.micHeadMat = headMat;
    this.micRingMat = ringMat;
    this.micLedMat = ledMat;

    const graft = new THREE.Group();
    graft.name = 'pillz-mic-jarvis';

    // Plaque de fixation boulonnée sur le flanc droit du torse + port du câble.
    const plate = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.26, 0.14), darkMetal);
    plate.position.set(0.21, -0.02, 0.05);
    plate.rotation.z = -0.06;
    graft.add(plate);
    for (const y of [0.08, -0.12]) {
      const bolt = new THREE.Mesh(
        new THREE.SphereGeometry(0.024, seg, Math.max(4, seg - 2)),
        gold,
      );
      bolt.position.set(0.245, y, 0.05);
      graft.add(bolt);
    }
    const port = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.06, seg), darkMetal);
    port.rotation.z = Math.PI / 2;
    port.position.set(0.22, -0.17, 0.1);
    graft.add(port);

    // Bras articulé : plaque → coude → base du micro (joints dorés).
    const a = new THREE.Vector3(0.24, 0.1, 0.06);
    const b = new THREE.Vector3(0.36, 0.28, 0.1);
    const c = new THREE.Vector3(0.3, 0.38, 0.24);
    graft.add(this.micArmBetween(a, b, 0.028, darkMetal));
    graft.add(this.micArmBetween(b, c, 0.026, darkMetal));
    for (const p of [a, b, c]) {
      const joint = new THREE.Mesh(
        new THREE.SphereGeometry(0.042, seg, Math.max(4, seg - 2)),
        gold,
      );
      joint.position.copy(p);
      graft.add(joint);
    }

    // Micro studio : manche, tête-grille, anneau anti-choc vivant, LED.
    // Incliné vers la tête de l'O.V.N.I. : c'est SON micro, pas un accessoire flottant.
    const mic = new THREE.Group();
    mic.position.copy(c);
    mic.rotation.set(0.28, 0, -0.38);
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.038, 0.2, seg), darkMetal);
    mic.add(handle);
    const head = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.075, 0.08, this.lite ? 3 : 6, seg),
      headMat,
    );
    head.position.y = 0.17;
    mic.add(head);
    for (const y of [0.12, 0.17, 0.22]) {
      const grille = new THREE.Mesh(new THREE.TorusGeometry(0.077, 0.007, 6, seg * 2), darkMetal);
      grille.rotation.x = Math.PI / 2;
      grille.position.y = y;
      mic.add(grille);
    }
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.105, 0.013, 6, seg * 2), ringMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.17;
    ring.name = 'pillz-mic-live-ring';
    mic.add(ring);
    this.micRing = ring;
    for (const sx of [-1, 1]) {
      const fork = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.12, 0.016), darkMetal);
      fork.position.set(sx * 0.1, 0.1, 0);
      fork.rotation.z = sx * 0.15;
      mic.add(fork);
    }
    const led = new THREE.Mesh(
      new THREE.SphereGeometry(0.018, seg, Math.max(4, seg - 2)),
      ledMat,
    );
    led.position.set(0, 0.02, 0.04);
    mic.add(led);
    graft.add(mic);

    // Petite onde vocale : 3 arcs ))) centrés sur la tête du micro + anneau
    // ripple. Au repos elle est pâle et fixe (« clique-moi, je suis le
    // vocal ») ; quand Jarvis parle, elle pulse dorée en séquence et
    // l'anneau s'étend en boucle — le on/off du vocal se voit d'un coup d'œil.
    const wave = new THREE.Group();
    wave.name = 'pillz-mic-voice-wave';
    wave.position.set(0.34, 0.52, 0.32);
    const arcSpan = Math.PI * 0.95;
    for (let i = 0; i < 3; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0x3f83b8,
        transparent: true,
        opacity: 0.18,
        depthWrite: false,
      });
      const arc = new THREE.Mesh(
        new THREE.TorusGeometry(0.1 + i * 0.055, 0.011, 6, this.lite ? 16 : 28, arcSpan),
        mat,
      );
      arc.rotation.z = -arcSpan / 2; // arc centré sur +X : forme )))
      arc.name = `pillz-mic-wave-arc-${i}`;
      wave.add(arc);
      this.micWaveArcs.push(arc);
      this.micWaveMats.push(mat);
    }
    const rippleMat = new THREE.MeshBasicMaterial({
      color: 0xd9b340,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    const ripple = new THREE.Mesh(
      new THREE.TorusGeometry(0.13, 0.008, 6, this.lite ? 20 : 36),
      rippleMat,
    );
    ripple.name = 'pillz-mic-voice-ripple';
    wave.add(ripple);
    this.micRipple = ripple;
    this.micRippleMat = rippleMat;
    this.micWaveMats.push(rippleMat);
    graft.add(wave);

    // Câble : du manche du micro, boucle pendante, fiche dans le port du torse.
    const cableCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.3, 0.3, 0.22),
      new THREE.Vector3(0.39, 0.1, 0.21),
      new THREE.Vector3(0.36, -0.09, 0.17),
      new THREE.Vector3(0.26, -0.16, 0.11),
    ]);
    const cable = new THREE.Mesh(
      new THREE.TubeGeometry(cableCurve, 20, 0.013, this.lite ? 5 : 8),
      cableMat,
    );
    graft.add(cable);

    graft.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (mesh.isMesh) mesh.castShadow = !this.lite;
    });
    // L'onde vocale est un signal lumineux, pas un objet : aucune ombre.
    wave.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (mesh.isMesh) mesh.castShadow = false;
    });
    pivot.add(graft);
    this.micGraft = graft;

    // Zone de clic du bouton physique (sphère invisible sur la tête du micro).
    const hit = new THREE.Mesh(
      new THREE.SphereGeometry(0.21, 8, 6),
      new THREE.MeshBasicMaterial({ visible: false }),
    );
    hit.name = 'jarvis-mic';
    hit.position.set(0.27, 0.5, 0.29);
    hit.userData['pick'] = true;
    graft.add(hit);
    this.registerPick(hit, {
      id: 'jarvis-mic',
      kind: 'jarvis',
      label: 'Micro O.V.N.I.',
      meta: 'Jarvis voice · grafted on PillzBot · click to make Jarvis speak or silence him — replies also written in the Shell',
    });
    this.paintMicGraft(this.jarvis.muted());
  }

  private micArmBetween(
    a: THREE.Vector3,
    b: THREE.Vector3,
    radius: number,
    mat: THREE.Material,
  ): THREE.Mesh {
    const dir = new THREE.Vector3().subVectors(b, a);
    const len = dir.length();
    const mesh = new THREE.Mesh(
      new THREE.CylinderGeometry(radius, radius, len, this.lite ? 6 : 10),
      mat,
    );
    mesh.position.copy(a).addScaledVector(dir, 0.5);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    return mesh;
  }

  /** État du micro greffé : doré quand Jarvis parle, éteint si muté. */
  private paintMicGraft(muted: boolean): void {
    if (!this.micHeadMat || !this.micRingMat || !this.micLedMat) return;
    const on = this.micLive && !muted;
    this.micHeadMat.emissiveIntensity = on ? 1.1 : muted ? 0.04 : 0.18;
    this.micRingMat.emissiveIntensity = on ? 1.5 : muted ? 0.08 : 0.3;
    this.micLedMat.emissive.setHex(muted ? 0x7a2a1e : on ? 0xd9b340 : 0x1a598c);
    this.micLedMat.emissiveIntensity = on ? 2 : 0.7;
    // Teinte de l'onde vocale : dorée = Jarvis actif, pâle = en attente du clic.
    for (const m of this.micWaveMats) {
      m.color.setHex(on ? 0xd9b340 : muted ? 0x9a5a48 : 0x3f83b8);
    }
  }

  /**
   * Pulsation de l'anneau + onde vocale du micro (par frame).
   * Quand Jarvis parle : les arcs ))) partent de la tête du micro en séquence
   * (grandissent + s'estompent) et un anneau ripple s'étend en boucle.
   * Au repos : onde pâle fixe, à peine respirante — « clique-moi ».
   * Muté : onde quasi éteinte. Reduced-motion : onde fixe, aucun voyage.
   */
  private applyMicPulse(t: number): void {
    const muted = this.jarvis.muted();
    const on = this.micLive && !muted;
    const still = this.pillzReducedMotion;
    if (this.micRing) {
      this.micRing.scale.setScalar(on && !still ? 1 + Math.sin(t * 7) * 0.09 : 1);
    }
    for (let i = 0; i < this.micWaveArcs.length; i++) {
      const arc = this.micWaveArcs[i];
      const mat = arc.material as THREE.MeshBasicMaterial;
      arc.visible = true;
      if (on && !still) {
        const phase = (t * 1.3 + i * 0.24) % 1;
        arc.scale.setScalar(0.9 + phase * 0.3);
        mat.opacity = (1 - phase) * 0.95;
      } else if (on) {
        arc.scale.setScalar(1);
        mat.opacity = 0.85;
      } else if (muted) {
        arc.scale.setScalar(1);
        mat.opacity = 0.14;
      } else {
        arc.scale.setScalar(1);
        mat.opacity =
          (i === 0 ? 0.34 : 0.16) + (still ? 0 : Math.sin(t * 2 + i) * 0.05);
      }
    }
    if (this.micRipple && this.micRippleMat) {
      if (on && !still) {
        const phase = (t * 0.85) % 1;
        this.micRipple.visible = true;
        this.micRipple.scale.setScalar(0.7 + phase * 1.6);
        this.micRippleMat.opacity = (1 - phase) * 0.5;
      } else {
        this.micRipple.visible = false;
        this.micRippleMat.opacity = 0;
      }
    }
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

    // Prefer mesh hits (ground / blocks)
    const hits = this.raycaster.intersectObjects(
      [...this.userBlocks.values(), ...(this.nodeMap.get('ground') ? [this.nodeMap.get('ground')!.obj] : [])],
      true,
    );
    for (const h of hits) {
      return h.point.clone();
    }

    // Fallback infinite plane at base ground height
    const y = TY_GROUND_Y;
    this.groundPlane.constant = -y;
    if (this.raycaster.ray.intersectPlane(this.groundPlane, this.groundHit)) {
      return this.groundHit.clone();
    }
    return null;
  }

  private setMoveTarget(x: number, y: number, z: number) {
    this.gridMove = null;
    const gy = this.groundYAt(x, z);
    this.moveTarget = new THREE.Vector3(x, Math.max(y, gy + 0.14), z);
    this.minoFree = true;
    this.atPickup = false;
    this.hint.set('Positionnement · PillzBot en route');
  }

  private clearMoveTarget() {
    this.moveTarget = null;
  }

  /** Nœud spatial d'un carreau 5mn (picking sol → slot backend lié si chargé). */
  private daySlotNodeAt(x: number, z: number): SpatialNode | null {
    const slot = worldToSlot(x, z);
    if (slot == null) return null;
    const info = slotInfo(slot);
    const backend = this.ty
      .slots()
      .find((s) => s.hour === info.hour && s.block_index === info.sub);
    const now = this.dayNowSlot >= 0 ? this.dayNowSlot : currentSlotIndex();
    const state = this.claimedDaySlots.has(slot)
      ? 'claimed'
      : backend
        ? `${backend.band} · ${backend.status}${backend.m4t3r_claimed ? ' · claimed' : ''}`
        : slot < now
          ? 'past'
          : slot === now
            ? 'now'
            : 'next';
    return {
      id: `day-slot-${slot}`,
      kind: 'block',
      label: `${info.start}–${info.end}`,
      meta: `h${String(info.hour).padStart(2, '0')} bloc ${info.sub + 1}/12 · ${state}`,
      index: slot,
    };
  }

  /**
   * Traînée R4V3chain : l’O.V.N.I. (PillzBot) ramasse les jetons qu’il
   * traverse. Les micro-déplacements (< 0,02 m/frame, stick à peine poussé)
   * ne sont pas perdus : la base de collecte reste inchangée tant que le
   * cumul n'atteint pas 0,02 m, sinon un déplacement lent qui traverse un
   * bloc ne ramasserait jamais sa pièce. À l'arrêt, rien ne se cumule :
   * rester immobile ne ramasse toujours rien.
   */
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
    const dx = x - this.collectX;
    const dz = z - this.collectZ;
    if (dx * dx + dz * dz < 0.0004) return;
    const picked = this.r4v3Tokens.collectAlongSlots(this.collectX, this.collectZ, x, z);
    this.collectX = x;
    this.collectZ = z;
    if (picked.length <= 0) return;
    this.hint.set(
      picked.length > 1
        ? `+${picked.length} M4T3R · R4V3 tokens picked up`
        : '+1 M4T3R · R4V3 token picked up',
    );
    for (const slot of picked) this.handlePickupClaim(slot);
  }

  /**
   * Ramassage → done + claim faucet (endpoint atomique game-pickup).
   * Sans slot backend chargé / sans session : ramassage local de session,
   * aucun crédit fictif. Échec réseau ou claim refusé : la pièce réapparaît.
   */
  private handlePickupClaim(slot: number): void {
    if (this.claimedDaySlots.has(slot) || this.inflightClaims.has(slot)) return;
    if (!this.auth.isLoggedIn()) return;
    const info = slotInfo(slot);
    const today = parisDayKey();
    // La liste chargée est celle du jour courant (loadSlots sans date).
    const backendSlot =
      this.ty.slots().find((s) => s.hour === info.hour && s.block_index === info.sub) ?? null;
    const slotId = backendSlot?.id ?? slotIdFor(today, slot);
    if (backendSlot?.m4t3r_claimed) {
      this.claimedDaySlots.add(slot);
      this.repaintDayTiles();
      return;
    }
    this.inflightClaims.add(slot);
    this.ty.gamePickup(slotId).subscribe((res) => {
      this.inflightClaims.delete(slot);
      if (this.disposed) return;
      if (res) {
        this.claimedDaySlots.add(slot);
        this.r4v3Tokens.setClaimed(this.claimedDaySlots);
        this.repaintDayTiles();
      } else {
        this.r4v3Tokens.restoreSlot(slot);
        this.hint.set('Claim failed · pièce restaurée, retraversez le carreau');
      }
    });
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

  /**
   * Sens cardinaux de la grille vus par la caméra : « devant » = direction
   * horizontale du regard, « droite » = droite écran. On quantifie sur les
   * deux axes de la carte 16×18 pour obtenir une case voisine, jamais une
   * diagonale.
   */
  private gridCameraDirs(): {
    forward: { dc: number; dr: number };
    right: { dc: number; dr: number };
  } {
    const fallbackYaw = this.mino?.rotation.y ?? Math.PI;
    this.gridFwd.set(Math.sin(fallbackYaw), 0, Math.cos(fallbackYaw));
    this.gridRight.set(this.gridFwd.z, 0, -this.gridFwd.x);
    if (this.camera) {
      this.camera.getWorldDirection(this.gridFwd);
      this.gridFwd.y = 0;
      if (this.gridFwd.lengthSq() > 1e-5) {
        this.gridFwd.normalize();
        this.gridRight.set(1, 0, 0).applyQuaternion(this.camera.quaternion);
        this.gridRight.y = 0;
        if (this.gridRight.lengthSq() > 1e-5) this.gridRight.normalize();
        else this.gridRight.set(this.gridFwd.z, 0, -this.gridFwd.x);
      }
    }
    const card = (x: number, z: number) =>
      Math.abs(x) >= Math.abs(z)
        ? { dc: Math.sign(x) || 1, dr: 0 }
        : { dc: 0, dr: Math.sign(z) || 1 };
    const forward = card(this.gridFwd.x, this.gridFwd.z);
    let right = card(this.gridRight.x, this.gridRight.z);
    if (right.dc === forward.dc && right.dr === forward.dr) {
      right = { dc: -forward.dr, dr: forward.dc };
    }
    return { forward, right };
  }

  /** Flèches / WASD → vecteur de case, relatif à l'orientation caméra. */
  private keyGridDir(key: string): { dc: number; dr: number } | null {
    const { forward, right } = this.gridCameraDirs();
    switch (key) {
      case 'ArrowUp':
      case 'w':
      case 'W':
      case 'z':
      case 'Z':
        return forward;
      case 'ArrowDown':
      case 's':
      case 'S':
        return { dc: -forward.dc, dr: -forward.dr };
      case 'ArrowLeft':
      case 'a':
      case 'A':
      case 'q':
      case 'Q':
        return { dc: -right.dc, dr: -right.dr };
      case 'ArrowRight':
      case 'd':
      case 'D':
        return right;
      default:
        return null;
    }
  }

  /**
   * Un appui = une case 5 min (25 % de la largeur d'un bloc d'1h).
   * Bornes de carte respectées ; départ depuis la case réelle courante.
   */
  private stepGridCell(dc: number, dr: number): void {
    if (!this.mino || this.gridMove) return;
    const slot = worldToSlot(this.mino.position.x, this.mino.position.z);
    if (slot == null) {
      this.hint.set('Hors carte · revenez sur une case');
      return;
    }
    const info = slotInfo(slot);
    const nextCol = info.col + dc;
    const nextRow = info.row + dr;
    const nextSlot = slotIndexFromCell(nextCol, nextRow);
    if (nextSlot == null) {
      this.hint.set(
        dc !== 0
          ? `Bord de carte · colonne ${dc > 0 ? 'droite' : 'gauche'} bloquée`
          : `Bord de carte · ligne ${dr > 0 ? 'basse' : 'haute'} bloquée`,
      );
      return;
    }
    const { x, z } = slotToWorld(nextSlot);
    const from = this.mino.position.clone();
    this.gridMove = {
      from,
      to: new THREE.Vector3(x, from.y, z),
    };
    this.clearMoveTarget();
    this.minoFree = true;
    this.atPickup = false;
    this.mino.rotation.y = Math.atan2(x - from.x, z - from.z);
    this.aimYaw = this.mino.rotation.y;
    this.hint.set(
      `Case ${nextCol + 1}/${MAP_COLS} · ${nextRow + 1}/${MAP_ROWS} · prochaine case illuminée`,
    );
  }

  /**
   * Glisse d'une case à l'autre : 25 % de la distance restante par frame
   * (référence 60 fps, indépendant du framerate), puis aimantation au centre.
   */
  private applyGridStep(dt: number): void {
    const move = this.gridMove;
    if (!move || !this.mino) return;
    const alpha = 1 - Math.pow(0.75, Math.max(0, dt) * 60);
    this.mino.position.x += (move.to.x - this.mino.position.x) * alpha;
    this.mino.position.z += (move.to.z - this.mino.position.z) * alpha;
    const dx = move.to.x - this.mino.position.x;
    const dz = move.to.z - this.mino.position.z;
    if (dx * dx + dz * dz < 0.0003) {
      this.mino.position.x = move.to.x;
      this.mino.position.z = move.to.z;
      this.gridMove = null;
      this.hint.set('Case atteinte · flèches / WASD · la case devant est illuminée');
    }
  }

  /** Halo doré sur la case voisine devant PillzBot, orienté par la caméra. */
  private updateGridCursor(t: number): void {
    const cursor = this.gridCursor;
    if (!cursor || !this.mino) return;
    const busy =
      !!this.gridMove ||
      this.modifyMode() ||
      this.moveInput.active ||
      !!this.moveTarget;
    if (busy) {
      cursor.visible = false;
      return;
    }
    const slot = worldToSlot(this.mino.position.x, this.mino.position.z);
    if (slot == null) {
      cursor.visible = false;
      return;
    }
    const info = slotInfo(slot);
    const { forward } = this.gridCameraDirs();
    const nextSlot = slotIndexFromCell(info.col + forward.dc, info.row + forward.dr);
    if (nextSlot == null) {
      cursor.visible = false;
      return;
    }
    const { x, z } = slotToWorld(nextSlot);
    cursor.position.set(x, this.groundYAt(x, z) + 0.04, z);
    cursor.visible = true;
    if (this.gridCursorMat) {
      this.gridCursorMat.opacity = 0.24 + Math.sin(t * 3.4) * 0.09;
    }
    if (this.gridCursorEdgeMat) {
      this.gridCursorEdgeMat.opacity = 0.62 + Math.sin(t * 3.4) * 0.22;
    }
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
    if (!this.mino || !this.camera) return;
    const move = this.moveInput;

    // Case-par-case : le stick/le pad ne reprennent la main qu'en bougeant.
    if (this.gridMove) {
      if (move.active && move.magnitude >= MOVE_DEAD) this.gridMove = null;
      else return;
    }

    if (!move.active || move.magnitude < MOVE_DEAD) {
      if (this.moveTarget) return;
      // Au repos sur son carreau : léger sway, aucun rappel vers un palier
      // (les marches centrales ont disparu — le carreau courant fait foi,
      // géré par refreshOvniTileColors/occupyTile chaque frame).
      void t;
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

    // En marchant, le passage de carreau en carreau déclenche
    // occupyTile (tons + historique) via refreshOvniTileColors.

    // Fortnite-style auto place while sprinting in build mode
    if (this.modifyMode() && move.magnitude > 0.82 && this.placeCooldown <= 0) {
      this.commitGhost(false);
    }
  }

  /** Bonus de hauteur (m) d'un slot surélevé au temps waveTime (ease-out 600 ms). */
  private elevationOffsetM(slot: number, nowS: number): number {
    const ease = (t01: number) => {
      const t = Math.min(1, Math.max(0, t01));
      return 1 - Math.pow(1 - t, 3);
    };
    if (slot === this.elevSlot) {
      return this.elevFromM + (this.tileElevationM - this.elevFromM) * ease((nowS - this.elevStartS) / 0.6);
    }
    if (slot === this.prevElevSlot) {
      return this.prevElevFromM * (1 - ease((nowS - this.prevElevStartS) / 0.6));
    }
    return 0;
  }

  /** Surélève un carreau (double-clic) : le précédent redescend en fondu. */
  private raiseSlotTile(slot: number): void {
    if (slot < 0) return;
    const now = this.waveTime;
    if (this.elevSlot >= 0 && this.elevSlot !== slot) {
      this.prevElevSlot = this.elevSlot;
      this.prevElevFromM = this.elevationOffsetM(this.elevSlot, now);
      this.prevElevStartS = now;
    }
    this.elevFromM = this.elevationOffsetM(slot, now);
    this.elevSlot = slot;
    this.elevStartS = now;
  }

  private frametimeTimer: ReturnType<typeof setInterval> | null = null;

  /** Frametime du slot : HUD du floor (persistant tant que le carreau est
   *  surélevé — les messages de jeu ne l'écrasent plus) + ligne au Shell. */
  private showFrametime(slot: number): void {
    const info = slotInfo(slot);
    const ft = `${info.start}–${info.end}`;
    const text = `Frametime · ${ft} · bloc ${slot + 1}/288 · ${info.hour}h bloc ${info.sub + 1}/12 · 5 minutes`;
    this.hint.set(text);
    this.spatialBus.say([`Frametime · ${ft} · bloc ${slot + 1}/288`]);
    if (this.frametimeTimer) clearInterval(this.frametimeTimer);
    this.frametimeTimer = setInterval(() => {
      if (this.elevSlot !== slot) {
        if (this.frametimeTimer) clearInterval(this.frametimeTimer);
        this.frametimeTimer = null;
        return;
      }
      if (!this.hint().startsWith('Frametime')) this.hint.set(text);
    }, 700);
  }

  private raiseOvniTileFrametime(): void {
    if (this.dayOvniSlot < 0) return;
    this.raiseSlotTile(this.dayOvniSlot);
    this.showFrametime(this.dayOvniSlot);
  }

  private groundYAt(x: number, z: number): number {
    const reach = 0.82;
    // Sommet du carreau en relief sous ce point (hors carte : plan de base),
    // bonus d'élévation au double-clic inclus pour que le jeton suive son carreau.
    const slotUnder = worldToSlot(x, z);
    let bestY =
      TY_GROUND_Y +
      reliefHeightAtWorld(x, z, this.waveTime) +
      (slotUnder != null ? this.elevationOffsetM(slotUnder, this.waveTime) : 0);
    let best = reach * reach;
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

  /** Joue spin/pop/hop du pivot PillzBot (appelé chaque frame). */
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

  private selectObject(obj: THREE.Object3D, node: SpatialNode, fly = false) {
    this.selected.set(node);
    this.nodeSelect.emit(node);
    this.hint.set(`${node.label} · ${node.meta}`);
    // Bulle verbale de PillzBot → `$ dialogue` du shell Ubuntu.
    this.spatialBus.say([
      `$ ${node.kind.toUpperCase()} · ${node.label}`,
      `$ ${node.meta}`,
    ]);

    // Incarnate PillzBot → Egg Hunt first-view chase on the token grid
    if (node.kind === 'minotor') {
      this.enterIncarnateChase();
      return;
    }

    if (fly) {
      const world = new THREE.Vector3();
      obj.getWorldPosition(world);
      this.focusTarget.copy(world);
      const offset = new THREE.Vector3(1.7, 1.9, 2.9);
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
    this.gridMove = null;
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
      this.mino.position.x - Math.sin(yaw) * this.chaseBaseBehind * this.chaseZoom,
      this.mino.position.y + this.chaseBaseHeight * this.chaseZoom,
      this.mino.position.z - Math.cos(yaw) * this.chaseBaseBehind * this.chaseZoom,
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
    this.hint.set('First view · PillzBot · carte 24h (288×5mn) · R4V3token');
  }
}
