/**
 * Day map layout — pure mapping, no Three.js / Angular.
 *
 * One map = 24 h. One small tile = 5 min, one large tile = 1 h (12 small).
 * Grid: 16 cols × 18 rows of small square tiles = 288 slots.
 * Large tiles: 4 cols × 6 rows, each subdivided 4×3 (12 small).
 * Reading order: large tiles left→right, top→bottom; inside a large tile,
 * small tiles left→right, top→bottom. Row 0 is far (-Z), col 0 is left (-X).
 */
export const SLOT_MINUTES = 5;
export const SLOTS_PER_HOUR = 12;
export const HOURS_PER_DAY = 24;
export const SLOTS_PER_DAY = HOURS_PER_DAY * SLOTS_PER_HOUR; // 288

export const MAP_COLS = 16;
export const MAP_ROWS = 18;
export const GRAND_COLS = 4;
export const GRAND_ROWS = 6;
export const SUB_COLS = 4;
export const SUB_ROWS = 3;

/** World size of one small tile (m) : +1/3 par rapport à 1.2 (cases plus lisibles). */
export const DAY_CELL_SIZE = 1.6;
export const MAP_WIDTH = MAP_COLS * DAY_CELL_SIZE; // 25.6
export const MAP_HEIGHT = MAP_ROWS * DAY_CELL_SIZE; // 28.8

/**
 * Relief mosaïque du floor, animé par une respiration de vague à
 * deux échelles SYNCHRONISÉES : chaque petit carreau a SA vague, et
 * chaque grand carré (1 h = 12 carreaux) a SA vague, que ses 12
 * carreaux portent ensemble. Les deux vagues partagent la même
 * horloge de souffle θ = 2πt/16 s :
 *
 *   hauteur(carreau, t) = slot·1 cm                                (base)
 *     + A_petit·(1 + sin(2θ − (col+ligne)·φ_petit − π/2))           ← petit carreau
 *     + A_grand·(1 + sin(θ − (gcol·φgx + ligne_g·φgy)))            ← grand carré
 *
 * - Souffle grand carré : période 16 s (inspiration ~8 s), A = 16 cm,
 *   φx = 0,9 / φy = 0,7 rad/carré (λ ≈ 7/9 carrés) : chaque carré
 *   monte/descend comme un bloc, avec un déphasage doux — au plus un
 *   cycle sur toute la carte, la respiration reste cohérente.
 * - Vague petit carreau : harmonique 2 du souffle (période 8 s),
 *   verrouillée en phase (−π/2) : deux respirations par souffle,
 *   et crêtes alignées sur le grand carré à l'origine (à t = 4 s,
 *   slot 0 est au sommet des deux vagues à la fois). λ ≈ 11 carreaux
 *   (φ = 0,55 rad/pas), A = 10 cm : voisins déphasés de ~31°, la
 *   houle se lit carreau par carreau sans scintiller.
 *
 * Les vagues sont assez fortes pour croiser localement la base de
 * +1 cm/slot : une crête peut dépasser son voisin à l'est. C'est
 * l'effet « mer » voulu — la rampe de base reste lisible en grand
 * (00:00 bas au NW → 23:55 haut au SE), mais l'ordre strict des
 * voisins immédiats n'est plus garanti à tout instant.
 * Hauteurs en mètres monde (1 unité Three = 1 m, donc 1 cm = 0.01).
 */
export const TILE_HEIGHT_STEP_M = 0.01;
/** Vague petit carreau : amplitude (m), période (s) = harmonique 2 du souffle, phase/pas (rad). */
export const TILE_WAVE_AMPLITUDE_M = 0.1;
export const TILE_WAVE_PERIOD_SECONDS = 8;
export const TILE_WAVE_PHASE_PER_TILE = 0.55;
/** Souffle grand carré : amplitude (m), période (s), phases par carré est/sud (rad). */
export const TILE_GRAND_WAVE_AMPLITUDE_M = 0.16;
export const TILE_GRAND_WAVE_PERIOD_SECONDS = 16;
export const TILE_GRAND_WAVE_PHASE_X = 0.9;
export const TILE_GRAND_WAVE_PHASE_Y = 0.7;
/** Hauteur maximale atteignable (slot 287, les deux vagues au sommet). */
export const TILE_RELIEF_MAX_M =
  (SLOTS_PER_DAY - 1) * TILE_HEIGHT_STEP_M +
  2 * (TILE_WAVE_AMPLITUDE_M + TILE_GRAND_WAVE_AMPLITUDE_M); // 3.39

