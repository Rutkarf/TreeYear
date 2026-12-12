import * as THREE from 'three';
import { CarouselNavItem } from './organism-catalog';
import { buildScientificAvatar } from './kingdom-avatars';
import { TaxonBrowseSource } from './taxon-browse-source';

interface Slot {
  root: THREE.Group;
  /** Pièce R4V3 en guise de socle (même position que l'ancien socle). */
  pedestal: THREE.Group;
  coinSideMat: THREE.MeshStandardMaterial;
  coinCapMat: THREE.MeshStandardMaterial;
  coinFaceCanvas: HTMLCanvasElement;
  coinFaceTex: THREE.CanvasTexture;
  figure: THREE.Group;
  glow: THREE.Mesh;
  label: THREE.Sprite;
  virtIndex: number;
}

/** Bouffée de fumée spectrale laissée par le token en célébration. */
interface SmokePuff {
  sprite: THREE.Sprite;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
  size0: number;
}

const SPACING = 2.35;
/** Fenêtre physique recyclée (impair) — le reste est virtuel / instances. */
const WINDOW = 15;
const HALF = (WINDOW - 1) >> 1;

/**
 * Carrousel virtuel échelle CoL : jusqu’à 2 221 237 indices sans allouer 2 M de meshes.
 * Pose relative au focus (évite la précision float sur les grands index).
 */
export class OrganismCarousel {
  readonly scene = new THREE.Scene();
  readonly camera: THREE.PerspectiveCamera;
  private renderer: THREE.WebGLRenderer | null = null;
  private slots: Slot[] = [];
  private source: TaxonBrowseSource | null = null;
  private selected = 0;
  private slide = 0;
  private targetSlide = 0;
  private disposed = false;
  private readonly timer = new THREE.Timer();
  private readonly spot: THREE.SpotLight;
  private readonly rim = new THREE.PointLight(0x1faa56, 0.8, 12);
  private onFrame: number | null = null;
  private canvas!: HTMLCanvasElement;
  private dragActive = false;
  private dragLastX = 0;
  private dragMoved = false;
  private camYaw = 0;
  private camPitch = 0;
  private targetYaw = 0;
  private targetPitch = 0;
  private focusZoom = 0;
  private targetZoom = 0;
  private transitionFlash = 0;
  private pendingRefresh = false;

  // Pièce R4V3-socle du carrousel : chaque slot présente son OVNI debout
  // sur une pièce gravée « R4V3 » (à la place de l'ancien socle cylindrique,
  // même position). Célébration aux validations/pas : les pièces tournent
  // en plateau, celle du centre poppe. Le tiroir branche `onStep` pour
  // relayer chaque pas au jeton central (animation OVNI ↔ token).
  onStep: ((dir: 1 | -1, accent: number) => void) | null = null;
  private readonly tokenAccent = new THREE.Color(0x1faa56);
  private tokenAccentHex = 0x1faa56;
  private tokenSpinBoost = 0;
  private tokenDir: 1 | -1 = 1;
  private tokenCelebrateStart = 0;
  private tokenCelebrateMs = 1000;
  /** Enveloppe de célébration courante (0..1), lue par applyPose. */
  private tokenEnv = 0;
  /** Rotation accumulée des plateaux-pièces pendant les célébrations. */
  private tokenSpinOffset = 0;
  private tokenGrabbed = false;
  private smokePool: SmokePuff[] = [];
  private smokeBuilt = false;

  constructor() {
    this.camera = new THREE.PerspectiveCamera(38, 1, 0.1, 80);
    this.camera.position.set(0, 1.42, 5.6);
    this.scene.background = new THREE.Color(0x080808);
    this.scene.fog = new THREE.FogExp2(0x080808, 0.038);

    this.scene.add(new THREE.HemisphereLight(0xe8fff0, 0x1a1510, 0.9));
    const key = new THREE.DirectionalLight(0xffffff, 1.2);
    key.position.set(3, 6, 4);
    this.scene.add(key);
    this.spot = new THREE.SpotLight(0x1faa56, 2.4, 20, 0.5, 0.35, 1);
    this.spot.position.set(0, 5, 2.5);
    this.scene.add(this.spot);
    this.scene.add(this.spot.target);
    this.rim.position.set(-2, 2, 3);
    this.scene.add(this.rim);

    this.buildFloor();
    this.buildSmoke();
  }

