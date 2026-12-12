/**
 * Galaxy ring around the token — migrated from R4V3chain ENG Star Conquest.
 *
 * Source pieces (R4V3chain-en `src/app/star-conquest/`):
 * - `star-conquest-hive.layout.ts` — `starConquestRingPoint` /
 *   `starConquestGalaxiesOnRing`: 5 family galaxies on a tilted nebula
 *   circle (tilt 1.01 rad, depthT, clusterScale 0.4 + depthT * 0.6).
 * - `star-conquest-ui-maturity.config.ts` — ring tilt 1.01 rad.
 * - `star-conquest-families.ts` — family order + rgb palette.
 * - `star-conquest-constellations.ts` — the 5 zodiac silhouettes
 *   (7 points + edges per family), copied verbatim.
 * - `star-conquest-graph.ts` — swarm orbit: phase += dt * 0.055, local
 *   spin `phase * 0.35 + drift`, breathe term, `lz * 0.28` cluster depth.
 * - `star-conquest-effects.ts` — galaxy structure ring: 96-segment line
 *   through `starConquestRingPoint`, colour 0x8a95a5 opacity 0.22.
 * - `particle-background.ts` — intro counter-spin: "SC = cerceau autour
 *   de la taille du token", content rotation.y = -rad at 0.22 rad/s; the
 *   constellations pass in front of, then behind, the token in a loop.
 * - `star-conquest-visuals.ts` — soft disc / star core / bloom textures.
 *
 * Adaptation (only sizing): ENG draws real Quests on a 250x550 fullscreen
 * canvas (cameraZ 108). Here the token canvas is square (fov 34,
 * cameraZ 4.2), so each galaxy is a synthetic cluster — the 7 figure
 * cores plus a seeded swarm — placed by the same ring math at a radius
 * fitted around the token. Same WebGL scene and rAF as the token: no
 * second renderer. The host OrbitControls rotate the camera around the
 * token (horizontal polar band), so the 3D arc parallaxes under drag.
 */
import type { BufferAttribute, CanvasTexture, Group, Material } from 'three';

type ThreeNS = typeof import('three');

export interface TokenGalaxyRingOptions {
  fovDeg: number;
  cameraZ: number;
  /** World radius of the token mesh (TOKEN_MESH_SCALE / 2 in the host). */
  tokenRadius: number;
}

export interface TokenGalaxyRing {
  readonly group: Group;
  readonly galaxyCount: number;
  readonly starCount: number;
  tick(dt: number): void;
  dispose(): void;
}

/** ENG `starConquestRingTilt()` — biased nebula circle, ~58 degrees. */
export const GALAXY_RING_TILT = 1.01;
/** ENG `SWARM_MANDALA_ORBIT` — slow galaxy travel along the ring. */
export const GALAXY_SWARM_ORBIT_SPEED = 0.055;
/** ENG intro counter-spin ("cerceau") — full turn about 30 s. */
export const GALAXY_HOOP_SPEED = 0.22;

export type GalaxyFamilyId = 'interface' | 'three' | 'blockchain' | 'backend' | 'quality';

export interface GalaxyFamily {
  readonly id: GalaxyFamilyId;
  readonly rgb: readonly [number, number, number];
}

/** ENG `STAR_QUEST_FAMILY_ORDER` + `STAR_QUEST_FAMILIES` rgb, verbatim. */
export const GALAXY_FAMILIES: readonly GalaxyFamily[] = [
  { id: 'interface', rgb: [0.31, 0.88, 0.93] },
  { id: 'three', rgb: [0.72, 0.58, 1] },
  { id: 'blockchain', rgb: [0.91, 0.72, 0.43] },
  { id: 'backend', rgb: [0.34, 0.86, 0.66] },
  { id: 'quality', rgb: [0.91, 0.35, 0.61] },
];

export interface GalaxyConstellation {
  readonly id: string;
  readonly family: GalaxyFamilyId;
  readonly halfW: number;
  readonly halfH: number;
  readonly points: readonly { readonly u: number; readonly v: number }[];
  readonly edges: readonly (readonly [number, number])[];
}

