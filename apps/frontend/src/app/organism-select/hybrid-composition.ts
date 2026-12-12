/**
 * Composition expérimentale O.V.N.I. :
 * Taxon (organisme) × Motif ROI LIF × Atlas cérébral (FlyWire / MaleCNS / proxies).
 * Les trois axes sont indépendants — un motif canin peut être croisé avec un atlas Drosophila.
 */
import {
  CarouselNavItem,
  MeshKind,
  OVNI_ORGANISM_CATALOG,
  OrganismStatus,
  OvniOrganismChoice,
} from './organism-catalog';

export type CompositionAxis = 'taxon' | 'motif' | 'brain';

export interface RoiMotifChoice {
  id: string;
  name: string;
  subtitle: string;
  /** Espèce d’origine du motif (peut différer du taxon choisi). */
  sourceSpecies: string;
  neuronCount: number;
  edgeCount: number;
  status: OrganismStatus;
  accent: number;
  mesh: MeshKind;
  tagline: string;
}

export interface BrainAtlasChoice {
  key: string;
  name: string;
  subtitle: string;
  sourceSpecies: string;
  proxyCount: number;
  status: OrganismStatus;
  accent: number;
  mesh: MeshKind;
  tagline: string;
}

/** Motifs ROI versionnés — LIF tourne ici (preuve), pas sur l’atlas visu. */
const ROI_MOTIF_RAW: RoiMotifChoice[] = [
  {
    id: 'escape_feed_v1',
    name: 'escape_feed_v1',
    subtitle: 'Escape × feeding · LPLC2/LC4→DNp01 · sugar→MN9',
    sourceSpecies: 'Drosophila melanogaster',
    neuronCount: 11,
    edgeCount: 15,
    status: 'ready',
    accent: 0x1faa56,
    mesh: 'fly',
    tagline: 'Primary ROI motif · methods-ready',
  },
  {
    id: 'vision_menace_v1',
    name: 'vision_menace_v1',
    subtitle: 'Threat visual pathway · lobula plate',
    sourceSpecies: 'Drosophila melanogaster',
    neuronCount: 9,
    edgeCount: 12,
    status: 'ready',
    accent: 0x46c4ff,
    mesh: 'fly',
    tagline: 'Vision ROI · LIF',
  },
  {
    id: 'gout_alimentation_v1',
    name: 'gout_alimentation_v1',
    subtitle: 'Taste / feeding · sugar→MN9',
    sourceSpecies: 'Drosophila melanogaster',
    neuronCount: 8,
    edgeCount: 10,
    status: 'preview',
    accent: 0xf0a020,
    mesh: 'fly',
    tagline: 'Gustatory ROI',
  },
  {
    id: 'olfaction_champignon_v1',
    name: 'olfaction_champignon_v1',
    subtitle: 'Olfaction · mushroom bodies',
    sourceSpecies: 'Drosophila melanogaster',
    neuronCount: 10,
    edgeCount: 14,
    status: 'preview',
    accent: 0x8b5cf6,
    mesh: 'fly',
    tagline: 'Olfactory ROI',
  },
  {
    id: 'canis_olfaction_roi_v0',
    name: 'canis_olfaction_roi_v0',
    subtitle: 'Canine olfactory proxy · simplified olfactory bulb',
    sourceSpecies: 'Canis lupus familiaris',
    neuronCount: 14,
    edgeCount: 18,
    status: 'preview',
    accent: 0xceaa60,
    mesh: 'dog',
    tagline: 'Canine ROI motif (teaser) — crossable with a Drosophila atlas',
  },
  {
    id: 'mus_hippocampus_roi_v0',
    name: 'mus_hippocampus_roi_v0',
    subtitle: 'Murine hippocampus proxy · trisynaptic circuit',
    sourceSpecies: 'Mus musculus',
    neuronCount: 12,
    edgeCount: 16,
    status: 'preview',
    accent: 0xff6b8a,
    mesh: 'mouse',
    tagline: 'Murine ROI motif (teaser)',
  },
  {
    id: 'courtship_p1_v0',
    name: 'courtship_p1_v0',
    subtitle: 'Courtship · P1 / FruM neurons · ~20 / hemibrain',
    sourceSpecies: 'Drosophila melanogaster',
    neuronCount: 20,
    edgeCount: 28,
    status: 'preview',
    accent: 0xff6b8a,
    mesh: 'fly',
    tagline: 'Courtship ROI motif (Yamamoto / Dickson)',
  },
  {
    id: 'sleep_p1_pc1_v0',
    name: 'sleep_p1_pc1_v0',
    subtitle: 'Sleep · pC1 / homeostasis vs courtship',
    sourceSpecies: 'Drosophila melanogaster',
    neuronCount: 14,
    edgeCount: 18,
    status: 'preview',
    accent: 0x6bcb77,
    mesh: 'fly',
    tagline: 'Sleep ROI motif',
  },
  {
    id: 'navigation_cx_v0',
    name: 'navigation_cx_v0',
    subtitle: 'Navigation · central complex (EB / PB / FB)',
    sourceSpecies: 'Drosophila melanogaster',
    neuronCount: 18,
    edgeCount: 24,
    status: 'preview',
    accent: 0x48dbfb,
    mesh: 'fly',
    tagline: 'CX navigation ROI motif',
  },
  {
    id: 'homo_motor_roi_v0',
    name: 'homo_motor_roi_v0',
    subtitle: 'Simplified corticospinal proxy',
    sourceSpecies: 'Homo sapiens',
    neuronCount: 16,
    edgeCount: 22,
    status: 'locked',
    accent: 0x9aa0a6,
    mesh: 'human',
    tagline: 'Human ROI motif (locked)',
  },
];

