export const BOTTLE_ML = 500;

export function mlToBottles(ml: number): number {
  return Math.round((ml / BOTTLE_ML) * 10) / 10;
}

export function bottlesToMl(bottles: number): number {
  return Math.round(bottles * BOTTLE_ML);
}

export function formatBottles(ml: number): string {
  const b = mlToBottles(ml);
  return Number.isInteger(b) ? String(b) : b.toFixed(1);
}
