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

  constructor() {
    this.root.name = 'r4v3-token-instances';
  }

  /** Build one standing R4V3 token at the center of every floor square inside the disc. */
  attach(scene: THREE.Scene, groundY = TY_GROUND_Y): void {
    this.disposeMesh();

    const half = TY_GROUND_RADIUS;
    const size = TY_CELL_SIZE;
    const minG = Math.floor(-half / size);
    const maxG = Math.ceil(half / size);
    const edgePad = TOKEN_RADIUS * 1.15;
    const r2 = (half - edgePad) ** 2;

    this.cells.length = 0;
    for (let gz = minG; gz <= maxG; gz++) {
      for (let gx = minG; gx <= maxG; gx++) {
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
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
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
      this.dummy.position.set(c.x, tokenY, c.z);
      this.dummy.rotation.set(0, c.phase, 0);
      this.dummy.scale.set(1, HEIGHT_MULTIPLIER, 1);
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
    const mesh = this.mesh;
    if (!mesh || this.cells.length === 0) return;
    this.elapsed += deltaSeconds;
    const standingHalfH = TOKEN_RADIUS * HEIGHT_MULTIPLIER;
    const tokenY = TY_GROUND_Y + standingHalfH + VERTICAL_OFFSET;
    const t = this.elapsed;
    for (let i = 0; i < this.cells.length; i++) {
      const c = this.cells[i];
      const bobY = Math.sin(t * BOB_FREQUENCY + c.phase) * BOB_AMPLITUDE;
      this.dummy.position.set(c.x, tokenY + bobY, c.z);
      this.dummy.rotation.set(0, t * c.speed + c.phase, 0);
      this.dummy.scale.set(1, HEIGHT_MULTIPLIER, 1);
      this.dummy.updateMatrix();
      mesh.setMatrixAt(i, this.dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  }

  tokenCount(): number {
    return this.cells.length;
  }

  dispose(): void {
    if (this.root.parent) this.root.parent.remove(this.root);
    this.disposeMesh();
    this.cells.length = 0;
  }

  private disposeMesh(): void {
    if (!this.mesh) return;
    this.root.remove(this.mesh);
    this.mesh.geometry.dispose();
    (this.mesh.material as THREE.Material).dispose();
    this.mesh = null;
  }
}