/** Ordre pédagogique aligné sur LIF_MOTIF_SLOTS. */
export const ROI_MOTIF_CATALOG: RoiMotifChoice[] = [...ROI_MOTIF_RAW];

/** Cases grille Motif ROI — LIF (Leaky Integrate-and-Fire), cartographie scientifique. */
export interface SelectorSlot {
  id: string;
  label: string;
  count: string;
  placeholder: string;
  /** Ids catalogue associés (recherche / focus). */
  itemIds: string[];
}

/** Cases = circuits documentés (LIF = modèle, pas une taxonomie à 7). */
export const LIF_MOTIF_SLOTS: SelectorSlot[] = [
  { id: 'escape_feed', label: 'Fuite GF', count: '11 LIF', placeholder: 'escape_feed', itemIds: ['escape_feed_v1'] },
  { id: 'vision', label: 'Vision', count: '9 LIF', placeholder: 'LPLC2', itemIds: ['vision_menace_v1'] },
  { id: 'gout', label: 'Gustation', count: '8 LIF', placeholder: 'sugar→MN9', itemIds: ['gout_alimentation_v1'] },
  { id: 'olfaction', label: 'Olfaction', count: '10 LIF', placeholder: 'mushroom body', itemIds: ['olfaction_champignon_v1'] },
  { id: 'courtship', label: 'Cour P1', count: '20 LIF', placeholder: 'P1 FruM', itemIds: ['courtship_p1_v0'] },
  { id: 'sleep', label: 'Sommeil', count: '14 LIF', placeholder: 'pC1', itemIds: ['sleep_p1_pc1_v0'] },
  { id: 'navigation', label: 'Navigation', count: '18 LIF', placeholder: 'complexus central', itemIds: ['navigation_cx_v0'] },
  { id: 'canis', label: 'Canis ROI', count: '14 LIF', placeholder: 'bulbe olfactif', itemIds: ['canis_olfaction_roi_v0'] },
  { id: 'mus', label: 'Mus ROI', count: '12 LIF', placeholder: 'hippocampe', itemIds: ['mus_hippocampus_roi_v0'] },
  { id: 'homo', label: 'Homo ROI', count: '16 LIF', placeholder: 'cortico-spinal', itemIds: ['homo_motor_roi_v0'] },
];

