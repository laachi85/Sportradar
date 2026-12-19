import { describe, expect, it } from 'vitest';
import { existsSync } from 'node:fs';
import { GEAR_HAVE, gearKey } from '../src/lib/gear';

describe('szakági kártyakép', () => {
  it('minden felvett szakági képnek van fájlja', () => {
    for (const k of GEAR_HAVE) expect(existsSync(`public/gear/${k}.png`), k).toBe(true);
  });
  it('kép híján a sportág képe marad', () => {
    const k = gearKey({ sport: 'winter', series: 'ibsf', name: 'Szkeleton Világkupa' });
    expect(GEAR_HAVE.has('skeleton') ? k === 'skeleton' : k === 'winter').toBe(true);
    expect(gearKey({ sport: 'soccer', series: 'epl', name: 'X – Y' })).toBe('soccer');
  });
});

describe('téli szakágak külön képet kapnak', () => {
  it('sorozat és TV-cím szerint', () => {
    expect(gearKey({ sport: 'winter', series: 'fis-al', name: 'Sölden' })).toBe('alpine');
    expect(gearKey({ sport: 'winter', series: 'ibsf', name: 'Kettesbob, férfiak' })).toBe('bobsleigh');
    expect(gearKey({ sport: 'winter', series: 'ibsf', name: 'Szkeleton, nők' })).toBe('skeleton');
    expect(gearKey({ sport: 'winter', series: 'winter-tv', name: 'Szánkó: Világkupa' })).toBe('luge');
    expect(gearKey({ sport: 'winter', series: 'winter-tv', name: 'Bob: Világkupa' })).toBe('bobsleigh');
    expect(gearKey({ sport: 'winter', series: 'fis-nk', name: 'Lillehammer' })).toBe('skijump');
  });
});
