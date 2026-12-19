import { describe, expect, it } from 'vitest';
import { livescoreTennis, lsLive, lsPlace, lsRound } from '../shared/adapters/livescore';
import { liveRequest, lsStageLive } from '../shared/liveproxy';
import { xKey } from '../src/lib/live';
import { fixture, fixtureCtx } from './helpers';
import { SERIES } from '../shared/catalog';
import { BY_ID, keepTvLeagues } from '../src/lib/follow';
import { EXTRA_SOCCER_GROUPS, refreshGroup } from '../shared/pipeline';

// 12-19 Laachi: az ATP Challenger tornák nem látszottak (az ESPN nem adja őket) → livescore.com.
describe('ATP Challenger (livescore.com)', () => {
  const ctx = () =>
    fixtureCtx('2026-12-19T13:00:00Z', [
      [/date\/tennis\/20261219\//, 'livescore_date_20261219.json'],
      [/date\/tennis\/20261220\//, 'livescore_date_20261220.json'],
      [/stage\/tennis\/atp-challenger\/nonthaburi-4-thailand-men\//, 'livescore_stage_nonthaburi4.json'],
      [/stage\/tennis\/wta-challenger\/limoges\//, 'livescore_stage_limoges.json'],
    ]);

  it('tornák és meccsek: magyar körnevek, országok, egy torna hibája nem viszi el a többit, a WTA 125 nem (az ESPN adja)', async () => {
    const c = ctx();
    const out = await livescoreTennis.run(c);
    // 2 nap + 4 Challenger (3 a mintában nincs → hibás, kimarad); a limoges-i WTA 125 nem kell
    expect(c.calls.filter((u) => u.includes('/stage/'))).toHaveLength(4);
    const tours = out.filter((e) => e.allDay);
    expect(tours.map((t) => [t.name, t.series, t.venue, t.country])).toEqual([['Nonthaburi 4', 'atp-challenger', 'Nonthaburi', 'Thailand']]);
    const non = tours.find((t) => t.series === 'atp-challenger')!;
    expect(non.startDate).toBe('2026-12-14');
    expect(non.endDate).toBe('2026-12-20');
    const matches = out.filter((e) => !e.allDay);
    expect(matches.length).toBeGreaterThan(40);
    // kiemelt: egyes negyeddöntőtől
    expect(matches.filter((m) => m.featured).every((m) => !m.name.includes('páros'))).toBe(true);
    expect(matches.some((m) => m.featured && m.name.includes('elődöntő'))).toBe(true);
    for (const m of matches) {
      expect(m.participants).toHaveLength(2);
      expect(m.id).toMatch(/^livescore:\d+:atp-challenger:[a-z0-9-]+:m:\d+$/);
      expect(m.start).toMatch(/Z$/);
    }
    expect(matches.some((m) => / · elődöntő: /.test(m.name))).toBe(true);
    expect(matches.some((m) => / · páros döntő: .+ \/ .+ – /.test(m.name))).toBe(true);
    expect(matches.every((m) => m.participants.every((p) => p.country))).toBe(true);
    // a sorozatok a katalógusban és a Követésben is szerepelnek
    for (const s of ['atp-challenger']) {
      expect(SERIES.some((x) => x.id === s)).toBe(true);
      expect(BY_ID.get('tennis')!.lg.some((l) => l.series.includes(s))).toBe(true);
    }
  });

  it('körök, hely, állapot', () => {
    expect(['4016', '5003', '6001', '7002', 'final', 'x'].map(lsRound)).toEqual(['legjobb 32', 'legjobb 16', 'negyeddöntő', 'elődöntő', 'döntő', null]);
    expect(lsPlace('La Paz 2, Bolivia')).toEqual({ short: 'La Paz 2', city: 'La Paz', country: 'Bolivia' });
    expect(lsLive({ Eid: '1', Eps: 'NS' })).toBeNull();
    expect(lsLive({ Eid: '1', Eps: 'S2', Tr1: '1', Tr2: '0', Tr1S2: '5', Tr2S2: '3' })).toEqual({ state: 'in', score: ['1', '0'], label: '2. szett 5–3' });
    expect(lsLive({ Eid: '1', Eps: 'FT', Tr1: '1', Tr2: '2' })).toEqual({ state: 'post', score: ['1', '2'], label: 'Vége' });
    expect(lsLive({ Eid: '1', Eps: 'Canc.' })?.off).toBe('cancelled');
  });

  it('élő állás a Worker-en át: torna-kérés, meccs-kulcs', () => {
    const id = 'livescore:26982:atp-challenger:nonthaburi-4-thailand-men:m:1930700';
    const k = xKey(id)!;
    expect(k).toEqual({ q: 'src=ls&c=atp-challenger&s=nonthaburi-4-thailand-men', key: '1930700' });
    const lr = liveRequest(new URL(`https://x/api/live?${k.q}`))!;
    expect(lr.urls[0]).toBe('https://prod-public-api.livescore.com/v1/api/app/stage/tennis/atp-challenger/nonthaburi-4-thailand-men/0?MD=1');
    expect(liveRequest(new URL('https://x/api/live?src=ls&c=atp&s=x'))).toBeNull();
    const items = lsStageLive(JSON.parse(fixture('livescore_stage_nonthaburi4.json')));
    expect(Object.values(items).some((i) => i.state === 'post' && i.label === 'Vége')).toBe(true);
  });

  it('F csoportban kétóránként; a szűkítve ATP-t követőnek bekapcsol a Challenger', () => {
    expect(refreshGroup('livescore-tennis', null)).toBe('F');
    for (const h of EXTRA_SOCCER_GROUPS) expect(h).toContain('livescore-tennis');
    const f = keepTvLeagues({ items: ['tennis'], leagues: { tennis: ['ATP'] } }, 4);
    expect(f.leagues.tennis).toEqual(['ATP', 'ATP Challenger']);
    const g = keepTvLeagues({ items: ['tennis'], leagues: { tennis: ['Grand Slam'] } }, 4);
    expect(g.leagues.tennis).toEqual(['Grand Slam']);
  });
});