  mount(canvas: HTMLCanvasElement): void {
    this.disposed = false;
    if (!this.smokeBuilt) this.buildSmoke();
    if (this.canvas && this.canvas !== canvas) this.unbindPointer();
    this.canvas = canvas;
    if (!this.renderer || this.renderer.domElement !== canvas) {
      this.renderer?.dispose();
      this.renderer = new THREE.WebGLRenderer({
        canvas,
        antialias: false,
        alpha: false,
        stencil: false,
        powerPreference: 'low-power',
        precision: 'mediump',
      });
      this.renderer.setPixelRatio(1);
      this.renderer.outputColorSpace = THREE.SRGBColorSpace;
      this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
      this.renderer.toneMappingExposure = 1.5;
    }
    this.unbindPointer();
    this.bindPointer();
    this.resize();
    if (this.onFrame == null) this.animate();
  }

  resize(): void {
    if (!this.canvas || !this.renderer) return;
    const parent = this.canvas.parentElement;
    const w = Math.max(this.canvas.clientWidth || 0, parent?.clientWidth || 0, 2);
    const h = Math.max(this.canvas.clientHeight || 0, parent?.clientHeight || 0, 2);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
  }

  setSource(source: TaxonBrowseSource, preferredIndex = 0): void {
    this.source = source;
    this.selected = ((preferredIndex % source.total) + source.total) % source.total;
    this.slide = 0;
    this.targetSlide = 0;
    this.ensureSlots();
    this.refreshSlotContents();
    this.transitionFlash = 1;
    const item = this.getSelected();
    if (item) {
      this.spot.color.setHex(item.accent);
      this.rim.color.setHex(item.accent);
    }
    this.applyPose(this.timer.getElapsed());
  }

  /** Compat : liste finie (petits rangs) */
  setItems(list: CarouselNavItem[], preferredId?: string): void {
    const total = Math.max(1, list.length);
    const source: TaxonBrowseSource = {
      rank: list[0]?.rank ?? 'regne',
      total,
      filter: {},
      getItem: (i) => list[((i % total) + total) % total],
    };
    let idx = 0;
    if (preferredId) {
      const j = list.findIndex((x) => x.id === preferredId);
      if (j >= 0) idx = j;
    }
    this.setSource(source, idx);
  }

  selectIndex(i: number, instant = false): void {
    if (!this.source) return;
    const total = this.source.total;
    const next = ((i % total) + total) % total;
    const delta = this.shortestDelta(this.selected, next, total);
    this.selected = next;
    if (instant || Math.abs(delta) > HALF) {
      this.slide = 0;
      this.targetSlide = 0;
      this.refreshSlotContents();
    } else {
      this.targetSlide = -delta * SPACING;
      this.pendingRefresh = true;
    }
    const item = this.getSelected();
    if (item) {
      this.spot.color.setHex(item.accent);
      this.rim.color.setHex(item.accent);
      this.targetZoom = item.kind === 'organism' ? 0.35 : 0.12;
      // Chaque pas célèbre le token dans le sens du déplacement,
      // et relaie au jeton d'accueil central via le tiroir (`onStep`).
      const dir: 1 | -1 = delta < 0 ? -1 : 1;
      this.celebrateToken(item.accent, Math.abs(delta) > HALF, dir);
      this.onStep?.(dir, item.accent);
    }
    this.applyPose(this.timer.getElapsed());
  }

  step(dir: 1 | -1): void {
    if (!this.source) return;
    this.selectIndex(this.selected + dir, false);
  }

  next(): void {
    this.step(1);
  }

  prev(): void {
    this.step(-1);
  }

  getSelected(): CarouselNavItem | null {
    return this.source ? this.source.getItem(this.selected) : null;
  }

  getSelectedIndex(): number {
    return this.selected;
  }

  getTotal(): number {
    return this.source?.total ?? 0;
  }