/** Atlas de visualisation connectome (proxies GPU — pas LIF 1:1). */
const BRAIN_ATLAS_RAW: BrainAtlasChoice[] = [
  {
    key: 'brodmann_anatomique',
    name: 'Brodmann atlas',
    subtitle: 'Classical anatomy · ~52 historical cortical areas',
    sourceSpecies: 'Homo sapiens',
    proxyCount: 52,
    status: 'preview',
    accent: 0xceaa60,
    mesh: 'human',
    tagline: 'Classical anatomical atlas',
  },
  {
    key: 'aal_116',
    name: 'AAL',
    subtitle: 'MRI macro-anatomy · 116 ROIs (Tzourio-Mazoyer)',
    sourceSpecies: 'Homo sapiens',
    proxyCount: 116,
    status: 'preview',
    accent: 0x6bcb77,
    mesh: 'human',
    tagline: 'MRI anatomical atlas',
  },
  {
    key: 'hcp_cortical_360',
    name: 'Human Connectome Project',
    subtitle: 'Modern cortex · 180 areas / hemisphere = 360 areas (Glasser)',
    sourceSpecies: 'Homo sapiens',
    proxyCount: 360,
    status: 'preview',
    accent: 0x48dbfb,
    mesh: 'human',
    tagline: 'Modern cortical atlases',
  },
  {
    key: 'julich_brain',
    name: 'Julich-Brain',
    subtitle: 'Probabilistic cytoarchitecture · ~103 areas',
    sourceSpecies: 'Homo sapiens',
    proxyCount: 103,
    status: 'preview',
    accent: 0xceaa60,
    mesh: 'human',
    tagline: 'Cytoarchitectonic atlas',
  },
  {
    key: 'yeo_7_networks',
    name: 'Yeo 7 networks',
    subtitle: 'Resting-state function · 7 networks (Yeo et al. 2011)',
    sourceSpecies: 'Homo sapiens',
    proxyCount: 7,
    status: 'preview',
    accent: 0xff6b8a,
    mesh: 'human',
    tagline: 'Functional network atlas',
  },
  {
    key: 'brainnetome_246',
    name: 'Brainnetome Atlas',
    subtitle: 'Connectivity · 246 subregions (210 cortical + 36 subcortical)',
    sourceSpecies: 'Homo sapiens',
    proxyCount: 246,
    status: 'preview',
    accent: 0x8b5cf6,
    mesh: 'human',
    tagline: 'Connectivity atlas',
  },
  {
    key: 'human_cell_types_3313',
    name: 'Human cell atlas',
    subtitle: 'Cellular · 3,313 characterized cell types',
    sourceSpecies: 'Homo sapiens',
    proxyCount: 3_313,
    status: 'preview',
    accent: 0xff6b8a,
    mesh: 'human',
    tagline: 'Cell atlases',
  },
  {
    key: 'functional_wm_500',
    name: 'White-matter functional atlas',
    subtitle: 'Functional · more than 500 mapped brain functions',
    sourceSpecies: 'Homo sapiens',
    proxyCount: 500,
    status: 'preview',
    accent: 0xf0a020,
    mesh: 'human',
    tagline: 'Functional atlases',
  },
  {
    key: 'flywire_brain_2024',
    name: 'FlyWire brain 2024',
    subtitle: '~139 255 neurones · cerveau Drosophila',
    sourceSpecies: 'Drosophila melanogaster',
    proxyCount: 139_255,
    status: 'ready',
    accent: 0x1faa56,
    mesh: 'fly',
    tagline: 'Drosophila visual atlas · 4D teaching model',
  },
  {
    key: 'malecns_brain_vnc_2026',
    name: 'MaleCNS brain + VNC',
    subtitle: '~166,000 · brain + ventral nerve cord',
    sourceSpecies: 'Drosophila melanogaster',
    proxyCount: 166_000,
    status: 'ready',
    accent: 0x46c4ff,
    mesh: 'fly',
    tagline: 'Drosophila CNS scale',
  },
];

/** Ordre scientifique (aligné sur BRAIN_ATLAS_SLOTS) — pas A→Z. */
export const BRAIN_ATLAS_CATALOG: BrainAtlasChoice[] = [...BRAIN_ATLAS_RAW];

