/**
 * R4V3 token field — port of R4V3chain `token-cell.service.ts` geometry/material.
 *
 * Source of truth (this machine):
 *   /home/rutkarf/dev/R4V3chain/apps/r4v3chain-frontend/R4V3/src/app/world-map/token-cell.service.ts
 *   createR4v3TokenGeometry() → CylinderGeometry(r,r,thickness,6) + rotateZ(π/2)
 *   InstancedMesh `r4v3-token-instances-mesh` standing coins on each ground cell.
 *
 * TreeYear adaptation: one standing coin centered on every visual grid square
 * of the circular arena floor (CircleGeometry r=11, grid texture 16×4 = 64 cells).
 */
import * as THREE from 'three';

/** Palette from R4V3chain TokenCellService.R4V3_TOKEN_COLORS */
export const R4V3_TOKEN_COLORS = [0x8a95a5, 0x7b0d1e, 0x8a95a5, 0xd5a021, 0x18314f] as const;

/** Ground disc matches stairs-canvas CircleGeometry radius. */
export const TY_GROUND_RADIUS = 11;
export const TY_GROUND_Y = -1.42;

/**
 * Visual grid: makeGridTexture draws 16 lines, texture.repeat = (4,4)
 * → 64 cells across the disc diameter.
 */
export const TY_GRID_DIVISIONS = 64;
export const TY_CELL_SIZE = (TY_GROUND_RADIUS * 2) / TY_GRID_DIVISIONS;

/** R4V3chain defaults scaled to TreeYear cell size (1.25 m → TY_CELL_SIZE). */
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

/** Open floor in front of the stairs — the coin PillzBot starts on. */
const PICKUP_ANCHOR = { x: 0.17, z: 1.92 };
const PICKUP_GOLD = 0xd5a021;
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

function deterministicPhase(gx: number, gz: number): number {
  return (((gx * 73 + gz * 137) & 0xffff) / 0xffff) * PHASE_SPREAD;
}

function deterministicSpeed(gx: number, gz: number): number {
  const variation = ((gx * 31 + gz * 97) & 0xff) / 0xff;
  return ROTATION_SPEED * (0.8 + variation * 0.4);
}

export class R4v3TokenField {
  readonly root = new THREE.Group();
  private mesh: THREE.InstancedMesh | null = null;
  private readonly dummy = new THREE.Object3D();
  private readonly color = new THREE.Color();
  private readonly cells: Array<{
    x: number;
    z: number;
    phase: number;
    speed: number;
    colorHex: number;
  }> = [];
  private elapsed = 0;
  private motion = true;
  private pickupIndex = -1;
  private collected: Uint8Array = new Uint8Array(0);
  private plus?: THREE.Sprite;
  private plusLife = 0;

  constructor() {
    this.root.name = 'r4v3-token-instances';
  }

