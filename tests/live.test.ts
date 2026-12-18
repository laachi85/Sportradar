import { describe, expect, it } from 'vitest';
import { shortLabel, elKey, elSeason, espnDay, espnKey, labelOf, parseEl, parseEspn, wants, withLive } from '../src/lib/live';
import { liveState } from '../src/lib/ui';
import type { SportEvent } from '../shared/types';

// Valódi ESPN-válaszok kivonata (2026-12-17/18, site.api.espn.com scoreboard).
const comp = (h: string, a: string, hs: string, as: string) => [
  {
    competitors: [
      { homeAway: 'away', score: as, team: { displayName: a } },
      { homeAway: 'home', score: hs, team: { displayName: h } },
    ],
  },
];
const ITA = {
  events: [
    {
      id: '401875016',
      status: {
        displayClock: "26'",
        period: 1,
        type: { name: 'STATUS_FIRST_HALF', state: 'in', shortDetail: "26'" },
      },
      competitions: comp('Frosinone', 'Lazio', '0', '0'),
    },
    {
      id: '401874996',
      status: {
        displayClock: "0'",
        type: {
          name: 'STATUS_SCHEDULED',
          state: 'pre',
          shortDetail: 'Scheduled',
        },
      },
      competitions: comp('Lecce', 'Internazionale', '0', '0'),
    },
  ],
};
const TUR = {
  events: [
    {
      id: '401888363',
      status: {
        displayClock: "45'",
        period: 1,
        type: { name: 'STATUS_HALFTIME', state: 'in', shortDetail: 'HT' },
      },
      competitions: comp('Amed SFK', 'Goztepe', '3', '0'),
    },
  ],
};
const NBA = {
  events: [
    {
      id: '401910130',
      status: {
        displayClock: '0.0',
        period: 4,
        type: { name: 'STATUS_FINAL', state: 'post', shortDetail: 'Final' },
      },
      competitions: comp('Indiana Pacers', 'Portland Trail Blazers', '100', '108'),
    },
  ],
};

const ev = (over: Partial<SportEvent>): SportEvent => ({
  id: 'espn:soccer/ita.1:401875016',
  sport: 'soccer',
  series: 'ita1',
  name: 'Frosinone – Lazio',
  start: '2026-12-18T17:30:00.000Z',
  end: null,
  allDay: false,
  startDate: '2026-12-18',
  endDate: '2026-12-18',
  venue: null,
  country: null,
  participants: [{ name: 'Frosinone' }, { name: 'Lazio' }],
  status: 'upcoming',
  featured: false,
  source: 'espn',
  sourceUrl: null,
  fetchedAt: '2026-12-18T17:00:00.000Z',
  dedupeKey: 'x',
  ...over,
});

