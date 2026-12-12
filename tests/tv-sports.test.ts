import { describe, expect, it } from 'vitest';
import { classifyProgram } from '../shared/adapters/porthu';
import { SERIES, SPORTS } from '../shared/catalog';

describe('Kajak-kenu, asztalitenisz, evezés a TV-műsorból', () => {
  it('felismeri a közvetítést', () => {
    expect(classifyProgram('Kajak-kenu: Világkupa, Szeged')?.sport).toBe('canoe');
    expect(classifyProgram('Kajak-kenu világbajnokság')?.sport).toBe('canoe');
    expect(classifyProgram('Gyorsasági kajak-kenu Európa-bajnokság')?.sport).toBe('canoe');
    expect(classifyProgram('Asztalitenisz: WTT Champions')?.sport).toBe('tabletennis');
    expect(classifyProgram('Evezés: Európa-bajnokság')?.sport).toBe('rowing');
  });
  it('összefoglalót és mást nem vesz fel', () => {
    expect(classifyProgram('Kajak-kenu összefoglaló')).toBeNull();
    expect(classifyProgram('Kenuzás a Tiszán – természetfilm')).toBeNull();
  });
  it('van sportág és TV-sorozat a követéshez', () => {
    for (const id of ['canoe', 'tabletennis', 'rowing'] as const) {
      expect(SPORTS.some((s) => s.id === id)).toBe(true);
      expect(SERIES.some((s) => s.id === `${id}-tv` && s.tvOnly)).toBe(true);
    }
  });
});
