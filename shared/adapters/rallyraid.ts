import type { SportEvent } from '../types';
import { type Adapter, type FetchContext, dayEvent } from './common';

/**
 * 12-19 Laachi („terep ralli, dakar”): Dakar-rali szakaszonként és a terepralli-vb (W2RC) többi fordulója, kézi táblából (0 lekérés).
 * A dakar.com és a fia.com innen nem érhető el; források (2026-12-19):
 *  - Dakar 2027: ASO 2026-10-30, „Portugal and Morocco to exceptionally host the 49th edition” (Szaúd-Arábia helyett), jan. 9–23,
 *    prológ + 12 szakasz, szakaszlista a dakar.com/en/overall-route alapján (Wikipédián át). Az áthelyezést az FIA WMSC-nek
 *    még jóvá kell hagynia. Az átszállító nap (jan. 11) és a pihenőnap (jan. 17) nem esemény.
 *  - W2RC 2027: FIA/FIM/ASO 2026 augusztus, 5 forduló. A Dakar-áthelyezés előtti közlemény: az Abu Dhabi-i forduló bizonytalan lehet.
 * Változáskor és 2028-hoz (a Dakar visszatér Szaúd-Arábiába) ezt a táblát kell frissíteni.
 */
export const DAKAR_URL = 'https://www.dakar.com/en/overall-route';
export const W2RC_URL = 'https://www.fia.com/events/fia-world-rally-raid-championship';

interface Stage {
  /** 0: prológ. */
  n: number;
  date: string;
  from: string;
  to: string;
  country: string;
}

const S = (n: number, date: string, from: string, to: string, country = 'MAR'): Stage => ({ n, date, from, to, country });

export const DAKAR_2027: Stage[] = [
  S(0, '2027-01-09', 'Portimão', 'Portimão', 'POR'),
  S(1, '2027-01-10', 'Portimão', 'Portimão', 'POR'),
  S(2, '2027-01-12', 'Bouârfa', 'Bouârfa'),
  S(3, '2027-01-13', 'Bouârfa', 'Bouârfa'),
  S(4, '2027-01-14', 'Bouârfa', 'Zagora'),
  S(5, '2027-01-15', 'Zagora', 'Zagora'),
  S(6, '2027-01-16', 'Zagora', 'Agadir'),
  S(7, '2027-01-18', 'Agadir', 'Smara'),
  S(8, '2027-01-19', 'Smara', 'Bivouac Refuge'),
  S(9, '2027-01-20', 'Bivouac Refuge', 'Smara'),
  S(10, '2027-01-21', 'Smara', 'Smara'),
  S(11, '2027-01-22', 'Smara', 'Marrakes'),
  S(12, '2027-01-23', 'Marrakes', 'Marrakes'),
];

interface Round {
  id: string;
  name: string;
  venue: string;
  country: string;
  start: string;
  end: string;
}

export const W2RC_2027: Round[] = [
  { id: 'abudhabi', name: 'Abu Dhabi Desert Challenge', venue: 'Abu-Dzabi', country: 'UAE', start: '2027-03-21', end: '2027-03-26' },
  { id: 'southafrica', name: 'South African Safari Rally', venue: 'Sun City', country: 'RSA', start: '2027-06-14', end: '2027-06-19' },
  { id: 'portugal', name: 'Rally-Raid Portugal', venue: 'Portugália', country: 'POR', start: '2027-09-21', end: '2027-09-26' },
  { id: 'morocco', name: 'Rallye du Maroc', venue: 'Marokkó', country: 'MAR', start: '2027-10-24', end: '2027-10-29' },
];

const DAKAR: Record<number, Stage[]> = { 2027: DAKAR_2027 };
const W2RC: Record<number, Round[]> = { 2027: W2RC_2027 };

export const rallyraid: Adapter = {
  source: 'rallyraid',
  label: 'Dakar-rali és terepralli-vb (W2RC) (közlemények, kézzel átvéve)',
  async run(ctx: FetchContext): Promise<SportEvent[]> {
    const fetchedAt = ctx.now.toISOString();
    const y = ctx.now.getUTCFullYear();
    const from = new Date(ctx.now.getTime() - 14 * 86400_000).toISOString().slice(0, 10);
    const out: SportEvent[] = [];
    for (const year of [y, y + 1]) {
      for (const s of DAKAR[year] ?? []) {
        if (s.date < from) continue;
        const place = s.from === s.to ? s.from : `${s.from} – ${s.to}`;
        out.push(
          dayEvent(
            {
              id: `dakar:${year}-${s.n}`,
              sport: 'motorsport',
              series: 'dakar',
              name: `Dakar-rali – ${s.n ? `${s.n}. szakasz` : 'prológ'}`,
              startDate: s.date,
              endDate: s.date,
              venue: place,
              country: s.country,
              featured: true,
              source: 'rallyraid',
              sourceUrl: DAKAR_URL,
              fetchedAt,
            },
            ctx.now,
          ),
        );
      }
      for (const r of W2RC[year] ?? []) {
        if (r.end < from) continue;
        out.push(
          dayEvent(
            {
              id: `w2rc:${year}-${r.id}`,
              sport: 'motorsport',
              series: 'w2rc',
              name: r.name,
              startDate: r.start,
              endDate: r.end,
              venue: r.venue,
              country: r.country,
              featured: false,
              source: 'rallyraid',
              sourceUrl: W2RC_URL,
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
