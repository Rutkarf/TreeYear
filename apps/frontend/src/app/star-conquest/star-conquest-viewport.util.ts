import {
  STAR_CONQUEST_DESIGN_VIEWPORT,
  type StarConquestGpuQuality,
} from './star-conquest-scale';

/**
 * Viewport produit source : 250×550 (R4V3chain, cadre téléphone exclusif).
 * Adaptation TreeYear fond plein écran : le layout épouse la fenêtre réelle
 * (ces constantes restent le repli SSR/test sans fenêtre).
 */
export const SC_LAYOUT_W = STAR_CONQUEST_DESIGN_VIEWPORT.w;
export const SC_LAYOUT_H = STAR_CONQUEST_DESIGN_VIEWPORT.h;

function layoutViewportNow(): { width: number; height: number } {
  if (typeof window !== 'undefined' && window.innerWidth > 0 && window.innerHeight > 0) {
    return { width: window.innerWidth, height: window.innerHeight };
  }
  return { width: SC_LAYOUT_W, height: SC_LAYOUT_H };
}

export function starConquestLayoutYToDomPx(layoutY: number): number {
  const { scaleY } = starConquestDomToLayoutScale();
  return layoutY / Math.max(scaleY, 1e-6);
}

export function starConquestLayoutHeightToDomPx(layoutH: number): number {
  return starConquestLayoutYToDomPx(layoutH);
}

export function starConquestRenderSize(): { width: number; height: number } {
  return layoutViewportNow();
}

export function starConquestLayoutWidth(): number {
  return layoutViewportNow().width;
}

export function starConquestLayoutHeight(): number {
  return layoutViewportNow().height;
}

/**
 * Échelle DOM → espace layout.
 * Adaptation TreeYear fond plein écran : layout = fenêtre réelle en px DOM,
 * donc échelle 1 (même résultat que la source quand son viewport 250×550
 * est plein fenêtre, sans l'étirement du buffer fixe en paysage).
 */
export function starConquestDomToLayoutScale(): { scaleX: number; scaleY: number } {
  return { scaleX: 1, scaleY: 1 };
}

export function starConquestScaleDomLength(
  value: number,
  axis: 'x' | 'y' = 'y'
): number {
  const { scaleX, scaleY } = starConquestDomToLayoutScale();
  return value * (axis === 'x' ? scaleX : scaleY);
}

/** Pointer DOM → espace layout 250×550. */
export function starConquestClientToLayout(
  clientX: number,
  clientY: number
): { x: number; y: number } {
  const { scaleX, scaleY } = starConquestDomToLayoutScale();
  return { x: clientX * scaleX, y: clientY * scaleY };
}

/** NDC Three.js → px layout (fenêtre réelle en fond plein écran). */
export function starConquestNdcToLayout(
  ndcX: number,
  ndcY: number
): { x: number; y: number } {
  return {
    x: (ndcX * 0.5 + 0.5) * starConquestLayoutWidth(),
    y: (-ndcY * 0.5 + 0.5) * starConquestLayoutHeight(),
  };
}

export interface StarConquestFramePerfHints {
  occlusionIntervalMs: number;
  labelIntervalMs: number;
  skipRenderWhenIdleDual: boolean;
}

const FRAME_HINTS: Record<StarConquestGpuQuality, StarConquestFramePerfHints> = {
  'ultra-low': {
    occlusionIntervalMs: 480,
    labelIntervalMs: 88,
    skipRenderWhenIdleDual: true,
  },
  low: {
    occlusionIntervalMs: 360,
    labelIntervalMs: 56,
    skipRenderWhenIdleDual: true,
  },
  medium: {
    occlusionIntervalMs: 280,
    labelIntervalMs: 48,
    skipRenderWhenIdleDual: false,
  },
  high: {
    occlusionIntervalMs: 240,
    labelIntervalMs: 40,
    skipRenderWhenIdleDual: false,
  },
};

export function starConquestFramePerfHints(
  _quality: StarConquestGpuQuality = 'ultra-low'
): StarConquestFramePerfHints {
  return FRAME_HINTS['ultra-low'];
}
