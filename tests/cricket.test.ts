import { describe, expect, it } from 'vitest';
import { cricketRank, cricketStage, espnCricket } from '../shared/adapters/cricket';
import { titleParts } from '../src/lib/title';
import { fixtureCtx } from './helpers';

// Fixture: valódi site.api.espn.com válaszok (2026-12-13), a scorepanel a ligák nevére szűkítve.
describe('Krikett (ESPN)', () => {
  it('csak a fontos sorozatok', () => {
    expect(cricketRank('New Zealand tour of Australia 2026/27')).toBe(2);
    expect(cricketRank('Sri Lanka tour of India 2026/27')).toBe(2);
    expect(cricketRank('England Lions tour of South Africa 2026/27')).toBe(0);
    expect(cricketRank('Pakistan Women tour of West Indies 2026/27')).toBe(0);
    expect(cricketRank('Cambodia tour of Indonesia 2026/27')).toBe(0);
    expect(cricketRank('England Under-19s tour of Pakistan 2026/27')).toBe(0);
    expect(cricketRank('ICC Cricket World Cup Qualifier Play-off')).toBe(0);
    expect(cricketRank('ICC Men\'s T20 World Cup 2028')).toBe(3);
    expect(cricketRank('Indian Premier League 2027')).toBe(1);
    expect(cricketRank('Indian Street Premier League')).toBe(0);
  });
  it('forduló magyarul', () => {
    expect(cricketStage('1st Test')).toBe('1. tesztmeccs');
    expect(cricketStage('2nd ODI')).toBe('2. egynapos meccs');
    expect(cricketStage('3rd T20I')).toBe('3. T20 meccs');
    expect(cricketStage('Final')).toBe('Döntő');
  });
  it('scorepanel + 3 sorozat × 1 hónap = 4 lekérés; tesztmeccs többnapos', async () => {
    const ctx = fixtureCtx('2026-12-13T08:00:00Z', [
      [/scorepanel$/, 'cricket_scorepanel.json'],
      [/\/24286\/scoreboard\?dates=202612$/, 'cricket_24286.json'],
      [/\/24270\/scoreboard\?dates=202612$/, 'cricket_24270.json'],
      [/\/24484\/scoreboard\?dates=202612$/, 'cricket_empty.json'],
    ]);
    const ev = await espnCricket.run(ctx);
    expect(ctx.calls).toHaveLength(4);
    expect(ev).toHaveLength(9);
    const test1 = ev.find((e) => e.name.startsWith('1. tesztmeccs'))!;
    expect(test1).toMatchObject({ sport: 'cricket', series: 'cricket-intl', name: '1. tesztmeccs: Ausztrália – Új-Zéland', startDate: '2026-12-09', endDate: '2026-12-14', status: 'live', country: 'Australia' });
    expect(test1.participants[0]!.logo).toMatch(/^https:\/\/a\.espncdn\.com\//);
    const odi = ev.find((e) => e.name.startsWith('1. egynapos'))!;
    expect(odi).toMatchObject({ name: '1. egynapos meccs: India – Srí Lanka', end: null, venue: 'Dr. Y.S. Rajasekhara Reddy ACA-VDCA Cricket Stadium, Visakhapatnam' });
    const t = titleParts(odi);
    expect(t.title).toBe('India – Srí Lanka');
    expect(t.sub).toBe('1. egynapos meccs');
  });
});
