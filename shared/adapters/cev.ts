import type { SportEvent } from '../types';
import { type Adapter, type FetchContext, SourceFormatError, dayEvent, fetchJson } from './common';

/**
 * Európai Röplabda-szövetség (CEV): a cev.eu/calendar oldal saját adatforrása
 * (umbraco.cev.eu SeasonListingApi, seasonTypeId 2 = klub, 3 = válogatott, 5 = strandröplabda). Élő próba 2026-12-12.
 * A forrás szakaszokat ad (pl. „Men - Final Four”), meccsenkénti időpontot nem.
 */
export interface CevRow {
  DateRange: string;
  CompetitionName: string;
  Venue?: string | null;
  Link?: string | null;
  StartDate?: string;
}

const TYPES = [
  { type: 2, kind: 'club' as const },
  { type: 3, kind: 'nt' as const },
  { type: 5, kind: 'beach' as const },
];

/** „06/10/2026 - 08/10/2026” → ['2026-10-06', '2026-10-08']. */
export function parseCevRange(s: string): [string, string] | null {
  const m = s.match(/^(\d{2})\/(\d{2})\/(\d{4})\s*-\s*(\d{2})\/(\d{2})\/(\d{4})$/);
  if (!m) return null;
  return [`${m[3]}-${m[2]}-${m[1]}`, `${m[6]}-${m[5]}-${m[4]}`];
}

const COMP_HU: [RegExp, string, string][] = [
  [/Champions League/i, 'Röplabda Bajnokok Ligája', 'cev-cl'],
  [/Challenge Cup/i, 'Röplabda Challenge Kupa', 'cev-cups'],
  [/Volleyball Cup|CEV Cup/i, 'Röplabda CEV Kupa', 'cev-cups'],
  [/European League/i, 'Röplabda Európa-liga', 'cev-nt'],
  [/European Championship|EuroVolley/i, 'Röplabda Európa-bajnokság', 'cev-nt'],
  [/European Cup Final/i, 'Strandröplabda Európa-kupa döntő', 'cev-beach'],
  [/BV European Championships?|Beach Volley(ball)? European Championships?/i, 'Strandröplabda Európa-bajnokság', 'cev-beach'],
];

const PHASE_HU: [RegExp, string][] = [
  [/Final Four/i, 'Final Four'],
  [/Super Finals?/i, 'szuperdöntő'],
  [/Quarter ?Finals?/i, 'negyeddöntő'],
  [/Semi ?Finals?/i, 'elődöntő'],
  [/Play ?Off/i, 'rájátszás'],
  [/Final Phase|Finals?\b/i, 'döntő szakasz'],
  [/League Round/i, 'ligaszakasz'],
  [/Main Draw/i, 'főtábla'],
];

/** Felnőtt, legfeljebb két hetes, nem selejtező szakasz → magyar név és sorozat. Hosszú (több hónapos) csoportkör nem kerül a naptárba. */
export function cevEvent(r: CevRow): { name: string; series: string; start: string; end: string; city: string | null; country: string | null } | null {
  const range = parseCevRange(r.DateRange ?? '');
  if (!range) return null;
  const [comp, rest = ''] = r.CompetitionName.split('|').map((x) => x.trim());
  if (!comp || /\bU\d{2}\b|Junior|Youth|Masters|Snow/i.test(comp)) return null;
  if (/qualif|preliminary|early round|\bPP\b|main phase|round \d|\d(st|nd|rd|th) round/i.test(`${comp} ${rest}`)) return null;
  const days = (Date.parse(range[1]) - Date.parse(range[0])) / 86400_000;
  if (days > 16) return null;
  const c = COMP_HU.find(([re]) => re.test(comp));
  if (!c) return null;
  const gender = /^Women\b|Women -/i.test(rest) ? 'női' : /^Men\b|Men -/i.test(rest) ? 'férfi' : '';
  const phase = PHASE_HU.find(([re]) => re.test(rest))?.[1] ?? '';
  const place = rest.match(/ - ([^-()]+?) \(([A-Z]{3})\)/);
  const venue = r.Venue && !/^(various|tbd|tba)$/i.test(r.Venue.trim()) ? r.Venue.trim() : null;
  const city = place?.[1]?.trim() ?? venue;
  const bits = [gender, phase].filter(Boolean).join(', ');
  return {
    name: `${c[1]}${bits ? ` (${bits})` : ''}${city ? ` · ${city}` : ''}`,
    series: c[2],
    start: range[0],
    end: range[1] < range[0] ? range[0] : range[1],
    city,
    country: place?.[2] ?? null,
  };
}

export const cev: Adapter = {
  source: 'cev',
  label: 'Röplabda (CEV)',
  async run(ctx: FetchContext): Promise<SportEvent[]> {
    const fetchedAt = ctx.now.toISOString();
    const y = ctx.now.getUTCFullYear();
    // Klubidény: a július utáni évszám a mostani idény (2026 = 2026/27).
    const clubYear = ctx.now.getUTCMonth() >= 6 ? y : y - 1;
    const from = new Date(ctx.now.getTime() - 14 * 86400_000).toISOString().slice(0, 10);
    const out = new Map<string, SportEvent>();
    let answered = 0;
    for (const t of TYPES) {
      const base = t.kind === 'club' ? clubYear : y;
      for (const year of [base, base + 1]) {
        const rows = await fetchJson<CevRow[]>(ctx, `https://umbraco.cev.eu/umbraco/api/SeasonListingApi/GetSeasonListing?seasonTypeId=${t.type}&selectedYear=${year}`);
        if (!Array.isArray(rows)) continue;
        answered++;
        for (const r of rows) {
          const e = cevEvent(r);
          if (!e || e.end < from) continue;
          const id = `cev:${t.kind}:${e.start}:${r.CompetitionName.replace(/[^A-Za-z0-9]+/g, '-').toLowerCase().slice(0, 80)}`;
          out.set(
            id,
            dayEvent(
              {
                id,
                sport: 'volleyball',
                series: e.series,
                name: e.name,
                startDate: e.start,
                endDate: e.end,
                venue: e.city,
                country: e.country,
                featured: /Final Four|Európa-bajnokság/.test(e.name) || e.country === 'HUN',
                source: 'cev',
                sourceUrl: r.Link || `https://cev.eu/calendar/${t.kind === 'club' ? 'club' : t.kind === 'nt' ? 'national-team' : 'beach'}/`,
                fetchedAt,
              },
              ctx.now,
            ),
          );
        }
      }
    }
    if (!answered) throw new SourceFormatError('cev', 'nincs naptárlista');
    return [...out.values()];
  },
};
