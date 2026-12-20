import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { ehf, EHF_STAGE_PAGES } from '../shared/adapters/handball-basket-hun';
import { ADAPTER_GROUPS, runPipeline } from '../shared/pipeline';
import { fixtureCtx } from './helpers';

/**
 * 12-19/20: az A csoport (óra % 5 == 0) átlépte a Cloudflare 50 külső lekérés / futás keretét: a port.hu TV-műsor 8-szor,
 * az API-Sports röpi 6-szor kapott „Too many subrequests” hibát. Ok: az EHF szakasz-lapozása versenyenként 6 lekérést engedett
 * (decemberben 19), és a TV-műsor az adapterek UTÁN indult.
 */
describe('lekérés-keret (Cloudflare 50 / futás)', () => {
  it('az EHF szakasz-lapozás összesen legfeljebb EHF_STAGE_PAGES lekérés, akárhány verseny van; a válogatott torna előbb', async () => {
    const base = JSON.parse(readFileSync(new URL('../fixtures/ehf_livescore.json', import.meta.url), 'utf8')) as { days: { liveScoreMatches: { match: { id: string; isClub?: boolean; matchID?: string } }[] }[] };
    const tpl = base.days[0]!.liveScoreMatches[0]!;
    // 12 verseny (11 klub + 1 válogatott a végén), mindegyik 1 meccs; a GetMatches lapja sosem hozza a keresett meccset.
    const lms = Array.from({ length: 12 }, (_, i) => ({ ...tpl, match: { ...tpl.match, id: `comp${i}`, matchID: `m${i}`, isClub: i < 11 } }));
    const live = JSON.stringify({ ...base, days: [{ ...base.days[0], liveScoreMatches: lms }] });
    let page = 0;
    const calls: string[] = [];
    const ctx = {
      now: new Date('2026-12-12T10:00:00Z'),
      async fetchText(url: string) {
        calls.push(url);
        if (/GetLiveScoreMatches/.test(url)) return live;
        page++;
        return JSON.stringify({ matches: [{ matchID: `x${page}`, comp: {}, venue: { date: { utc: `2026-01-${String((page % 27) + 1).padStart(2, '0')}` } } }] });
      },
      async fetchBytes(): Promise<ArrayBuffer> {
        throw new Error('nem kell');
      },
    };
    const evs = await ehf.run(ctx);
    const paging = calls.filter((u) => /GetMatches/.test(u));
    expect(paging.length).toBe(EHF_STAGE_PAGES); // korábban 12 × 6 = 72
    expect(paging[0]).toContain('competitionId=comp11'); // a válogatott torna kapja az első lapokat
    expect(evs.length).toBeGreaterThan(0); // a szakasz nélkül is megjelennek a meccsek
  });

  it('a TV-műsor (port.hu) az első külső lekérés, így telt csoportban sem marad ki', async () => {
    const ctx = fixtureCtx('2026-12-20T10:00:00Z', []);
    await runPipeline(ctx, ADAPTER_GROUPS[0]);
    expect(new URL(ctx.calls[0]!).host).toBe('port.hu');
  });

  it('az API-Sports röpi nem az A csoportban fut, hanem a DataProject röpi mellett (E)', () => {
    expect(ADAPTER_GROUPS[0]).not.toContain('apisports-vb');
    expect(ADAPTER_GROUPS[4]).toEqual(expect.arrayContaining(['apisports-vb', 'dataproject']));
  });
});

describe('CEV klubkupák (www-old.cev.eu 503)', () => {
  it('a CEV klubkupák a livescore L1 részében futnak (3 óránként), nem a C csoportban', async () => {
    const { LS_GROUPS } = await import('../shared/pipeline');
    expect(ADAPTER_GROUPS.flat()).not.toContain('cevclubs');
    expect(LS_GROUPS[1]).toContain('cevclubs');
  });
});
