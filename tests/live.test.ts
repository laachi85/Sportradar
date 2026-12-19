import { describe, expect, it } from 'vitest';
import { hunbasketPath, xKey, parseHunbasket, parseEhf, parseUefa, ehfKey, uefaKey, shortLabel, elKey, elSeason, espnDay, espnKey, labelOf, parseEl, parseEspn, wants, withLive } from '../src/lib/live';
import { liveState } from '../src/lib/ui';
import type { SportEvent } from '../shared/types';
import { pdcFsLive, eaLive, waLive, hunbasketScore, liveRequest, liveUpstream, pdcLive, wpLive, wstLive } from '../shared/liveproxy';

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

  // 12-19 Laachi: a 16:45-re kiírt darts-vb meccs (Noppert–Hall) korábban kezdődött; 10 perccel a kiírt idő előttig
  // nem kérdeztünk, így a kártya visszaszámlálót mutatott, miközben már ment a játék.
  it('menetrendes sportnál (darts, snooker, tenisz) már 3 órával a kiírt kezdés előtt kérdezünk', () => {
    const t = (iso: string) => Date.parse(iso);
    const darts = ev({ id: 'pdc:10873:m:518548', sport: 'darts', start: '2026-12-19T15:45:00.000Z', startDate: '2026-12-19', endDate: '2026-12-19' });
    expect(wants(darts, undefined, t('2026-12-19T13:00:00Z'))).toBe(true);
    expect(wants(darts, undefined, t('2026-12-19T12:30:00Z'))).toBe(false);
    const tennis = { ...darts, id: 'livescore:1:ch:1:m:2', sport: 'tennis' as const };
    expect(wants(tennis, undefined, t('2026-12-19T13:00:00Z'))).toBe(true);
    // a foci marad 10 perc
    expect(wants({ ...darts, sport: 'soccer', id: 'espn:soccer/ita.1:1' }, undefined, t('2026-12-19T15:00:00Z'))).toBe(false);
  });

  // Ok: a NOR–FRA kézi-elődöntő (19:30 UTC) hosszabbítással 21:45 körül ért véget; 120 perc után a kliens nem kérdezett többet,
  // így az utolsó „élő” állapot beragadt, és a meccs a vége után is futóként látszott.
  it('élő állapotban a szokásos meccshossz után is kérdezünk, amíg a forrás nem mondja, hogy vége', () => {
    const t = (iso: string) => Date.parse(iso);
    const e = ev({ id: 'ehf:202612010101061', sport: 'handball', start: '2026-12-18T19:30:00.000Z' });
    const live = { state: 'in' as const, score: ['30', '30'] as [string, string], label: 'Hosszabbítás vége' };
    expect(wants(e, live, t('2026-12-18T21:50:00Z'))).toBe(true);
    expect(wants(e, live, t('2026-12-19T02:00:00Z'))).toBe(false);
    expect(wants(e, { ...live, state: 'post', label: 'Vége' }, t('2026-12-18T21:50:00Z'))).toBe(false);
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

  // EHF élő lista (eurohandball.com livescoreapi) és UEFA livescore kivonata; az élő mezők formája a 12-18-i lezajlott és
  // még el nem kezdett meccsekből és a végpont leírásából.
  it('EHF: állás, élő perc, félidő, vége', () => {
    const day = (ms: object[]) => ({ days: [{ liveScoreMatches: ms }] });
    const m = parseEhf(
      day([
        { match: { matchID: '202612010101043' }, homeStats: { totalGoals: 25 }, guestStats: { totalGoals: 27 }, matchStats: { time: '60:00', phase: 'Match ended', state: 2, isLive: false } },
        { match: { matchID: '202612010101044' }, homeStats: { totalGoals: 14 }, guestStats: { totalGoals: 12 }, matchStats: { time: '34:12', phase: '2nd half', state: 1, isLive: true } },
        { match: { matchID: '202612010101045' }, homeStats: { totalGoals: 15 }, guestStats: { totalGoals: 15 }, matchStats: { time: '30:00', phase: 'Half-time', state: 1, isLive: true } },
        { match: { matchID: '202612010101046' }, homeStats: { totalGoals: null }, guestStats: { totalGoals: null }, matchStats: { time: null, phase: null, state: 0, isLive: false } },
      ]),
    );
    expect(m.get('202612010101043')).toEqual({ state: 'post', score: ['25', '27'], label: 'Vége' });
    expect(m.get('202612010101044')).toEqual({ state: 'in', score: ['14', '12'], label: "35'" });
    expect(m.get('202612010101045')?.label).toBe('Félidő');
    expect(m.get('202612010101046')).toEqual({ state: 'pre', score: null, label: '' });
    expect(ehfKey('ehf:202612010101043')).toBe('202612010101043');
  });

  // Ok: élő meccsen (NOR–FRA, 12-18 20:11 UTC) a szünetben a phase „1st half ended”, és az „ended” szó miatt „Vége” lett.
  it('EHF: „1st half ended” félidő, nem vége; „2nd half ended” élőben még nem vége', () => {
    const day = (ms: object[]) => ({ days: [{ liveScoreMatches: ms }] });
    const m = parseEhf(
      day([
        { match: { matchID: '1' }, homeStats: { totalGoals: 15 }, guestStats: { totalGoals: 15 }, matchStats: { time: '30:00', phase: '1st half ended', state: 1, isLive: true } },
        { match: { matchID: '2' }, homeStats: { totalGoals: 28 }, guestStats: { totalGoals: 28 }, matchStats: { time: '60:00', phase: '2nd half ended', state: 1, isLive: true } },
        { match: { matchID: '3' }, homeStats: { totalGoals: 28 }, guestStats: { totalGoals: 27 }, matchStats: { time: '60:00', phase: '2nd half ended', state: 2, isLive: false } },
      ]),
    );
    expect(m.get('1')).toEqual({ state: 'in', score: ['15', '15'], label: 'Félidő' });
    expect(m.get('2')).toEqual({ state: 'in', score: ['28', '28'], label: 'Rendes játékidő vége' });
    expect(m.get('3')).toEqual({ state: 'post', score: ['28', '27'], label: 'Vége' });
  });

  it('UEFA: állás, perc ráadással, félidő, vége', () => {
    const m = parseUefa([
      { id: '2050575', status: 'FINISHED', score: { total: { home: 4, away: 2 } } },
      { id: '2050580', status: 'LIVE', phase: 'SECOND_HALF', minute: { normal: 90, injury: 3 }, score: { total: { home: 1, away: 1 } } },
      { id: '2050581', status: 'LIVE', phase: 'HALF_TIME_BREAK', minute: { normal: 45 }, score: { total: { home: 0, away: 2 } } },
      { id: '2050582', status: 'UPCOMING' },
    ]);
    expect(m.get('2050575')).toEqual({ state: 'post', score: ['4', '2'], label: 'Vége' });
    expect(m.get('2050580')).toEqual({ state: 'in', score: ['1', '1'], label: "90'+3'" });
    expect(m.get('2050581')?.label).toBe('Félidő');
    expect(m.get('2050582')?.state).toBe('pre');
    expect(uefaKey('uefa:2050575')).toBe('2050575');
  });

  it('Worker-továbbító: csak az engedett forrás, rendezett és ellenőrzött azonosítók', () => {
    const u = (q: string) => liveUpstream(new URL(`https://x.dev/api/live?${q}`));
    expect(u('src=ehf')).toBe('https://www.eurohandball.com/umbraco/api/livescoreapi/GetLiveScoreMatches/1069');
    expect(u('src=uefa&ids=2050580,2050575,2050580')).toBe('https://match.uefa.com/v5/livescore?matchId=2050575,2050580');
    expect(u('src=uefa&ids=abc')).toBeNull();
    expect(u('src=uefa&ids=')).toBeNull();
    expect(u('src=https://evil.example')).toBeNull();
  });

  // hunbasket.hu meccsoldal fejléce (2026-12-18, élő: Vasas–Pécs 18–21; vége: Kaposvár–Fót 87–81, negyedekkel).
  it('kosár NB I (hunbasket): élő állás, a negyedekkel vége', () => {
    const live = `<div class="main-info-mid-box"><p class="main-info-res">\n            18          -\n            21        </p></div><p class="main-info-quarters">\n        &nbsp;\n            </p>`;
    const done = `<p class="main-info-res">\n            87          -\n            81        </p>\n <p class="main-info-quarters">\n                    (32-21,21-28,16-17,18-15)            </p>`;
    expect(hunbasketScore(live)).toEqual({ score: [18, 21], quarters: null });
    expect(hunbasketScore(done)).toEqual({ score: [87, 81], quarters: '32-21,21-28,16-17,18-15' });
    expect(hunbasketScore('<p>nincs</p>')).toEqual({ score: null, quarters: null });
    const start = '2026-12-18T18:30:00.000Z';
    expect(parseHunbasket(hunbasketScore(live), start, Date.parse('2026-12-18T19:05:00Z'))).toEqual({ state: 'in', score: ['18', '21'], label: 'Élő' });
    expect(parseHunbasket(hunbasketScore(done), start, Date.parse('2026-12-18T20:30:00Z'))).toEqual({ state: 'post', score: ['87', '81'], label: 'Vége' });
    expect(hunbasketPath({ id: 'mkosz:whun_135615', sourceUrl: 'https://hunbasket.hu/merkozes/x2627/whun/whun_135615' })).toBe('x2627/whun/whun_135615');
    expect(hunbasketPath({ id: 'mkosz:x', sourceUrl: 'https://evil.example/merkozes/x2627/whun/whun_1' })).toBeNull();
  });
});

