import type { SportEvent } from '../types';
import { type Adapter, type FetchContext, dayEvent } from './common';

/**
 * Padel 2027-es naptárai kézi táblából (0 lekérés). 12-15 Laachi: a MAPASZ-naptárt a nemzetközivel együtt rakjuk be.
 *  - Premier Padel (Qatar Airways Premier Padel Tour): 2026-12-22-én jelentették be. Forrás: a premierpadel.com hivatalos
 *    naptárképe (premierpadel-prod S3, content-library 7251e692…png; GitHub Actions futón letöltve 12-28-án). 24 torna + a FIP
 *    két világversenye (Intercontinental Cup, World Cup Pairs). Az Európa Játékok (jún. 21–27., Isztambul) a majors-táblában van.
 *    Csak a főtábla napjai („main draw dates only”). A Mexico Major városa a képen nincs.
 *  - MAPASZ (Magyar Padel Szövetség) 2027-es versenynaptára: Laachi képe 2026-12-15-én (elnökségi döntés 2026.11.30.).
 *    A két hétvégés OB-k (téli és nyári felnőtt) két külön esemény. A MAJOR-tornák helyszíne még nincs kiírva.
 * Változáskor és 2028-hoz ezt a táblát kell frissíteni.
 */
export const PREMIER_PADEL_URL = 'https://premierpadel.com/en/calendar';
export const MAPASZ_URL = 'https://magyarpadel.com';

interface PRow {
  id: string;
  name: string;
  city: string | null;
  country: string;
  start: string;
  end: string;
  /** A FIP saját világversenyei (a hivatalos naptárképen kék sor) külön sorozat. */
  series?: 'fip-padel';
}
const PP = (id: string, name: string, city: string | null, country: string, start: string, end: string, series?: 'fip-padel'): PRow => ({ id, name, city, country, start, end, series });

export const PREMIER_PADEL_2027: PRow[] = [
  PP('abudhabi', 'Abu Dhabi P1', 'Abu Dhabi', 'UAE', '2027-02-15', '2027-02-21'),
  PP('gijon', 'Gijón P2', 'Gijón', 'ESP', '2027-03-01', '2027-03-07'),
  PP('cancun', 'Cancún P2', 'Cancún', 'MEX', '2027-03-15', '2027-03-21'),
  PP('miami', 'Miami P1', 'Miami', 'USA', '2027-03-22', '2027-03-28'),
  PP('qatar', 'Qatar Major', 'Doha', 'QAT', '2027-04-05', '2027-04-10'),
  PP('newgiza', 'NewGiza P2', 'NewGiza (Kairó)', 'EGY', '2027-04-12', '2027-04-17'),
  PP('brussels', 'Brussels P2', 'Brüsszel', 'BEL', '2027-04-19', '2027-04-25'),
  PP('asuncion', 'Asunción P2', 'Asunción', 'PAR', '2027-05-03', '2027-05-09'),
  PP('buenosaires', 'Buenos Aires P1', 'Buenos Aires', 'ARG', '2027-05-10', '2027-05-16'),
  PP('fip-icc', 'FIP Intercontinental Cup', null, 'POR', '2027-05-24', '2027-05-30', 'fip-padel'),
  PP('italy', 'Italy Major', 'Róma (Foro Italico)', 'ITA', '2027-05-31', '2027-06-06'),
  PP('bordeaux', 'Bordeaux P2', 'Bordeaux', 'FRA', '2027-06-14', '2027-06-20'),
  PP('valladolid', 'Valladolid P2', 'Valladolid', 'ESP', '2027-06-28', '2027-07-04'),
  PP('valencia', 'Valencia P1', 'Valencia', 'ESP', '2027-07-12', '2027-07-18'),
  PP('munich', 'Munich P2', 'München (SAP Garden)', 'GER', '2027-07-19', '2027-07-25'),
  PP('london', 'London P1', 'London', 'GBR', '2027-08-02', '2027-08-08'),
  PP('madrid', 'Madrid P1', 'Madrid', 'ESP', '2027-08-30', '2027-09-05'),
  PP('paris', 'Paris Major', 'Párizs', 'FRA', '2027-09-06', '2027-09-12'),
  PP('malaga', 'Málaga P1', 'Málaga', 'ESP', '2027-09-20', '2027-09-26'),
  PP('rotterdam', 'Rotterdam P2', 'Rotterdam', 'NED', '2027-09-27', '2027-10-03'),
  PP('milano', 'Milano P1', 'Milánó', 'ITA', '2027-10-04', '2027-10-10'),
  PP('durban', 'Durban P1', 'Durban', 'RSA', '2027-10-25', '2027-10-31'),
  PP('fip-wc-pairs', 'FIP World Cup Pairs', null, 'KUW', '2027-11-01', '2027-11-07', 'fip-padel'),
  PP('dubai', 'Dubai P1', 'Dubai', 'UAE', '2027-11-08', '2027-11-14'),
  PP('mexico', 'Mexico Major', null, 'MEX', '2027-11-22', '2027-11-28'),
  PP('finals', 'Premier Padel Finals', 'Barcelona', 'ESP', '2027-12-06', '2027-12-12'),
];