  slotCount(): number {
    return this.slots.length;
  }

  pick(clientX: number, clientY: number): number | null {
    if (!this.canvas || !this.slots.length || this.dragMoved || !this.source) return null;
    // Un clic sur le token lui appartient (célébration), pas au slot derrière.
    if (this.tokenHitAt(clientX, clientY)) return null;
    const rect = this.canvas.getBoundingClientRect();
    const ndcX = ((clientX - rect.left) / rect.width) * 2 - 1;
    let bestK = 0;
    let bestDist = Infinity;
    const v = new THREE.Vector3();
    for (const s of this.slots) {
      v.set(s.root.position.x, 0.7, 0);
      v.project(this.camera);
      const d = Math.abs(v.x - ndcX);
      if (d < bestDist) {
        bestDist = d;
        bestK = s.virtIndex;
      }
    }
    if (bestDist > 0.6) return null;
    return bestK;
  }

  dispose(): void {
    this.disposed = true;
    if (this.holdTimer) window.clearTimeout(this.holdTimer);
    this.holdTimer = 0;
    if (this.onFrame != null) {
      cancelAnimationFrame(this.onFrame);
      this.onFrame = null;
    }
    this.unbindPointer();
    this.disposeSlots();
    this.disposeSmoke();
    this.renderer?.dispose();
    this.renderer = null;
    this.timer.dispose();
  }

  private shortestDelta(from: number, to: number, total: number): number {
    let d = to - from;
    if (d > total / 2) d -= total;
    if (d < -total / 2) d += total;
    return d;
  }

  private ensureSlots(): void {
    while (this.slots.length < WINDOW) {
      const slot = this.makeEmptySlot();
      this.slots.push(slot);
      this.scene.add(slot.root);
    }
  }

  private refreshSlotContents(): void {
    if (!this.source) return;
    const total = this.source.total;
    for (let k = -HALF; k <= HALF; k++) {
      const slot = this.slots[k + HALF];
      const virt = ((this.selected + k) % total + total) % total;
      slot.virtIndex = virt;
      this.rebuildFigure(slot, this.source.getItem(virt));
    }
  }