// 4. kör: a Worker-kivonatok a 12-18-i valódi válaszok mezőivel (PDC-vb, WST Scottish Open élő, EA Euro Kupa, OB I).
describe('élő eredmények (4. kör: darts, snooker, vízilabda)', () => {
  it('kérés-ellenőrzés: csak engedett forrás és formájú azonosító', () => {
    const q = (s: string) => liveRequest(new URL(`https://x.dev/api/live?${s}`));
    expect(q('src=pdc&t=10873')?.urls[0]).toBe('https://tournaments.darts.web.gc.pdcservices.co.uk/v2/10873');
    expect(q('src=pdc&t=10873')?.urls[1]).toContain('/documents/tournaments/10873/matches?');
    expect(q('src=pdc&t=../x')).toBeNull();
    expect(q('src=wst&t=df07011a-74f7-490b-b5d0-0f682987c12c')?.key).toBe('wst/df07011a-74f7-490b-b5d0-0f682987c12c');
    expect(q('src=ea&t=EACLUB27')?.urls[0]).toContain('/api/wp/EACLUB27/get/schedule/');
    expect(q('src=ea&t=EVIL')).toBeNull();
    expect(q('src=wp&ids=317237,317236,317237')?.key).toBe('wp/317236,317237');
    expect(q(`src=wp&ids=${Array.from({ length: 13 }, (_, i) => 100000 + i).join(',')}`)).toBeNull();
  });

  it('PDC: Result vége szettállással, Live élő, Fixture kimarad', () => {
    const body = { data: { attributes: { stages: [{ fixtures: [
      { fixtureID: '518565', status: 'Result', participant1Score: 0, participant2Score: 3 },
      { fixtureID: '518569', status: 'Live', participant1Score: 2, participant2Score: 1 },
      { fixtureID: '518568', status: 'Fixture', participant1Score: 0, participant2Score: 0 },
    ] }] } } };
    expect(pdcLive(body)).toEqual({ '518565': { state: 'post', score: ['0', '3'], label: 'Vége' }, '518569': { state: 'in', score: ['2', '1'], label: 'Élő' } });
    expect(xKey('pdc:10873:m:518565')).toEqual({ q: 'src=pdc&t=10873', key: '518565' });
    expect(xKey('pdc:10873')).toBeNull();
  });

  it('WST: élő frame-állás és a zajló frame', () => {
    const got = wstLive({ data: { attributes: { matches: [
      { matchID: 'a1fc1b4a-494e-4d62-928e-e61f486f6dd9', status: 'Completed', homePlayerScore: 4, awayPlayerScore: 6 },
      { matchID: 'b2', status: 'Live', homePlayerScore: 3, awayPlayerScore: 3 },
      { matchID: 'c3', status: 'Scheduled', homePlayerScore: 0, awayPlayerScore: 0 },
    ] } } });
    expect(got['a1fc1b4a-494e-4d62-928e-e61f486f6dd9']).toEqual({ state: 'post', score: ['4', '6'], label: 'Vége' });
    expect(got.b2).toEqual({ state: 'in', score: ['3', '3'], label: '7. frame' });
    expect(got.c3).toBeUndefined();
    expect(xKey('wst:df07011a-74f7-490b-b5d0-0f682987c12c:m:a1fc1b4a-494e-4d62-928e-e61f486f6dd9')?.q).toBe('src=wst&t=df07011a-74f7-490b-b5d0-0f682987c12c');
  });

  it('European Aquatics: beragadt RUNNING + hivatalos = vége; élő; nem kezdődött kimarad', () => {
    const base = { OraCatCode: 'ASM', OraGaraCode: '2', OraTurCode: 'A01' };
    const got = eaLive({ Schedule: [
      { ...base, OraTeamCodeA: 'HON', OraTeamCodeB: 'BUD', OraResA: 12, OraResB: 11, OraStatus: 2, OraScheduleStatus: 'FINISHED', OraOfficial: 1 },
      { ...base, OraTeamCodeA: 'ZAD', OraTeamCodeB: 'VAS', OraResA: 18, OraResB: 23, OraStatus: 1, OraScheduleStatus: 'RUNNING', OraOfficial: 1 },
      { ...base, OraTeamCodeA: 'KOT', OraTeamCodeB: 'SBC', OraResA: 5, OraResB: 4, OraStatus: 1, OraScheduleStatus: 'RUNNING', OraOfficial: 0 },
      { ...base, OraTeamCodeA: 'SAV', OraTeamCodeB: 'SPA', OraResA: null, OraResB: null, OraStatus: 0, OraScheduleStatus: 'SCHEDULED', OraOfficial: 0 },
    ] });
    expect(got['ASM:2:A01:HON-BUD']).toEqual({ state: 'post', score: ['12', '11'], label: 'Vége' });
    expect(got['ASM:2:A01:ZAD-VAS']?.state).toBe('post');
    expect(got['ASM:2:A01:KOT-SBC']).toEqual({ state: 'in', score: ['5', '4'], label: 'Élő' });
    expect(got['ASM:2:A01:SAV-SPA']).toBeUndefined();
    expect(xKey('ea:EACLUB27:ASM:2:A01:KOT-SBC')).toEqual({ q: 'src=ea&t=EACLUB27', key: 'ASM:2:A01:KOT-SBC' });
  });

  it('magyar vízilabda: completed vége, halasztott, kiírt kimarad', () => {
    const got = wpLive([
      { id: 317237, status: 'completed', home_team_score: 18, away_team_score: 17 },
      { id: 317238, status: 'in_progress', home_team_score: 3, away_team_score: 2 },
      { id: 317239, status: 'scheduled', home_team_score: null, away_team_score: null },
      { id: 317240, status: 'scheduled', is_postponed: true },
    ]);
    expect(got['317237']).toEqual({ state: 'post', score: ['18', '17'], label: 'Vége' });
    expect(got['317238']?.state).toBe('in');
    expect(got['317239']).toBeUndefined();
    expect(got['317240']?.off).toBe('postponed');
    expect(xKey('mvlsz:317237')).toEqual({ q: 'wp', key: '317237' });
  });
});

