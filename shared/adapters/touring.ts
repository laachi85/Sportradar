import type { SportEvent } from '../types';
import { type Adapter, type FetchContext, dayEvent } from './common';

/**
 * 12-19 Laachi („Túraautó van? Meg kamion?”, majd „GT versenyek”): túraautó-, GT- és kamionversenyek 2027-es naptára, kézi táblából (0 lekérés).
 * A hivatalos oldalak (dtm.com, tcr-series.com, fiatcrworldtour.com, goodyearfiaetrc.com, fia.com) innen nem érhetők el,
 * ezért a dátumok a közleményekből (a Wikipédián és a szaksajtón át, 2026-12-19):
 *  - DTM: dtm.com „2027 DTM: Alpine opener, city spectacle and North Sea action” (2026-08-14), 8 hétvége, futamnapok (szo–v).
 *  - TCR Europe: WSC, Barcelona, 2026-10-25, 6 forduló (tcr-worldranking.com / touringcars.net). Péntek–vasárnap, itt a futamnapok.
 *  - FIA TCR World Tour: 2026-11-22 csak a nyitány végleges (Brands Hatch, ápr. 3–4, a BARC-hétvégén); Olaszország, Spanyolország,
 *    Portugália, Mexikó, Dél-Korea, Kína, Makaó helyszíne/dátuma még nincs. Ha kijön, ide kell felvenni.
 *  - BTCC: btcc.net „2027 BTCC schedule announced” (2026-04-18), 10 forduló (szombat időmérő, vasárnap 3 futam).
 *  - Kamion-Eb (Goodyear FIA ETRC): FIA WMSC 2026-12-10, 6 forduló (truckrace.org; a Nürburgring a hivatalos oldalon is
 *    3. forduló, júl. 9–11). Péntek–vasárnap, itt a futamnapok.
 * Változáskor és 2028-hoz ezt a táblát kell frissíteni.
 */
interface Row {
  id: string;
  venue: string;
  country: string;
  start: string;
  end: string;
}

const R = (id: string, venue: string, country: string, start: string, end: string): Row => ({ id, venue, country, start, end });

export const DTM_2027: Row[] = [
  R('redbullring', 'Red Bull Ring, Spielberg', 'AUT', '2027-04-24', '2027-04-25'),
  R('oschersleben', 'Oschersleben', 'GER', '2027-05-08', '2027-05-09'),
  R('lausitzring', 'Lausitzring, Klettwitz', 'GER', '2027-06-19', '2027-06-20'),
  R('norisring', 'Norisring, Nürnberg', 'GER', '2027-07-03', '2027-07-04'),
  R('zandvoort', 'Zandvoort', 'NED', '2027-08-07', '2027-08-08'),
  R('nurburgring', 'Nürburgring', 'GER', '2027-08-21', '2027-08-22'),
  R('sachsenring', 'Sachsenring, Hohenstein-Ernstthal', 'GER', '2027-09-25', '2027-09-26'),
  R('hockenheim', 'Hockenheimring', 'GER', '2027-10-09', '2027-10-10'),
];

export const TCR_WORLD_2027: Row[] = [
  R('brandshatch', 'Brands Hatch', 'GBR', '2027-04-03', '2027-04-04'),
];

export const TCR_EUROPE_2027: Row[] = [
  R('redbullring', 'Red Bull Ring, Spielberg', 'AUT', '2027-05-22', '2027-05-23'),
  R('spa', 'Spa-Francorchamps', 'BEL', '2027-06-19', '2027-06-20'),
  R('donington', 'Donington Park', 'GBR', '2027-08-07', '2027-08-08'),
  R('nurburgring', 'Nürburgring', 'GER', '2027-08-28', '2027-08-29'),
  R('paulricard', 'Paul Ricard, Le Castellet', 'FRA', '2027-10-09', '2027-10-10'),
  R('barcelona', 'Barcelona-Catalunya', 'ESP', '2027-10-30', '2027-10-31'),
];

export const BTCC_2027: Row[] = [
  R('donington-1', 'Donington Park', 'GBR', '2027-04-10', '2027-04-11'),
  R('brandshatch-1', 'Brands Hatch', 'GBR', '2027-05-08', '2027-05-09'),
  R('snetterton', 'Snetterton', 'GBR', '2027-05-29', '2027-05-30'),
  R('oulton', 'Oulton Park', 'GBR', '2027-06-12', '2027-06-13'),
  R('thruxton', 'Thruxton', 'GBR', '2027-07-24', '2027-07-25'),
  R('knockhill', 'Knockhill', 'GBR', '2027-08-07', '2027-08-08'),
  R('croft', 'Croft', 'GBR', '2027-08-14', '2027-08-15'),
  R('donington-2', 'Donington Park', 'GBR', '2027-09-11', '2027-09-12'),
  R('silverstone', 'Silverstone', 'GBR', '2027-09-25', '2027-09-26'),
  R('brandshatch-2', 'Brands Hatch', 'GBR', '2027-10-09', '2027-10-10'),
];

export const ETRC_2027: Row[] = [
  R('misano', 'Misano', 'ITA', '2027-05-29', '2027-05-30'),
  R('slovakiaring', 'Slovakia Ring, Orechová Potôň', 'SVK', '2027-06-05', '2027-06-06'),
  R('nurburgring', 'Nürburgring', 'GER', '2027-07-10', '2027-07-11'),
  R('most', 'Most', 'CZE', '2027-08-28', '2027-08-29'),
  R('lemans', 'Le Mans', 'FRA', '2027-09-18', '2027-09-19'),
  R('jarama', 'Jarama, Madrid', 'ESP', '2027-10-02', '2027-10-03'),
];