  private disposeSlots(): void {
    for (const s of this.slots) {
      this.scene.remove(s.root);
      s.root.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const m = obj as THREE.Mesh;
          m.geometry?.dispose();
          const mat = m.material;
          if (Array.isArray(mat)) {
            mat.forEach((x) => {
              (x as THREE.MeshStandardMaterial).map?.dispose();
              (x as THREE.MeshStandardMaterial).emissiveMap?.dispose();
              x.dispose();
            });
          } else {
            const single = mat as THREE.MeshStandardMaterial;
            single.map?.dispose();
            single.emissiveMap?.dispose();
            single?.dispose();
          }
        }
        if ((obj as THREE.Sprite).isSprite) {
          const sp = obj as THREE.Sprite;
          const mat = sp.material as THREE.SpriteMaterial;
          mat.map?.dispose();
          mat.dispose();
        }
      });
    }
    this.slots = [];
  }

  private makeEmptySlot(): Slot {
    const root = new THREE.Group();
    // Socle = pièce R4V3 : tranche cylindrique (même gabarit/position que
    // l'ancien socle : rayon 0.52→0.6, hauteur 0.16, centre y=0.08) +
    // face gravée « R4V3 » vers le haut, teintée de l'accent de l'item.
    const pedestal = new THREE.Group();
    const coinSideMat = new THREE.MeshStandardMaterial({
      color: 0x2a2f2a,
      roughness: 0.3,
      metalness: 0.85,
      emissive: 0x1faa56,
      emissiveIntensity: 0.15,
    });
    const coinSide = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.6, 0.16, 36), coinSideMat);
    coinSide.position.y = 0.08;
    pedestal.add(coinSide);
    const coinFaceCanvas = document.createElement('canvas');
    coinFaceCanvas.width = 256;
    coinFaceCanvas.height = 256;
    const coinFaceTex = new THREE.CanvasTexture(coinFaceCanvas);
    const coinCapMat = new THREE.MeshStandardMaterial({
      map: coinFaceTex,
      roughness: 0.35,
      metalness: 0.6,
      emissive: 0xffffff,
      emissiveMap: coinFaceTex,
      emissiveIntensity: 0.55,
    });
    const coinFace = new THREE.Mesh(new THREE.CircleGeometry(0.52, 36), coinCapMat);
    coinFace.rotation.x = -Math.PI / 2;
    coinFace.position.y = 0.161;
    pedestal.add(coinFace);
    root.add(pedestal);
    const glow = new THREE.Mesh(
      new THREE.RingGeometry(0.48, 0.75, 40),
      new THREE.MeshBasicMaterial({
        color: 0x1faa56,
        transparent: true,
        opacity: 0.4,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    glow.rotation.x = -Math.PI / 2;
    glow.position.y = 0.17;
    root.add(glow);
    const figure = new THREE.Group();
    figure.position.y = 0.32;
    root.add(figure);
    const label = this.makeLabel('…', '', 0x1faa56);
    root.add(label);
    const slot: Slot = {
      root,
      pedestal,
      coinSideMat,
      coinCapMat,
      coinFaceCanvas,
      coinFaceTex,
      figure,
      glow,
      label,
      virtIndex: 0,
    };
    this.drawSlotFace(slot, 0x1faa56);
    return slot;
  }

  /** Grave la face supérieure de la pièce-socle avec l'accent de l'item. */
  private drawSlotFace(slot: Slot, accentHex: number): void {
    const ctx = slot.coinFaceCanvas.getContext('2d')!;
    const accent = `#${accentHex.toString(16).padStart(6, '0')}`;
    ctx.clearRect(0, 0, 256, 256);
    ctx.fillStyle = '#101410';
    ctx.beginPath();
    ctx.arc(128, 128, 126, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = accent;
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.arc(128, 128, 112, 0, Math.PI * 2);
    ctx.stroke();
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(128, 128, 92, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = accent;
    ctx.font = '800 66px Orbitron, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('R4V3', 128, 118);
    ctx.font = '600 19px sans-serif';
    ctx.fillStyle = '#c8c8c0';
    ctx.fillText('· TREE YEAR ·', 128, 168);
    slot.coinFaceTex.needsUpdate = true;
  }

  private rebuildFigure(slot: Slot, item: CarouselNavItem): void {
    while (slot.figure.children.length) {
      const c = slot.figure.children[0];
      slot.figure.remove(c);
      c.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const m = obj as THREE.Mesh;
          m.geometry?.dispose();
          const mat = m.material;
          if (Array.isArray(mat)) mat.forEach((x) => x.dispose());
          else (mat as THREE.Material)?.dispose();
        }
      });
    }
    const fig = this.makeFigure(item);
    for (const ch of [...fig.children]) slot.figure.add(ch);
    slot.coinSideMat.emissive.setHex(item.accent);
    this.drawSlotFace(slot, item.accent);
    (slot.glow.material as THREE.MeshBasicMaterial).color.setHex(item.accent);
    this.updateLabel(slot.label, item.name, item.subtitle, item.accent);
  }

  private makeLabel(text: string, sub: string, accent: number): THREE.Sprite {
    const canvas = document.createElement('canvas');
    canvas.width = 1024;
    canvas.height = 256;
    const sprite = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: new THREE.CanvasTexture(canvas),
        transparent: true,
        depthTest: false,
      }),
    );
    sprite.scale.set(2.15, 0.34, 1);
    sprite.position.y = 0.96;
    this.updateLabel(sprite, text, sub, accent);
    return sprite;
  }

  private updateLabel(sprite: THREE.Sprite, text: string, sub: string, accent: number): void {
    const mat = sprite.material as THREE.SpriteMaterial;
    const canvas = document.createElement('canvas');
    canvas.width = 1024;
    canvas.height = 256;
    const ctx = canvas.getContext('2d')!;
    ctx.clearRect(0, 0, 1024, 256);
    ctx.fillStyle = 'rgba(8,8,8,0.92)';
    ctx.fillRect(36, 56, 952, 168);
    ctx.strokeStyle = `#${accent.toString(16).padStart(6, '0')}`;
    ctx.lineWidth = 5;
    ctx.strokeRect(36, 56, 952, 168);
    ctx.font = '800 84px Orbitron, sans-serif';
    ctx.fillStyle = '#f5f5f2';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(text.slice(0, 18), 512, 148);
    ctx.font = '600 32px sans-serif';
    ctx.fillStyle = '#c8c8c0';
    ctx.fillText(sub.slice(0, 36), 512, 198);
    mat.map?.dispose();
    mat.map = new THREE.CanvasTexture(canvas);
    mat.needsUpdate = true;
  }

  private makeFigure(item: CarouselNavItem): THREE.Group {
    return buildScientificAvatar(item.mesh, item.accent, item.status, item.id, item.kind);
  }

  private buildFloor(): void {
    const floor = new THREE.Mesh(
      new THREE.CircleGeometry(9, 64),
      new THREE.MeshStandardMaterial({ color: 0x12110f, roughness: 0.9, metalness: 0.08 }),
    );
    floor.rotation.x = -Math.PI / 2;
    this.scene.add(floor);
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(1.05, 1.2, 64),
      new THREE.MeshBasicMaterial({
        color: 0x1faa56,
        transparent: true,
        opacity: 0.55,
        side: THREE.DoubleSide,
      }),
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.02;
    this.scene.add(ring);
  }

  /** Réservoir de fumée spectrale au socle central (sprites monde recyclés). */
  private buildSmoke(): void {
    if (this.smokeBuilt) return;
    this.smokeBuilt = true;
    const smokeTex = this.makeRadialTexture();
    for (let i = 0; i < 16; i++) {
      const mat = new THREE.SpriteMaterial({
        map: smokeTex,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      });
      const sprite = new THREE.Sprite(mat);
      sprite.scale.setScalar(0.5);
      sprite.visible = false;
      this.scene.add(sprite);
      this.smokePool.push({
        sprite,
        vel: new THREE.Vector3(),
        life: 0,
        maxLife: 1,
        size0: 0.5,
      });
    }
  }

  private makeRadialTexture(): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext('2d')!;
    const grad = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    grad.addColorStop(0, 'rgba(255,255,255,0.9)');
    grad.addColorStop(0.4, 'rgba(255,255,255,0.35)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);
    return new THREE.CanvasTexture(canvas);
  }

  /**
   * Célébration des pièces-socles : spin boosté des plateaux dans le sens
   * demandé, pop de la pièce centrale et bouffée de fumée au socle central.
   * Appelée par les validations (boutons verts « Confirmer »), les dés, les
   * pas de carrousel et l'entrée au labo. Le token central d'accueil reçoit
   * la même impulsion via le relais du tiroir (`onStep` / célébrations).
   */
  celebrateToken(accentHex: number, big = false, dir: 1 | -1 = 1): void {
    if (this.disposed) return;
    this.tokenAccentHex = accentHex;
    this.tokenAccent.setHex(accentHex);
    this.tokenDir = dir;
    this.tokenSpinBoost = big ? 0.16 : 0.09;
    this.tokenCelebrateStart = performance.now();
    this.tokenCelebrateMs = big ? 1500 : 1000;
    this.spawnSmoke(big ? 10 : 6);
  }

  private spawnSmoke(count: number): void {
    let spawned = 0;
    for (const puff of this.smokePool) {
      if (spawned >= count) break;
      if (puff.life > 0) continue;
      const mat = puff.sprite.material as THREE.SpriteMaterial;
      mat.color.copy(this.tokenAccent).lerp(new THREE.Color(0xffffff), 0.3 + Math.random() * 0.4);
      // Départ au socle central (la pièce du slot en focus, x≈0), pas au-dessus des têtes.
      puff.sprite.position.set(
        (Math.random() - 0.5) * 0.7,
        0.22 + Math.random() * 0.2,
        (Math.random() - 0.5) * 0.3,
      );
      puff.vel.set((Math.random() - 0.5) * 1.1, 0.35 + Math.random() * 0.7, (Math.random() - 0.5) * 0.3);
      puff.maxLife = 0.8 + Math.random() * 0.6;
      puff.life = puff.maxLife;
      puff.size0 = 0.35 + Math.random() * 0.4;
      puff.sprite.visible = true;
      spawned++;
    }
  }

  /** Le clic sur la pièce-socle centrale lui appartient (célébration). */
  private tokenHitAt(clientX: number, clientY: number): boolean {
    if (!this.canvas || this.disposed) return false;
    const rect = this.canvas.getBoundingClientRect();
    if (rect.width < 2 || rect.height < 2) return false;
    const v = new THREE.Vector3(0, 0.12, 0).project(this.camera);
    const px = ((v.x + 1) / 2) * rect.width + rect.left;
    const py = ((-v.y + 1) / 2) * rect.height + rect.top;
    return Math.hypot(clientX - px, clientY - py) < rect.height * 0.11;
  }

  /** Enveloppe + rotation accumulée des plateaux + fumée du socle central. */
  private tickToken(dt: number): void {
    const elapsed =
      this.tokenCelebrateStart > 0
        ? (performance.now() - this.tokenCelebrateStart) / this.tokenCelebrateMs
        : 1;
    this.tokenEnv = elapsed < 1 ? Math.sin(Math.min(1, elapsed) * Math.PI) : 0;
    this.tokenSpinOffset += this.tokenDir * this.tokenSpinBoost;
    this.tokenSpinBoost *= Math.pow(0.94, dt * 60);

    for (const puff of this.smokePool) {
      if (puff.life <= 0) continue;
      puff.life -= dt;
      const mat = puff.sprite.material as THREE.SpriteMaterial;
      if (puff.life <= 0) {
        puff.sprite.visible = false;
        mat.opacity = 0;
        continue;
      }
      const u = 1 - puff.life / puff.maxLife;
      puff.sprite.position.addScaledVector(puff.vel, dt);
      puff.vel.multiplyScalar(Math.pow(0.4, dt));
      puff.vel.y += 0.25 * dt;
      puff.sprite.scale.setScalar(puff.size0 + u * 1.1);
      mat.opacity = 0.55 * Math.sin(u * Math.PI);
    }
  }

  private disposeSmoke(): void {
    for (const puff of this.smokePool) {
      this.scene.remove(puff.sprite);
      const mat = puff.sprite.material as THREE.SpriteMaterial;
      mat.map?.dispose();
      mat.dispose();
    }
    this.smokePool = [];
    this.smokeBuilt = false;
  }

  private bindPointer(): void {
    this.canvas.style.touchAction = 'none';
    this.canvas.addEventListener('pointerdown', this.onDown);
    this.canvas.addEventListener('pointermove', this.onMove);
    this.canvas.addEventListener('pointerup', this.onUp);
    this.canvas.addEventListener('pointerleave', this.onUp);
    this.canvas.addEventListener('wheel', this.onWheel, { passive: false });
  }

  private unbindPointer(): void {
    if (!this.canvas) return;
    this.canvas.removeEventListener('pointerdown', this.onDown);
    this.canvas.removeEventListener('pointermove', this.onMove);
    this.canvas.removeEventListener('pointerup', this.onUp);
    this.canvas.removeEventListener('pointerleave', this.onUp);
    this.canvas.removeEventListener('wheel', this.onWheel);
  }

  private readonly onDown = (e: PointerEvent): void => {
    // Prise du token : célébration immédiate, pas de drag du carrousel.
    if (this.tokenHitAt(e.clientX, e.clientY)) {
      this.tokenGrabbed = true;
      this.dragActive = false;
      this.celebrateToken(this.tokenAccentHex, false, 1);
      this.onStep?.(1, this.tokenAccentHex);
      return;
    }
    this.dragActive = true;
    this.dragMoved = false;
    this.dragLastX = e.clientX;
    this.canvas.setPointerCapture?.(e.pointerId);
  };

  private readonly onMove = (e: PointerEvent): void => {
    if (this.tokenGrabbed || !this.dragActive || !this.source) return;
    const dx = e.clientX - this.dragLastX;
    if (Math.abs(dx) > 3) this.dragMoved = true;
    this.dragLastX = e.clientX;
    this.targetSlide += dx * 0.012;
    this.targetYaw += dx * 0.0015;
    this.targetPitch = THREE.MathUtils.clamp(this.targetPitch - e.movementY * 0.001, -0.2, 0.25);
  };

  private readonly onUp = (): void => {
    if (this.tokenGrabbed) {
      this.tokenGrabbed = false;
      return;
    }
    if (!this.dragActive || !this.source) return;
    this.dragActive = false;
    const steps = Math.round(-this.targetSlide / SPACING);
    if (steps !== 0) this.selectIndex(this.selected + steps, false);
    else {
      this.targetSlide = 0;
    }
  };

  private readonly onWheel = (e: WheelEvent): void => {
    e.preventDefault();
    if (e.deltaY > 0) this.next();
    else if (e.deltaY < 0) this.prev();
  };

  private applyPose(t: number): void {
    if (!this.source) return;
    for (let k = -HALF; k <= HALF; k++) {
      const slot = this.slots[k + HALF];
      if (!slot) continue;
      const baseX = k * SPACING + this.slide;
      slot.root.position.x = baseX;
      const dist = Math.abs(baseX);
      const focus = Math.max(0, 1 - dist / 2.5);
      slot.root.scale.setScalar(0.68 + focus * 0.22);
      slot.root.position.y = focus * 0.02;
      slot.figure.rotation.y = t * (0.35 + focus * 1.5);
      slot.label.visible = focus > 0.15;
      (slot.label.material as THREE.SpriteMaterial).opacity = Math.max(0.45, focus);
      (slot.glow.material as THREE.MeshBasicMaterial).opacity = 0.12 + focus * 0.55;
      // Pièce-socle : plateau tournant (lent au loin, rapide au centre),
      // éclat renforcé par l'enveloppe de célébration sur le slot central.
      slot.pedestal.rotation.y = t * (0.25 + focus * 1.15) + this.tokenSpinOffset;
      slot.coinSideMat.emissiveIntensity = 0.08 + focus * 0.5 + this.tokenEnv * focus * 1.6;
      if (k === 0) {
        slot.pedestal.scale.setScalar(1 + this.tokenEnv * 0.14);
        slot.pedestal.position.y = this.tokenEnv * 0.07;
      }
      slot.root.visible = Math.abs(baseX) < 8;
    }
  }

  private holdTimer = 0;

  private animate = (): void => {
    if (this.disposed) return;
    if (document.hidden) {
      this.onFrame = null;
      this.holdTimer = window.setTimeout(() => this.animate(), 480);
      return;
    }
    this.onFrame = requestAnimationFrame(this.animate);
    this.timer.update();
    const dt = Math.min(0.05, Math.max(0.001, this.timer.getDelta()));
    const t = this.timer.getElapsed();

    this.slide += (this.targetSlide - this.slide) * Math.min(1, dt * 10);
    if (this.pendingRefresh && Math.abs(this.targetSlide - this.slide) < 0.04) {
      this.slide = 0;
      this.targetSlide = 0;
      this.pendingRefresh = false;
      this.refreshSlotContents();
    }

    this.camYaw += (this.targetYaw - this.camYaw) * Math.min(1, dt * 5);
    this.camPitch += (this.targetPitch - this.camPitch) * Math.min(1, dt * 5);
    this.focusZoom += (this.targetZoom - this.focusZoom) * Math.min(1, dt * 4);
    this.targetYaw *= 0.98;
    this.targetPitch *= 0.98;
    if (this.transitionFlash > 0) this.transitionFlash = Math.max(0, this.transitionFlash - dt * 1.8);

    this.tickToken(dt);
    this.applyPose(t);

    const z = 5.6 - this.focusZoom * 1.1;
    this.camera.position.set(
      Math.sin(this.camYaw) * 0.5 + Math.sin(t * 0.2) * 0.06,
      1.42 + this.camPitch * 0.85,
      z,
    );
    this.camera.lookAt(0, 0.42, 0);
    this.spot.intensity = 2.2 + this.transitionFlash * 2;
    this.renderer?.render(this.scene, this.camera);
  };
}
