/**
 * R4V3 token field — one standing coin per 5-minute slot of the day map.
 *
 * Layout source of truth: `../../day-map-layout` (288 slots, 16×18 tiles).
 * Geometry/material ported from R4V3chain `token-cell.service.ts`
 * (hexagonal standing coin, spin + bob, `+1` pickup sprite).
 *
 * States (repainted on minute change / claim load, not per frame):
 *  - future slot  → deterministic palette colour, collectable on crossing
 *  - past slot    → dimmed grey, collectable on crossing
 *  - current slot → gold, enlarged (also the OVNI spawn anchor at boot)
 *  - claimed slot → hidden (backend `m4t3r_claimed`)
 *  - masked slot  → hidden (API conservée pour les tests ; le canvas ne masque plus rien depuis la suppression des marches centrales)
 *
 * Accessible = traversable par l'O.V.N.I. sans être masqué/claimé/déjà
 * ramassé : l'heure du slot ne bloque plus le ramassage (le plafond
 * quotidien et l'idempotence backend par slot bornent le gain).
 */
import * as THREE from 'three';
import {
  DAY_CELL_SIZE,
  SLOTS_PER_DAY,
  currentSlotIndex,
  reliefHeightAtWorld,
  slotInfo,
  slotReliefHeightM,
  slotToWorld,
} from '../../day-map-layout';

/** Palette from R4V3chain TokenCellService.R4V3_TOKEN_COLORS */
export const R4V3_TOKEN_COLORS = [0x8a95a5, 0x7b0d1e, 0x8a95a5, 0xd5a021, 0x18314f] as const;

/**
 * Base Y of the day-map slabs (top of the relief-0 tile, coin NW).
 * Each slab top sits at TY_GROUND_Y + slotReliefHeightM(slot) — voir
 * day-map-layout (relief mosaïque +1 cm par carreau vers est/sud).
 */
export const TY_GROUND_Y = -1.42;
export const TY_CELL_SIZE = DAY_CELL_SIZE;

/** R4V3chain defaults scaled to the day-map cell size (1.25 m → 1.2 m). */
const R4V3_SRC_CELL = 1.25;
const R4V3_SRC_RADIUS = 0.28;
const R4V3_SRC_THICKNESS = 0.045;
const SCALE = TY_CELL_SIZE / R4V3_SRC_CELL;
const TOKEN_RADIUS = R4V3_SRC_RADIUS * SCALE;
const TOKEN_THICKNESS = R4V3_SRC_THICKNESS * SCALE * 1.15;
const HEIGHT_MULTIPLIER = 1.5;
const VERTICAL_OFFSET = 0.04;
const ROTATION_SPEED = 1.25;
const BOB_AMPLITUDE = 0.012;
const BOB_FREQUENCY = 1.4;
const PHASE_SPREAD = Math.PI * 2;

const PAST_COLOR = 0x6b7683;
const NOW_COLOR = 0xd5a021;
const PICKUP_SCALE = 1.7;

function createR4v3TokenGeometry(): THREE.BufferGeometry {
  const geometry = new THREE.CylinderGeometry(
    TOKEN_RADIUS,
    TOKEN_RADIUS,
    TOKEN_THICKNESS * HEIGHT_MULTIPLIER,
    6,
  );
  // Cylinder Y-up → rotateZ so flat hexagonal face stands upright (R4V3chain).
  geometry.rotateZ(Math.PI / 2);
  return geometry;
}

function deterministicPhase(col: number, row: number): number {
  return (((col * 73 + row * 137) & 0xffff) / 0xffff) * PHASE_SPREAD;
}

function deterministicSpeed(col: number, row: number): number {
  const variation = ((col * 31 + row * 97) & 0xff) / 0xff;
  return ROTATION_SPEED * (0.8 + variation * 0.4);
}

interface TokenCell {
  slot: number;
  x: number;
  z: number;
  phase: number;
  speed: number;
  futureColor: number;
}

export class R4v3TokenField {
  readonly root = new THREE.Group();
  private mesh: THREE.InstancedMesh | null = null;
  private readonly dummy = new THREE.Object3D();
  private readonly color = new THREE.Color();
  /** Indexed by slot (0..287) — cell order == slot order. */
  private readonly cells: TokenCell[] = [];
  private collected = new Uint8Array(SLOTS_PER_DAY);
  private claimed = new Uint8Array(SLOTS_PER_DAY);
  private masked = new Uint8Array(SLOTS_PER_DAY);
  private elapsed = 0;
  private motion = true;
  private groundY = TY_GROUND_Y;
  private nowSlot = 0;
  private plus?: THREE.Sprite;
  private plusLife = 0;

