/**
 * Cerceau Star Conquest autour du jeton — mêmes silhouettes que R4V3chain.
 *
 * Géométrie : R4V3chain `star-conquest-constellations.ts` (Balance, Verseau,
 * Lion, Taureau, Scorpion). Placement : `constellationRingHub` +
 * `constellationFigureOffset` + `readTokenHoopFrame` (rayon 0,96 × demi-pièce,
 * figure 0,42 × demi-pièce, phase −0,22 rad/s). Textures : `star-conquest-visuals.ts`.
 * Traits : opacité 0,78 du mode intro (`pinTokenHoopGuides`), teinte aurore zodiac.
 *
 * Le canvas du jeton est carré (220). Le graphe R4V3chain, lui, dessine sur tout
 * le viewport et peut donc allonger l’ellipse (`halfH + 44`). Ici les deux rayons
 * restent ceux du bord de la pièce, puis un scale unique garde les étoiles dans
 * le cadre. Même scène WebGL que le jeton : pas de second renderer.
 */
import type { BufferAttribute, CanvasTexture, Group, Material, Points } from 'three';

type ThreeNS = typeof import('three');

export interface StarConquestHoopOptions {
  canvasPx: number;
  fovDeg: number;
  cameraZ: number;
}

export interface StarConquestHoop {
  readonly group: Group;
  readonly starCount: number;
  tick(dt: number): void;
  dispose(): void;
}

interface ConstellationPoint {
  readonly u: number;
  readonly v: number;
}

export interface StarConstellation {
  readonly id: string;
  readonly halfW: number;
  readonly halfH: number;
  readonly rgb: readonly [number, number, number];
  readonly points: readonly ConstellationPoint[];
  readonly edges: readonly [number, number][];
}

/** Familles Star Conquest — `star-conquest-families.ts`. */
const FAMILY = {
  interface: [0.31, 0.88, 0.93],
  three: [0.72, 0.58, 1],
  blockchain: [0.91, 0.72, 0.43],
  backend: [0.34, 0.86, 0.66],
  quality: [0.91, 0.35, 0.61],
} as const;

/** Cinq silhouettes, points et arêtes copiés tels quels. */
export const STAR_CONSTELLATIONS: readonly StarConstellation[] = [
  {
    id: 'libra',
    halfW: 0.18,
    halfH: 0.16,
    rgb: FAMILY.interface,
    points: [
      { u: 0.5, v: 0.12 },
      { u: 0.18, v: 0.38 },
      { u: 0.82, v: 0.38 },
      { u: 0.12, v: 0.62 },
      { u: 0.88, v: 0.62 },
      { u: 0.35, v: 0.78 },
      { u: 0.65, v: 0.82 },
    ],
    edges: [
      [0, 1],
      [0, 2],
      [1, 3],
      [2, 4],
      [1, 5],
      [2, 6],
      [5, 6],
    ],
  },
  {
    id: 'aquarius',
    halfW: 0.16,
    halfH: 0.16,
    rgb: FAMILY.three,
    points: [
      { u: 0.15, v: 0.25 },
      { u: 0.4, v: 0.12 },
      { u: 0.68, v: 0.28 },
      { u: 0.88, v: 0.18 },
      { u: 0.22, v: 0.58 },
      { u: 0.55, v: 0.52 },
      { u: 0.78, v: 0.72 },
    ],
    edges: [
      [0, 1],
      [1, 2],
      [2, 3],
      [0, 4],
      [4, 5],
      [5, 6],
      [2, 5],
    ],
  },
  {
    id: 'leo',
    halfW: 0.17,
    halfH: 0.15,
    rgb: FAMILY.blockchain,
    points: [
      { u: 0.5, v: 0.08 },
      { u: 0.22, v: 0.28 },
      { u: 0.78, v: 0.25 },
      { u: 0.12, v: 0.55 },
      { u: 0.88, v: 0.52 },
      { u: 0.38, v: 0.78 },
      { u: 0.7, v: 0.85 },
    ],
    edges: [
      [0, 1],
      [0, 2],
      [1, 3],
      [2, 4],
      [3, 5],
      [4, 6],
      [5, 6],
    ],
  },
  {
    id: 'taurus',
    halfW: 0.16,
    halfH: 0.15,
    rgb: FAMILY.backend,
    points: [
      { u: 0.35, v: 0.15 },
      { u: 0.65, v: 0.18 },
      { u: 0.18, v: 0.42 },
      { u: 0.82, v: 0.4 },
      { u: 0.28, v: 0.7 },
      { u: 0.72, v: 0.68 },
      { u: 0.5, v: 0.88 },
    ],
    edges: [
      [0, 1],
      [0, 2],
      [1, 3],
      [2, 4],
      [3, 5],
      [4, 6],
      [5, 6],
    ],
  },
  {
    id: 'scorpio',
    halfW: 0.16,
    halfH: 0.16,
    rgb: FAMILY.quality,
    points: [
      { u: 0.2, v: 0.2 },
      { u: 0.45, v: 0.15 },
      { u: 0.7, v: 0.28 },
      { u: 0.85, v: 0.48 },
      { u: 0.55, v: 0.55 },
      { u: 0.35, v: 0.72 },
      { u: 0.62, v: 0.88 },
    ],
    edges: [
      [0, 1],
      [1, 2],
      [2, 3],
      [2, 4],
      [4, 5],
      [5, 6],
      [3, 6],
    ],
  },
];

