import type { Landmark } from './landmarks';

/** Angle in degrees at vertex `b` formed by segments b→a and b→c. */
export function angleAt(a: Landmark, b: Landmark, c: Landmark): number {
  const v1x = a.x - b.x;
  const v1y = a.y - b.y;
  const v2x = c.x - b.x;
  const v2y = c.y - b.y;
  const dot = v1x * v2x + v1y * v2y;
  const m1 = Math.hypot(v1x, v1y);
  const m2 = Math.hypot(v2x, v2y);
  if (m1 === 0 || m2 === 0) return 180;
  const cos = Math.min(1, Math.max(-1, dot / (m1 * m2)));
  return (Math.acos(cos) * 180) / Math.PI;
}

/**
 * Angle in degrees of the segment a→b measured from vertical.
 * 0 = perfectly vertical, 90 = horizontal. Landmark y grows downward.
 */
export function leanFromVertical(top: Landmark, bottom: Landmark): number {
  const dx = Math.abs(top.x - bottom.x);
  const dy = Math.abs(top.y - bottom.y);
  if (dx === 0 && dy === 0) return 0;
  return (Math.atan2(dx, dy) * 180) / Math.PI;
}

export function distance(a: Landmark, b: Landmark): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

/** Mean visibility of the given landmark indices (0 when missing). */
export function visibilityOf(lms: Landmark[], indices: readonly number[]): number {
  if (lms.length === 0) return 0;
  let sum = 0;
  for (const i of indices) sum += lms[i]?.visibility ?? 0;
  return sum / indices.length;
}

/** Exponential moving average helper for smoothing noisy angle signals. */
export class Smoother {
  private value: number | null = null;
  private alpha: number;

  constructor(alpha = 0.35) {
    this.alpha = alpha;
  }

  push(next: number): number {
    this.value = this.value === null ? next : this.value + this.alpha * (next - this.value);
    return this.value;
  }

  reset(): void {
    this.value = null;
  }
}