export interface SlotInfo {
  /** 0..287 */
  slotIndex: number;
  /** 0..23 — also the large-tile index. */
  hour: number;
  /** 0..11 — small tile inside its large tile. */
  sub: number;
  startMinuteOfDay: number;
  start: string; // "HH:MM"
  end: string; // "HH:MM"
  grandCol: number;
  grandRow: number;
  subCol: number;
  subRow: number;
  col: number; // 0..15
  row: number; // 0..17
}

export interface CellCoord {
  col: number;
  row: number;
}

function clock(minuteOfDay: number): string {
  const m = ((minuteOfDay % 1440) + 1440) % 1440;
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
}

export function slotInfo(slotIndex: number): SlotInfo {
  const wrapped = ((Math.trunc(slotIndex) % SLOTS_PER_DAY) + SLOTS_PER_DAY) % SLOTS_PER_DAY;
  const hour = Math.floor(wrapped / SLOTS_PER_HOUR);
  const sub = wrapped % SLOTS_PER_HOUR;
  const grandCol = hour % GRAND_COLS;
  const grandRow = Math.floor(hour / GRAND_COLS);
  const subCol = sub % SUB_COLS;
  const subRow = Math.floor(sub / SUB_COLS);
  const startMinuteOfDay = wrapped * SLOT_MINUTES;
  return {
    slotIndex: wrapped,
    hour,
    sub,
    startMinuteOfDay,
    start: clock(startMinuteOfDay),
    end: clock(startMinuteOfDay + SLOT_MINUTES),
    grandCol,
    grandRow,
    subCol,
    subRow,
    col: grandCol * SUB_COLS + subCol,
    row: grandRow * SUB_ROWS + subRow,
  };
}

export function slotIndexFromCell(col: number, row: number): number | null {
  if (col < 0 || col >= MAP_COLS || row < 0 || row >= MAP_ROWS) return null;
  const grandCol = Math.floor(col / SUB_COLS);
  const subCol = col % SUB_COLS;
  const grandRow = Math.floor(row / SUB_ROWS);
  const subRow = row % SUB_ROWS;
  const hour = grandRow * GRAND_COLS + grandCol;
  const sub = subRow * SUB_COLS + subCol;
  return hour * SLOTS_PER_HOUR + sub;
}

/** World XZ of a slot centre. Map is centred on (0,0). */
export function slotToWorld(slotIndex: number): { x: number; z: number } {
  const { col, row } = slotInfo(slotIndex);
  return {
    x: (col - (MAP_COLS - 1) / 2) * DAY_CELL_SIZE,
    z: (row - (MAP_ROWS - 1) / 2) * DAY_CELL_SIZE,
  };
}

export function worldToSlot(x: number, z: number): number | null {
  const col = Math.floor(x / DAY_CELL_SIZE + MAP_COLS / 2);
  const row = Math.floor(z / DAY_CELL_SIZE + MAP_ROWS / 2);
  return slotIndexFromCell(col, row);
}

/**
 * Hauteur animée du sommet d'un slot (5 mn) au temps t (secondes),
 * en m au-dessus du plan de base — voir le commentaire vague ci-dessus.
 * t = 0 par défaut (hauteur au démarrage de la scène).
 */
/**
 * Vague du petit carreau (col, row) au temps t, en m : 0..2·A_petit,
 * propre à chaque carreau. Harmonique 2 du souffle grand carré,
 * verrouillée en phase (−π/2) : crête commune au slot 0 à
 * t = TILE_GRAND_WAVE_PERIOD_SECONDS/4, creux au démarrage (t = 0).
 */
export function smallTileWaveHeightM(col: number, row: number, timeSeconds = 0): number {
  const phase =
    ((2 * Math.PI) / TILE_WAVE_PERIOD_SECONDS) * timeSeconds -
    (col + row) * TILE_WAVE_PHASE_PER_TILE -
    Math.PI / 2;
  return TILE_WAVE_AMPLITUDE_M * (1 + Math.sin(phase));
}