  constructor() {
    this.root.name = 'r4v3-token-instances';
  }

  attach(
    scene: THREE.Scene,
    groundY = TY_GROUND_Y,
    opts?: { motion?: boolean; nowSlot?: number },
  ): void {
    this.disposeMesh();
    this.groundY = groundY;
    this.motion = opts?.motion !== false;
    this.nowSlot = opts?.nowSlot ?? currentSlotIndex();
    this.collected = new Uint8Array(SLOTS_PER_DAY);
    this.claimed = new Uint8Array(SLOTS_PER_DAY);
    this.masked = new Uint8Array(SLOTS_PER_DAY);

    this.cells.length = 0;
    for (let slot = 0; slot < SLOTS_PER_DAY; slot++) {
      const info = slotInfo(slot);
      const { x, z } = slotToWorld(slot);
      this.cells.push({
        slot,
        x,
        z,
        phase: deterministicPhase(info.col, info.row),
        speed: deterministicSpeed(info.col, info.row),
        futureColor:
          R4V3_TOKEN_COLORS[Math.abs(info.col * 17 + info.row * 5) % R4V3_TOKEN_COLORS.length],
      });
    }

    const count = this.cells.length;
    const geometry = createR4v3TokenGeometry();
    const material = new THREE.MeshStandardMaterial({
      color: 0xede7d9,
      roughness: 0.34,
      metalness: 0.52,
      emissive: 0x18314f,
      emissiveIntensity: 0.9,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });

    const mesh = new THREE.InstancedMesh(geometry, material, count);
    mesh.name = 'r4v3-token-instances-mesh';
    mesh.instanceMatrix.setUsage(this.motion ? THREE.DynamicDrawUsage : THREE.StaticDrawUsage);
    mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(count * 3), 3);
    mesh.count = count;
    mesh.frustumCulled = true;
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    mesh.renderOrder = 2;
    mesh.raycast = () => {};

