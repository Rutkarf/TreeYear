import {
  JARVIS_BENCHMARK_CORPUS,
  evaluateJarvisBenchmark,
} from './star-conquest-jarvis-benchmark';

describe('Jarvis — benchmark reproductible du parseur local', () => {
  it('atteint ≥ 90 % d’exactitude sur le corpus FR/EN annoté', () => {
    const report = evaluateJarvisBenchmark();
    // eslint-disable-next-line no-console
    console.info(
      `[jarvis-benchmark] accuracy=${report.accuracy.toFixed(3)} (${report.correct}/${report.total}) ` +
        `avgLatencyMs=${report.avgLatencyMs.toFixed(3)} ` +
        report.perIntent
          .filter((m) => m.support > 0)
          .map((m) => `${m.intent}:F1=${m.f1.toFixed(2)}(${m.support})`)
          .join(' '),
    );
    expect(report.total).toBeGreaterThanOrEqual(40);
    expect(report.accuracy).toBeGreaterThanOrEqual(0.9);
    expect(report.avgLatencyMs).toBeLessThan(50);
  });

  it('produit des métriques par intention bornées et cohérentes', () => {
    const report = evaluateJarvisBenchmark(JARVIS_BENCHMARK_CORPUS);
    for (const m of report.perIntent) {
      expect(m.precision).toBeGreaterThanOrEqual(0);
      expect(m.precision).toBeLessThanOrEqual(1);
      expect(m.recall).toBeGreaterThanOrEqual(0);
      expect(m.recall).toBeLessThanOrEqual(1);
      expect(m.f1).toBeGreaterThanOrEqual(0);
      expect(m.f1).toBeLessThanOrEqual(1);
    }
    const status = report.perIntent.find((m) => m.intent === 'status');
    expect(status?.f1).toBeGreaterThan(0.5);
  });
});