/** Intro Feed : sens inverse du spin, tour complet ≈ 30 s. */
const HOOP_RAD_PER_SEC = 0.22;
/** `planeZ = sin(theta) * 14` dans le monde caméra Z = 108. */
const SOURCE_DEPTH = 14;
const SOURCE_CAMERA_Z = 108;
/** Aurore du thème zodiac-constellation. */
const AURORA = [0.5, 0.45, 0.85] as const;
/** Poussière neuronale — même vocabulaire que le fond Star Conquest. */
const DUST_COUNT = 220;
const DUST_ROT_PER_SEC = 0.02;
const DUST_COLORS = [
  [0.93, 0.9, 0.85],
  [0.31, 0.88, 0.93],
  [0.72, 0.58, 1],
  [0.91, 0.72, 0.43],
  [0.34, 0.86, 0.66],
  [0.91, 0.35, 0.61],
] as const;

interface HoopRuntime extends StarConquestHoop {
  phase: number;
  readonly canvasPx: number;
  readonly halfViewAtCam: number;
  readonly cameraZ: number;
  readonly radiusPx: number;
  readonly figurePx: number;
  readonly depth: number;
  readonly pos: Float32Array;
  readonly guidePos: Float32Array;
  readonly posAttrs: BufferAttribute[];
  readonly guideAttr: BufferAttribute;
  readonly edgeA: Uint16Array;
  readonly edgeB: Uint16Array;
  readonly textures: CanvasTexture[];
  readonly materials: Material[];
  readonly geometries: { dispose(): void }[];
  readonly dustGroup?: Group;
  readonly nebulaMaterial?: InstanceType<ThreeNS['SpriteMaterial']>;
}

