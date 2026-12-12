import { describe, expect, it } from 'vitest';
import { buildIcs, fold } from '../shared/ical';
import { dayEvent, timedEvent } from '../shared/adapters/common';
import type { Broadcast } from '../shared/types';

const now = new Date('2026-12-12T18:00:00Z');
const base = { source: 'mlsz' as const, fetchedAt: now.toISOString() };
const derby = timedEvent({ ...base, id: 'mlsz:18:ujpest-ftc', sport: 'soccer', series: 'hun-nb1', name: 'Újpest FC – Ferencvárosi TC', start: '2026-12-19T17:30:00Z', end: null, venue: 'Szusza Ferenc Stadion, Budapest' }, now);
const euro = dayEvent({ ...base, source: 'ehf', id: 'ehf:x', sport: 'handball', series: 'ehf', name: 'Női kézilabda Eb', startDate: '2026-12-03', endDate: '2026-12-20' }, now);
const cancelled = { ...timedEvent({ ...base, id: 'mlsz:c', sport: 'soccer', series: 'hun-nb1', name: 'Paks – ZTE', start: '2026-12-20T13:00:00Z', end: null }, now), status: 'cancelled' as const };
const tv: Broadcast = { eventId: derby.id, channel: 'M4 Sport', kind: 'tv', start: '2026-12-19T17:15:00Z', end: null, live: true, link: null, programTitle: 'OTP Bank Liga', source: 'porthu', checkedAt: now.toISOString() };

describe('iCal feed', () => {
  const ics = buildIcs([derby, euro, cancelled], [tv], { sports: ['soccer', 'handball'] }, now, 'example.test');
  it('érvényes váz, CRLF sorvég', () => {
    expect(ics.startsWith('BEGIN:VCALENDAR\r\nVERSION:2.0\r\n')).toBe(true);
    expect(ics.endsWith('END:VCALENDAR\r\n')).toBe(true);
    expect(ics.match(/BEGIN:VEVENT/g)).toHaveLength(3);
  });
  it('időpontos esemény UTC-ben, becsült végével, TV-vel és helyszínnel (vessző escape)', () => {
    expect(ics).toContain('DTSTART:20261219T173000Z');
    expect(ics).toContain('DTEND:20261219T192500Z');
    expect(ics).toContain('LOCATION:Szusza Ferenc Stadion\\, Budapest');
    expect(ics).toContain('Közvetítés: M4 Sport 18:15');
  });
  it('egész napos: kizárólagos vég (+1 nap)', () => {
    expect(ics).toContain('DTSTART;VALUE=DATE:20261203');
    expect(ics).toContain('DTEND;VALUE=DATE:20261221');
  });
  it('elmaradt meccs jelölve', () => {
    expect(ics).toContain('SUMMARY:Elmarad: Paks – ZTE');
    expect(ics).toContain('STATUS:CANCELLED');
  });
  it('szűrés sportágra és sorozatra', () => {
    expect(buildIcs([derby, euro], [], { sports: ['handball'] }, now).match(/BEGIN:VEVENT/g)).toHaveLength(1);
    expect(buildIcs([derby, euro], [], { series: ['hun-nb1'] }, now)).toContain('Újpest');
  });
  it('hosszú sor tördelése, ékezetet nem vág ketté', () => {
    const long = `SUMMARY:${'Újpest – Ferencváros '.repeat(8)}`;
    const f = fold(long);
    for (const l of f.split('\r\n')) expect(new TextEncoder().encode(l).length).toBeLessThanOrEqual(75);
    expect(f.split('\r\n ').join('')).toBe(long);
  });
});