  /**
   * Build standing R4V3 tokens on floor squares inside the disc.
   * `stride` skips cells (4 → about 1/16 of the field) for low-config GPUs.
   * `motion` false keeps matrices static so the frame loop does not rewrite them.
   */
  attach(scene: THREE.Scene, groundY = TY_GROUND_Y, opts?: { stride?: number; motion?: boolean }): void {
    this.disposeMesh();
    this.motion = opts?.motion !== false;
    const stride = Math.max(1, opts?.stride ?? 1);

    const half = TY_GROUND_RADIUS;
    const size = TY_CELL_SIZE;
    const minG = Math.floor(-half / size);
    const maxG = Math.ceil(half / size);
    const edgePad = TOKEN_RADIUS * 1.15;
    const r2 = (half - edgePad) ** 2;

    this.cells.length = 0;
    for (let gz = minG; gz <= maxG; gz += stride) {
      for (let gx = minG; gx <= maxG; gx += stride) {
        const x = (gx + 0.5) * size;
        const z = (gz + 0.5) * size;
        if (x * x + z * z > r2) continue;
        this.cells.push({
          x,
          z,
          phase: deterministicPhase(gx, gz),
          speed: deterministicSpeed(gx, gz),
          colorHex: R4V3_TOKEN_COLORS[Math.abs(gx * 17 + gz * 5) % R4V3_TOKEN_COLORS.length],
        });
      }
    }
    this.ensurePickupCell();
    this.collected = new Uint8Array(this.cells.length);

    const count = this.cells.length;
    if (count === 0) return;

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

    const standingHalfH = TOKEN_RADIUS * HEIGHT_MULTIPLIER;
    const tokenY = groundY + standingHalfH + VERTICAL_OFFSET;

    for (let i = 0; i < count; i++) {
      const c = this.cells[i];
      const s = i === this.pickupIndex ? PICKUP_SCALE : 1;
      this.dummy.position.set(c.x, tokenY, c.z);
      this.dummy.rotation.set(0, c.phase, 0);
      this.dummy.scale.set(s, HEIGHT_MULTIPLIER * s, s);
      this.dummy.updateMatrix();
      mesh.setMatrixAt(i, this.dummy.matrix);
      this.color.setHex(c.colorHex);
      mesh.setColorAt(i, this.color);
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.computeBoundingSphere();

    this.mesh = mesh;
    this.root.add(mesh);
    scene.add(this.root);
  }

  /** Near-LOD spin + bob — same motion model as R4V3chain tickVisuals. */
  tick(deltaSeconds: number): void {
    this.fadePlus(deltaSeconds);
    const mesh = this.mesh;
    if (!this.motion || !mesh || this.cells.length === 0) return;
    this.elapsed += deltaSeconds;
    const standingHalfH = TOKEN_RADIUS * HEIGHT_MULTIPLIER;
    const tokenY = TY_GROUND_Y + standingHalfH + VERTICAL_OFFSET;
    const t = this.elapsed;
    for (let i = 0; i < this.cells.length; i++) {
      const c = this.cells[i];
      if (this.collected[i]) {
        this.dummy.position.set(c.x, tokenY - 4, c.z);
        this.dummy.rotation.set(0, 0, 0);
        this.dummy.scale.set(0, 0, 0);
      } else {
        const s = i === this.pickupIndex ? PICKUP_SCALE : 1;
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
   * Ramasse les jetons croisés par l’O.V.N.I., comme la traînée R4V3chain :
   * chaque case dont le centre est à portée du segment de déplacement disparaît.
   */
  collectAlong(x0: number, z0: number, x1: number, z1: number): number {
    const step = Math.hypot(x1 - x0, z1 - z0);
    if (step < 0.02 || step > 1.6) return 0;
    const mesh = this.mesh;
    if (!mesh || this.collected.length !== this.cells.length) return 0;
    const reach = TY_CELL_SIZE * 0.48;
    const reach2 = reach * reach;
    let n = 0;
    let fx = x1;
    let fz = z1;
    for (let i = 0; i < this.cells.length; i++) {
      if (this.collected[i]) continue;
      const c = this.cells[i];
      if (this.distToSegment2(c.x, c.z, x0, z0, x1, z1) > reach2) continue;
      this.collected[i] = 1;
      this.dummy.position.set(c.x, TY_GROUND_Y - 4, c.z);
      this.dummy.rotation.set(0, 0, 0);
      this.dummy.scale.set(0, 0, 0);
      this.dummy.updateMatrix();
      mesh.setMatrixAt(i, this.dummy.matrix);
      fx = c.x;
      fz = c.z;
      n++;
    }
    if (n > 0) {
      mesh.instanceMatrix.needsUpdate = true;
      this.flashPlus(fx, fz, n);
    }
    return n;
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
    this.plus.position.set(x, TY_GROUND_Y + 0.85, z);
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

  tokenCount(): number {
    return this.cells.length;
  }

  /** World XZ of the gold coin standing on the open floor. */
  pickupCell(): { x: number; z: number } | null {
    const cell = this.cells[this.pickupIndex];
    return cell ? { x: cell.x, z: cell.z } : null;
  }

  /** Keep one gold coin on the open floor, even when the lite stride skips that cell. */
  private ensurePickupCell(): void {
    const size = TY_CELL_SIZE;
    const gx = Math.floor(PICKUP_ANCHOR.x / size);
    const gz = Math.floor(PICKUP_ANCHOR.z / size);
    const x = (gx + 0.5) * size;
    const z = (gz + 0.5) * size;
    let idx = this.cells.findIndex((c) => Math.abs(c.x - x) < 1e-4 && Math.abs(c.z - z) < 1e-4);
    if (idx < 0) {
      this.cells.push({
        x,
        z,
        phase: deterministicPhase(gx, gz),
        speed: 0.85,
        colorHex: PICKUP_GOLD,
      });
      idx = this.cells.length - 1;
    } else {
      this.cells[idx].colorHex = PICKUP_GOLD;
      this.cells[idx].speed = 0.85;
    }
    this.pickupIndex = idx;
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
    this.collected = new Uint8Array(0);
  }

  private disposeMesh(): void {
    if (!this.mesh) return;
    this.root.remove(this.mesh);
    this.mesh.geometry.dispose();
    (this.mesh.material as THREE.Material).dispose();
    this.mesh = null;
  }
}
