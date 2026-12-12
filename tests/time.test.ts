import { describe, expect, it } from 'vitest';
import { budapestDate, budapestLocalToUtc, parseFisDateRange, addDays } from '../shared/time';

describe('Europe/Budapest időzóna', () => {
  it('télen UTC+1, nyáron UTC+2', () => {
    expect(budapestLocalToUtc('2027-01-15', '20:00')).toBe('2027-01-15T19:00:00.000Z');
    expect(budapestLocalToUtc('2027-07-15', '20:00')).toBe('2027-07-15T18:00:00.000Z');
  });

  it('a 2027.03.28-i nyári időszámítás-váltás hetében sem csúszik el egy órával', () => {
    expect(budapestLocalToUtc('2027-03-27', '12:00')).toBe('2027-03-27T11:00:00.000Z');
    expect(budapestLocalToUtc('2027-03-28', '12:00')).toBe('2027-03-28T10:00:00.000Z');
    expect(budapestLocalToUtc('2027-03-29', '12:00')).toBe('2027-03-29T10:00:00.000Z');
  });

  it('az októberi visszaállás után is jó', () => {
    expect(budapestLocalToUtc('2027-10-31', '12:00')).toBe('2027-10-31T11:00:00.000Z');
  });

  it('a budapesti nap éjfél körül helyes', () => {
    expect(budapestDate('2027-03-11T23:30:00Z')).toBe('2027-03-12');
    expect(budapestDate('2027-07-11T21:59:00Z')).toBe('2027-07-11');
    expect(budapestDate('2027-07-11T22:00:00Z')).toBe('2027-07-12');
  });

  it('napok léptetése hónap- és évhatáron', () => {
    expect(addDays('2026-12-30', 3)).toBe('2027-01-02');
    expect(addDays('2027-03-01', -1)).toBe('2027-02-28');
  });
});

describe('FIS dátumtartományok', () => {
  it.each([
    ['01-06 Dec 2026', '2026-12-01', '2026-12-06'],
    ['28 Nov-01 Dec 2026', '2026-11-28', '2026-12-01'],
    ['30 Dec 2026-01 Jan 2027', '2026-12-30', '2027-01-01'],
    ['14 Dec 2026', '2026-12-14', '2026-12-14'],
  ])('%s', (text, start, end) => {
    expect(parseFisDateRange(text)).toEqual({ start, end });
  });
  it('értelmezhetetlen szövegre null', () => {
    expect(parseFisDateRange('TBD')).toBeNull();
  });
});