/**
 * Vague du grand carré (grandCol, grandRow) au temps t, en m :
 * 0..2·A_grand, identique pour les 12 petits carreaux du carré.
 */
export function grandSquareWaveHeightM(
  grandCol: number,
  grandRow: number,
  timeSeconds = 0,
): number {
  const phase =
    ((2 * Math.PI) / TILE_GRAND_WAVE_PERIOD_SECONDS) * timeSeconds -
    (grandCol * TILE_GRAND_WAVE_PHASE_X + grandRow * TILE_GRAND_WAVE_PHASE_Y);
  return TILE_GRAND_WAVE_AMPLITUDE_M * (1 + Math.sin(phase));
}

export function slotReliefHeightM(slotIndex: number, timeSeconds = 0): number {
  // Arithmétique scalaire (zéro allocation) : cette fonction est
  // appelée ~900×/frame (tuiles + étiquettes + jetons) — slotInfo()
  // y allouerait un objet par appel. Même mapping que slotInfo.
  const slot =
    ((Math.trunc(slotIndex) % SLOTS_PER_DAY) + SLOTS_PER_DAY) % SLOTS_PER_DAY;
  const hour = Math.floor(slot / SLOTS_PER_HOUR);
  const sub = slot - hour * SLOTS_PER_HOUR;
  const grandCol = hour % GRAND_COLS;
  const grandRow = Math.floor(hour / GRAND_COLS);
  const col = grandCol * SUB_COLS + (sub % SUB_COLS);
  const row = grandRow * SUB_ROWS + Math.floor(sub / SUB_COLS);
  return (
    slot * TILE_HEIGHT_STEP_M +
    smallTileWaveHeightM(col, row, timeSeconds) +
    grandSquareWaveHeightM(grandCol, grandRow, timeSeconds)
  );
}

/** Hauteur du sommet d'un carreau (col, row) au temps t, en m au-dessus du plan de base. */
export function tileReliefHeightM(col: number, row: number, timeSeconds = 0): number {
  const c = Math.min(MAP_COLS - 1, Math.max(0, Math.trunc(col)));
  const r = Math.min(MAP_ROWS - 1, Math.max(0, Math.trunc(row)));
  const slot = slotIndexFromCell(c, r) ?? 0;
  return slotReliefHeightM(slot, timeSeconds);
}

/**
 * Hauteur animée du premier carreau d'un carré global (1 h = 12 carreaux)
 * au temps t, en m au-dessus du plan de base. `hour` wrapping comme slotInfo.
 */
export function grandTileReliefHeightM(hour: number, timeSeconds = 0): number {
  const wrapped = ((Math.trunc(hour) % HOURS_PER_DAY) + HOURS_PER_DAY) % HOURS_PER_DAY;
  return slotReliefHeightM(wrapped * SLOTS_PER_HOUR, timeSeconds);
}

/** Hauteur animée du carreau sous un point monde au temps t, 0 hors carte. */
export function reliefHeightAtWorld(x: number, z: number, timeSeconds = 0): number {
  const slot = worldToSlot(x, z);
  return slot === null ? 0 : slotReliefHeightM(slot, timeSeconds);
}

/** "2026-12-13" in Europe/Paris — the day key used by slot ids. */
export function parisDayKey(now = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Paris',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? '';
  return `${get('year')}-${get('month')}-${get('day')}`;
}

/** Slot index (0..287) for a local time, Europe/Paris — same tz as minute-block. */
export function currentSlotIndex(now = new Date()): number {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/Paris',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(now);
  const hour = Number(parts.find((p) => p.type === 'hour')?.value ?? 0);
  const minute = Number(parts.find((p) => p.type === 'minute')?.value ?? 0);
  return Math.floor((hour * 60 + minute) / SLOT_MINUTES);
}

/** Backend slot id for a slot of a given day — mirrors SlotDayMaterializer (`%s_h%02d_b%d`). */
export function slotIdFor(dayKey: string, slotIndex: number): string {
  const { hour, sub } = slotInfo(slotIndex);
  return `${dayKey}_h${String(hour).padStart(2, '0')}_b${sub}`;
}