describe('élő eredmények (ESPN)', () => {
  it('az ESPN-es csapatmeccs azonosítójából liga és id lesz; golf, motorsport, helykitöltő nem', () => {
    expect(espnKey('espn:soccer/ita.1:401875016')).toEqual({
      path: 'soccer/ita.1',
      id: '401875016',
    });
    expect(espnKey('espn:rugby/270557:604081')).toEqual({
      path: 'rugby/270557',
      id: '604081',
    });
    expect(espnKey('espn:golf/pga:401')).toBeNull();
    expect(espnKey('espn:racing/f1:401')).toBeNull();
    expect(espnKey('espn:football/nfl:tbd:2027-01-10:Wild Card')).toBeNull();
    expect(espnKey('mksz:123')).toBeNull();
  });

  it('a lekérés napja amerikai keleti idő szerint (éjféli UTC-meccs az előző nap)', () => {
    expect(espnDay('2026-12-18T00:00:00.000Z')).toBe('20261217');
    expect(espnDay('2026-12-18T17:30:00.000Z')).toBe('20261218');
  });

  it('állás hazai–vendég sorrendben, magyar állapotfelirattal', () => {
    const ita = parseEspn('soccer', ITA);
    expect(ita.get('401875016')).toEqual({
      state: 'in',
      score: ['0', '0'],
      label: "26'",
    });
    expect(ita.get('401874996')).toEqual({
      state: 'pre',
      score: null,
      label: '',
    });
    expect(parseEspn('soccer', TUR).get('401888363')).toEqual({
      state: 'in',
      score: ['3', '0'],
      label: 'Félidő',
    });
    expect(parseEspn('basketball', NBA).get('401910130')).toEqual({
      state: 'post',
      score: ['100', '108'],
      label: 'Vége',
    });
  });

  it('szakaszfeliratok sportáganként', () => {
    expect(
      labelOf('basketball', {
        displayClock: '5:12',
        period: 2,
        type: { name: 'STATUS_IN_PROGRESS', state: 'in' },
      }),
    ).toBe('2. negyed 5:12');
    expect(
      labelOf('hockey', {
        displayClock: '0:00',
        period: 1,
        type: { name: 'STATUS_END_PERIOD', state: 'in' },
      }),
    ).toBe('1. harmad vége');
    expect(
      labelOf('hockey', {
        displayClock: '3:10',
        period: 4,
        type: { name: 'STATUS_IN_PROGRESS', state: 'in' },
      }),
    ).toBe('Hosszabbítás 3:10');
    expect(
      labelOf('baseball', {
        period: 5,
        type: { name: 'STATUS_IN_PROGRESS', state: 'in' },
      }),
    ).toBe('5. játékrész');
    expect(
      labelOf('soccer', {
        displayClock: "90'+3'",
        period: 2,
        type: { name: 'STATUS_SECOND_HALF', state: 'in' },
      }),
    ).toBe("90'+3'");
    expect(labelOf('soccer', { type: { name: 'STATUS_FINAL_PEN', state: 'post' } })).toBe('Vége (11-esek)');
    expect(
      labelOf('soccer', {
        displayClock: "67'",
        period: 2,
        type: { name: 'STATUS_SUSPENDED', state: 'in' },
      }),
    ).toBe('Szünetel');
  });

  it('elhalasztott meccs nem kap állást, és nem kérdezzük tovább', () => {
    const m = parseEspn('soccer', {
      events: [
        {
          id: '1',
          status: { type: { name: 'STATUS_POSTPONED', state: 'post' } },
          competitions: comp('A', 'B', '0', '0'),
        },
      ],
    });
    expect(m.get('1')).toEqual({
      state: 'post',
      score: null,
      label: '',
      off: 'postponed',
    });
    expect(withLive(ev({}), m.get('1')).status).toBe('postponed');
  });

  it('csak a kezdés előtt 10 perctől, a meccs végéig kérdezünk; „Vége” után nem', () => {
    const e = ev({});
    const t = (iso: string) => Date.parse(iso);
    expect(wants(e, undefined, t('2026-12-18T17:10:00Z'))).toBe(false);
    expect(wants(e, undefined, t('2026-12-18T17:25:00Z'))).toBe(true);
    expect(wants(e, { state: 'in', score: ['0', '0'], label: "26'" }, t('2026-12-18T17:56:00Z'))).toBe(true);
    expect(wants(e, { state: 'post', score: ['1', '0'], label: 'Vége' }, t('2026-12-18T19:20:00Z'))).toBe(false);
    // ma lezajlott, eredmény nélkül: egyszer még lekérjük; holnap már nem
    expect(wants(e, undefined, t('2026-12-18T22:00:00Z'))).toBe(true);
    expect(wants(e, undefined, t('2026-12-19T09:00:00Z'))).toBe(false);
    expect(wants(ev({ id: 'mksz:1' }), undefined, t('2026-12-18T17:56:00Z'))).toBe(false);
    expect(wants(ev({ allDay: true }), undefined, t('2026-12-18T17:56:00Z'))).toBe(false);
  });

  it('a forrás állapota erősebb az időből becsültnél (szünetelő vagy hamar véget ért meccs)', () => {
    const now = Date.parse('2026-12-18T18:10:00Z');
    const e = ev({});
    expect(liveState(e, now, '2026-12-18')).toBe('live');
    expect(liveState(withLive(e, { state: 'post', score: ['1', '0'], label: 'Vége' }), now, '2026-12-18')).toBe('finished');
    // a becsült idő lejárt, de a forrás szerint még megy (hosszabbítás)
    const late = Date.parse('2026-12-18T19:40:00Z');
    expect(liveState(e, late, '2026-12-18')).toBe('finished');
    expect(liveState(withLive(e, { state: 'in', score: ['1', '1'], label: "118'" }), late, '2026-12-18')).toBe('live');
  });

  // Valódi Euroliga-feed kivonat (2026-12-18 18:52 UTC, games/{code}).
  it('Euroliga: negyed és hátralévő idő, félidő, vége', () => {
    expect(elKey('euroleague:f984075e-ca95-5427-a3aa-2ed6d68bee49')).toBe('f984075e-ca95-5427-a3aa-2ed6d68bee49');
    expect(elKey('euroleague:abc')).toBeNull();
    expect(elSeason('2026-12-18T18:30:00.000Z')).toBe('E2026');
    expect(elSeason('2027-03-02T18:30:00.000Z')).toBe('E2026');
    expect(
      parseEl({
        status: 'live',
        quarter: 2,
        remainingTime: '09:25',
        home: { score: 20 },
        away: { score: 20 },
      }),
    ).toEqual({ state: 'in', score: ['20', '20'], label: '2. negyed 9:25' });
    expect(
      parseEl({
        status: 'live',
        quarter: 2,
        remainingTime: '00:00',
        home: { score: 41 },
        away: { score: 38 },
      })?.label,
    ).toBe('Félidő');
    expect(
      parseEl({
        status: 'live',
        quarter: 3,
        remainingTime: '00:00',
        home: { score: 60 },
        away: { score: 58 },
      })?.label,
    ).toBe('3. negyed vége');
    expect(
      parseEl({
        status: 'live',
        quarter: 5,
        remainingTime: '02:10',
        home: { score: 88 },
        away: { score: 88 },
      })?.label,
    ).toBe('Hosszabbítás 2:10');
    expect(
      parseEl({
        status: 'result',
        quarter: null,
        remainingTime: '00:00',
        home: { score: 77 },
        away: { score: 84 },
      }),
    ).toEqual({ state: 'post', score: ['77', '84'], label: 'Vége' });
    expect(parseEl({ status: 'confirmed', home: {}, away: {} })).toEqual({
      state: 'pre',
      score: null,
      label: '',
    });
    expect(shortLabel('3. negyed 4:55')).toBe('3. n. 4:55');
    expect(shortLabel('1. harmad vége')).toBe('1. h. vége');
    expect(shortLabel('Hosszabbítás 2:10')).toBe('Hossz. 2:10');
    expect(shortLabel("67'")).toBe("67'");
    expect(
      wants(
        ev({
          id: 'euroleague:f984075e-ca95-5427-a3aa-2ed6d68bee49',
          sport: 'basketball',
        }),
        undefined,
        Date.parse('2026-12-18T17:56:00Z'),
      ),
    ).toBe(true);
  });
});