/** Cases = familles d’atlas publiées (il en existe des dizaines ; ici les types de référence). */
export const BRAIN_ATLAS_SLOTS: SelectorSlot[] = [
  { id: 'anatomique', label: 'Brodmann', count: '~52', placeholder: 'aires corticales', itemIds: ['brodmann_anatomique'] },
  { id: 'aal', label: 'AAL', count: '116', placeholder: 'Tzourio-Mazoyer', itemIds: ['aal_116'] },
  { id: 'cortical', label: 'HCP Glasser', count: '360', placeholder: '180×2', itemIds: ['hcp_cortical_360'] },
  { id: 'connectivite', label: 'Brainnetome', count: '246', placeholder: '210+36', itemIds: ['brainnetome_246'] },
  { id: 'julich', label: 'Julich', count: '~103', placeholder: 'cytoarchitectonie', itemIds: ['julich_brain'] },
  { id: 'cellulaire', label: 'Cellulaire', count: '3 313', placeholder: 'cell types', itemIds: ['human_cell_types_3313'] },
  { id: 'yeo', label: 'Yeo-7', count: '7', placeholder: 'resting networks', itemIds: ['yeo_7_networks'] },
  { id: 'fonctionnel', label: 'Fonctionnel', count: '500+', placeholder: 'substance blanche', itemIds: ['functional_wm_500'] },
  { id: 'flywire', label: 'FlyWire', count: '~139k', placeholder: 'Drosophila', itemIds: ['flywire_brain_2024'] },
  { id: 'malecns', label: 'MaleCNS', count: '~166k', placeholder: 'cerveau+VNC', itemIds: ['malecns_brain_vnc_2026'] },
];

export const DEFAULT_MOTIF_ID = 'escape_feed_v1';
export const DEFAULT_BRAIN_ID = 'flywire_brain_2024';

export function findMotif(id: string): RoiMotifChoice | undefined {
  return ROI_MOTIF_CATALOG.find((m) => m.id === id);
}

export function findBrain(id: string): BrainAtlasChoice | undefined {
  return BRAIN_ATLAS_CATALOG.find((b) => b.key === id);
}

export function motifToNavItem(m: RoiMotifChoice): CarouselNavItem {
  return {
    id: m.id,
    kind: 'motif',
    name: m.name,
    subtitle: `${m.subtitle} · ${m.neuronCount} LIF · ${m.sourceSpecies}`,
    accent: m.accent,
    mesh: m.mesh,
    status: m.status,
    childCount: 0,
    motif: m,
  };
}

export function brainToNavItem(b: BrainAtlasChoice): CarouselNavItem {
  return {
    id: b.key,
    kind: 'brain',
    name: b.name,
    subtitle: `${b.subtitle} · ${b.sourceSpecies}`,
    accent: b.accent,
    mesh: b.mesh,
    status: b.status,
    childCount: 0,
    brain: b,
  };
}

export function motifNavItems(): CarouselNavItem[] {
  return ROI_MOTIF_CATALOG.map(motifToNavItem);
}

export function brainNavItems(): CarouselNavItem[] {
  return BRAIN_ATLAS_CATALOG.map(brainToNavItem);
}

function pickOne<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

export function randomPickOrganism(): OvniOrganismChoice {
  const pool = OVNI_ORGANISM_CATALOG.filter((o) => o.status !== 'locked');
  return pickOne(pool.length ? pool : OVNI_ORGANISM_CATALOG);
}

export function randomPickMotif(): RoiMotifChoice {
  const pool = ROI_MOTIF_CATALOG.filter((m) => m.status !== 'locked');
  return pickOne(pool.length ? pool : ROI_MOTIF_CATALOG);
}

export function randomPickBrain(): BrainAtlasChoice {
  const pool = BRAIN_ATLAS_CATALOG.filter((b) => b.status !== 'locked');
  return pickOne(pool.length ? pool : BRAIN_ATLAS_CATALOG);
}

export function randomPickComposition(): {
  organismId: string;
  motifId: string;
  brainId: string;
} {
  return {
    organismId: randomPickOrganism().id,
    motifId: randomPickMotif().id,
    brainId: randomPickBrain().key,
  };
}
