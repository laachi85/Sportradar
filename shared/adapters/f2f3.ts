import type { SportEvent } from '../types';
import { type Adapter, type FetchContext, dayEvent } from './common';

/**
 * FIA Formula 2 és Formula 3, 2027. Forrás: a két bajnokság hivatalos naptárközleménye (2026. október):
 *  - fiaformula2.com/en/latest/article/fia-formula-2-championship-announce-2027-season-calendar.4wnKwYRPord5JXNqtqUefN (14 forduló)
 *  - fiaformula3.com/en/latest/article/fia-formula-3-unveils-2027-calendar.2byRPUZdMVH5gh7ida48qF (10 forduló)
 * A közlemény a helyszíneket és a sorrendet szövegben adja, a dátumokat csak képen; mindkét sorozat az F1 hétvégéjén
 * fut, ezért a dátum az adott F1-hétvége (ESPN F1 2027 naptár, 2026-12-13). A naptároldal (Calendar) még a 2026-os.
 * A hostokat csak egyszeri olvasásra vettük fel, utána kivettük. Változáskor ezt a táblát kell frissíteni.
 */
export const F2_URL = 'https://www.fiaformula2.com/Calendar';
export const F3_URL = 'https://www.fiaformula3.com/Calendar';

interface Row {
  id: string;
  venue: string;
  country: string;
  start: string;
  end: string;
}

const R = (id: string, venue: string, country: string, start: string, end: string): Row => ({ id, venue, country, start, end });
const BAHRAIN = R('sakhir', 'Szahír', 'BRN', '2027-03-12', '2027-03-14');
const JEDDAH = R('jeddah', 'Dzsidda', 'KSA', '2027-03-19', '2027-03-21');
const MELBOURNE = R('melbourne', 'Melbourne', 'AUS', '2027-04-02', '2027-04-04');
const MONTREAL = R('montreal', 'Montréal', 'CAN', '2027-05-21', '2027-05-23');
const MONACO = R('monaco', 'Monte-Carlo', 'MON', '2027-06-04', '2027-06-06');
const SILVERSTONE = R('silverstone', 'Silverstone', 'GBR', '2027-07-02', '2027-07-04');
const SPIELBERG = R('spielberg', 'Spielberg', 'AUT', '2027-07-09', '2027-07-11');
const MONZA = R('monza', 'Monza', 'ITA', '2027-09-03', '2027-09-05');
const MADRID = R('madrid', 'Madrid', 'ESP', '2027-09-10', '2027-09-12');
const BAKU = R('baku', 'Baku', 'AZE', '2027-09-24', '2027-09-26');
const ISTANBUL = R('istanbul', 'Isztambul', 'TUR', '2027-10-01', '2027-10-03');
const MEXICO = R('mexico', 'Mexikóváros', 'MEX', '2027-10-29', '2027-10-31');
const LUSAIL = R('lusail', 'Luszail', 'QAT', '2027-12-03', '2027-12-05');
const YAS = R('yas', 'Jasz-sziget', 'UAE', '2027-12-10', '2027-12-12');

export const F2_2027: Row[] = [BAHRAIN, JEDDAH, MELBOURNE, MONTREAL, MONACO, SILVERSTONE, SPIELBERG, MONZA, MADRID, BAKU, ISTANBUL, MEXICO, LUSAIL, YAS];
export const F3_2027: Row[] = [BAHRAIN, JEDDAH, MELBOURNE, MONTREAL, MONACO, SILVERSTONE, SPIELBERG, MONZA, MADRID, ISTANBUL];

const SERIES = [
  { series: 'f2', label: 'Formula 2', url: F2_URL, tables: { 2027: F2_2027 } as Record<number, Row[]> },
  { series: 'f3', label: 'Formula 3', url: F3_URL, tables: { 2027: F3_2027 } as Record<number, Row[]> },
] as const;

export const f2f3: Adapter = {
  source: 'f2f3',
  label: 'Formula 2 és 3 (hivatalos naptárközlemény, kézzel átvéve)',
  async run(ctx: FetchContext): Promise<SportEvent[]> {
    const fetchedAt = ctx.now.toISOString();
    const y = ctx.now.getUTCFullYear();
    const from = new Date(ctx.now.getTime() - 14 * 86400_000).toISOString().slice(0, 10);
    const out: SportEvent[] = [];
    for (const s of SERIES) {
      for (const year of [y, y + 1]) {
        (s.tables[year] ?? []).forEach((r, i) => {
          if (r.end < from) return;
          out.push(
            dayEvent(
              {
                id: `${s.series}:${year}-${r.id}`,
                sport: 'motorsport',
                series: s.series,
                name: `${s.label}, ${i + 1}. forduló · ${r.venue}`,
                startDate: r.start,
                endDate: r.end,
                venue: r.venue,
                country: r.country,
                featured: false,
                source: 'f2f3',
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