/** ENG `STAR_CONSTELLATIONS` silhouettes, verbatim (points + edges). */
export const GALAXY_CONSTELLATIONS: readonly GalaxyConstellation[] = [
  {
    id: 'libra',
    family: 'interface',
    halfW: 0.18,
    halfH: 0.16,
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
    family: 'three',
    halfW: 0.16,
    halfH: 0.16,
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
    family: 'blockchain',
    halfW: 0.17,
    halfH: 0.15,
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
    family: 'backend',
    halfW: 0.16,
    halfH: 0.15,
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
    family: 'quality',
    halfW: 0.16,
    halfH: 0.16,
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

/**
 * ENG `starConquestRingPoint` — point on the tilted circular axis
 * (bottom = close to the player, top = background).
 */
export function starConquestRingPoint(
  angle: number,
  ringR: number,
  tilt: number = GALAXY_RING_TILT,
): { x: number; y: number; z: number } {
  const cosT = Math.cos(tilt);
  const sinT = Math.sin(tilt);
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  return {
    x: c * ringR,
    y: s * ringR * cosT,
    z: -s * ringR * sinT,
  };
}

export interface GalaxyOnRing {
  readonly family: GalaxyFamilyId;
  readonly familyIndex: number;
  readonly angle: number;
  readonly x: number;
  readonly y: number;
  readonly z: number;
  /** 0 = back of the circle, 1 = front. */
  readonly depthT: number;
  readonly clusterScale: number;
}

/**
 * ENG `starConquestGalaxiesOnRing(phase)` with `ringR` = the structural
 * ring radius (ENG: `starConquestGalaxyRadius() * 0.62`).
 */
export function galaxiesOnRing(phase: number, ringR: number): readonly GalaxyOnRing[] {
  const depthAmp = ringR * Math.sin(GALAXY_RING_TILT);
  const n = GALAXY_FAMILIES.length;
  return GALAXY_FAMILIES.map((family, i) => {
    const angle = -Math.PI / 2 + (i / n) * Math.PI * 2 + phase;
    const p = starConquestRingPoint(angle, ringR);
    const depthT =
      depthAmp > 1e-6 ? Math.max(0, Math.min(1, (p.z / depthAmp + 1) * 0.5)) : 0.5;
    return {
      family: family.id,
      familyIndex: i,
      angle,
      x: p.x,
      y: p.y,
      z: p.z,
      depthT,
      clusterScale: 0.4 + depthT * 0.6,
    };
  });
}

/** Synthetic swarm stars seeded around each figure core (ENG quests stand-in). */
const SWARM_PER_GALAXY = 34;
/** Neural dust in the tilted disc plane behind the token. */
const DUST_COUNT = 160;
/** Cloud aurora of the ENG zodiac-constellation theme. */
const AURORA = [0.5, 0.45, 0.85] as const;
const DUST_COLORS = [
  [0.93, 0.9, 0.85],
  [0.31, 0.88, 0.93],
  [0.72, 0.58, 1],
  [0.91, 0.72, 0.43],
  [0.34, 0.86, 0.66],
  [0.91, 0.35, 0.61],
] as const;

interface GalaxyStar {
  readonly galaxy: number;
  readonly core: boolean;
  readonly coreIndex: number;
  /** Local offset in figure units (figure width = 1), before cluster scale. */
  readonly ox: number;
  readonly oy: number;
  readonly oz: number;
  readonly drift: number;
}

interface RingRuntime extends TokenGalaxyRing {
  swarmPhase: number;
  hoopRad: number;
  readonly orbitGroup: Group;
  readonly ringR: number;
  readonly figureWorld: number;
  readonly stars: readonly GalaxyStar[];
  readonly posAll: Float32Array;
  readonly posCore: Float32Array;
  readonly guidePos: Float32Array;
  readonly posAttrs: BufferAttribute[];
  readonly coreAttr: BufferAttribute;
  readonly guideAttr: BufferAttribute;
  readonly structureAttr?: BufferAttribute;
  readonly edgeA: Uint16Array;
  readonly edgeB: Uint16Array;
  readonly textures: CanvasTexture[];
  readonly materials: Material[];
  readonly geometries: { dispose(): void }[];
  readonly nebulaMaterial?: InstanceType<ThreeNS['SpriteMaterial']>;
}

/** Deterministic rng — the swarm layout must not reshuffle on remount. */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createTokenGalaxyRing(
  THREE: ThreeNS,
  options: TokenGalaxyRingOptions,
): TokenGalaxyRing {
  const halfView = Math.tan((options.fovDeg * Math.PI) / 360) * options.cameraZ;
  // Ring around the token, inside the square frame (front clusters grow
  // with perspective, so keep margin like the ENG 0.78 ring fill).
  const ringR = Math.min(
    halfView * 0.74,
    Math.max(options.tokenRadius * 1.28, halfView * 0.5),
  );
  const figureWorld = ringR * 0.44;

  const rng = mulberry32(0x72_76_56);
  const stars: GalaxyStar[] = [];
  GALAXY_CONSTELLATIONS.forEach((c, gi) => {
    const aspect = c.halfH / Math.max(c.halfW, 0.05);
    const coreOffsets = c.points.map((p) => ({
      ox: p.u - 0.5,
      oy: (p.v - 0.5) * aspect,
    }));
    coreOffsets.forEach((o, pi) => {
      stars.push({
        galaxy: gi,
        core: true,
        coreIndex: gi * c.points.length + pi,
        ox: o.ox,
        oy: o.oy,
        oz: 0,
        drift: rng() * Math.PI * 2,
      });
    });
    for (let s = 0; s < SWARM_PER_GALAXY; s += 1) {
      const anchor = coreOffsets[(rng() * coreOffsets.length) | 0];
      stars.push({
        galaxy: gi,
        core: false,
        coreIndex: -1,
        ox: anchor.ox + (rng() * 2 - 1) * 0.38,
        oy: anchor.oy + (rng() * 2 - 1) * 0.38 * aspect,
        oz: (rng() * 2 - 1) * 0.3,
        drift: rng() * Math.PI * 2,
      });
    }
  });

  const coreTotal = GALAXY_CONSTELLATIONS.reduce((n, c) => n + c.points.length, 0);
  let edgeCount = 0;
  for (const c of GALAXY_CONSTELLATIONS) edgeCount += c.edges.length;
  const edgeA = new Uint16Array(edgeCount);
  const edgeB = new Uint16Array(edgeCount);

  const posAll = new Float32Array(stars.length * 3);
  const colAll = new Float32Array(stars.length * 3);
  const posCore = new Float32Array(coreTotal * 3);
  const colCore = new Float32Array(coreTotal * 3);
  const guidePos = new Float32Array(edgeCount * 6);
  const guideCol = new Float32Array(edgeCount * 6);

  {
    let edgeCursor = 0;
    GALAXY_CONSTELLATIONS.forEach((c, gi) => {
      const rgb = GALAXY_FAMILIES[gi].rgb;
      for (const [a, b] of c.edges) {
        edgeA[edgeCursor] = gi * c.points.length + a;
        edgeB[edgeCursor] = gi * c.points.length + b;
        const o = edgeCursor * 6;
        guideCol[o] = AURORA[0];
        guideCol[o + 1] = AURORA[1];
        guideCol[o + 2] = AURORA[2];
        guideCol[o + 3] = AURORA[0];
        guideCol[o + 4] = AURORA[1];
        guideCol[o + 5] = AURORA[2];
        edgeCursor += 1;
      }
      c.points.forEach((_p, pi) => {
        const o = (gi * c.points.length + pi) * 3;
        colCore[o] = Math.min(1, rgb[0] * 0.35 + 0.72);
        colCore[o + 1] = Math.min(1, rgb[1] * 0.35 + 0.72);
        colCore[o + 2] = Math.min(1, rgb[2] * 0.28 + 0.78);
      });
    });
    stars.forEach((star, starIdx) => {
      const rgb = GALAXY_FAMILIES[star.galaxy]?.rgb ?? GALAXY_FAMILIES[0].rgb;
      const i3 = starIdx * 3;
      if (star.core) {
        const c3 = star.coreIndex * 3;
        colAll[i3] = colCore[c3];
        colAll[i3 + 1] = colCore[c3 + 1];
        colAll[i3 + 2] = colCore[c3 + 2];
      } else {
        const dim = 0.45;
        colAll[i3] = rgb[0] * dim;
        colAll[i3 + 1] = rgb[1] * dim;
        colAll[i3 + 2] = rgb[2] * dim;
      }
    });
  }

  const disc = createSoftDiscTexture(THREE, 64);
  const coreTex = createStarCoreTexture(THREE, 64);
  const bloomTex = createStarBloomTexture(THREE, 64);

  const bloomAttr = new THREE.BufferAttribute(posAll, 3);
  const haloAttr = new THREE.BufferAttribute(posAll, 3);
  bloomAttr.setUsage(THREE.DynamicDrawUsage);
  haloAttr.setUsage(THREE.DynamicDrawUsage);
  const coreAttr = new THREE.BufferAttribute(posCore, 3);
  coreAttr.setUsage(THREE.DynamicDrawUsage);

  const bloomMat = starPointMaterial(THREE, {
    map: bloomTex,
    size: halfView * 0.22,
    opacity: 0.22,
  });
  const haloMat = starPointMaterial(THREE, {
    map: disc,
    size: halfView * 0.135,
    opacity: 0.34,
  });
  const coreMat = starPointMaterial(THREE, {
    map: coreTex,
    size: halfView * 0.058,
    opacity: 1,
  });

  const bloom = makeStarPoints(THREE, bloomAttr, colAll, bloomMat);
  bloom.name = 'token-galaxy-bloom';
  bloom.renderOrder = 0;
  const halo = makeStarPoints(THREE, haloAttr, colAll, haloMat);
  halo.name = 'token-galaxy-halos';
  halo.renderOrder = 1;
  const core = makeStarPoints(THREE, coreAttr, colCore, coreMat);
  core.name = 'token-galaxy-cores';
  core.renderOrder = 2;

  const guideAttr = new THREE.BufferAttribute(guidePos, 3);
  guideAttr.setUsage(THREE.DynamicDrawUsage);
  const guideGeom = new THREE.BufferGeometry();
  guideGeom.setAttribute('position', guideAttr);
  guideGeom.setAttribute('color', new THREE.BufferAttribute(guideCol, 3));
  const guideMat = new THREE.LineBasicMaterial({
    vertexColors: true,
    transparent: true,
    opacity: 0.6,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    depthTest: true,
  });
  const guides = new THREE.LineSegments(guideGeom, guideMat);
  guides.name = 'token-galaxy-guides';
  guides.frustumCulled = false;
  guides.raycast = () => {};
  guides.renderOrder = 1;

  // ENG structure ring (`sc-galaxy-structure-ring`): 96 points on the
  // tilted circle through the 5 galaxy hubs, rewritten per orbit phase.
  const RING_SEGMENTS = 96;
  const ringPos = new Float32Array((RING_SEGMENTS + 1) * 3);
  const structureAttr = new THREE.BufferAttribute(ringPos, 3);
  structureAttr.setUsage(THREE.DynamicDrawUsage);
  const ringGeom = new THREE.BufferGeometry();
  ringGeom.setAttribute('position', structureAttr);
  const ringMat = new THREE.LineBasicMaterial({
    color: 0x8a95a5,
    transparent: true,
    opacity: 0.28,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    depthTest: true,
  });
  const structureRing = new THREE.Line(ringGeom, ringMat);
  structureRing.name = 'sc-galaxy-structure-ring';
  structureRing.frustumCulled = false;
  structureRing.raycast = () => {};
  structureRing.renderOrder = 1;

  // Neural dust scatter in the tilted disc plane (ENG background dust).
  const dustPos = new Float32Array(DUST_COUNT * 3);
  const dustCol = new Float32Array(DUST_COUNT * 3);
  for (let i = 0; i < DUST_COUNT; i += 1) {
    const angle = rng() * Math.PI * 2;
    const radius = ringR * (0.3 + rng() * 0.95);
    const p = starConquestRingPoint(angle, radius);
    const i3 = i * 3;
    dustPos[i3] = p.x;
    dustPos[i3 + 1] = p.y;
    dustPos[i3 + 2] = p.z - ringR * 0.12 * rng();
    const rgb = DUST_COLORS[(rng() * DUST_COLORS.length) | 0];
    const bright = 0.3 + rng() * 0.6;
    dustCol[i3] = rgb[0] * bright;
    dustCol[i3 + 1] = rgb[1] * bright;
    dustCol[i3 + 2] = rgb[2] * bright;
  }
  const dustGeom = new THREE.BufferGeometry();
  dustGeom.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
  dustGeom.setAttribute('color', new THREE.BufferAttribute(dustCol, 3));
  const dustMat = new THREE.PointsMaterial({
    size: halfView * 0.022,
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
  dust.name = 'token-galaxy-dust';
  dust.frustumCulled = false;
  dust.raycast = () => {};
  dust.renderOrder = 0;

  // Aurora nebula wash behind the token (ENG hud background halo).
  const nebulaTex = createRadialDiscTexture(THREE, 128, [
    [0, 'rgba(143, 123, 255, 0.32)'],
    [0.32, 'rgba(98, 86, 210, 0.18)'],
    [0.62, 'rgba(50, 60, 150, 0.07)'],
    [1, 'rgba(0, 0, 0, 0)'],
  ]);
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
  nebula.name = 'token-galaxy-nebula';
  nebula.position.set(0, 0, -ringR * 0.85);
  nebula.scale.setScalar(halfView * 2.3);
  nebula.renderOrder = -1;

  const orbitGroup = new THREE.Group();
  orbitGroup.name = 'token-galaxy-ring-orbit';
  orbitGroup.add(structureRing, dust, bloom, halo, guides, core);

  const group = new THREE.Group();
  group.name = 'token-galaxy-ring';
  group.add(nebula, orbitGroup);

  const ring: RingRuntime = {
    group,
    orbitGroup,
    galaxyCount: GALAXY_CONSTELLATIONS.length,
    starCount: stars.length,
    swarmPhase: 0,
    hoopRad: 0,
    ringR,
    figureWorld,
    stars,
    posAll,
    posCore,
    guidePos,
    posAttrs: [bloomAttr, haloAttr],
    coreAttr,
    guideAttr,
    structureAttr,
    edgeA,
    edgeB,
    nebulaMaterial: nebulaMat,
    textures: [disc, coreTex, bloomTex, nebulaTex],
    materials: [bloomMat, haloMat, coreMat, guideMat, ringMat, dustMat, nebulaMat],
    geometries: [bloom.geometry, halo.geometry, core.geometry, guideGeom, ringGeom, dustGeom],
    tick(dt: number): void {
      const step = Math.min(0.05, Math.max(0, dt));
      const reduce =
        typeof matchMedia !== 'undefined' &&
        matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (!reduce) {
        // ENG graph swarm orbit + particle-background intro counter-spin.
        this.swarmPhase += step * GALAXY_SWARM_ORBIT_SPEED;
        this.hoopRad += step * GALAXY_HOOP_SPEED;
        if (this.nebulaMaterial) {
          this.nebulaMaterial.opacity = 0.56 + Math.sin(this.hoopRad * 0.8) * 0.08;
        }
      }
      this.orbitGroup.rotation.y = -this.hoopRad;
      writeGalaxyRing(this);
    },
    dispose(): void {
      this.group.parent?.remove(this.group);
      for (const geometry of this.geometries) geometry.dispose();
      for (const material of this.materials) material.dispose();
      for (const texture of this.textures) texture.dispose();
    },
  };
  writeGalaxyRing(ring);
  return ring;
}

function writeGalaxyRing(ring: RingRuntime): void {
  const hubs = galaxiesOnRing(ring.swarmPhase, ring.ringR);
  const phaseSpin = ring.swarmPhase * 0.35;

  for (let i = 0; i < ring.stars.length; i += 1) {
    const star = ring.stars[i];
    const hub = hubs[star.galaxy];
    if (!hub) continue;
    const scale = ring.figureWorld * hub.clusterScale;
    // ENG applyQuestSwarmOrbit: local spin phase*0.35 + drift, breathe, lz*0.28.
    const t = phaseSpin + star.drift;
    const cos = Math.cos(t);
    const sin = Math.sin(t);
    const lx = (star.ox * cos - star.oy * sin) * scale;
    const ly = (star.ox * sin + star.oy * cos) * scale;
    const lz = star.oz * scale * 0.28;
    const breathe = Math.sin(t * 0.7 + i * 0.2) * (0.35 + hub.depthT * 0.45);
    const x = hub.x + lx + breathe * ring.figureWorld * 0.1;
    const y = hub.y + ly + breathe * ring.figureWorld * 0.06;
    const z = hub.z + lz;
    const o = i * 3;
    ring.posAll[o] = x;
    ring.posAll[o + 1] = y;
    ring.posAll[o + 2] = z;
    if (star.core && star.coreIndex >= 0) {
      const c3 = star.coreIndex * 3;
      ring.posCore[c3] = x;
      ring.posCore[c3 + 1] = y;
      ring.posCore[c3 + 2] = z;
    }
  }

  for (let e = 0; e < ring.edgeA.length; e += 1) {
    const ia = ring.edgeA[e] * 3;
    const ib = ring.edgeB[e] * 3;
    const o = e * 6;
    ring.guidePos[o] = ring.posCore[ia];
    ring.guidePos[o + 1] = ring.posCore[ia + 1];
    ring.guidePos[o + 2] = ring.posCore[ia + 2];
    ring.guidePos[o + 3] = ring.posCore[ib];
    ring.guidePos[o + 4] = ring.posCore[ib + 1];
    ring.guidePos[o + 5] = ring.posCore[ib + 2];
  }

  // ENG effects.setOrbitPhase: structure ring rewritten on the same phase.
  const attr = ring.structureAttr;
  if (attr) {
    const segments = Math.max(1, attr.count - 1);
    for (let s = 0; s < attr.count; s += 1) {
      const a = -Math.PI / 2 + (s / segments) * Math.PI * 2 + ring.swarmPhase;
      const p = starConquestRingPoint(a, ring.ringR);
      attr.setXYZ(s, p.x, p.y, p.z);
    }
    attr.needsUpdate = true;
  }

  for (const a of ring.posAttrs) a.needsUpdate = true;
  ring.coreAttr.needsUpdate = true;
  ring.guideAttr.needsUpdate = true;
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
): InstanceType<ThreeNS['Points']> {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', position);
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  points.raycast = () => {};
  return points;
}

/** ENG `star-conquest-visuals.ts` textures, verbatim (THREE passed in). */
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
