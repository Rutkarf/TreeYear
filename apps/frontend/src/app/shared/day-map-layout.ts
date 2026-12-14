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