export function createStarConquestHoop(
  THREE: ThreeNS,
  options: StarConquestHoopOptions,
): StarConquestHoop {
  const canvasPx = options.canvasPx;
  const halfPx = canvasPx * 0.5;
  const srcRadius = halfPx * 0.96;
  const srcFigure = Math.max(26, Math.min(48, halfPx * 0.42));
  let maxOff = 0;
  for (const c of STAR_CONSTELLATIONS) {
    const aspect = c.halfH / Math.max(c.halfW, 0.05);
    for (const p of c.points) {
      const ox = (p.u - 0.5) * srcFigure;
      const oy = (p.v - 0.5) * srcFigure * aspect;
      maxOff = Math.max(maxOff, Math.hypot(ox, oy));
    }
  }
  const limit = halfPx - 10;
  const fit = Math.min(1, limit / Math.max(1, srcRadius + maxOff));
  const radiusPx = srcRadius * fit;
  const figurePx = srcFigure * fit;

  let starCount = 0;
  let edgeCount = 0;
  for (const c of STAR_CONSTELLATIONS) {
    starCount += c.points.length;
    edgeCount += c.edges.length;
  }

  const pos = new Float32Array(starCount * 3);
  const coreCol = new Float32Array(starCount * 3);
  const haloCol = new Float32Array(starCount * 3);
  const edgeA = new Uint16Array(edgeCount);
  const edgeB = new Uint16Array(edgeCount);
  const guidePos = new Float32Array(edgeCount * 6);
  const guideCol = new Float32Array(edgeCount * 6);

  let starBase = 0;
  let edgeCursor = 0;
  for (const c of STAR_CONSTELLATIONS) {
    const [cr, cg, cb] = [
      Math.min(1, c.rgb[0] * 0.35 + 0.72),
      Math.min(1, c.rgb[1] * 0.35 + 0.72),
      Math.min(1, c.rgb[2] * 0.28 + 0.78),
    ];
    for (let s = 0; s < c.points.length; s += 1) {
      const i3 = (starBase + s) * 3;
      coreCol[i3] = cr;
      coreCol[i3 + 1] = cg;
      coreCol[i3 + 2] = cb;
      haloCol[i3] = c.rgb[0];
      haloCol[i3 + 1] = c.rgb[1];
      haloCol[i3 + 2] = c.rgb[2];
    }
    for (const [a, b] of c.edges) {
      edgeA[edgeCursor] = starBase + a;
      edgeB[edgeCursor] = starBase + b;
      const o = edgeCursor * 6;
      guideCol[o] = AURORA[0];
      guideCol[o + 1] = AURORA[1];
      guideCol[o + 2] = AURORA[2];
      guideCol[o + 3] = AURORA[0];
      guideCol[o + 4] = AURORA[1];
      guideCol[o + 5] = AURORA[2];
      edgeCursor += 1;
    }
    starBase += c.points.length;
  }

  const disc = createSoftDiscTexture(THREE, 64);
  const coreTex = createStarCoreTexture(THREE, 64);
  const bloomTex = createStarBloomTexture(THREE, 64);
  const pxToSize = (px: number): number => (px * options.cameraZ) / halfPx;

  const coreAttr = new THREE.BufferAttribute(pos, 3);
  const haloAttr = new THREE.BufferAttribute(pos, 3);
  const bloomAttr = new THREE.BufferAttribute(pos, 3);
  coreAttr.setUsage(THREE.DynamicDrawUsage);
  haloAttr.setUsage(THREE.DynamicDrawUsage);
  bloomAttr.setUsage(THREE.DynamicDrawUsage);

  const bloomMat = starPointMaterial(THREE, { map: bloomTex, size: pxToSize(26), opacity: 0.22 });
  const haloMat = starPointMaterial(THREE, { map: disc, size: pxToSize(16), opacity: 0.34 });
  const coreMat = starPointMaterial(THREE, { map: coreTex, size: pxToSize(6.5), opacity: 1 });

  const bloom = makeStarPoints(THREE, bloomAttr, haloCol, bloomMat);
  bloom.name = 'star-conquest-bloom';
  bloom.renderOrder = 0;

  const halo = makeStarPoints(THREE, haloAttr, haloCol, haloMat);
  halo.name = 'star-conquest-halos';
  halo.renderOrder = 1;

  const core = makeStarPoints(THREE, coreAttr, coreCol, coreMat);
  core.name = 'star-conquest-quests';
  core.renderOrder = 2;

  const guideAttr = new THREE.BufferAttribute(guidePos, 3);
  guideAttr.setUsage(THREE.DynamicDrawUsage);
  const guideGeom = new THREE.BufferGeometry();
  guideGeom.setAttribute('position', guideAttr);
  guideGeom.setAttribute('color', new THREE.BufferAttribute(guideCol, 3));
  const guideMat = new THREE.LineBasicMaterial({
    vertexColors: true,
    transparent: true,
    opacity: 0.78,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    depthTest: true,
  });
  const guides = new THREE.LineSegments(guideGeom, guideMat);
  guides.name = 'star-conquest-zodiac-guides';
  guides.frustumCulled = false;
  guides.renderOrder = 1;

  const curveDepth = SOURCE_DEPTH * (options.cameraZ / SOURCE_CAMERA_Z);
  const halfView = Math.tan((options.fovDeg * Math.PI) / 360) * options.cameraZ;

  /* Poussière neuronale — champ dense derrière le jeton, comme le fond SC. */
  const dustPos = new Float32Array(DUST_COUNT * 3);
  const dustCol = new Float32Array(DUST_COUNT * 3);
  for (let i = 0; i < DUST_COUNT; i += 1) {
    const angle = Math.random() * Math.PI * 2;
    const radial = halfView * (0.45 + Math.random() * 0.7);
    const i3 = i * 3;
    dustPos[i3] = Math.cos(angle) * radial;
    dustPos[i3 + 1] = Math.sin(angle) * radial;
    dustPos[i3 + 2] = -curveDepth * (0.2 + Math.random() * 1.6);
    const rgb = DUST_COLORS[(Math.random() * DUST_COLORS.length) | 0];
    const bright = 0.35 + Math.random() * 0.65;
    dustCol[i3] = rgb[0] * bright;
    dustCol[i3 + 1] = rgb[1] * bright;
    dustCol[i3 + 2] = rgb[2] * bright;
  }
  const dustGeom = new THREE.BufferGeometry();
  dustGeom.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
  dustGeom.setAttribute('color', new THREE.BufferAttribute(dustCol, 3));
  const dustMat = new THREE.PointsMaterial({
    size: pxToSize(2.4),
    map: disc,
    color: 0xede7d9,
    transparent: true,
    opacity: 0.42,
    vertexColors: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    depthTest: true,
    sizeAttenuation: true,
  });
  const dust = new THREE.Points(dustGeom, dustMat);
  dust.name = 'star-conquest-dust';
  dust.frustumCulled = false;
  dust.raycast = () => {};
  dust.renderOrder = 0;
  const dustGroup = new THREE.Group();
  dustGroup.name = 'star-conquest-dust-field';
  dustGroup.add(dust);

  /* Nébuleuse aurore — le halo de fond du thème zodiac-constellation. */
  const nebulaTex = createRadialDiscTexture(THREE, 128, [
    [0, 'rgba(143, 123, 255, 0.32)'],
    [0.32, 'rgba(98, 86, 210, 0.18)'],
    [0.62, 'rgba(50, 60, 150, 0.07)'],
    [1, 'rgba(0, 0, 0, 0)'],
  ]);
  const nebulaZ = -curveDepth * 0.75;
  const nebulaMat = new THREE.SpriteMaterial({
    map: nebulaTex,
    color: 0xffffff,
    transparent: true,
    opacity: 0.62,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    depthTest: true,
  });
  const nebula = new THREE.Sprite(nebulaMat);
  nebula.name = 'star-conquest-nebula';
  nebula.position.set(0, 0, nebulaZ);
  nebula.scale.setScalar(
    Math.tan((options.fovDeg * Math.PI) / 360) * (options.cameraZ - nebulaZ) * 2.2,
  );
  nebula.renderOrder = -1;

  const group = new THREE.Group();
  group.name = 'star-conquest-zodiac-hoop';
  group.add(nebula, dustGroup, bloom, halo, guides, core);

  const hoop: HoopRuntime = {
    group,
    starCount,
    phase: 0,
    canvasPx,
    halfViewAtCam: Math.tan((options.fovDeg * Math.PI) / 360) * options.cameraZ,
    cameraZ: options.cameraZ,
    radiusPx,
    figurePx,
    depth: curveDepth,
    pos,
    guidePos,
    posAttrs: [coreAttr, haloAttr, bloomAttr],
    guideAttr,
    edgeA,
    edgeB,
    dustGroup,
    nebulaMaterial: nebulaMat,
    textures: [disc, coreTex, bloomTex, nebulaTex],
    materials: [bloomMat, haloMat, coreMat, guideMat, dustMat, nebulaMat],
    geometries: [bloom.geometry, halo.geometry, core.geometry, guideGeom, dustGeom],
    tick(dt: number): void {
      const reduce =
        typeof matchMedia !== 'undefined' &&
        matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (!reduce) {
        this.phase -= Math.min(0.05, dt) * HOOP_RAD_PER_SEC;
        this.dustGroup?.rotateZ(-Math.min(0.05, dt) * DUST_ROT_PER_SEC);
        if (this.nebulaMaterial) {
          this.nebulaMaterial.opacity = 0.56 + Math.sin(this.phase * 0.8) * 0.08;
        }
      }
      writeHoop(this);
    },
    dispose(): void {
      this.group.parent?.remove(this.group);
      for (const geometry of this.geometries) geometry.dispose();
      for (const material of this.materials) material.dispose();
      for (const texture of this.textures) texture.dispose();
    },
  };
  writeHoop(hoop);
  return hoop;
}

