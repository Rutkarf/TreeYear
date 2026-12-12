import { STAR_CONQUEST_MOCK_QUESTS } from './star-conquest.mock';
import { starConquestGalaxyRadius } from './star-conquest-ui-maturity.config';
import {
  starConquestLayoutHeight,
  starConquestLayoutWidth,
  starConquestRenderSize,
} from './star-conquest-viewport.util';

function stubWindowSize(width: number, height: number): void {
  Object.defineProperty(window, 'innerWidth', { value: width, configurable: true });
  Object.defineProperty(window, 'innerHeight', { value: height, configurable: true });
}

describe('particle background viewport (fullscreen TreeYear adaptation)', () => {
  const origWidth = window.innerWidth;
  const origHeight = window.innerHeight;

  afterEach(() => {
    stubWindowSize(origWidth, origHeight);
  });

  it('sizes layout and render buffer from the actual window', () => {
    stubWindowSize(400, 800);
    expect(starConquestLayoutWidth()).toBe(400);
    expect(starConquestLayoutHeight()).toBe(800);
    expect(starConquestRenderSize()).toEqual({ width: 400, height: 800 });

    stubWindowSize(1600, 900);
    expect(starConquestRenderSize()).toEqual({ width: 1600, height: 900 });
  });

  it('sizes the galaxy ring from the centre stage width, not full width', () => {
    // Narrow phone: the real width (250) drives the ring.
    stubWindowSize(250, 800);
    const narrow = starConquestGalaxyRadius();
    // Desktop widths beyond the centre stage (0.42 × height) do not stretch it:
    // the ring stays around the token instead of hiding behind side panels.
    stubWindowSize(1600, 800);
    const desktop = starConquestGalaxyRadius();
    stubWindowSize(2400, 800);
    const ultrawide = starConquestGalaxyRadius();
    expect(desktop).toBeGreaterThan(narrow);
    expect(ultrawide).toBeCloseTo(desktop, 6);
  });

  it('keeps the ENG mock catalogue (35 quests, 7 per family)', () => {
    expect(STAR_CONQUEST_MOCK_QUESTS).toHaveLength(35);
    const byFamily = new Map<string, number>();
    for (const q of STAR_CONQUEST_MOCK_QUESTS) {
      byFamily.set(q.family, (byFamily.get(q.family) ?? 0) + 1);
    }
    expect(byFamily.size).toBe(5);
    for (const n of byFamily.values()) expect(n).toBe(7);
  });
});
