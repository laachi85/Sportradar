import type { SportEvent } from '../types';
import { type Adapter, type FetchContext, timedEvent } from './common';

/**
 * 12-20 Laachi („Mehet minden”): U20-as jégkorong-világbajnokság (IIHF World Junior Championship), minden évben
 * december 26. – január 5. Kézi tábla, 0 lekérés: az iihf.com innen nem érhető el, az ESPN és a livescore nem adja.
 * A 2027-es (Edmonton, Red Deer) játékrend az en.wikipedia „2027 World Junior Ice Hockey Championships” lapjáról
 * (12-20); a lap „CST” jelölése téves: az időpontok albertai helyi idők (MST, UTC−7), a DailyFaceoff keleti idős
 * listájával egyeztetve (Svédország–Finnország 14:30 MT = 16:30 ET). A kieséses szakasz párosítása a csoportoktól függ.
 * Évente frissítendő (a következő kiadás menetrendje ősszel jelenik meg).
 */
export const WJC_URL = 'https://en.wikipedia.org/wiki/2027_World_Junior_Ice_Hockey_Championships';
const MST = -7;

interface Row {
  n: number;
  /** Albertai helyi idő (MST). */
  at: string;
  stage: string;
  home: string;
  away: string;
  venue: 'Edmonton' | 'Red Deer';
}
const A = 'A csoport';
const B = 'B csoport';
export const WJC_2027: Row[] = [
  { n: 1, at: '2026-12-26T12:00', stage: B, home: 'CZE', away: 'NOR', venue: 'Edmonton' },
  { n: 2, at: '2026-12-26T14:30', stage: A, home: 'SWE', away: 'FIN', venue: 'Red Deer' },
  { n: 3, at: '2026-12-26T17:00', stage: B, home: 'CAN', away: 'SUI', venue: 'Edmonton' },
  { n: 4, at: '2026-12-26T19:30', stage: A, home: 'USA', away: 'GER', venue: 'Red Deer' },
  { n: 5, at: '2026-12-27T12:00', stage: B, home: 'LAT', away: 'CZE', venue: 'Edmonton' },
  { n: 6, at: '2026-12-27T14:30', stage: A, home: 'SVK', away: 'SWE', venue: 'Red Deer' },
  { n: 7, at: '2026-12-27T17:00', stage: B, home: 'SUI', away: 'NOR', venue: 'Edmonton' },
  { n: 8, at: '2026-12-27T19:30', stage: A, home: 'GER', away: 'FIN', venue: 'Red Deer' },
  { n: 9, at: '2026-12-28T14:30', stage: A, home: 'SVK', away: 'USA', venue: 'Red Deer' },
  { n: 10, at: '2026-12-28T17:00', stage: B, home: 'CAN', away: 'LAT', venue: 'Edmonton' },
  { n: 11, at: '2026-12-29T12:00', stage: B, home: 'SUI', away: 'CZE', venue: 'Edmonton' },
  { n: 12, at: '2026-12-29T14:30', stage: A, home: 'FIN', away: 'USA', venue: 'Red Deer' },
  { n: 13, at: '2026-12-29T17:00', stage: B, home: 'NOR', away: 'CAN', venue: 'Edmonton' },
  { n: 14, at: '2026-12-29T19:30', stage: A, home: 'SWE', away: 'GER', venue: 'Red Deer' },
  { n: 15, at: '2026-12-30T13:00', stage: B, home: 'NOR', away: 'LAT', venue: 'Edmonton' },
  { n: 16, at: '2026-12-30T16:30', stage: A, home: 'GER', away: 'SVK', venue: 'Red Deer' },
  { n: 17, at: '2026-12-31T12:00', stage: B, home: 'LAT', away: 'SUI', venue: 'Edmonton' },
  { n: 18, at: '2026-12-31T14:30', stage: A, home: 'FIN', away: 'SVK', venue: 'Red Deer' },
  { n: 19, at: '2026-12-31T17:00', stage: B, home: 'CZE', away: 'CAN', venue: 'Edmonton' },
  { n: 20, at: '2026-12-31T19:30', stage: A, home: 'USA', away: 'SWE', venue: 'Red Deer' },
  { n: 21, at: '2027-01-02T10:00', stage: 'Kiesés elleni meccs', home: 'A csoport 5.', away: 'B csoport 5.', venue: 'Edmonton' },
  { n: 22, at: '2027-01-02T12:00', stage: 'Negyeddöntő', home: '', away: '', venue: 'Red Deer' },
  { n: 23, at: '2027-01-02T14:30', stage: 'Negyeddöntő', home: '', away: '', venue: 'Edmonton' },
  { n: 24, at: '2027-01-02T17:00', stage: 'Negyeddöntő', home: '', away: '', venue: 'Red Deer' },
  { n: 25, at: '2027-01-02T19:30', stage: 'Negyeddöntő', home: '', away: '', venue: 'Edmonton' },
  { n: 26, at: '2027-01-04T15:30', stage: 'Elődöntő', home: '', away: '', venue: 'Edmonton' },
  { n: 27, at: '2027-01-04T19:30', stage: 'Elődöntő', home: '', away: '', venue: 'Edmonton' },
  { n: 28, at: '2027-01-05T15:30', stage: 'Bronzmérkőzés', home: '', away: '', venue: 'Edmonton' },
  { n: 29, at: '2027-01-05T19:30', stage: 'Döntő', home: '', away: '', venue: 'Edmonton' },
];
const TABLES: Record<string, Row[]> = { '2027': WJC_2027 };
const NAME: Record<string, string> = { CZE: 'Czechia', NOR: 'Norway', SWE: 'Sweden', FIN: 'Finland', CAN: 'Canada', SUI: 'Switzerland', USA: 'United States', GER: 'Germany', LAT: 'Latvia', SVK: 'Slovakia' };
const ARENA = { Edmonton: 'Rogers Place, Edmonton', 'Red Deer': 'Marchant Crane Centrium, Red Deer' };