export type MapaszCat = 'MAJOR' | 'FINALS' | 'HPT1' | 'HPT2' | 'HPT3' | 'HPT4' | 'JUNIOR' | 'OB';
interface MRow {
  id: string;
  cat: MapaszCat;
  name: string;
  venue: string | null;
  start: string;
  end: string;
}
const M = (id: string, cat: MapaszCat, name: string, venue: string | null, start: string, end: string): MRow => ({ id, cat, name, venue, start, end });

export const MAPASZ_2027: MRow[] = [
  M('01-15-hpt-1', 'HPT1', 'HPT 1', 'Top Padel Városmajor', '2027-01-15', '2027-01-17'),
  M('01-23-hpt-3', 'HPT3', 'HPT 3', 'Padel King Savoya', '2027-01-23', '2027-01-24'),
  M('01-23-junior-hpt', 'JUNIOR', 'Junior HPT', 'Padel Bros Budapest', '2027-01-23', '2027-01-24'),
  M('01-29-teli-felnott-ob-1-hetvege', 'OB', 'Téli felnőtt OB (1. hétvége)', 'Top Padel Városmajor', '2027-01-29', '2027-01-31'),
  M('02-05-teli-felnott-ob-2-hetvege', 'OB', 'Téli felnőtt OB (2. hétvége)', 'Top Padel Városmajor', '2027-02-05', '2027-02-07'),
  M('02-13-hpt-3', 'HPT3', 'HPT 3', 'Top Padel Muskétás', '2027-02-13', '2027-02-14'),
  M('02-13-teli-junior-ob', 'OB', 'Téli junior OB', 'Top Padel Városmajor', '2027-02-13', '2027-02-14'),
  M('02-20-hpt-4', 'HPT4', 'HPT 4', 'Padel King Savoya', '2027-02-20', '2027-02-21'),
  M('02-20-junior-hpt', 'JUNIOR', 'Junior HPT', 'Padel Club Győr', '2027-02-20', '2027-02-21'),
  M('02-27-hpt-2', 'HPT2', 'HPT 2', 'West Padel', '2027-02-27', '2027-02-28'),
  M('02-27-hpt-4', 'HPT4', 'HPT 4', 'Padel King Savoya', '2027-02-27', '2027-02-28'),
  M('03-06-hpt-3', 'HPT3', 'HPT 3', 'Marcal Teniszcentrum', '2027-03-06', '2027-03-07'),
  M('03-06-hpt-4', 'HPT4', 'HPT 4', 'Top Padel Városmajor', '2027-03-06', '2027-03-07'),
  M('03-19-hpt-1', 'HPT1', 'HPT 1', 'Top Padel Városmajor', '2027-03-19', '2027-03-21'),
  M('03-20-junior-hpt', 'JUNIOR', 'Junior HPT', 'Premier Padel Nagyrét', '2027-03-20', '2027-03-21'),
  M('03-27-hpt-3', 'HPT3', 'HPT 3', 'Top Padel Városmajor', '2027-03-27', '2027-03-28'),
  M('04-03-hpt-4', 'HPT4', 'HPT 4', 'Marcal Teniszcentrum', '2027-04-03', '2027-04-04'),
  M('04-03-tavaszi-szenior-ob', 'OB', 'Tavaszi szenior OB', 'Padel King Savoya', '2027-04-03', '2027-04-04'),
  M('04-09-tavaszi-major', 'MAJOR', 'Tavaszi MAJOR', null, '2027-04-09', '2027-04-11'),
  M('04-16-hpt-1', 'HPT1', 'HPT 1', 'Premier Padel Nagyrét', '2027-04-16', '2027-04-18'),
  M('04-17-junior-hpt', 'JUNIOR', 'Junior HPT', 'Római Padel Club', '2027-04-17', '2027-04-18'),
  M('04-24-hpt-2', 'HPT2', 'HPT 2', 'Premier Padel Nagyrét', '2027-04-24', '2027-04-25'),
  M('04-24-hpt-4', 'HPT4', 'HPT 4', 'Padel Master Debrecen', '2027-04-24', '2027-04-25'),
  M('05-01-hpt-3', 'HPT3', 'HPT 3', 'The Club Törökbálint', '2027-05-01', '2027-05-02'),
  M('05-07-junior-hpt', 'JUNIOR', 'Junior HPT', 'Római Padel Club', '2027-05-07', '2027-05-09'),
  M('05-08-hpt-4', 'HPT4', 'HPT 4', 'Bravos', '2027-05-08', '2027-05-09'),
  M('05-28-hpt-1', 'HPT1', 'HPT 1', 'Padel Club Győr', '2027-05-28', '2027-05-30'),
  M('06-05-hpt-2', 'HPT2', 'HPT 2', 'Flow Padel', '2027-06-05', '2027-06-06'),
  M('06-05-hpt-4', 'HPT4', 'HPT 4', 'Top Padel Tihany', '2027-06-05', '2027-06-06'),
  M('06-12-hpt-4', 'HPT4', 'HPT 4', 'Premier Padel Nagyrét', '2027-06-12', '2027-06-13'),
  M('07-02-nyari-major', 'MAJOR', 'Nyári MAJOR', null, '2027-07-02', '2027-07-04'),
  M('07-09-csapat-ob-selejtezo', 'OB', 'Csapat OB selejtező', 'Onyx Padel', '2027-07-09', '2027-07-11'),
  M('07-10-hpt-3', 'HPT3', 'HPT 3', 'Marso Tenisz Centrum', '2027-07-10', '2027-07-11'),
  M('07-16-hpt-1', 'HPT1', 'HPT 1', 'Premier Padel Nagyrét', '2027-07-16', '2027-07-18'),
  M('07-17-junior-hpt', 'JUNIOR', 'Junior HPT', 'Római Padel Club', '2027-07-17', '2027-07-18'),
  M('07-24-hpt-2', 'HPT2', 'HPT 2', 'Fly Padel Club', '2027-07-24', '2027-07-25'),
  M('07-31-hpt-3', 'HPT3', 'HPT 3', 'Padel Club Győr', '2027-07-31', '2027-08-01'),
  M('08-07-hpt-3', 'HPT3', 'HPT 3', 'The Club Törökbálint', '2027-08-07', '2027-08-08'),
  M('08-20-hpt-1', 'HPT1', 'HPT 1', 'Budapest Padel', '2027-08-20', '2027-08-22'),
  M('08-27-nyari-felnott-ob-1-hetvege', 'OB', 'Nyári felnőtt OB (1. hétvége)', 'The Club Törökbálint', '2027-08-27', '2027-08-29'),
  M('09-03-nyari-junior-ob', 'OB', 'Nyári junior OB', 'Padel King Savoya', '2027-09-03', '2027-09-05'),
  M('09-10-nyari-felnott-ob-2-hetvege', 'OB', 'Nyári felnőtt OB (2. hétvége)', 'The Club Törökbálint', '2027-09-10', '2027-09-12'),
  M('09-17-oszi-major', 'MAJOR', 'Őszi MAJOR', null, '2027-09-17', '2027-09-19'),
  M('09-18-junior-hpt', 'JUNIOR', 'Junior HPT', 'Beach Aréna (Csopak)', '2027-09-18', '2027-09-19'),
  M('09-25-hpt-2', 'HPT2', 'HPT 2', 'Flow Padel', '2027-09-25', '2027-09-26'),
  M('10-01-hpt-1', 'HPT1', 'HPT 1', 'Bíró Padel', '2027-10-01', '2027-10-03'),
  M('10-09-hpt-3', 'HPT3', 'HPT 3', 'West Padel', '2027-10-09', '2027-10-10'),
  M('10-22-oszi-szenior-ob', 'OB', 'Őszi szenior OB', 'Padel King Savoya', '2027-10-22', '2027-10-24'),
  M('10-23-hpt-4', 'HPT4', 'HPT 4', 'Top Padel Debrecen', '2027-10-23', '2027-10-24'),
  M('10-30-hpt-3', 'HPT3', 'HPT 3', 'Budapest Padel', '2027-10-30', '2027-10-31'),
  M('11-05-teli-major', 'MAJOR', 'Téli MAJOR', null, '2027-11-05', '2027-11-07'),
  M('11-12-csapat-ob-donto', 'OB', 'Csapat OB döntő', 'Onyx Padel', '2027-11-12', '2027-11-14'),
  M('11-19-junior-hpt', 'JUNIOR', 'Junior HPT', 'Padel Bros Budapest', '2027-11-19', '2027-11-21'),
  M('11-26-hpt-1', 'HPT1', 'HPT 1', 'Padel Bros Budapest', '2027-11-26', '2027-11-28'),
  M('12-04-hpt-2', 'HPT2', 'HPT 2', 'Top Padel Debrecen', '2027-12-04', '2027-12-05'),
  M('12-11-hpt-4', 'HPT4', 'HPT 4', 'Top Padel Muskétás', '2027-12-11', '2027-12-12'),
  M('12-17-mapasz-major-finals', 'FINALS', 'MAPASZ Major Finals', null, '2027-12-17', '2027-12-19'),];

