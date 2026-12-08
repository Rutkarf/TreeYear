import {
  AfterViewInit,
  Component,
  ElementRef,
  EventEmitter,
  Input,
  OnDestroy,
  Output,
  ViewChild,
  signal,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

export interface SpatialNode {
  id: string;
  kind: 'step' | 'minotor' | 'ring' | 'light' | 'ground' | 'beacon' | 'dust';
  label: string;
  meta: string;
  index?: number;
}

type StepTone = 'past' | 'now' | 'next';

@Component({
  selector: 'app-stairs-canvas',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './stairs-canvas.component.html',
  styleUrl: './stairs-canvas.component.css',
})
export class StairsCanvasComponent implements AfterViewInit, OnDestroy {
  @ViewChild('canvas') canvasRef?: ElementRef<HTMLCanvasElement>;
  @Input() compact = false;
  @Output() nodeSelect = new EventEmitter<SpatialNode>();
  @Output() openDetail = new EventEmitter<SpatialNode>();

  readonly selected = signal<SpatialNode | null>(null);
  readonly hint = signal('Glisser · molette zoom · pan · clic · dbl-clic ouvrir · Alt+clic modifier');
  readonly modifyMode = signal(false);
  readonly autoOrbit = signal(false);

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
  private focusTarget = new THREE.Vector3(0.55, 0.75, -0.7);
  private focusCam = new THREE.Vector3(-2.2, 3.4, 6.6);
  private steps: THREE.Mesh[] = [];
  private stepTones: StepTone[] = [];
  private mino?: THREE.Group;
  private glow?: THREE.PointLight;
  private ring?: THREE.Mesh;
  private current = 4;
  private outline?: THREE.LineSegments;
  private disposed = false;
  private pointerDown: { x: number; y: number; alt: boolean } | null = null;
  private hover?: THREE.Object3D;
  private textures: THREE.Texture[] = [];
  private particles?: THREE.Points;
  private clock = new THREE.Clock();
  private beacons: THREE.Mesh[] = [];
  private mats = {
    past: null as THREE.MeshStandardMaterial | null,
    now: null as THREE.MeshStandardMaterial | null,
    next: null as THREE.MeshStandardMaterial | null,
  };

  private readonly PAST = 0x5c6670;
  private readonly NOW = 0xd9b340;
  private readonly NEXT = 0x4ba3e3;
  private readonly BALTIC = 0x1a598c;

  ngAfterViewInit() {
    queueMicrotask(() => this.init());
  }

  ngOnDestroy() {
    this.disposed = true;
    cancelAnimationFrame(this.raf);
    this.resizeObs?.disconnect();
    this.controls?.dispose();
    this.textures.forEach((t) => t.dispose());
    this.renderer?.dispose();
    window.removeEventListener('keydown', this.onKey);
  }

  focusNext(dir: 1 | -1) {
    const next = Math.min(Math.max(this.current + dir, 0), this.steps.length - 1);
    const entry = this.nodeMap.get(`step-${next}`);
    if (entry) this.selectObject(entry.obj, entry.node, true);
  }

  resetView() {
    this.focusCam.set(this.compact ? -1.7 : -2.2, this.compact ? 2.8 : 3.4, this.compact ? 5.4 : 6.6);
    this.focusTarget.set(0.55, 0.75, -0.7);
    this.controls?.target.copy(this.focusTarget);
    if (this.camera) this.camera.position.copy(this.focusCam);
    this.controls?.update();
    this.hint.set('Vue globale · spatial browsing immersif');
  }

  zoomBy(factor: number) {
    if (!this.camera || !this.controls) return;
    const offset = this.camera.position.clone().sub(this.controls.target);
    offset.multiplyScalar(factor);
    const dist = offset.length();
    if (dist < this.controls.minDistance || dist > this.controls.maxDistance) return;
    this.focusCam.copy(this.controls.target).add(offset);
    this.camera.position.copy(this.focusCam);
    this.controls.update();
  }

  toggleModify() {
    this.modifyMode.update((v) => !v);
    this.hint.set(
      this.modifyMode()
        ? 'Mode modifier · clic marche = cycle passé/courant/bientôt'
        : 'Navigation · clic sélection · dbl-clic ouvrir',
    );
  }

  toggleOrbit() {
    this.autoOrbit.update((v) => !v);
    if (this.controls) this.controls.autoRotate = this.autoOrbit();
  }

  private init() {
    const canvas = this.canvasRef?.nativeElement;
    if (!canvas || this.disposed) return;

    const texMetal = this.makeNoiseTexture(128, this.NOW, 0.35);
    const texBaltic = this.makeNoiseTexture(128, this.BALTIC, 0.45);
    const texStone = this.makeNoiseTexture(128, this.PAST, 0.55);
    const texGrid = this.makeGridTexture(256);
    const texSky = this.makeSkyTexture(512);

    this.mats.past = new THREE.MeshStandardMaterial({
      map: texStone,
      color: 0xffffff,
      metalness: 0.18,
      roughness: 0.92,
      transparent: true,
      opacity: 0.55,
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
    scene.fog = new THREE.FogExp2(0x0a121c, 0.045);
    scene.background = texSky;

    const camera = new THREE.PerspectiveCamera(this.compact ? 44 : 40, 1, 0.08, 120);
    this.camera = camera;

    const renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
    });
    this.renderer = renderer;
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.22;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    scene.add(new THREE.HemisphereLight(0xc8dcff, 0x1a2430, 0.55));
    const key = new THREE.DirectionalLight(0xfff1d0, 1.45);
    key.position.set(6, 12, 7);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.camera.near = 1;
    key.shadow.camera.far = 40;
    key.shadow.camera.left = -10;
    key.shadow.camera.right = 10;
    key.shadow.camera.top = 10;
    key.shadow.camera.bottom = -10;
    scene.add(key);
    const fill = new THREE.DirectionalLight(0x4ba3e3, 0.55);
    fill.position.set(-6, 3, -3);
    scene.add(fill);
    const rim = new THREE.PointLight(0xd9b340, 0.7, 18);
    rim.position.set(2, 4, -4);
    rim.name = 'light-rim';
    rim.userData['pick'] = true;
    scene.add(rim);
    this.registerPick(rim, {
      id: 'light-rim',
      kind: 'light',
      label: 'Lumière or',
      meta: 'Key light · Or #D9B340',
    });

    const ground = new THREE.Mesh(
      new THREE.CircleGeometry(11, 64),
      new THREE.MeshStandardMaterial({
        map: texGrid,
        color: 0xffffff,
        metalness: 0.35,
        roughness: 0.85,
        transparent: true,
        opacity: 0.72,
      }),
    );
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -1.42;
    ground.receiveShadow = true;
    ground.name = 'ground';
    ground.userData['pick'] = true;
    scene.add(ground);
    this.registerPick(ground, {
      id: 'ground',
      kind: 'ground',
      label: 'Plateforme R4V3chain',
      meta: 'Sol texturé · clic = vue globale',
    });

    const N = this.compact ? 8 : 11;
    this.current = this.compact ? 3 : 4;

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
      mesh.castShadow = true;
      mesh.receiveShadow = true;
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
        beacon.castShadow = true;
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
      new THREE.CapsuleGeometry(0.18, 0.36, 8, 16),
      new THREE.MeshStandardMaterial({
        map: texBaltic,
        color: 0xffffff,
        metalness: 0.55,
        roughness: 0.3,
        emissive: this.BALTIC,
        emissiveIntensity: 0.12,
      }),
    );
    body.castShadow = true;
    const mkHorn = () =>
      new THREE.Mesh(
        new THREE.ConeGeometry(0.058, 0.3, 14),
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
    hornL.position.set(-0.14, 0.44, 0);
    hornL.rotation.z = 0.42;
    hornR.position.set(0.14, 0.44, 0);
    hornR.rotation.z = -0.42;
    const mino = new THREE.Group();
    mino.add(body, hornL, hornR);
    mino.name = 'minotor';
    this.mino = mino;
    const cur = this.steps[this.current];
    mino.position.set(cur.position.x, cur.position.y + 0.58, cur.position.z);
    scene.add(mino);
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
      label: 'minotOR',
      meta: 'Coach safe_kind · Apply · claim · weekly dim. 20h',
    });

    const glow = new THREE.PointLight(this.NOW, 1.8, 6);
    glow.position.copy(mino.position);
    glow.name = 'glow';
    this.glow = glow;
    scene.add(glow);

    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.62, 0.045, 16, 64),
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
    ring.position.set(cur.position.x, cur.position.y + 0.18, cur.position.z);
    ring.name = 'ring';
    ring.userData['pick'] = true;
    ring.castShadow = true;
    this.ring = ring;
    scene.add(ring);
    this.registerPick(ring, {
      id: 'ring',
      kind: 'ring',
      label: 'Anneau claim',
      meta: 'NBR_REWARD_M4T3R = 1 · R4V3chain',
    });

    this.spawnDust(scene);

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
    controls.target.copy(this.focusTarget);
    controls.update();

    const resize = () => {
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      if (!w || !h) return;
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
    canvas.addEventListener('wheel', this.onWheelHint, { passive: true });
    window.addEventListener('keydown', this.onKey);

    const animate = () => {
      if (this.disposed) return;
      this.raf = requestAnimationFrame(animate);
      const t = this.clock.getElapsedTime();

      if (this.mino && this.steps[this.current]) {
        const base = this.steps[this.current];
        this.mino.position.x = THREE.MathUtils.lerp(this.mino.position.x, base.position.x, 0.08);
        this.mino.position.z = THREE.MathUtils.lerp(this.mino.position.z, base.position.z, 0.08);
        this.mino.position.y = base.position.y + 0.58 + Math.sin(t * 2.2) * 0.06;
        this.mino.rotation.y = Math.sin(t * 0.9) * 0.22;
        this.glow?.position.copy(this.mino.position);
        if (this.glow) this.glow.intensity = 1.4 + Math.sin(t * 3.1) * 0.4;
      }
      if (this.ring) {
        this.ring.rotation.z = t * 0.7;
        this.ring.scale.setScalar(1 + Math.sin(t * 2.1) * 0.05);
        const rm = this.ring.material as THREE.MeshStandardMaterial;
        rm.emissiveIntensity = 0.28 + Math.sin(t * 2.4) * 0.18;
      }
      for (let i = 0; i < this.steps.length; i++) {
        const step = this.steps[i];
        if (i > this.current) {
          step.position.y = i * 0.38 - 1.18 + 0.12 + Math.sin(t * 1.4 + i) * 0.05;
        }
        const mat = step.material as THREE.MeshStandardMaterial;
        if (this.stepTones[i] === 'now') {
          mat.emissiveIntensity = 0.16 + Math.sin(t * 2.5) * 0.08;
        }
      }
      for (let i = 0; i < this.beacons.length; i++) {
        const b = this.beacons[i];
        b.rotation.y = t * 1.2 + i;
        b.position.y = (this.steps[b.userData['index'] ?? i]?.position.y ?? b.position.y) + 0.45 + Math.sin(t * 2 + i) * 0.04;
      }
      if (this.particles) {
        this.particles.rotation.y = t * 0.05;
        const pos = this.particles.geometry.getAttribute('position') as THREE.BufferAttribute;
        for (let i = 0; i < pos.count; i++) {
          const y = pos.getY(i) + Math.sin(t + i) * 0.0008;
          pos.setY(i, y > 4.5 ? -1.2 : y);
        }
        pos.needsUpdate = true;
      }
      if (this.camera && this.controls) {
        if (!this.controls.autoRotate) {
          this.camera.position.lerp(this.focusCam, 0.055);
          this.controls.target.lerp(this.focusTarget, 0.075);
        } else {
          this.focusCam.copy(this.camera.position);
          this.focusTarget.copy(this.controls.target);
        }
        this.controls.update();
      }
      renderer.render(scene, camera);
    };
    animate();
  }

  private stepMeta(i: number, tone: StepTone) {
    const kind = tone === 'past' ? 'passé' : tone === 'now' ? 'courant' : 'bientôt';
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
      label: 'Poussière M4T3R',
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
    const c = document.createElement('canvas');
    c.width = c.height = size;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#0c141e';
    ctx.fillRect(0, 0, size, size);
    ctx.strokeStyle = 'rgba(75, 163, 227, 0.35)';
    ctx.lineWidth = 1;
    const step = size / 16;
    for (let i = 0; i <= 16; i++) {
      ctx.beginPath();
      ctx.moveTo(i * step, 0);
      ctx.lineTo(i * step, size);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i * step);
      ctx.lineTo(size, i * step);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(217, 179, 64, 0.45)';
    ctx.strokeRect(size * 0.05, size * 0.05, size * 0.9, size * 0.9);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(4, 4);
    this.textures.push(tex);
    return tex;
  }

  private makeSkyTexture(size: number) {
    const c = document.createElement('canvas');
    c.width = c.height = size;
    const ctx = c.getContext('2d')!;
    const g = ctx.createRadialGradient(size * 0.5, size * 0.35, size * 0.05, size * 0.5, size * 0.5, size * 0.7);
    g.addColorStop(0, '#1a598c');
    g.addColorStop(0.35, '#0f2236');
    g.addColorStop(0.7, '#0a121c');
    g.addColorStop(1, '#05080d');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
    for (let i = 0; i < 120; i++) {
      const x = Math.random() * size;
      const y = Math.random() * size * 0.7;
      ctx.fillStyle = `rgba(255,255,255,${0.15 + Math.random() * 0.55})`;
      ctx.fillRect(x, y, 1.2, 1.2);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.mapping = THREE.EquirectangularReflectionMapping;
    this.textures.push(tex);
    return tex;
  }

  private onPointerDown = (ev: PointerEvent) => {
    if (ev.button !== 0) return;
    this.pointerDown = { x: ev.clientX, y: ev.clientY, alt: ev.altKey || this.modifyMode() };
  };

  private onPointerUp = (ev: PointerEvent) => {
    if (ev.button !== 0 || !this.pointerDown) return;
    const dx = Math.abs(ev.clientX - this.pointerDown.x);
    const dy = Math.abs(ev.clientY - this.pointerDown.y);
    const alt = this.pointerDown.alt;
    this.pointerDown = null;
    if (dx > 7 || dy > 7) return;
    const hit = this.pick(ev);
    if (!hit) return;
    const name = this.resolveName(hit);
    const entry = this.nodeMap.get(name);
    if (!entry) return;
    if (entry.node.kind === 'ground') {
      this.resetView();
      this.selectObject(entry.obj, entry.node, false);
      return;
    }
    if (alt && entry.node.kind === 'step' && entry.node.index != null) {
      this.cycleStepTone(entry.node.index);
      return;
    }
    this.selectObject(entry.obj, entry.node, true);
    if (entry.node.kind === 'beacon' && entry.node.index != null) {
      const step = this.nodeMap.get(`step-${entry.node.index}`);
      if (step) this.selectObject(step.obj, step.node, true);
    }
  };

  private onPointerMove = (ev: PointerEvent) => {
    const hit = this.pick(ev);
    const canvas = this.canvasRef?.nativeElement;
    if (canvas) canvas.style.cursor = hit ? 'pointer' : 'grab';
    if (this.hover && this.hover !== hit) this.setHoverEmissive(this.hover, false);
    this.hover = hit ?? undefined;
    if (hit) this.setHoverEmissive(hit, true);
  };

  private onWheelHint = () => {
    if (this.controls) {
      this.focusCam.copy(this.camera!.position);
      this.focusTarget.copy(this.controls.target);
    }
  };

  private onDblClick = (ev: MouseEvent) => {
    const hit = this.pick(ev);
    if (!hit) return;
    const name = this.resolveName(hit);
    const entry = this.nodeMap.get(name);
    if (!entry) return;
    this.selectObject(entry.obj, entry.node, true);
    if (entry.node.kind === 'ground' || entry.node.kind === 'dust') return;
    this.openDetail.emit(entry.node);
  };

  private onKey = (ev: KeyboardEvent) => {
    if (ev.key === 'ArrowRight' || ev.key === 'ArrowUp') {
      ev.preventDefault();
      this.focusNext(1);
    } else if (ev.key === 'ArrowLeft' || ev.key === 'ArrowDown') {
      ev.preventDefault();
      this.focusNext(-1);
    } else if (ev.key === 'Home' || ev.key === 'r' || ev.key === 'R') {
      this.resetView();
    } else if (ev.key === '+' || ev.key === '=') {
      this.zoomBy(0.85);
    } else if (ev.key === '-' || ev.key === '_') {
      this.zoomBy(1.18);
    } else if (ev.key === 'm' || ev.key === 'M') {
      this.toggleModify();
    } else if (ev.key === 'o' || ev.key === 'O') {
      this.toggleOrbit();
    } else if (ev.key === 'Enter' && this.selected()) {
      this.openDetail.emit(this.selected()!);
    }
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
      meta: this.stepMeta(index, next) + ' · modifié',
    };
    this.nodeMap.set(node.id, { obj: mesh, node });
    this.selectObject(mesh, node, true);
    this.hint.set(`Modifié · ${node.meta}`);
  }

  private selectObject(obj: THREE.Object3D, node: SpatialNode, fly = false) {
    this.selected.set(node);
    this.nodeSelect.emit(node);
    this.hint.set(`${node.label} · ${node.meta}`);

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

    if (fly && node.kind !== 'dust') {
      const world = new THREE.Vector3();
      obj.getWorldPosition(world);
      this.focusTarget.copy(world);
      const offset = new THREE.Vector3(1.7, 1.9, 2.9);
      if (node.kind === 'minotor') offset.set(1.25, 1.45, 2.3);
      if (node.kind === 'ring') offset.set(1.05, 2.1, 2.5);
      if (node.kind === 'beacon') offset.set(1.1, 1.6, 2.2);
      if (node.kind === 'light') offset.set(2.2, 2.5, 3.2);
      this.focusCam.copy(world).add(offset);
    }
  }
}