/** Albertai helyi idő → UTC (télen mindig MST). */
export function mstToUtc(at: string): string {
  return new Date(Date.parse(`${at}:00Z`) - MST * 3600_000).toISOString();
}

export const wjc: Adapter = {
  source: 'iihf',
  label: 'U20-as jégkorong-vb (en.wikipedia, kézzel átvéve)',
  async run(ctx: FetchContext): Promise<SportEvent[]> {
    const fetchedAt = ctx.now.toISOString();
    const from = ctx.now.getTime() - 3 * 86400_000;
    const out: SportEvent[] = [];
    for (const [ed, rows] of Object.entries(TABLES)) {
      for (const r of rows) {
        const start = mstToUtc(r.at);
        if (Date.parse(start) < from) continue;
        const known = !!NAME[r.home] && !!NAME[r.away];
        const match = known ? `${NAME[r.home]} – ${NAME[r.away]}` : r.home ? `${r.home} – ${r.away}` : 'a párosítás még nem ismert';
        out.push(
          timedEvent(
            {
              id: `iihf:wjc${ed}-${r.n}`,
              sport: 'hockey',
              series: 'iihf-u20',
              name: `U20-as vb · ${r.stage}: ${match}`,
              start,
              end: null,
              assumeMinutes: 150,
              venue: ARENA[r.venue],
              country: 'CAN',
                      // Angol országnév + IOC-kód: a kártya ebből ír magyar nevet és zászlót (mint az EHF-nél).
              participants: known ? [{ name: NAME[r.home]!, country: r.home }, { name: NAME[r.away]!, country: r.away }] : [],
              featured: r.stage === 'Döntő',
              source: 'iihf',
              sourceUrl: WJC_URL,
              fetchedAt,
            },
            ctx.now,
          ),
        );
      }
    }
    return out;
  },
};
