import { describe, expect, it } from 'vitest';
import { apiSportsHandball, germanTeamName } from '../shared/adapters/apisports';
import { timedEvent } from '../shared/adapters/common';
import { classifyProgram, matchBroadcasts, tvEvents, type TvProgram } from '../shared/adapters/porthu';
import { pairTvWithOfficial } from '../shared/pipeline';
import { ITEMS as FOLLOW_ITEMS } from '../shared/follow';
import { keepTvLeagues } from '../src/lib/follow';
import { fixtureCtx } from './helpers';

// 12-13 Laachi: a német kézi (Bundesliga) eddig csak „Egyéb TV-közvetítés” volt; most saját Követés-sor.
const NOW = new Date('2026-12-13T08:30:00Z');
const prog = (p: Partial<TvProgram>): TvProgram => ({
  id: 'p', channelId: 'tvchannel-44', channel: 'Sport2', title: '', episode: null, live: true, repeat: false, url: null, start: '', end: null, ...p,
});

describe('Német kézi (HBL)', () => {
  it('a TV-adás a hbl sorozatba kerül, a női nem', () => {
    expect(classifyProgram('Kézilabda: Német bajnokság')).toEqual({ sport: 'handball', tvSeries: 'hbl' });
    expect(classifyProgram('Kézilabda: Német Kupa')).toEqual({ sport: 'handball', tvSeries: 'hbl' });
    expect(classifyProgram('Női kézilabda: Német bajnokság')).toEqual({ sport: 'handball' });
    expect(classifyProgram('Kézilabda: Bajnokok Ligája')).toEqual({ sport: 'handball', tvSeries: 'ehf' });
  });

  it('a távoli meccs TV-eseménye a hbl sorozatban van (nem az Egyéb TV-ben)', () => {
    const p = prog({ title: 'Kézilabda: Német bajnokság', episode: 'THW Kiel - Melsungen, 17. forduló', start: '2026-12-19T18:00:00.000Z' });
    const tv = tvEvents([p], NOW);
    expect(tv).toHaveLength(1);
    expect(tv[0]!.series).toBe('hbl');
  });

  it('csapatnév: umlaut vissza, az összehasonlító kulcs nem változik', () => {
    expect(germanTeamName('Fuchse Berlin')).toBe('Füchse Berlin');
    expect(germanTeamName('Goppingen')).toBe('Göppingen');
    expect(germanTeamName('Flensburg-H.')).toBe('Flensburg-H.');
  });

  it('API-Sports: a Bundesliga-meccs saját sorozatban jön, nem kiemelt, és a TV-adás hozzá párosul', async () => {
    const game = (id: number, date: string, home: string, away: string, league = 39) => ({
      id, date, week: '16', status: { short: 'NS' }, country: { name: 'Germany' }, league: { id: league }, teams: { home: { name: home }, away: { name: away } },
    });
    const body = JSON.stringify({
      errors: [],
      response: [
        game(1, '2026-12-13T14:00:00+00:00', 'HSG Wetzlar', 'Flensburg-H.'),
        game(2, '2026-12-13T15:30:00+00:00', 'Fuchse Berlin', 'Hamburg'),
        game(3, '2026-12-13T16:00:00+00:00', 'Nordhorn-Lingen', 'Dormagen', 43),
      ],
    });
    const base = fixtureCtx(NOW.toISOString(), []);
    const ctx = { ...base, secrets: { apiSportsKey: 'teszt' }, fetchText: async (u: string) => (/date=2026-12-13/.test(u) ? body : JSON.stringify({ errors: [], response: [] })) };
    const ev = await apiSportsHandball.run(ctx);
    expect(ev.map((e) => e.name)).toEqual(['Bundesliga · 16. forduló: HSG Wetzlar – Flensburg-H.', 'Bundesliga · 16. forduló: Füchse Berlin – Hamburg']);
    expect(ev[0]).toMatchObject({ series: 'hbl', featured: false, source: 'apisports' });

    // Valódi port.hu-adás (12-13): 15 perccel a kezdés előtt indul, rövid csapatnevekkel.
    const p = prog({ title: 'Kézilabda: Német bajnokság', episode: 'Wetzlar - Flensburg, 16. forduló', start: '2026-12-13T13:45:00.000Z', end: '2026-12-13T16:00:00.000Z' });
    const all = [...ev, ...tvEvents([p], NOW)];
    const r = pairTvWithOfficial(all, [], matchBroadcasts(all, [p], NOW));
    expect(r.events.filter((e) => e.source === 'porthu')).toEqual([]);
    expect(r.broadcasts.map((b) => b.eventId)).toEqual(['apisports:handball:1']);
  });

  it('Követés: a kézilabda alatt, az EHF után áll; a szűkített követés is megkapja', () => {
    const hb = FOLLOW_ITEMS.find((i) => i.id === 'handball')!;
    expect(hb.lg.map((l) => l.label)).toEqual(['K&H Férfi Liga (NB I)', 'K&H Női Liga (NB I)', 'Férfi Magyar Kupa', 'Női Magyar Kupa', 'Olimpia', 'Világbajnokság', 'Európa-bajnokság', 'EHF Bajnokok Ligája', 'EHF Európa-liga', 'EHF Európa-kupa', 'Német bajnokság', 'Német Kupa, Szuperkupa']);
    const f = keepTvLeagues({ items: ['handball'], leagues: { handball: ['K&H Férfi Liga (NB I)'] } }, 1);
    expect(f.leagues.handball).toEqual(['K&H Férfi Liga (NB I)', 'Német bajnokság', 'Német Kupa, Szuperkupa']);
    const off = keepTvLeagues({ items: ['handball'], leagues: { handball: ['K&H Férfi Liga (NB I)'] }, tvOff: ['handball'] }, 1);
    expect(off.leagues.handball).toEqual(['K&H Férfi Liga (NB I)']);
  });
});