/** A MAJOR- és Finals-tornák nevéből hiányzik a szövetség, ezért kap előtagot; a többi (HPT, OB) önmagában is egyértelmű. */
function mapaszName(r: MRow): string {
  return r.cat === 'MAJOR' ? `MAPASZ ${r.name}` : r.name;
}

const PP_TABLES: Record<number, PRow[]> = { 2027: PREMIER_PADEL_2027 };
const MAPASZ_TABLES: Record<number, MRow[]> = { 2027: MAPASZ_2027 };

export const padel: Adapter = {
  source: 'padel',
  label: 'Padel: Premier Padel és MAPASZ (naptár, kézzel átvéve)',
  async run(ctx: FetchContext): Promise<SportEvent[]> {
    const fetchedAt = ctx.now.toISOString();
    const y = ctx.now.getUTCFullYear();
    const from = new Date(ctx.now.getTime() - 14 * 86400_000).toISOString().slice(0, 10);
    const out: SportEvent[] = [];
    for (const year of [y, y + 1]) {
      for (const r of PP_TABLES[year] ?? []) {
        if (r.end < from) continue;
        out.push(
          dayEvent(
            { id: `padel:pp-${year}-${r.id}`, sport: 'padel', series: r.series ?? 'premier-padel', name: r.name, startDate: r.start, endDate: r.end, venue: r.city, country: r.country, featured: /Major|Finals|FIP/.test(r.name), source: 'padel', sourceUrl: PREMIER_PADEL_URL, fetchedAt },
            ctx.now,
          ),
        );
      }
      for (const r of MAPASZ_TABLES[year] ?? []) {
        if (r.end < from) continue;
        out.push(
          dayEvent(
            { id: `padel:mapasz-${year}-${r.id}`, sport: 'padel', series: 'mapasz', name: mapaszName(r), startDate: r.start, endDate: r.end, venue: r.venue, country: 'HUN', featured: r.cat === 'MAJOR' || r.cat === 'FINALS', source: 'padel', sourceUrl: MAPASZ_URL, fetchedAt },
            ctx.now,
          ),
        );
      }
    }
    return out;
  },
};
