import type { SportEvent } from '../types';
import { type Adapter, type FetchContext, SourceFormatError, dayEvent } from './common';

/**
 * Formula E: a fiaformulae.com/en/calendar oldal beágyazott schema.org SportsEvent listája
 * („R01 Mexico City E-Prix”, kezdő és záró nap, ország ISO-kóddal). Élő próba 2026-12-12: 21 futam 2027-re.
 */
export interface FeRace {
  round: number;
  name: string;
  start: string;
  end: string;
  city: string | null;
  country: string | null;
}

export function parseFormulaE(html: string): FeRace[] {
  const seen = new Map<number, FeRace>();
  for (const c of html.replace(/\\"/g, '"').split('{"@type":"SportsEvent"').slice(1)) {
    const n = c.match(/^,"name":"R(\d+) ([^"]+)"/);
    const start = c.match(/"startDate":"(\d{4}-\d{2}-\d{2})"/)?.[1];
    const end = c.match(/"endDate":"(\d{4}-\d{2}-\d{2})"/)?.[1];
    if (!n || !start || seen.has(Number(n[1]))) continue;
    seen.set(Number(n[1]), {
      round: Number(n[1]),
      name: n[2]!.trim(),
      start,
      end: end && end >= start ? end : start,
      city: c.match(/"addressLocality":"([^"]*)"/)?.[1] || null,
      country: c.match(/"addressCountry":"([^"]*)"/)?.[1] || null,
    });
  }
  return [...seen.values()].sort((a, b) => a.round - b.round);
}

export const formulaE: Adapter = {
  source: 'formulae',
  label: 'Formula E',
  async run(ctx: FetchContext): Promise<SportEvent[]> {
    const fetchedAt = ctx.now.toISOString();
    const races = parseFormulaE(await ctx.fetchText('https://www.fiaformulae.com/en/calendar'));
    if (!races.length) throw new SourceFormatError('formulae', 'nincs futamlista');
    const from = new Date(ctx.now.getTime() - 14 * 86400_000).toISOString().slice(0, 10);
    return races
      .filter((r) => r.end >= from)
      .map((r) =>
        dayEvent(
          {
            id: `formulae:${r.start.slice(0, 4)}-r${r.round}`,
            sport: 'motorsport',
            series: 'formulae',
            name: `Formula E: ${r.name} (${r.round}. forduló)`,
            startDate: r.start,
            endDate: r.end,
            venue: r.city,
            country: r.country,
            featured: false,
            source: 'formulae',
            sourceUrl: 'https://www.fiaformulae.com/en/calendar',
            fetchedAt,
          },
          ctx.now,
        ),
      );
  },
};
