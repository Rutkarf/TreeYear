/**
 * Low-config profile for integrated GPUs, few cores, little RAM, or data-saver.
 * Applied once at startup so the 3D loop and CSS never pay the full cost.
 */
export type PerfTier = 'low' | 'full';

type NavWithHints = Navigator & {
  deviceMemory?: number;
  connection?: { saveData?: boolean };
};

export function detectPerfTier(): PerfTier {
  if (typeof window === 'undefined') return 'full';
  const forced = new URLSearchParams(window.location.search).get('perf');
  if (forced === 'low' || forced === 'full') return forced;
  const nav = navigator as NavWithHints;
  const cores = nav.hardwareConcurrency || 8;
  const memory = nav.deviceMemory;
  const saveData = !!nav.connection?.saveData;
  const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
  if (saveData || reduceMotion) return 'low';
  if (memory != null && memory <= 4) return 'low';
  if (cores <= 4) return 'low';
  return 'full';
}

export const perfTier: PerfTier = detectPerfTier();
export const isLowPerf = perfTier === 'low';
