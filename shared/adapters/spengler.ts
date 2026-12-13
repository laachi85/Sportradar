import type { Participant, SportEvent } from '../types';
import { type Adapter, type FetchContext, timedEvent } from './common';
import { budapestLocalToUtc } from '../time';

/**
 * Spengler-kupa (Davos, minden évben december 26–31.). 12-13 Laachi: saját Követés-sor a jégkorong alatt.
 *
 * Kézi tábla, 0 lekérés. A 2026-os (98.) kiadás menetrendje a szervező 2026-06-04-i hivatalos játékrendjéből
 * (backend.spenglercup.ch/sites/default/files/2026-06/SC2026_Spielplan_A4_V2.pdf), az Adler Mannheim és a
 * SwissHabs közleményével egyeztetve; a kieséses szakasz rendje megegyezik a 2025-ös kiadáséval (en.wikipedia).
 * Két hármas csoport (Torriani: 15:10, Cattini: 20:15), negyeddöntő 12-29, elődöntő 12-30, döntő 12-31 12:10.
 * A csoportmeccsek második és harmadik napjának párosítása az első nap eredményétől függ; a kieséses szakaszé
 * a csoportoktól. Ezeknél a résztvevő-lista üres, a név a helyőrzőt mondja. Egy időben egy meccs van, ezért a
 * TV-adás a csapatnevek nélkül is párosul (porthu.ts: 'spengler').
 * Évente frissítendő: a következő kiadás júniusban jelenik meg a spenglercup.ch-n.
 */
export const SPENGLER_URL = 'https://www.spenglercup.ch/en/tournament/games-standing';

interface Row {
  n: number;
  /** Davosi (= budapesti) helyi idő. */
  at: string;
  stage: string;
  home: string;
  away: string;
  /** Mindkét csapat ismert (nem helyőrző). */
  known?: boolean;
}

export const SPENGLER_2026: Row[] = [
  { n: 1, at: '2026-12-26T15:10', stage: 'Torriani-csoport', home: 'SCL Tigers', away: 'Adler Mannheim', known: true },
  { n: 2, at: '2026-12-26T20:15', stage: 'Cattini-csoport', home: 'Frölunda HC', away: 'U.S. Collegiate Selects', known: true },
  { n: 3, at: '2026-12-27T15:10', stage: 'Torriani-csoport', home: 'Ilves Tampere', away: 'az 1. meccs vesztese' },
  { n: 4, at: '2026-12-27T20:15', stage: 'Cattini-csoport', home: 'HC Davos', away: 'a 2. meccs vesztese' },
  { n: 5, at: '2026-12-28T15:10', stage: 'Torriani-csoport', home: 'az 1. meccs győztese', away: 'Ilves Tampere' },
  { n: 6, at: '2026-12-28T20:15', stage: 'Cattini-csoport', home: 'a 2. meccs győztese', away: 'HC Davos' },
  { n: 7, at: '2026-12-29T15:10', stage: 'Negyeddöntő', home: 'Torriani 2.', away: 'Cattini 3.' },
  { n: 8, at: '2026-12-29T20:15', stage: 'Negyeddöntő', home: 'Cattini 2.', away: 'Torriani 3.' },
  { n: 9, at: '2026-12-30T15:10', stage: 'Elődöntő', home: 'Cattini 1.', away: 'a 7. meccs győztese' },
  { n: 10, at: '2026-12-30T20:15', stage: 'Elődöntő', home: 'Torriani 1.', away: 'a 8. meccs győztese' },
  { n: 11, at: '2026-12-31T12:10', stage: 'Döntő', home: 'a 9. meccs győztese', away: 'a 10. meccs győztese' },
];

const TABLES: Record<number, Row[]> = { 2026: SPENGLER_2026 };

const COUNTRY: Record<string, string> = {
  'SCL Tigers': 'SUI',
  'HC Davos': 'SUI',
  'Adler Mannheim': 'GER',
  'Frölunda HC': 'SWE',
  'Ilves Tampere': 'FIN',
  'U.S. Collegiate Selects': 'USA',
};

export const spengler: Adapter = {
  source: 'spengler',
  label: 'Spengler-kupa (hivatalos játékrend, kézzel átvéve)',
  async run(ctx: FetchContext): Promise<SportEvent[]> {
    const fetchedAt = ctx.now.toISOString();
    const y = ctx.now.getUTCFullYear();
    const from = ctx.now.getTime() - 14 * 86400_000;
    const out: SportEvent[] = [];
    for (const year of [y - 1, y, y + 1]) {
      for (const r of TABLES[year] ?? []) {
        const start = budapestLocalToUtc(r.at.slice(0, 10), r.at.slice(11));
        if (Date.parse(start) < from) continue;
        const participants: Participant[] = r.known
          ? [r.home, r.away].map((name) => ({ name, ...(COUNTRY[name] ? { country: COUNTRY[name] } : {}) }))
          : [];
        out.push(
          timedEvent(
            {
              id: `spengler:${year}-${r.n}`,
              sport: 'hockey',
              series: 'spengler',
              name: `Spengler-kupa · ${r.stage}: ${r.home} – ${r.away}`,
              start,
              end: null,
              // Egy jégkorongmeccs a szünetekkel kb. 2,5 óra.
              assumeMinutes: 150,
              venue: 'Eisstadion Davos',
              country: 'SUI',
              participants,
              featured: r.stage === 'Döntő',
              source: 'spengler',
              sourceUrl: SPENGLER_URL,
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