function writeHoop(hoop: HoopRuntime): void {
  const center = hoop.canvasPx * 0.5;
  const count = STAR_CONSTELLATIONS.length;
  let starBase = 0;
  for (let ci = 0; ci < count; ci += 1) {
    const c = STAR_CONSTELLATIONS[ci];
    const theta = hoop.phase + (ci / count) * Math.PI * 2 - Math.PI / 2;
    const hubX = center + Math.cos(theta) * hoop.radiusPx;
    const hubY = center + Math.sin(theta) * hoop.radiusPx;
    const planeZ = Math.sin(theta) * hoop.depth;
    const aspect = c.halfH / Math.max(c.halfW, 0.05);
    for (let s = 0; s < c.points.length; s += 1) {
      const p = c.points[s];
      const sx = hubX + (p.u - 0.5) * hoop.figurePx;
      const sy = hubY + (p.v - 0.5) * hoop.figurePx * aspect;
      paintWorld(hoop, (starBase + s) * 3, sx, sy, planeZ);
    }
    starBase += c.points.length;
  }
  for (let e = 0; e < hoop.edgeA.length; e += 1) {
    const ia = hoop.edgeA[e] * 3;
    const ib = hoop.edgeB[e] * 3;
    const o = e * 6;
    hoop.guidePos[o] = hoop.pos[ia];
    hoop.guidePos[o + 1] = hoop.pos[ia + 1];
    hoop.guidePos[o + 2] = hoop.pos[ia + 2];
    hoop.guidePos[o + 3] = hoop.pos[ib];
    hoop.guidePos[o + 4] = hoop.pos[ib + 1];
    hoop.guidePos[o + 5] = hoop.pos[ib + 2];
  }
  for (const attr of hoop.posAttrs) attr.needsUpdate = true;
  hoop.guideAttr.needsUpdate = true;
}

