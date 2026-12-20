import { describe, expect, it } from 'vitest';
import { ADAPTERS } from '../shared/pipeline';
import { GENERAL_KEYS, runSports } from '../shared/sourceSports';
import { rowState, sourceRows } from '../src/components/SourceList';
import type { SourceRun } from '../shared/types';

const now = new Date('2026-12-20T16:00:00Z');
const run = (key: string, source: SourceRun['source'], ok = true): SourceRun => ({
  key, source, ok, startedAt: '2026-12-20T15:07:00Z', lastOkAt: ok ? '2026-12-20T15:07:00Z' : '2026-12-20T10:07:00Z', error: ok ? null : 'HTTP 403', items: 1, sports: runSports(key, source),
});

describe('Beállítások: minden forrás sportáganként (12-20)', () => {
  it('minden futáskulcs legalább egy sportághoz vagy saját sorhoz tartozik', () => {
    const lost = ADAPTERS.filter((a) => !(a.key in GENERAL_KEYS) && runSports(a.key, a.adapter.source).length === 0).map((a) => a.key);
    expect(lost).toEqual([]);
  });
  it('egy ESPN-liga hibája csak a saját sportágát pirosítja, és a hibás részek számát mondja', () => {
    const runs = [run('espn-nba', 'espn'), run('espn-epl', 'espn', false), run('espn-laliga', 'espn'), run('mlsz', 'mlsz'), run('porthu', 'porthu')];
    const rows = sourceRows(runs);
    const foci = rows.find((r) => r.id === 'soccer')!;
    expect(rowState(foci, now)).toEqual({ ok: false, text: 'ESPN 1 része most nem elérhető · utoljára 6 órája' });
    expect(rowState(rows.find((r) => r.id === 'basketball')!, now).ok).toBe(true);
    expect(rows[0]).toMatchObject({ id: 'tv', name: 'TV-műsor' });
  });
});