describe('élő eredmények (World Aquatics vízilabda)', () => {
  // 12-18-i /fina/results/live kivonat (női vk Division 1, Coimbra): GRE–HUN 11–15, a még le nem játszott C csoport „OFFICIAL 0–0”.
  const heat = (n: number, st: string, at: string, h: string | number | null, a: string | number | null) => ({ PhaseType: '1', Name: `Group D Match ${n}`, UtcDateTime: at, ResultStatus: st, Results: [{ FinalScoreHome: h, FinalScoreAway: a }] });
  const body = {
    content: [
      { id: 5193, schedule: [] },
      {
        id: 5763,
        schedule: [
          { events: { Heats: [{ PhaseType: '2', Name: 'Group D Standings', ResultStatus: 'LIVE' }, heat(13, 'OFFICIAL', '2026-12-18T14:30:00', '11', 15), heat(15, 'OFFICIAL', '2026-12-18T18:00:00', '0', 0), heat(17, 'LIVE', '2026-12-19T12:00:00', '4', '5'), heat(19, 'OFFICIAL', '2026-12-19T15:30:00', '0', 0)] } },
          { events: null },
        ],
      },
    ],
  };
  it('vége, élő, és a hamis 0–0 / jövőbeli „vége” kimarad', () => {
    const got = waLive(body, '5763', Date.parse('2026-12-19T12:30:00Z'));
    expect(got['13']).toEqual({ state: 'post', score: ['11', '15'], label: 'Vége' });
    expect(got['15']).toBeUndefined();
    expect(got['17']).toEqual({ state: 'in', score: ['4', '5'], label: 'Élő' });
    expect(got['19']).toBeUndefined();
    expect(waLive(body, '9999', Date.now())).toEqual({});
    expect(xKey('worldaquatics:5763:wp:m:13')).toEqual({ q: 'src=wa&t=5763', key: '13' });
    expect(liveRequest(new URL('https://x.dev/api/live?src=wa&t=5763'))?.urls).toEqual(['https://api.worldaquatics.com/fina/results/live']);
  });
});

