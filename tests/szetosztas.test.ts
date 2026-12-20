import { describe, expect, it } from 'vitest';
import { ADAPTER_GROUPS, ADAPTERS, CHILD_BUDGET, EXTRA_SOCCER_GROUPS, LS_GROUPS, MAX_CHILDREN, packAdapters, reqWeight, runPipeline, type RunResult } from '../shared/pipeline';

const groups = [...ADAPTER_GROUPS, ...EXTRA_SOCCER_GROUPS, ...LS_GROUPS];

describe('szétosztott frissítés: csomagolás', () => {
  it('minden adapter pontosan egyszer kerül csomagba, legfeljebb MAX_CHILDREN csomag', () => {
    for (const g of groups) {
      const packs = packAdapters(g);
      expect(packs.flat().sort()).toEqual([...g].sort());
      expect(packs.length).toBeLessThanOrEqual(MAX_CHILDREN);
    }
  });
  it('a mostani csoportokban egy csomag sem lépi túl a gyerekhívás keretét', () => {
    for (const g of groups) for (const p of packAdapters(g)) expect(p.reduce((a, k) => a + reqWeight(k), 0)).toBeLessThanOrEqual(CHILD_BUDGET);
  });
  it('a két legnehezebb forrás (UCI, EHF) nem kerül egy csomagba', () => {
    const packs = packAdapters(['uci', 'ehf', 'mlsz', 'fis']);
    expect(packs.find((p) => p.includes('uci'))).not.toContain('ehf');
  });
  it('akár az összes adapter egy futásban is elfér 16 hívásban (bővítési tartalék)', () => {
    const packs = packAdapters(ADAPTERS.map((a) => a.key), 50);
    expect(packs.length).toBeLessThanOrEqual(MAX_CHILDREN);
  });
});

describe('szétosztott frissítés: runPipeline távoli futtatással', () => {
  const ctx = {
    now: new Date('2026-12-20T12:00:00Z'),
    async fetchText(): Promise<string> { throw new Error('nincs hálózat'); },
    async fetchBytes(): Promise<ArrayBuffer> { throw new Error('nincs hálózat'); },
  };
  it('a csomagok eredménye összeáll, a bukott hívás adapterei hibás futásként jelennek meg', async () => {
    const calls: string[][] = [];
    const remote = async (keys: string[]): Promise<RunResult[]> => {
      calls.push(keys);
      if (keys.includes('ehf')) throw new Error('HTTP 503');
      return keys.map((k) => ({ key: k, events: [], run: { source: 'espn', startedAt: ctx.now.toISOString(), ok: true, error: null, items: 0 } }));
    };
    const only = ADAPTER_GROUPS[0]!;
    const res = await runPipeline(ctx as never, only, [], { remote });
    expect(calls.flat().sort()).toEqual([...only].sort());
    expect(calls.length).toBeGreaterThan(1);
    const ehf = res.runs.find((r) => r.key === 'ehf')!;
    expect(ehf.run.ok).toBe(false);
    expect(ehf.run.error).toMatch(/szétosztott hívás: HTTP 503/);
    expect(res.runs.filter((r) => r.key !== 'porthu').length).toBe(only.length);
  });
});
