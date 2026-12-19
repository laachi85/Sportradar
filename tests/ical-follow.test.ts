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
