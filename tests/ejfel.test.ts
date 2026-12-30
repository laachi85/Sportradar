import { describe, expect, it } from 'vitest';
import type { LiveInfo, SportEvent } from '../shared/types';
import { budapestDate } from '../shared/time';
import { wants } from '../src/lib/live';
import { pickToday } from '../src/lib/today';
import { currentPair, liveState, onDay, shownAs } from '../src/lib/ui';
import { buildView } from '../src/lib/view';

/** 12-31 Laachi: ami éjfél után is tart, azt ne zárjuk le. Az adatok a 2026-12-30-i darts-vb estjéé. */
const ev = (o: Partial<SportEvent> & { id: string; start: string }): SportEvent => ({
  sport: 'darts', series: 'pdc', name: o.id, end: null, allDay: false, startDate: budapestDate(o.start), endDate: budapestDate(o.start), venue: null, country: null,
  participants: [], status: 'upcoming', featured: false, source: 'pdc', sourceUrl: null, fetchedAt: '', dedupeKey: o.id, ...o,
}) as SportEvent;
const live = (state: LiveInfo['state'], label = ''): LiveInfo => ({ state, score: state === 'pre' ? null : ['2', '1'], label });
const comp = ev({ id: 'pdc:10873', name: 'Darts-világbajnokság', start: '2026-12-10T23:00:00.000Z', allDay: true, startDate: '2026-12-11', endDate: '2027-01-03' });
const tv = ev({ id: 'porthu:drjy9c', name: 'Darts: PDC Világbajnokság – 17. nap', source: 'porthu', start: '2026-12-30T19:00:00.000Z', end: '2026-12-30T23:00:00.000Z', status: 'finished' });
const two = [{ name: 'Ryan Joyce' }, { name: 'Dave Chisnall' }];
const m = (n: number, start: string, l?: LiveInfo) => ev({ id: `pdc:10873:m:${n}`, name: 'Darts-világbajnokság · legjobb 16: A – B', start, participants: two, ...(l ? { live: l } : {}) });
const at = (iso: string, events: SportEvent[]) => {
  const now = new Date(iso);
  const today = budapestDate(now);
  const v = buildView({ events, broadcasts: [], teams: [] }, () => true, new Set(), now);
  const card = v.events.find((e) => e.id === tv.id) as SportEvent;
  return { v, card, now, today, st: card && liveState(card, now.getTime(), today), p: pickToday(v.events, now.getTime(), today, v.covered) };
};

describe('éjfél után is tartó esemény', () => {
  const first = m(1, '2026-12-30T19:20:00.000Z', live('post', 'Vége'));

  it('az adás kártyája élő marad a műsor szerinti vége után, amíg a meccse tart, a Naptár mai napján is', () => {
    const r = at('2026-12-30T23:20:00.000Z', [comp, tv, first, m(2, '2026-12-30T21:57:00.000Z', live('in', '4. szett'))]);
    expect(r.today).toBe('2026-12-31');
    expect(r.st).toBe('live');
    expect(r.p.heroes.map((e) => e.id)).toContain(tv.id);
    expect(r.p.rest.map((e) => e.id)).toContain(tv.id);
    expect(onDay(r.card, r.today, r.now.getTime(), r.today)).toBe(true);
    expect(shownAs(r.card, { matches: r.v.matches, now: r.now, today: r.today }).live?.label).toBe('4. szett');
  });

  it('a meccs végével az adás is lezárul', () => {
    const r = at('2026-12-30T23:20:00.000Z', [comp, tv, first, m(2, '2026-12-30T21:57:00.000Z', live('post', 'Vége'))]);
    expect(r.st).toBe('finished');
    expect(r.p.rest.map((e) => e.id)).not.toContain(tv.id);
  });

  it('élő forrás nélkül a műsoridő dönt', () => {
    expect(at('2026-12-30T23:20:00.000Z', [comp, tv, m(2, '2026-12-30T21:57:00.000Z')]).st).toBe('finished');
  });

  it('a csúszó, még el nem kezdődött utolsó meccs is nyitva tartja, akkor is, ha az új kezdése az adás vége utáni', () => {
    for (const s of ['2026-12-30T21:57:00.000Z', '2026-12-30T23:15:00.000Z']) expect(at('2026-12-30T23:10:00.000Z', [comp, tv, first, m(2, s, live('pre'))]).st).toBe('live');
  });

  it('ha már megy a verseny következő adása, a régi nem nyílik ki újra', () => {
    const next = { ...tv, id: 'porthu:kov', start: '2026-12-30T23:00:00.000Z', end: '2026-12-31T02:00:00.000Z' };
    const r = at('2026-12-30T23:20:00.000Z', [comp, tv, next, m(2, '2026-12-30T21:57:00.000Z', live('in'))]);
    expect(r.st).toBe('finished');
  });

  it('a túlnyúló élő meccs marad a kártyán, nem a kiírt, de el nem kezdődött következő', () => {
    const now = Date.parse('2026-12-30T22:10:00.000Z');
    const c = currentPair([m(1, '2026-12-30T20:54:00.000Z', live('in')), m(2, '2026-12-30T21:57:00.000Z', live('pre'))], now, '2026-12-30');
    expect(c?.m.id).toBe('pdc:10873:m:1');
  });

  it('az utolsó napon éjfél után is játszott torna kártyája megmarad', () => {
    const last = { ...comp, endDate: '2026-12-30' };
    const r = at('2026-12-30T23:20:00.000Z', [last, m(2, '2026-12-30T21:57:00.000Z', live('in'))]);
    expect(r.p.multi.map((e) => e.id)).toEqual([comp.id]);
    expect(at('2026-12-30T23:20:00.000Z', [last, m(2, '2026-12-30T21:57:00.000Z', live('post'))]).p.multi).toEqual([]);
  });

  it('a Naptár mai napja: a zajló tegnapi meccs igen, a lezajlott nem, más nap nem', () => {
    const nhl = ev({ id: 'espn:hockey/nhl:401893030', sport: 'hockey', series: 'nhl', start: '2026-12-30T21:00:00.000Z', participants: two });
    const now = Date.parse('2026-12-30T23:20:00.000Z');
    expect(onDay(nhl, '2026-12-31', now, '2026-12-31')).toBe(true);
    expect(onDay(nhl, '2026-12-30', now, '2026-12-31')).toBe(true);
    expect(onDay(nhl, '2027-01-01', now, '2026-12-31')).toBe(false);
    expect(onDay({ ...nhl, live: live('post') }, '2026-12-31', now, '2026-12-31')).toBe(false);
  });

  it('éjfél után frissen megnyitott app is lekéri a tegnap kezdődött hosszabbítás állását', () => {
    const nhl = ev({ id: 'espn:hockey/nhl:401893030', sport: 'hockey', series: 'nhl', start: '2026-12-30T21:00:00.000Z', participants: two });
    expect(wants(nhl, undefined, Date.parse('2026-12-31T00:40:00.000Z'))).toBe(true);
    expect(wants(nhl, live('post'), Date.parse('2026-12-31T00:40:00.000Z'))).toBe(false);
    expect(wants(nhl, undefined, Date.parse('2026-12-31T10:00:00.000Z'))).toBe(false);
  });
});