/** Pixel écran du canvas carré → monde, sur le plan `planeZ` (caméra idle). */
function paintWorld(hoop: HoopRuntime, o: number, px: number, py: number, planeZ: number): void {
  const ndcX = (px / hoop.canvasPx) * 2 - 1;
  const ndcY = 1 - (py / hoop.canvasPx) * 2;
  const dist = hoop.cameraZ - planeZ;
  const half = hoop.halfViewAtCam * (dist / hoop.cameraZ);
  hoop.pos[o] = ndcX * half;
  hoop.pos[o + 1] = ndcY * half;
  hoop.pos[o + 2] = planeZ;
}

function starPointMaterial(
  THREE: ThreeNS,
  opts: { map: CanvasTexture; size: number; opacity: number },
): InstanceType<ThreeNS['PointsMaterial']> {
  return new THREE.PointsMaterial({
    size: opts.size,
    map: opts.map,
    color: 0xede7d9,
    transparent: true,
    opacity: opts.opacity,
    vertexColors: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    depthTest: true,
    sizeAttenuation: true,
  });
}

function makeStarPoints(
  THREE: ThreeNS,
  position: BufferAttribute,
  colors: Float32Array,
  material: InstanceType<ThreeNS['PointsMaterial']>,
): Points {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', position);
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  points.raycast = () => {};
  return points;
}

