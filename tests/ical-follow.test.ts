import { describe, expect, it } from 'vitest';
import { buildIcs, filterEvents } from '../shared/ical';
import { timedEvent } from '../shared/adapters/common';
import { cleanFollow, makeVisible, type FollowState } from '../shared/follow';
import { followedSeries, followedSports } from '../src/lib/follow';
import { calBody } from '../src/lib/calfeed';
import type { SportEvent } from '../shared/types';

/**
 * 12-19 Laachi: „az iCal csak azokat mutassa a naptárban, amiket valójában követünk”.
 * Ok: a régi naptárcím csak sportág- és sorozatlistát vitt (followedSeries), így egy sorozat minden eseménye bejött,
 * akkor is, ha a Követésben csak egy sora (pl. kézi Eb az EHF-ből) volt bekapcsolva.
 */
const now = new Date('2026-12-19T12:00:00Z');
let n = 0;
const ev = (sport: SportEvent['sport'], series: string, name: string): SportEvent =>
  timedEvent({ source: 'ehf', fetchedAt: now.toISOString(), id: `t:${n++}`, sport, series, name, start: '2026-12-20T17:00:00Z', end: null }, now);

const events = [
  ev('handball', 'ehf', 'Női kézilabda Európa-bajnokság, döntő: Norvégia – Dánia'),
  ev('handball', 'ehf', 'EHF Bajnokok Ligája: Veszprém – Kiel'),
  ev('handball', 'ehf', 'EHF Európa-liga: FTC – Kristianstad'),
  ev('handball', 'hb-champs', 'Olimpia, kézilabda: Magyarország – Svédország'),
  ev('handball', 'hun-hb-men', 'Pick Szeged – Tatabánya'),
  ev('handball', 'handball-tv', 'Kézilabda: női német bajnokság'),
  ev('soccer', 'hun-nb1', 'Ferencváros – Újpest'),
];

const oldFeed = (f: FollowState) => filterEvents(events, { sports: followedSports(f), series: followedSeries(f) });
const newFeed = (f: FollowState) => filterEvents(events, { visible: makeVisible(cleanFollow(JSON.parse(JSON.stringify(f)))) });
const app = (f: FollowState) => events.filter(makeVisible(f));

describe('iCal = Követés', () => {
  const onlyEuro: FollowState = { items: ['handball'], leagues: { handball: ['Európa-bajnokság'] }, tvOff: ['handball'] };

  it('a régi cím a nem követett EHF-meccseket is hozta (a hiba előidézése)', () => {
    expect(oldFeed(onlyEuro).length).toBeGreaterThan(app(onlyEuro).length);
  });

  it('az új naptár pontosan az app eseményeit adja, több követésnél is', () => {
    const states: FollowState[] = [
      onlyEuro,
      { items: ['handball'], leagues: { handball: ['EHF Bajnokok Ligája', 'Olimpia'] } },
      { items: ['handball'], leagues: { handball: [] } },
      { items: ['handball', 'soccer'], leagues: {}, tvOff: ['handball'] },
      { items: [], leagues: {} },
      { items: null, leagues: {} },
    ];
    for (const f of states) expect(newFeed(f).map((e) => e.name), JSON.stringify(f)).toEqual(app(f).map((e) => e.name));
    expect(newFeed(onlyEuro).map((e) => e.name)).toEqual(['Női kézilabda Európa-bajnokság, döntő: Norvégia – Dánia']);
  });

  it('a kliens által küldött követés (tvOff-fal együtt) a szerveren ugyanazt szűri', () => {
    const sent = JSON.parse(calBody('A'.repeat(24), onlyEuro)) as { follow: unknown };
    expect(cleanFollow(sent.follow)).toEqual(onlyEuro);
    expect(filterEvents(events, { visible: makeVisible(cleanFollow(sent.follow)) })).toHaveLength(1);
  });

  it('a naptár neve tokenes címnél is „SportiCal”', () => {
    expect(buildIcs(events, [], { visible: makeVisible(onlyEuro) }, now)).toContain('X-WR-CALNAME:SportiCal\r\n');
  });

  it('ismeretlen tétel és hibás adat kiesik', () => {
    expect(cleanFollow({ items: ['handball', 'nincs-ilyen', 3], leagues: { x: ['a'], handball: ['Olimpia', 5] }, tvOff: 'x' })).toEqual({ items: ['handball'], leagues: { handball: ['Olimpia'] } });
  });
});

describe('Kerékpár: szakágra köthető TV-adás a szakág sorával jár', () => {
  // 12-19 Laachi: „ciklokrossz esemény van a naptárban, amikor nem követem” – a Ciklokrossz sor ki volt kapcsolva,
  // de az UCI-n kívüli ciklokrossz-adások (X2O, Superprestige) és a „Terepkerékpár világkupa” az Egyéb TV-sorral jöttek.
  const laachi: FollowState = { items: ['cycling'], leagues: { cycling: ['Olimpia', 'Világbajnokság', 'Országúti', 'Pálya'] } };
  const tv = (name: string) => ev('cycling', 'cycling-tv', name);
  const cx = [tv('Ciklokrossz: X2O Hofstade nők'), tv('Ciklokrossz: Superprestige Diegem férfiak'), tv('Terepkerékpár világkupa-sorozat – Férfi verseny - Glasgow')];
  const other = tv('Kerékpár: Tour Down Under, 1. szakasz');

  it('kikapcsolt Ciklokrossz sor mellett nem látszik (app és naptár)', () => {
    for (const e of cx) expect(makeVisible(laachi)(e), e.name).toBe(false);
    expect(filterEvents(cx, { visible: makeVisible(laachi) })).toHaveLength(0);
  });
  it('bekapcsolt Ciklokrossz sorral látszik, az Egyéb TV-sor kikapcsolva is', () => {
    const on: FollowState = { items: ['cycling'], leagues: { cycling: ['Ciklokrossz'] }, tvOff: ['cycling'] };
    for (const e of cx) expect(makeVisible(on)(e), e.name).toBe(true);
    expect(makeVisible(on)(other)).toBe(false);
  });
  it('a Terepkerékpár a Hegyikerékpár sorral is jön (nyáron MTB)', () => {
    expect(makeVisible({ items: ['cycling'], leagues: { cycling: ['Hegyikerékpár'] }, tvOff: ['cycling'] })(cx[2]!)).toBe(true);
  });
  it('a szakágra nem köthető adás továbbra is az Egyéb TV-sorral', () => {
    expect(makeVisible(laachi)(other)).toBe(true);
    expect(makeVisible({ ...laachi, tvOff: ['cycling'] })(other)).toBe(false);
  });
  it('vb-adás a Világbajnokság sorral (előbb a torna sora)', () => {
    expect(makeVisible(laachi)(tv('Ciklokrossz-világbajnokság: férfi elit'))).toBe(true);
  });
});