    this.mesh = mesh;
    this.root.add(mesh);
    scene.add(this.root);
    this.refreshState();
  }

  /** Current slot changed (minute tick) — gold anchor + past/future colours. */
  setNowSlot(slot: number): void {
    if (slot === this.nowSlot) return;
    this.nowSlot = slot;
    this.refreshState();
  }

  nowSlotIndex(): number {
    return this.nowSlot;
  }

  /** Backend-claimed slots of the day: hidden, and no longer collectable. */
  setClaimed(slots: ReadonlySet<number>): void {
    this.claimed = new Uint8Array(SLOTS_PER_DAY);
    for (const s of slots) {
      if (s >= 0 && s < SLOTS_PER_DAY) {
        this.claimed[s] = 1;
        this.collected[s] = 1;
      }
    }
    this.refreshState();
  }

  isClaimed(slot: number): boolean {
    return this.claimed[slot] === 1;
  }

  /** Manually masked slots (visual only, slabs remain) — plus utilisé par le canvas, conservé pour les tests. */
  setMaskedSlots(slots: ReadonlySet<number>): void {
    this.masked = new Uint8Array(SLOTS_PER_DAY);
    for (const s of slots) {
      if (s >= 0 && s < SLOTS_PER_DAY) this.masked[s] = 1;
    }
    this.refreshState();
  }

  /** Undo a local pickup (backend claim failed → the coin reappears). */
  restoreSlot(slot: number): void {
    if (slot < 0 || slot >= SLOTS_PER_DAY || this.claimed[slot]) return;
    this.collected[slot] = 0;
    if (!this.mesh) return;
    this.placeInstance(slot, this.elapsed);
    this.mesh.instanceMatrix.needsUpdate = true;
  }

  /** World XZ of the gold coin on the current slot. */
  pickupCell(): { x: number; z: number } | null {
    const c = this.cells[this.nowSlot];
    return c ? { x: c.x, z: c.z } : null;
  }

  /** Spawn anchor: current slot centre (nearest unmasked slot if masked). */
  spawnCell(): { x: number; z: number } | null {
    const cur = this.cells[this.nowSlot];
    if (!cur) return null;
    if (!this.masked[this.nowSlot]) return { x: cur.x, z: cur.z };
    const info = slotInfo(this.nowSlot);
    let best: TokenCell | null = null;
    let bestD = Number.POSITIVE_INFINITY;
    for (const c of this.cells) {
      if (this.masked[c.slot]) continue;
      const ci = slotInfo(c.slot);
      const d = (ci.col - info.col) ** 2 + (ci.row - info.row) ** 2;
      if (d < bestD) {
        bestD = d;
        best = c;
      }
    }
    return best ? { x: best.x, z: best.z } : { x: cur.x, z: cur.z };
  }

  tokenCount(): number {
    return this.cells.length;
  }

  /** Static placement (attach / refresh / restore) — no bob. */
  private placeInstance(i: number, _t: number): void {
    const mesh = this.mesh;
    const c = this.cells[i];
    if (!mesh || !c) return;
    if (this.hidden(i)) {
      this.dummy.position.set(c.x, this.groundY - 4, c.z);
      this.dummy.rotation.set(0, 0, 0);
      this.dummy.scale.set(0, 0, 0);
    } else {
      const s = i === this.nowSlot ? PICKUP_SCALE : 1;
      // Sommet animé (vague) du carreau de ce slot au temps courant.
      const tokenY =
        this.groundY +
        slotReliefHeightM(i, this.elapsed) +
        TOKEN_RADIUS * HEIGHT_MULTIPLIER +
        VERTICAL_OFFSET;
      this.dummy.position.set(c.x, tokenY, c.z);
      this.dummy.rotation.set(0, c.phase, 0);
      this.dummy.scale.set(s, HEIGHT_MULTIPLIER * s, s);
    }
    this.dummy.updateMatrix();
    mesh.setMatrixAt(i, this.dummy.matrix);
  }

  private hidden(i: number): boolean {
    return this.collected[i] === 1 || this.claimed[i] === 1 || this.masked[i] === 1;
  }

  private refreshState(): void {
    const mesh = this.mesh;
    if (!mesh) return;
    for (let i = 0; i < this.cells.length; i++) {
      const c = this.cells[i];
      const hex =
        i === this.nowSlot ? NOW_COLOR : i < this.nowSlot ? PAST_COLOR : c.futureColor;
      this.color.setHex(hex);
      mesh.setColorAt(i, this.color);
      this.placeInstance(i, this.elapsed);
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }

  /**
   * Spin + bob (R4V3chain tickVisuals) et suivi de la vague des carreaux.
   * `waveTimeSeconds` = horloge de la scène (synchro slabs/étiquettes) ;
   * sans lui, on accumule deltaSeconds. En mode lite (motion off) :
   * pas de spin, mais les pièces continuent de suivre les carreaux qui
   * montent/descendent (placeInstance statique, matrices mises à jour).
   */
  tick(deltaSeconds: number, waveTimeSeconds?: number): void {
    this.fadePlus(deltaSeconds);
    const mesh = this.mesh;
    if (!mesh || this.cells.length === 0) return;
    this.elapsed = waveTimeSeconds ?? this.elapsed + deltaSeconds;
    if (!this.motion) {
      for (let i = 0; i < this.cells.length; i++) this.placeInstance(i, this.elapsed);
      mesh.instanceMatrix.needsUpdate = true;
      return;
    }
    const t = this.elapsed;
    for (let i = 0; i < this.cells.length; i++) {
      const c = this.cells[i];
      const tokenY =
        this.groundY +
        slotReliefHeightM(i, t) +
        TOKEN_RADIUS * HEIGHT_MULTIPLIER +
        VERTICAL_OFFSET;
      if (this.hidden(i)) {
        this.dummy.position.set(c.x, tokenY - 4, c.z);
        this.dummy.rotation.set(0, 0, 0);
        this.dummy.scale.set(0, 0, 0);
      } else {
        const s = i === this.nowSlot ? PICKUP_SCALE : 1;
        const bobY = Math.sin(t * BOB_FREQUENCY + c.phase) * BOB_AMPLITUDE;
        this.dummy.position.set(c.x, tokenY + bobY, c.z);
        this.dummy.rotation.set(0, t * c.speed + c.phase, 0);
        this.dummy.scale.set(s, HEIGHT_MULTIPLIER * s, s);
      }
      this.dummy.updateMatrix();
      mesh.setMatrixAt(i, this.dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  }

  /**
   * Ramasse les jetons croisés par l'O.V.N.I. : chaque slot accessible
   * (ni masqué sous les escaliers, ni claimé, ni déjà ramassé) dont le
   * centre est à portée du segment disparaît — passé, courant ou futur :
   * dès que l'O.V.N.I. passe sur le bloc, la pièce dessus se ramasse.
   * Retourne les slots ramassés pendant ce pas.
   */
  collectAlongSlots(x0: number, z0: number, x1: number, z1: number): number[] {
    const step = Math.hypot(x1 - x0, z1 - z0);
    if (step < 0.02 || step > 1.6) return [];
    const mesh = this.mesh;
    if (!mesh || this.cells.length === 0) return [];
    const reach = DAY_CELL_SIZE * 0.48;
    const reach2 = reach * reach;
    const picked: number[] = [];
    let fx = x1;
    let fz = z1;
    for (let i = 0; i < this.cells.length; i++) {
      if (this.hidden(i)) continue;
      const c = this.cells[i];
      if (this.distToSegment2(c.x, c.z, x0, z0, x1, z1) > reach2) continue;
      this.collected[i] = 1;
      this.placeInstance(i, this.elapsed);
      fx = c.x;
      fz = c.z;
      picked.push(i);
    }
    if (picked.length > 0) {
      mesh.instanceMatrix.needsUpdate = true;
      this.flashPlus(fx, fz, picked.length);
    }
    return picked;
  }

  collectAlong(x0: number, z0: number, x1: number, z1: number): number {
    return this.collectAlongSlots(x0, z0, x1, z1).length;
  }

  private distToSegment2(px: number, pz: number, ax: number, az: number, bx: number, bz: number): number {
    const abx = bx - ax;
    const abz = bz - az;
    const ab2 = abx * abx + abz * abz;
    const t = ab2 < 1e-8 ? 0 : Math.min(1, Math.max(0, ((px - ax) * abx + (pz - az) * abz) / ab2));
    const dx = px - (ax + abx * t);
    const dz = pz - (az + abz * t);
    return dx * dx + dz * dz;
  }

  private flashPlus(x: number, z: number, count: number): void {
    if (!this.plus) {
      const canvas = document.createElement('canvas');
      canvas.width = 128;
      canvas.height = 64;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.clearRect(0, 0, 128, 64);
      ctx.font = '700 42px Roboto, sans-serif';
      ctx.fillStyle = '#d9b340';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('+1', 64, 32);
      const tex = new THREE.CanvasTexture(canvas);
      tex.colorSpace = THREE.SRGBColorSpace;
      const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false });
      const sprite = new THREE.Sprite(mat);
      sprite.name = 'm4t3r-pickup-plus-one';
      sprite.scale.set(0.55, 0.28, 1);
      sprite.renderOrder = 6;
      this.plus = sprite;
      this.root.add(sprite);
    }
    const label = count > 1 ? `+${count}` : '+1';
    const map = this.plus.material.map;
    const ctx = map?.image instanceof HTMLCanvasElement ? map.image.getContext('2d') : null;
    if (ctx && map) {
      ctx.clearRect(0, 0, 128, 64);
      ctx.font = '700 42px Roboto, sans-serif';
      ctx.fillStyle = '#d9b340';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, 64, 32);
      map.needsUpdate = true;
    }
    this.plus.position.set(x, this.groundY + reliefHeightAtWorld(x, z, this.elapsed) + 0.85, z);
    this.plus.material.opacity = 1;
    this.plus.visible = true;
    this.plusLife = 0.7;
  }

  private fadePlus(dt: number): void {
    if (!this.plus || this.plusLife <= 0) return;
    this.plusLife = Math.max(0, this.plusLife - dt);
    this.plus.position.y += dt * 0.55;
    this.plus.material.opacity = this.plusLife / 0.7;
    this.plus.visible = this.plusLife > 0;
  }

  dispose(): void {
    if (this.plus) {
      this.plus.material.map?.dispose();
      this.plus.material.dispose();
      this.plus = undefined;
    }
    if (this.root.parent) this.root.parent.remove(this.root);
    this.disposeMesh();
    this.cells.length = 0;
    this.collected = new Uint8Array(SLOTS_PER_DAY);
    this.claimed = new Uint8Array(SLOTS_PER_DAY);
    this.masked = new Uint8Array(SLOTS_PER_DAY);
  }

  private disposeMesh(): void {
    if (!this.mesh) return;
    this.root.remove(this.mesh);
    this.mesh.geometry.dispose();
    (this.mesh.material as THREE.Material).dispose();
    this.mesh = null;
  }
}