describe('élő eredmények (PDC Firestore)', () => {
  // 12-19 14:38 UTC élő: Ratajski–Long folyik (O), 1–0 szett, 0–0 leg; a lezajlottak C-vel.
  const doc = (id: string, st: string, sets: [number, number] | null, legs: [number, number] | null) => ({
    name: `projects/professional-darts-corporation/databases/(default)/documents/tournaments/10873/matches/${id}`,
    fields: {
      status: { stringValue: st },
      ...(sets ? { setScore: { mapValue: { fields: { home: { integerValue: String(sets[0]) }, away: { integerValue: String(sets[1]) } } } } } : {}),
      ...(legs ? { legScore: { mapValue: { fields: { home: { integerValue: String(legs[0]) }, away: { integerValue: String(legs[1]) } } } } } : {}),
    },
  });
  it('folyó meccs szett + leg, vége szettel; szett nélküli (leges) torna leggel', () => {
    const got = pdcFsLive({ documents: [doc('518542', 'O', [1, 0], [0, 0]), doc('518512', 'C', [3, 0], [0, 0]), doc('9001', 'C', [0, 0], [8, 6]), doc('9002', 'O', null, [3, 2])] });
    expect(got['518542']).toEqual({ state: 'in', score: ['1', '0'], label: '0–0 leg' });
    expect(got['518512']).toEqual({ state: 'post', score: ['3', '0'], label: 'Vége' });
    expect(got['9001']).toEqual({ state: 'post', score: ['8', '6'], label: 'Vége' });
    expect(got['9002']).toEqual({ state: 'in', score: ['3', '2'], label: 'Élő' });
  });
});
