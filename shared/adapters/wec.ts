import type { SportEvent } from '../types';
import { type Adapter, type FetchContext, SourceFormatError, dayEvent, timedEvent } from './common';

/**
 * Hosszútávú-vb (FIA WEC): a fiawec.com/en/season/{év} oldal futamlistája (futamnap), és a közeli futamoknál
 * a futamoldal (hétvége napjai, a futam rajtja data-timestamp-ben). Élő próba 2026-12-12.
 */
const MON: Record<string, string> = { Jan: '01', Feb: '02', Mar: '03', Apr: '04', May: '05', Jun: '06', Jul: '07', Aug: '08', Sep: '09', Oct: '10', Nov: '11', Dec: '12' };
const FULL: Record<string, string> = Object.fromEntries(
  ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'].map((m, i) => [m, String(i + 1).padStart(2, '0')]),
);
const IOC3: Record<string, string> = { QAT: 'QAT', ITA: 'ITA', GBR: 'GBR', BEL: 'BEL', FRA: 'FRA', BRA: 'BRA', USA: 'USA', JPN: 'JPN', BHR: 'BRN', POR: 'POR', SAU: 'KSA' };

export interface WecRace {
  path: string;
  country: string;
  raceDay: string;
}

export function parseWecSeason(html: string, year: number): WecRace[] {
  const seen = new Map<string, WecRace>();
  const re = /href="(\/en\/race\/[a-z0-9-]+)"\s*>\s*<span class="flag:[A-Z]{2}[^"]*"><\/span>\s*<span[^>]*>([A-Z]{3})<\/span>[\s\S]{0,400}?<strong[^>]*>(\d{1,2})<\/strong>\s*<small[^>]*>([A-Za-z]{3})<\/small>/g;
  for (const m of html.matchAll(re)) {
    if (!MON[m[4]!] || seen.has(m[1]!)) continue;
    seen.set(m[1]!, { path: m[1]!, country: IOC3[m[2]!] ?? m[2]!, raceDay: `${year}-${MON[m[4]!]}-${m[3]!.padStart(2, '0')}` });
  }
  return [...seen.values()];
}

export interface WecRacePage {
  name: string;
  start: string | null;
  end: string | null;
  raceStart: string | null;
}

/** „From 25 to 27 March 2027”, „From 30 May to 1 June 2027”; a futam rajtja a „Race” sor data-timestamp-je. */
export function parseWecRace(html: string): WecRacePage {
  const name = (html.match(/<h1[^>]*>[\s\S]*?<span class="d-block fs-4[^"]*">([^<]+)<\/span>/)?.[1] ?? '').trim();
  const f = html.match(/From (\d{1,2})(?: ([A-Z][a-z]+))? to (\d{1,2}) ([A-Z][a-z]+) (\d{4})/);
  let start: string | null = null;
  let end: string | null = null;
  if (f && FULL[f[4]!]) {
    end = `${f[5]}-${FULL[f[4]!]}-${f[3]!.padStart(2, '0')}`;
    start = `${f[5]}-${FULL[f[2] ?? f[4]!] ?? FULL[f[4]!]}-${f[1]!.padStart(2, '0')}`;
  }
  const race = html.match(/>Race<\/div>\s*<div[^>]*>\s*<span[^>]*data-timestamp="(\d{9,11})"/);
  return { name, start, end, raceStart: race ? new Date(Number(race[1]) * 1000).toISOString() : null };
}

const titleOf = (path: string) =>
  path
    .replace(/^\/en\/race\//, '')
    .replace(/-\d{4}$/, '')
    .replace(/^(totalenergies|rolex|bapco-energies)-/, '')
    .split('-')
    .map((w) => (/^\d/.test(w) ? w : w.charAt(0).toUpperCase() + w.slice(1)))
    .join(' ')
    .replace(/ Of /g, ' of ')
    .replace(/(\d+) Hours/, '$1 Hours');

export const fiaWec: Adapter = {
  source: 'fiawec',
  label: 'Hosszútávú-vb (FIA WEC)',
  async run(ctx: FetchContext): Promise<SportEvent[]> {
    const fetchedAt = ctx.now.toISOString();
    const y = ctx.now.getUTCFullYear();
    const today = fetchedAt.slice(0, 10);
    const soon = new Date(ctx.now.getTime() + 45 * 86400_000).toISOString().slice(0, 10);
    const from = new Date(ctx.now.getTime() - 14 * 86400_000).toISOString().slice(0, 10);
    const races: WecRace[] = [];
    let answered = 0;
    for (const year of [y, y + 1]) {
      try {
        races.push(...parseWecSeason(await ctx.fetchText(`https://www.fiawec.com/en/season/${year}`), year));
        answered++;
      } catch {
        // A következő idény oldala év végéig még hiányozhat.
      }
    }
    if (!answered) throw new SourceFormatError('fiawec', 'nincs idényoldal');
    const out: SportEvent[] = [];
    for (const r of races) {
      if (r.raceDay < from) continue;
      const base = { sport: 'motorsport' as const, series: 'wec', venue: null, country: r.country, source: 'fiawec' as const, sourceUrl: `https://www.fiawec.com${r.path}`, fetchedAt, featured: /le-mans-\d{4}$/.test(r.path) && !/lone-star/.test(r.path) };
      const name = `WEC: ${titleOf(r.path)}`;
      if (r.raceDay >= today && r.raceDay <= soon) {
        try {
          const p = parseWecRace(await ctx.fetchText(`https://www.fiawec.com${r.path}`));
          if (p.raceStart) {
            out.push(timedEvent({ ...base, id: `fiawec:${r.path.split('/').pop()}:race`, name: `${p.name ? `WEC: ${p.name}` : name}, futam`, start: p.raceStart, end: null, assumeMinutes: /24-hours/.test(r.path) ? 1440 : 480, dedupeKey: `wec|race|${r.raceDay}` }, ctx.now));
          }
          if (p.start && p.end) {
            out.push(dayEvent({ ...base, id: `fiawec:${r.path.split('/').pop()}`, name: p.name ? `WEC: ${p.name}` : name, startDate: p.start, endDate: p.end }, ctx.now));
            continue;
          }
        } catch {
          // A futamoldal hibája miatt a futamnapos esemény marad.
        }
      }
      out.push(dayEvent({ ...base, id: `fiawec:${r.path.split('/').pop()}`, name, startDate: r.raceDay, endDate: r.raceDay }, ctx.now));
    }
    return out;
  },
};
