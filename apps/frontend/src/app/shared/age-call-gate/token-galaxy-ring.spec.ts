import {
  GALAXY_CONSTELLATIONS,
  GALAXY_FAMILIES,
  GALAXY_RING_TILT,
  galaxiesOnRing,
  starConquestRingPoint,
} from './token-galaxy-ring';

describe('token galaxy ring (ENG Star Conquest ring math)', () => {
  it('places a point on the tilted circle axis', () => {
    const side = starConquestRingPoint(0, 2);
    expect(side.x).toBeCloseTo(2);
    expect(side.y).toBeCloseTo(0);
    expect(side.z).toBeCloseTo(0);

    const front = starConquestRingPoint(-Math.PI / 2, 2);
    expect(front.x).toBeCloseTo(0, 6);
    expect(front.y).toBeCloseTo(-2 * Math.cos(GALAXY_RING_TILT), 6);
    expect(front.z).toBeCloseTo(2 * Math.sin(GALAXY_RING_TILT), 6);

    const back = starConquestRingPoint(Math.PI / 2, 2);
    expect(back.y).toBeCloseTo(2 * Math.cos(GALAXY_RING_TILT), 6);
    expect(back.z).toBeCloseTo(-2 * Math.sin(GALAXY_RING_TILT), 6);
  });

  it('puts the 5 family galaxies on the ring, front galaxy full depth', () => {
    const ring = galaxiesOnRing(0, 2);
    expect(ring.map((g) => g.family)).toEqual(GALAXY_FAMILIES.map((f) => f.id));
    // Phase 0 starts at -90 degrees: the first galaxy is at the front.
    expect(ring[0].depthT).toBeCloseTo(1, 6);
    expect(ring[0].clusterScale).toBeCloseTo(1, 6);
    for (const g of ring) {
      expect(g.depthT).toBeGreaterThanOrEqual(0);
      expect(g.depthT).toBeLessThanOrEqual(1);
      expect(g.clusterScale).toBeGreaterThanOrEqual(0.4);
      expect(g.clusterScale).toBeLessThanOrEqual(1);
    }
  });

  it('advances every galaxy angle with the orbit phase', () => {
    const ring = galaxiesOnRing(Math.PI / 2, 2);
    // First galaxy travelled from -90 to 0 degrees: side point, mid depth.
    expect(ring[0].angle).toBeCloseTo(0, 6);
    expect(ring[0].x).toBeCloseTo(2, 6);
    expect(ring[0].depthT).toBeCloseTo(0.5, 6);
  });

  it('keeps the 5 ENG constellation silhouettes (7 points, 7 edges each)', () => {
    expect(GALAXY_CONSTELLATIONS).toHaveLength(5);
    GALAXY_CONSTELLATIONS.forEach((c, i) => {
      expect(c.family).toBe(GALAXY_FAMILIES[i].id);
      expect(c.points).toHaveLength(7);
      expect(c.edges).toHaveLength(7);
    });
  });
});
