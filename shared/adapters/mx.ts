import type { SportEvent } from '../types';
import { type Adapter, type FetchContext, dayEvent } from './common';

/**
 * 12-19 Laachi („Motoroknál a motocross, supercross”): motokrossz-vb (MXGP) és AMA Supercross 2027, kézi táblából (0 lekérés).
 * Források (2026-12-19, a hivatalos oldalak innen nem érhetők el):
 *  - MXGP: FIM/Infront ideiglenes naptár, 2026. októberi frissítés (fim-moto.com, cyclenews.com; Wikipédián át), 20 forduló +
 *    Nemzetek Motokrossza (Assen, okt. 10). A dátum a vasárnapi futamnap. A svájci forduló helyszíne még nincs.
 *  - Supercross: Feld/AMA 2026-10-03 (supercrossonline.com, nbcsports.com), 17 forduló, szombat esti futamok (helyi idő).
 * Változáskor és 2028-hoz ezt a táblát kell frissíteni.
 */
export const MXGP_URL = 'https://www.mxgp.com/calendar';
export const SX_URL = 'https://www.supercrossonline.com/schedule';

interface Row {
  id: string;
  name: string;
  venue: string;
  country: string;
  date: string;
}

const R = (id: string, name: string, venue: string, country: string, date: string): Row => ({ id, name, venue, country, date });

export const MXGP_2027: Row[] = [
  R('andalucia', 'MXGP of Andalucia', 'Almonte', 'ESP', '2027-02-28'),
  R('argentina', 'MXGP of Argentina', 'Bariloche', 'ARG', '2027-03-14'),
  R('italy', 'MXGP of Italy', 'Montevarchi', 'ITA', '2027-03-28'),
  R('sardegna', 'MXGP of Sardegna', 'Riola Sardo', 'ITA', '2027-04-04'),
  R('extremadura', 'MXGP of Extremadura', 'Mérida', 'ESP', '2027-04-18'),
  R('trentino', 'MXGP of Trentino', 'Pietramurata', 'ITA', '2027-04-25'),
  R('china', 'MXGP of China', 'Sanghaj', 'CHN', '2027-05-02'),
  R('portugal', 'MXGP of Portugal', 'Águeda', 'POR', '2027-05-23'),
  R('france', 'MXGP of France', "Saint-Jean-d'Angély", 'FRA', '2027-05-30'),
  R('latvia', 'MXGP of Latvia', 'Ķegums', 'LAT', '2027-06-13'),
  R('germany', 'MXGP of Germany', 'Teutschenthal', 'GER', '2027-06-20'),
  R('gbr', 'MXGP of Great Britain', 'Foxhill', 'GBR', '2027-06-27'),
  R('czech', 'MXGP of Czech Republic', 'Loket', 'CZE', '2027-07-25'),
  R('flanders', 'MXGP of Flanders', 'Lommel', 'BEL', '2027-08-01'),
  R('sweden', 'MXGP of Sweden', 'Uddevalla', 'SWE', '2027-08-15'),
  R('netherlands', 'MXGP of the Netherlands', 'Arnhem', 'NED', '2027-08-22'),
  R('turkiye', 'MXGP of Türkiye', 'Afyonkarahisar', 'TUR', '2027-09-05'),
  R('ziyang', 'MXGP of Ziyang', 'Ziyang', 'CHN', '2027-09-12'),
  R('australia', 'MXGP of Australia', 'Darwin', 'AUS', '2027-09-19'),
  R('switzerland', 'MXGP of Switzerland', '', 'SUI', '2027-10-03'),
];

export const MXON_2027: Row = R('mxon', 'Nemzetek Motokrossza (MXoN)', 'Assen', 'NED', '2027-10-10');

export const SX_2027: Row[] = [
  R('anaheim-1', 'Anaheim 1', 'Anaheim', 'USA', '2027-01-09'),
  R('sandiego', 'San Diego', 'San Diego', 'USA', '2027-01-16'),
  R('anaheim-2', 'Anaheim 2 (Triple Crown)', 'Anaheim', 'USA', '2027-01-23'),
  R('sanantonio', 'San Antonio', 'San Antonio', 'USA', '2027-01-30'),
  R('tampa', 'Tampa', 'Tampa', 'USA', '2027-02-06'),
  R('glendale', 'Glendale', 'Glendale, Arizona', 'USA', '2027-02-13'),
  R('detroit', 'Detroit', 'Detroit', 'USA', '2027-02-20'),
  R('arlington', 'Arlington', 'Arlington, Texas', 'USA', '2027-02-27'),
  R('daytona', 'Daytona', 'Daytona Beach', 'USA', '2027-03-06'),
  R('indianapolis', 'Indianapolis', 'Indianapolis', 'USA', '2027-03-13'),
  R('seattle', 'Seattle', 'Seattle', 'USA', '2027-03-20'),
  R('foxborough', 'Foxborough', 'Foxborough', 'USA', '2027-04-03'),
  R('baltimore', 'Baltimore', 'Baltimore', 'USA', '2027-04-10'),
  R('eastrutherford', 'East Rutherford', 'East Rutherford', 'USA', '2027-04-17'),
  R('pittsburgh', 'Pittsburgh', 'Pittsburgh', 'USA', '2027-04-24'),
  R('denver', 'Denver', 'Denver', 'USA', '2027-05-08'),
  R('saltlakecity', 'Salt Lake City', 'Salt Lake City', 'USA', '2027-05-15'),
];

const SERIES = [
  { series: 'mxgp', label: 'MXGP', url: MXGP_URL, tables: { 2027: [...MXGP_2027, MXON_2027] } as Record<number, Row[]> },
  { series: 'supercross', label: 'Supercross', url: SX_URL, tables: { 2027: SX_2027 } as Record<number, Row[]> },
] as const;

export const mx: Adapter = {
  source: 'mx',
  label: 'Motokrossz-vb (MXGP) és AMA Supercross (naptárközlemények, kézzel átvéve)',
  async run(ctx: FetchContext): Promise<SportEvent[]> {
    const fetchedAt = ctx.now.toISOString();
    const y = ctx.now.getUTCFullYear();
    const from = new Date(ctx.now.getTime() - 14 * 86400_000).toISOString().slice(0, 10);
    const out: SportEvent[] = [];
    for (const s of SERIES) {
      for (const year of [y, y + 1]) {
        (s.tables[year] ?? []).forEach((r, i) => {
          if (r.date < from) return;
          const round = r.id === 'mxon' ? r.name : `${r.name} – ${i + 1}. forduló`;
          out.push(
            dayEvent(
              {
                id: `${s.series}:${year}-${r.id}`,
                sport: 'motorsport',
                series: s.series,
                name: round,
                startDate: r.date,
                endDate: r.date,
                venue: r.venue || null,
                country: r.country,
                featured: r.id === 'mxon',
                source: 'mx',
                sourceUrl: s.url,
                fetchedAt,
              },
              ctx.now,
            ),
          );
        });
      }
    }
    return out;
  },
};