function createSoftDiscTexture(THREE: ThreeNS, size: number): CanvasTexture {
  return createRadialDiscTexture(THREE, size, [
    [0, 'rgba(237, 231, 217,1)'],
    [0.35, 'rgba(237, 231, 217,0.85)'],
    [0.65, 'rgba(237, 231, 217,0.25)'],
    [1, 'rgba(237, 231, 217,0)'],
  ]);
}

function createStarCoreTexture(THREE: ThreeNS, size: number): CanvasTexture {
  const tex = createRadialDiscTexture(THREE, size, [
    [0, 'rgba(237, 231, 217,1)'],
    [0.05, 'rgba(237, 231, 217,1)'],
    [0.12, 'rgba(237, 231, 217,0.95)'],
    [0.26, 'rgba(237, 231, 217,0.38)'],
    [0.48, 'rgba(139, 157, 173,0.08)'],
    [1, 'rgba(237, 231, 217,0)'],
  ]);
  paintStarCross(tex, size, 0.42);
  return tex;
}

function createStarBloomTexture(THREE: ThreeNS, size: number): CanvasTexture {
  return createRadialDiscTexture(THREE, size, [
    [0, 'rgba(237, 231, 217,0.55)'],
    [0.12, 'rgba(237, 231, 217,0.28)'],
    [0.36, 'rgba(139, 157, 173,0.1)'],
    [0.68, 'rgba(237, 231, 217,0.03)'],
    [1, 'rgba(237, 231, 217,0)'],
  ]);
}

function createRadialDiscTexture(
  THREE: ThreeNS,
  size: number,
  stops: ReadonlyArray<readonly [number, string]>,
): CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const tex = new THREE.CanvasTexture(canvas);
  if (!ctx) return configureCanvasTexture(THREE, tex);
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  for (const [t, color] of stops) g.addColorStop(t, color);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  tex.needsUpdate = true;
  return configureCanvasTexture(THREE, tex);
}

function configureCanvasTexture(THREE: ThreeNS, tex: CanvasTexture): CanvasTexture {
  tex.generateMipmaps = false;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  return tex;
}

function paintStarCross(tex: CanvasTexture, size: number, alpha: number): void {
  const canvas = tex.image as HTMLCanvasElement | undefined;
  const ctx = canvas?.getContext?.('2d');
  if (!ctx) return;
  const cx = size / 2;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.strokeStyle = `rgba(237, 231, 217,${alpha})`;
  ctx.lineWidth = Math.max(1, size * 0.022);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx, size * 0.16);
  ctx.lineTo(cx, size * 0.84);
  ctx.moveTo(size * 0.16, cx);
  ctx.lineTo(size * 0.84, cx);
  ctx.stroke();
  ctx.strokeStyle = `rgba(237, 231, 217,${alpha * 0.38})`;
  ctx.lineWidth = Math.max(1, size * 0.012);
  ctx.beginPath();
  ctx.moveTo(size * 0.28, size * 0.28);
  ctx.lineTo(size * 0.72, size * 0.72);
  ctx.moveTo(size * 0.72, size * 0.28);
  ctx.lineTo(size * 0.28, size * 0.72);
  ctx.stroke();
  ctx.restore();
  tex.needsUpdate = true;
}
