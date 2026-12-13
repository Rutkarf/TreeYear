import {
  DAY_CELL_SIZE,
  MAP_COLS,
  MAP_ROWS,
  SLOTS_PER_DAY,
  currentSlotIndex,
  parisDayKey,
  slotIdFor,
  slotIndexFromCell,
  slotInfo,
  slotToWorld,
  worldToSlot,
} from './day-map-layout';

describe('day-map-layout (1 map = 24h, 288 slots de 5mn)', () => {
  it('bornes de début/fin de journée', () => {
    expect(slotInfo(0)).toMatchObject({ hour: 0, sub: 0, start: '00:00', end: '00:05', col: 0, row: 0 });
    expect(slotInfo(287)).toMatchObject({ hour: 23, sub: 11, start: '23:55', end: '00:00' });
  });

  it('bornes d’heure : 12 slots par grand carreau', () => {
    expect(slotInfo(11)).toMatchObject({ hour: 0, sub: 11, start: '00:55', end: '01:00' });
    expect(slotInfo(12)).toMatchObject({ hour: 1, sub: 0, start: '01:00', end: '01:05' });
    // 4 grands par rangée : le slot 48 (04:00) ouvre la rangée de grands n°1.
    expect(slotInfo(48)).toMatchObject({ hour: 4, grandCol: 0, grandRow: 1, subCol: 0, subRow: 0 });
  });

  it('aller-retour slot ↔ cellule ↔ monde sur les 288 slots', () => {
    for (let i = 0; i < SLOTS_PER_DAY; i++) {
      const info = slotInfo(i);
      expect(slotIndexFromCell(info.col, info.row)).toBe(i);
      const w = slotToWorld(i);
      expect(worldToSlot(w.x, w.z)).toBe(i);
    }
  });

  it('coins du monde et hors map', () => {
    const first = slotToWorld(0);
    expect(first.x).toBeCloseTo(-(MAP_COLS / 2 - 0.5) * DAY_CELL_SIZE);
    expect(first.z).toBeCloseTo(-(MAP_ROWS / 2 - 0.5) * DAY_CELL_SIZE);
    expect(worldToSlot(first.x - DAY_CELL_SIZE, first.z)).toBeNull();
    expect(worldToSlot(first.x, first.z - DAY_CELL_SIZE)).toBeNull();
    expect(worldToSlot(999, 999)).toBeNull();
  });

  it('wrap des index négatifs / hors plage', () => {
    expect(slotInfo(-1).slotIndex).toBe(287);
    expect(slotInfo(288).slotIndex).toBe(0);
  });

  it('heure courante (Europe/Paris)', () => {
    // 2026-06-15T10:07Z = 12:07 à Paris (CEST) → slot 12*12 + 1 = 145 (12:05–12:10).
    expect(currentSlotIndex(new Date('2026-06-15T10:07:00Z'))).toBe(145);
    // 2026-01-15T23:04Z = 00:04 le 16 à Paris (CET) → slot 0 du lendemain.
    expect(currentSlotIndex(new Date('2026-01-15T23:04:00Z'))).toBe(0);
    expect(parisDayKey(new Date('2026-01-15T23:04:00Z'))).toBe('2026-01-16');
  });

  it('slotId aligné sur le materializer backend', () => {
    expect(slotIdFor('2026-12-13', 0)).toBe('2026-12-13_h00_b0');
    expect(slotIdFor('2026-12-13', 145)).toBe('2026-12-13_h12_b1');
    expect(slotIdFor('2026-12-13', 287)).toBe('2026-12-13_h23_b11');
  });
});
