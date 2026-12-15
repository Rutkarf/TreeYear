import {
  DAY_CELL_SIZE,
  MAP_COLS,
  MAP_ROWS,
  SLOTS_PER_DAY,
  TILE_HEIGHT_STEP_M,
  TILE_GRAND_WAVE_AMPLITUDE_M,
  TILE_GRAND_WAVE_PERIOD_SECONDS,
  TILE_RELIEF_MAX_M,
  TILE_WAVE_AMPLITUDE_M,
  TILE_WAVE_PERIOD_SECONDS,
  currentSlotIndex,
  parisDayKey,
  reliefHeightAtWorld,
  slotIdFor,
  slotIndexFromCell,
  slotInfo,
  grandSquareWaveHeightM,
  slotReliefHeightM,
  smallTileWaveHeightM,
  slotToWorld,
  tileReliefHeightM,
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

  it('respiration synchronisée : souffle grand carré 16 s + harmonique petit carreau 8 s verrouillée', () => {
    expect(TILE_HEIGHT_STEP_M).toBe(0.01);
    expect(TILE_WAVE_AMPLITUDE_M).toBe(0.1);
    expect(TILE_GRAND_WAVE_AMPLITUDE_M).toBe(0.16);
    const waveSpan = 2 * (TILE_WAVE_AMPLITUDE_M + TILE_GRAND_WAVE_AMPLITUDE_M); // 0,52 m
    // Chaque carreau oscille entre sa base (+slot cm) et +52 cm (les deux vagues).
    // Aux temps échantillonnés, les 288 sommets restent tous différents.
    const times = [0, 0.7, 1.75, 2.9, 3.5, 4.0, 5.25, 6.8, 9.3, 12.0, 19.25];
    for (const t of times) {
      const hs = Array.from({ length: SLOTS_PER_DAY }, (_, i) => slotReliefHeightM(i, t));
      expect(new Set(hs).size).toBe(SLOTS_PER_DAY);
      for (let i = 0; i < SLOTS_PER_DAY; i++) {
        expect(hs[i]).toBeGreaterThanOrEqual(i * 0.01);
        expect(hs[i]).toBeLessThanOrEqual(i * 0.01 + waveSpan);
      }
    }
    // Petit carreau : SA vague, propre à chaque (col, row) — t=0,16 carreaux
    // balayent presque toute la plage 0..20 cm (une crête complète sur la carte)
    // et le sommet voyage dans le temps (crête à Ts/4, creux à 3Ts/4).
    const smallRow0 = Array.from({ length: MAP_COLS }, (_, c) => smallTileWaveHeightM(c, 0, 0));
    expect(Math.max(...smallRow0) - Math.min(...smallRow0)).toBeGreaterThan(0.19);
    // Verrouillage de phase (−π/2) : creux au démarrage, crête à Ts/2 = Tg/4.
    expect(smallTileWaveHeightM(0, 0, 0)).toBeCloseTo(0);
    expect(smallTileWaveHeightM(0, 0, TILE_WAVE_PERIOD_SECONDS / 2)).toBeCloseTo(
      2 * TILE_WAVE_AMPLITUDE_M,
    );
    expect(smallTileWaveHeightM(1, 0, TILE_WAVE_PERIOD_SECONDS / 2)).not.toBeCloseTo(
      smallTileWaveHeightM(0, 0, TILE_WAVE_PERIOD_SECONDS / 2),
    );
    // Grand carré : SA vague, commune aux 12 carreaux du carré mais propre
    // au carré — les 24 carrés balayent presque toute la plage 0..32 cm à t=0,
    // avec des voisins en opposition de phase (λ≈3 carrés sur 4×6).
    const grands = Array.from({ length: 24 }, (_, h) =>
      grandSquareWaveHeightM(h % 4, Math.floor(h / 4), 0),
    );
    expect(Math.max(...grands) - Math.min(...grands)).toBeGreaterThan(0.31);
    expect(grandSquareWaveHeightM(0, 0, TILE_GRAND_WAVE_PERIOD_SECONDS / 4)).toBeCloseTo(
      2 * TILE_GRAND_WAVE_AMPLITUDE_M,
    );
    expect(grandSquareWaveHeightM(0, 0, (3 * TILE_GRAND_WAVE_PERIOD_SECONDS) / 4)).toBeCloseTo(0);
    // Décomposition : hauteur = base slot + vague petit + vague grand.
    for (const t of times) {
      for (const slot of [0, 5, 12, 100, 287]) {
        const info = slotInfo(slot);
        expect(slotReliefHeightM(slot, t)).toBeCloseTo(
          slot * TILE_HEIGHT_STEP_M +
            smallTileWaveHeightM(info.col, info.row, t) +
            grandSquareWaveHeightM(info.grandCol, info.grandRow, t),
        );
      }
    }
    // Synchronicité : à t = Tg/4 = 4 s, les deux vagues sont au sommet
    // ensemble sur le slot 0 (crête commune de la respiration). À
    // t = 12 s, le souffle est au creux mais l'harmonique petit
    // carreau est à sa seconde crête.
    expect(slotReliefHeightM(0, TILE_GRAND_WAVE_PERIOD_SECONDS / 4)).toBeCloseTo(waveSpan);
    expect(slotReliefHeightM(0, (3 * TILE_GRAND_WAVE_PERIOD_SECONDS) / 4)).toBeCloseTo(
      2 * TILE_WAVE_AMPLITUDE_M,
    );
    // Plafond global et relief monde animé.
    expect(TILE_RELIEF_MAX_M).toBeCloseTo(3.39);
    const se = slotIndexFromCell(MAP_COLS - 1, MAP_ROWS - 1)!;
    expect(se).toBe(SLOTS_PER_DAY - 1);
    expect(reliefHeightAtWorld(999, 999, 1.3)).toBe(0);
    const w0 = slotToWorld(0);
    // t = 0 : petit carreau au creux (0), souffle grand carré à mi-course.
    expect(reliefHeightAtWorld(w0.x, w0.z, 0)).toBeCloseTo(TILE_GRAND_WAVE_AMPLITUDE_M);
    const w287 = slotToWorld(287);
    expect(reliefHeightAtWorld(w287.x, w287.z, 2.9)).toBeCloseTo(slotReliefHeightM(287, 2.9));
    expect(tileReliefHeightM(MAP_COLS - 1, MAP_ROWS - 1, 2.9)).toBeCloseTo(slotReliefHeightM(287, 2.9));
  });

  it('slotId aligné sur le materializer backend', () => {
    expect(slotIdFor('2026-12-13', 0)).toBe('2026-12-13_h00_b0');
    expect(slotIdFor('2026-12-13', 145)).toBe('2026-12-13_h12_b1');
    expect(slotIdFor('2026-12-13', 287)).toBe('2026-12-13_h23_b11');
  });
});