/** GT World Challenge Europe (SRO), gt-world-challenge-europe.com/calendar?filter_season_id=27 (Wikipédián át, 2026-12-19). Itt a futamnapok. */
export const GTWC_2027: Row[] = [
  R('paulricard', 'Paul Ricard, Le Castellet', 'FRA', '2027-04-17', '2027-04-18'),
  R('brandshatch', 'Brands Hatch', 'GBR', '2027-05-01', '2027-05-02'),
  R('imola', 'Imola', 'ITA', '2027-05-22', '2027-05-23'),
  R('spa', 'Spa-Francorchamps (24 órás)', 'BEL', '2027-06-26', '2027-06-27'),
  R('misano', 'Misano', 'ITA', '2027-07-17', '2027-07-18'),
  R('magnycours', 'Magny-Cours', 'FRA', '2027-07-31', '2027-08-01'),
  R('nurburgring', 'Nürburgring', 'GER', '2027-08-28', '2027-08-29'),
  R('zandvoort', 'Zandvoort', 'NED', '2027-09-18', '2027-09-19'),
  R('hungaroring', 'Hungaroring, Mogyoród', 'HUN', '2027-10-02', '2027-10-03'),
  R('barcelona', 'Barcelona-Catalunya', 'ESP', '2027-10-23', '2027-10-24'),
];

/** IMSA WeatherTech SportsCar Championship, imsa.com (2026-03-19, Road America új dátuma 2026-08-25). A futam napja. */
export const IMSA_2027: Row[] = [
  R('daytona', 'Daytona (24 órás)', 'USA', '2027-01-30', '2027-01-31'),
  R('sebring', 'Sebring (12 órás)', 'USA', '2027-03-20', '2027-03-20'),
  R('longbeach', 'Long Beach', 'USA', '2027-04-17', '2027-04-17'),
  R('lagunaseca', 'Laguna Seca, Monterey', 'USA', '2027-05-02', '2027-05-02'),
  R('detroit', 'Detroit', 'USA', '2027-06-05', '2027-06-05'),
  R('watkinsglen', 'Watkins Glen (6 órás)', 'USA', '2027-06-27', '2027-06-27'),
  R('mosport', 'Canadian Tire Motorsport Park, Bowmanville', 'CAN', '2027-07-11', '2027-07-11'),
  R('roadamerica', 'Road America, Elkhart Lake (6 órás)', 'USA', '2027-08-08', '2027-08-08'),
  R('vir', 'Virginia International Raceway', 'USA', '2027-08-22', '2027-08-22'),
  R('indianapolis', 'Indianapolis', 'USA', '2027-09-19', '2027-09-19'),
  R('roadatlanta', 'Road Atlanta (Petit Le Mans)', 'USA', '2027-10-09', '2027-10-09'),
];

/** Nürburgringi 24 órás (ADAC), 2027. máj. 27–30 (nuerburgring.de); a futam szombat–vasárnap. */
export const N24_2027: Row[] = [R('n24', 'Nürburgring-Nordschleife', 'GER', '2027-05-29', '2027-05-30')];

export const TOURING_URLS = {
  dtm: 'https://www.dtm.com/en/calendar',
  'tcr-world': 'https://www.fiatcrworldtour.com/',
  'tcr-europe': 'https://europe.tcr-series.com/',
  btcc: 'https://www.btcc.net/',
  etrc: 'https://www.goodyearfiaetrc.com/',
  gtwc: 'https://www.gt-world-challenge-europe.com/calendar',
  imsa: 'https://www.imsa.com/weathertech/schedule/',
  n24: 'https://www.24h-rennen.de/',
} as const;

const SERIES = [
  { series: 'dtm', label: 'DTM', tables: { 2027: DTM_2027 } as Record<number, Row[]>, numbered: true },
  { series: 'tcr-world', label: 'TCR World Tour', tables: { 2027: TCR_WORLD_2027 } as Record<number, Row[]>, numbered: true },
  { series: 'tcr-europe', label: 'TCR Europe', tables: { 2027: TCR_EUROPE_2027 } as Record<number, Row[]>, numbered: true },
  { series: 'btcc', label: 'BTCC', tables: { 2027: BTCC_2027 } as Record<number, Row[]>, numbered: true },
  { series: 'etrc', label: 'Kamion-Eb', tables: { 2027: ETRC_2027 } as Record<number, Row[]>, numbered: true },
  { series: 'gtwc', label: 'GT World Challenge Europe', tables: { 2027: GTWC_2027 } as Record<number, Row[]>, numbered: true },
  { series: 'imsa', label: 'IMSA', tables: { 2027: IMSA_2027 } as Record<number, Row[]>, numbered: true },
  { series: 'n24', label: 'Nürburgringi 24 órás', tables: { 2027: N24_2027 } as Record<number, Row[]>, numbered: false },
] as const;

export const touring: Adapter = {
  source: 'touring',
  label: 'Túraautó (DTM, TCR, BTCC), GT (GTWC Europe, IMSA, Nürburgring 24) és kamion-Eb (naptárközlemények, kézzel átvéve)',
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
                name: s.numbered ? `${r.venue.split(',')[0]} – ${i + 1}. forduló` : s.label,
                startDate: r.start,
                endDate: r.end,
                venue: r.venue,
                country: r.country,
                featured: false,
                source: 'touring',
                sourceUrl: TOURING_URLS[s.series],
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
