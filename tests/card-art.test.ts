import { describe, expect, it } from 'vitest';
import { SPORTS } from '../shared/catalog';
import { artSvg } from '../src/lib/art';
import { FILL } from '../src/lib/ui';

const lin = (c: number) => { const v = c / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
const rgb = (h: string) => [1, 3, 5].map((i) => lin(parseInt(h.slice(i, i + 2), 16)));
const lum = (h: string) => { const [r, g, b] = rgb(h); return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!; };
/** OKLab (×100): a látott színkülönbség mértéke. */
const oklab = (h: string) => {
  const [r, g, b] = rgb(h) as [number, number, number];
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s].map((x) => x * 100);
};

describe('sportági kártya: saját rajz és saját szín', () => {
  it('minden sportágnak van pályarajza', () => {
    for (const s of SPORTS) expect(artSvg(s.id), s.id).toMatch(/<(path|rect|circle|ellipse|polygon)\b/);
  });
  it('minden sportág színe más, és láthatóan különbözik (OKLab ≥ 7)', () => {
    const ids = SPORTS.map((s) => s.id);
    expect(new Set(ids.map((i) => FILL[i].toUpperCase())).size).toBe(ids.length);
    for (const a of ids) for (const b of ids) {
      if (a >= b) continue;
      const [p, q] = [oklab(FILL[a]), oklab(FILL[b])];
      expect(Math.hypot(p[0]! - q[0]!, p[1]! - q[1]!, p[2]! - q[2]!), `${a}–${b}`).toBeGreaterThanOrEqual(7);
    }
  });
  it('fehér szöveg minden kártyán legalább 4,5:1', () => {
    for (const s of SPORTS) expect(1.05 / (lum(FILL[s.id]) + 0.05), s.id).toBeGreaterThanOrEqual(4.5);
  });
  it('motorsport grafit marad', () => expect(FILL.motorsport).toBe('#3F3F46'));
});

describe('sportszer-rajz a kártya sarkában', () => {
  it('minden sportágnak van átlátszó PNG-je (public/gear)', async () => {
    const { existsSync } = await import('node:fs');
    for (const s of SPORTS) expect(existsSync(`public/gear/${s.id}.png`), s.id).toBe(true);
  });
});
