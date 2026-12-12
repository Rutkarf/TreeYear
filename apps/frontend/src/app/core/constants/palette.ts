/** Hex CSS → entier Three.js. Même helper que R4V3chain `palette.ts`. */
export function hexToThree(hex: string): number {
  return Number.parseInt(hex.replace('#', ''), 16);
}
