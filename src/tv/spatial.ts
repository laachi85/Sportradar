/** Térbeli léptetés a távirányító nyilaival: a tiszta geometria, DOM nélkül (tests/tv-spatial.test.ts). */
export type Dir = 'up' | 'down' | 'left' | 'right';
export interface Box {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

const EPS = 2;
const span = (a0: number, a1: number, b0: number, b1: number) => Math.min(a1, b1) - Math.max(a0, b0);

/**
 * A legközelebbi elem indexe az adott irányban, vagy -1. Oldalra csak ugyanabban a sorban lép (sor végén nem ugrik máshová);
 * fel és le a közelebbi sor nyer, azon belül az, amelyik a kiinduló elem alatt vagy fölött van.
 */
export function pick(from: Box, boxes: Box[], dir: Dir): number {
  const vert = dir === 'up' || dir === 'down';
  let best = -1;
  let score = Infinity;
  boxes.forEach((b, i) => {
    const gap = dir === 'down' ? b.top - from.bottom : dir === 'up' ? from.top - b.bottom : dir === 'right' ? b.left - from.right : from.left - b.right;
    if (gap < -EPS) return;
    const over = vert ? span(from.left, from.right, b.left, b.right) : span(from.top, from.bottom, b.top, b.bottom);
    if (!vert && over <= EPS) return;
    const c = vert ? Math.abs(b.left + b.right - from.left - from.right) / 2 : Math.abs(b.top + b.bottom - from.top - from.bottom) / 2;
    const s = Math.max(gap, 0) + (over > 0 ? 0 : -over * 2) + c * 0.05;
    if (s < score) {
      score = s;
      best = i;
    }
  });
  return best;
}
