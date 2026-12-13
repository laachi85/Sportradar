import { describe, expect, it } from 'vitest';
import { huNationName } from '../src/lib/flags';
import { huNations } from '../src/lib/merge';
import type { SportEvent } from '../shared/types';

const ev = (o: Partial<SportEvent>): SportEvent =>
  ({ id: 'x', sport: 'soccer', series: 'euro', name: '', start: '2027-06-11T14:00:00Z', end: null, allDay: false, startDate: '2027-06-11', endDate: '2027-06-11', venue: null, country: null, participants: [], status: 'upcoming', featured: false, source: 'uefa', sourceUrl: null, fetchedAt: '', dedupeKey: 'x', ...o }) as SportEvent;

// 12-13 Laachi: „Igen a fordítás meg kell majd csinálni” (válogatottak neve magyarul)
describe('Válogatottak neve magyarul', () => {
  it('angol országnév → magyar, a sportsajtó alakjával', () => {
    expect(['Hungary', 'Kazakhstan', 'Türkiye', 'Bosnia and Herzegovina', 'Northern Ireland', 'Republic of Ireland', 'Faroe Islands', 'USA', 'England'].map(huNationName)).toEqual([
      'Magyarország', 'Kazahsztán', 'Törökország', 'Bosznia-Hercegovina', 'Észak-Írország', 'Írország', 'Feröer', 'USA', 'Anglia',
    ]);
  });
  it('kód, klub és helykitöltő marad', () => {
    expect(['HUN', 'Chelsea', 'Ferencváros', 'NED–POR vesztese', 'Real Madrid'].map(huNationName)).toEqual([null, null, null, null, null]);
  });
  it('meccs: a cím és a két fél is magyar, a zászló megmarad', () => {
    const [e] = huNations([ev({ name: 'Kazakhstan – Hungary', participants: [{ name: 'Kazakhstan', country: 'KAZ' }, { name: 'Hungary', country: 'HUN' }] })]);
    expect(e!.name).toBe('Kazahsztán – Magyarország');
    expect(e!.participants).toEqual([{ name: 'Kazahsztán', country: 'KAZ' }, { name: 'Magyarország', country: 'HUN' }]);
  });
  it('előtagos cím (EHF) és ESPN-logó: csak a nevek cserélődnek', () => {
    const [e] = huNations([ev({ sport: 'handball', name: 'Női kézilabda Eb: Hungary – Romania', participants: [{ name: 'Hungary', logo: 'https://a.espncdn.com/h.png' }, { name: 'Romania' }] })]);
    expect(e!.name).toBe('Női kézilabda Eb: Magyarország – Románia');
    expect(e!.participants[0]).toEqual({ name: 'Magyarország', logo: 'https://a.espncdn.com/h.png', country: 'hu' });
  });
  it('klubmeccs és egyéni sportág érintetlen (ugyanaz az objektum)', () => {
    const club = ev({ name: 'Bayern – Barcelona', participants: [{ name: 'Bayern' }, { name: 'Barcelona' }] });
    const tennis = ev({ sport: 'tennis', name: 'Georgia – Jordan', participants: [{ name: 'Georgia' }, { name: 'Jordan' }] });
    const out = huNations([club, tennis]);
    expect(out[0]).toBe(club);
    expect(out[1]).toBe(tennis);
  });
});
