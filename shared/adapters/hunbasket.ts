import { huStage, withStage } from '../stage';
import type { SportEvent } from '../types';
import { type Adapter, type FetchContext, SourceFormatError, dayEvent, timedEvent } from './common';
import { addDays, budapestDate, budapestLocalToUtc } from '../time';

/**
 * Kosárlabda férfi és női NB I A csoport a Magyar Kosárlabdázók Országos Szövetsége (MKOSZ) oldaláról.
 * A hunbasket.hu „összevont menetrend – teljes” oldala egyetlen lekéréssel a teljes idényt adja (12-13: 292 meccs),
 * percre pontos kezdéssel, csarnokkal és klublogóval. Új idényben az „x2627” idénykódot kell átírni.
 */
export const HUNBASKET_SEASON = 'x2627';
export const HUNBASKET_URL = `https://hunbasket.hu/osszevont-menetrend-teljes/${HUNBASKET_SEASON}`;
const DAYS_AHEAD = 45;

export interface HunbasketMatch {
  id: string;
  women: boolean;
  competition: string;
  round: string | null;
  home: string;
  away: string;
  homeLogo: string | null;
  awayLogo: string | null;
  date: string;
  time: string | null;
  arena: string | null;
  url: string;
}

const pick = (b: string, re: RegExp) => re.exec(b)?.[1]?.replace(/\s+/g, ' ').trim() || null;
const decode = (s: string) => s.replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#0?39;/g, "'");

/**
 * Az asztali táblázat egy meccse: „data-group competition” (bajnokság, forduló) → csapatok → dátum → csarnok és összefoglaló.
 * A mobil sorok sorrendje más (ott a csarnok a következő meccshez csúszik), ezért csak az asztali blokkot olvassuk,
 * és csak akkor fogadjuk el, ha a csapatsor és a csarnoksor ugyanarra a meccsre mutat.
 */
export function parseHunbasket(html: string): HunbasketMatch[] {
  const out: HunbasketMatch[] = [];
  for (const b of html.split('<div class="data-group competition">').slice(1)) {
    const gid = /game-cell[\s\S]*?\/(?:merkozes|merkozesbeharangozo)\/x\d{4}\/(w?hun)\/(w?hun_\d+)/.exec(b);
    const btn = /class="arena-name[\s\S]*?location\.href='[^']*\/(w?hun_\d+)'/.exec(b);
    const d = /long-date">\s*(\d{4})\. (\d{2})\. (\d{2})\.\s*<\/div>\s*<div class="schrinkable-text">\s*([^<]*)</.exec(b);
    const home = pick(b, /schedule-table-team-name-left[^>]*>([^<]+)</);
    const away = pick(b, /schedule-table-team-name-right[^>]*>([^<]+)</);
    if (!gid || !d || !home || !away || (btn && btn[1] !== gid[2])) continue;
    const logos = [...b.matchAll(/<img width="32" src="(https:\/\/hunbasketimg\.webpont\.com\/art\/logo\/[^"]+)"/g)].map((m) => m[1]!);
    const competition = pick(b, /title="([^"]+)"/) ?? '';
    const time = d[4]!.trim();
    out.push({
      id: gid[2]!,
      women: gid[1] === 'whun' || /^Női/.test(competition),
      competition,
      round: pick(b, /full-width-on-small[^>]*>\s*(\d+)\./),
      home: decode(home),
      away: decode(away),
      homeLogo: logos[0] ?? null,
      awayLogo: logos[1] ?? null,
      date: `${d[1]}-${d[2]}-${d[3]}`,
      time: /^\d{1,2}:\d{2}$/.test(time) ? time : null,
      arena: btn ? decode(pick(b, /title="([^"]*)" class="arena-name/) ?? '') || null : null,
      url: `https://hunbasket.hu/merkozes/${HUNBASKET_SEASON}/${gid[1]}/${gid[2]}`,
    });
  }
  return out;
}

export const hunbasket: Adapter = {
  source: 'mkosz',
  label: 'Kosárlabda NB I A (férfi, női) — hunbasket.hu',
  async run(ctx: FetchContext): Promise<SportEvent[]> {
    const fetchedAt = ctx.now.toISOString();
    const today = budapestDate(ctx.now);
    const from = addDays(today, -3);
    const until = addDays(today, DAYS_AHEAD);
    const all = parseHunbasket(await ctx.fetchText(HUNBASKET_URL));
    if (!all.length) throw new SourceFormatError('mkosz', 'nincs meccs a menetrendben');
    return all
      .filter((m) => m.date >= from && m.date <= until)
      .map((m) => {
        const base = {
          id: `mkosz:${m.id}`,
          sport: 'basketball' as const,
          series: m.women ? 'hun-bb-women' : 'hun-bb-men',
          name: withStage(`${m.women ? 'Női' : 'Férfi'} NB I A`, huStage(m.round ? Number(m.round) : null), `${m.home} – ${m.away}`),
          venue: m.arena,
          country: 'HUN',
          participants: [
            { name: m.home, ...(m.homeLogo ? { logo: m.homeLogo } : {}) },
            { name: m.away, ...(m.awayLogo ? { logo: m.awayLogo } : {}) },
          ],
          featured: false,
          source: 'mkosz' as const,
          sourceUrl: m.url,
          fetchedAt,
        };
        // Kezdés nélkül csak a nap látszik, időpontot nem találunk ki. Egy kosármeccs a szünetekkel kb. 2 óra.
        return m.time ? timedEvent({ ...base, start: budapestLocalToUtc(m.date, m.time), end: null, assumeMinutes: 120 }, ctx.now) : dayEvent({ ...base, startDate: m.date, endDate: m.date }, ctx.now);
      });
  },
};
