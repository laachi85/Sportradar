import { describe, expect, it } from 'vitest';
import { BY_ID, makeVisible, rowOf, upgradeLabels } from '../shared/follow';
import { ehfCompetitionHu } from '../shared/adapters/handball-basket-hun';
import type { SportEvent } from '../shared/types';

const ev = (sport: string, series: string, name: string): SportEvent => ({ id: name, sport, series, name } as unknown as SportEvent);
const label = (id: string, e: SportEvent) => BY_ID.get(id)!.lg[rowOf(BY_ID.get(id)!, e)]!.label;

describe('12-19: egy forrás ligái külön sorban', () => {
  it('krikett ligánként', () => {
    expect(label('cricket', ev('cricket', 'cricket-league', 'Big Bash League · 1. meccs: A – B'))).toBe('Big Bash League');
    expect(label('cricket', ev('cricket', 'cricket-league', 'Indian Premier League · 1. meccs: A – B'))).toBe('Indian Premier League (IPL)');
    expect(label('cricket', ev('cricket', 'cricket-league', "The Hundred Men's Competition · 1. meccs: A – B"))).toBe('The Hundred');
    expect(label('cricket', ev('cricket', 'cricket-league', 'SA20 · 1. meccs: A – B'))).toBe('SA20');
    expect(label('cricket', ev('cricket', 'cricket-league', 'Pakistan Super League · 1. meccs: A – B'))).toBe('Pakistan Super League');
  });
  it('EHF, CEV és vízilabda-kupák', () => {
    expect(label('handball', ev('handball', 'ehf', 'Női EHF Bajnokok Ligája: A – B'))).toBe('EHF Bajnokok Ligája');
    expect(label('handball', ev('handball', 'ehf', 'Női EHF Európa-liga: A – B'))).toBe('EHF Európa-liga');
    expect(label('handball', ev('handball', 'ehf', `${ehfCompetitionHu('EHF EC - W')}: A – B`))).toBe('EHF Európa-kupa');
    expect(label('handball', ev('handball', 'ehf', 'Női kézilabda Eb · Középdöntő: A – B'))).toBe('Európa-bajnokság');
    expect(label('volleyball', ev('volleyball', 'cev-cups', 'Női CEV Kupa · 1/16-os döntő: A – B'))).toBe('CEV Kupa');
    expect(label('volleyball', ev('volleyball', 'cev-cups', 'Challenge Kupa · 1/16-os döntő: A – B'))).toBe('Challenge Kupa');
    expect(label('waterpolo', ev('waterpolo', 'ea-wp-cups', 'Női vízilabda Euro Kupa · Csoportkör: A – B'))).toBe('Euro Kupa');
    expect(label('waterpolo', ev('waterpolo', 'ea-wp-cups', 'Férfi vízilabda Conference Kupa · Selejtező: A – B'))).toBe('Conference Kupa');
    expect(label('waterpolo', ev('waterpolo', 'ea-wp-cups', 'Férfi vízilabda Challenger Kupa: A – B'))).toBe('Challenger Kupa');
  });
  it('a régi összevont sor minden új sort bekapcsol, és csak a választott liga látszik', () => {
    const f = upgradeLabels({ items: ['cricket'], leagues: { cricket: ['Ligák (IPL, Big Bash, The Hundred…)'] } } as never);
    expect(f.leagues.cricket).toEqual(['Indian Premier League (IPL)', 'Big Bash League', 'The Hundred', 'SA20', 'Pakistan Super League']);
    const vis = makeVisible({ items: ['cricket'], leagues: { cricket: ['Big Bash League'] } } as never);
    expect(vis(ev('cricket', 'cricket-league', 'Big Bash League · 1. meccs: A – B'))).toBe(true);
    expect(vis(ev('cricket', 'cricket-league', 'SA20 · 1. meccs: A – B'))).toBe(false);
  });
});
