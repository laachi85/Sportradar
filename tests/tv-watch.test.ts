import { afterEach, describe, expect, it, vi } from 'vitest';
import { canWatch, otthonId, watch } from '../src/tv/watch';

const shell = (b: unknown) => vi.stubGlobal('window', { SportiCalTv: b });
afterEach(() => vi.unstubAllGlobals());

describe('Tévé: csatorna nyitása az Otthonban', () => {
  it('a bekötött csatornáknak van jele, a csak online Spíler X-nek nincs', () => {
    for (const c of ['M4 Sport', 'M4 Sport+', 'Duna', 'Duna World', 'Eurosport 1', 'Eurosport 2', 'Sport1', 'Sport2', 'Spíler1 TV', 'Spíler2 TV', 'Arena4', 'Match4']) expect(otthonId(c), c).toMatch(/^[a-z0-9]{1,20}$/);
    expect(otthonId('Spíler X1')).toBeNull();
    expect(otthonId('constructor')).toBeNull();
  });
  it('böngészőben és a régi (1.0) APK-ban nem kínálja fel', () => {
    shell(undefined);
    expect(canWatch()).toBe(false);
    shell({ version: () => '1.0' });
    expect(canWatch()).toBe(false);
  });
  it('csak akkor, ha az Otthon is tudja; a jelet adja át', () => {
    const open = vi.fn();
    shell({ canWatch: () => false, watch: open });
    expect(canWatch()).toBe(false);
    shell({ canWatch: () => true, watch: open });
    expect(canWatch()).toBe(true);
    watch('M4 Sport+');
    watch('Spíler X1');
    expect(open.mock.calls).toEqual([['m4plus']]);
  });
});
