import type { Participant, SportEvent } from '../types';
import { huCountryFromIoc } from '../ioc';
import { type Adapter, type FetchContext, dayEvent, timedEvent } from './common';

/**
 * Gyephoki (FIH) – statikus tábla, 0 lekérés. Gépi forrás nincs: az ESPN field-hockey 400-at ad.
 *
 * 1) FIH Pro League 2026–27 (férfi és női, 2026-12-08 – 2027-06-27): minden meccs pontos idővel és helyszínnel.
 *    Forrás: a Wikipédia „2026–27 Men's / Women's FIH Pro League” lapjainak menetrendje (2026-12-13-i állapot),
 *    amely az FIH hivatalos menetrendjét (tms.fih.ch) veszi át. A lap helyi időt ad; a helyszín időzónájával
 *    UTC-re számoltuk át (egyszeri átvétel). A rosariói női forduló kezdési ideje még nincs
 *    kiírva: ezek napra pontos események.
 * 2) Felnőtt tornák 2027-ben: az FIH hivatalos naptára, www.fih.hockey/static-assets/pdf/calendar-2027.pdf
 *    (Laachi küldte 2026-12-13-án; a PDF Pro League-fordulót és vb-t nem tartalmaz). Csak a felnőtt, első osztályú
 *    nemzetközi tornák: Eb (London), Pánamerikai Játékok (Lima), Euro Hockey League Final12 (helyszín még nincs).
 *    Az utánpótlás-, terem-, B/C-divíziós és klub-teremtornák kimaradnak.
 * Változáskor ezt a táblát kell frissíteni; a 2027–28-as Pro League-hez új átvétel kell.
 */
export const FIH_PDF_URL = 'https://www.fih.hockey/static-assets/pdf/calendar-2027.pdf';
const PL_URL = {
  m: "https://en.wikipedia.org/wiki/2026%E2%80%9327_Men%27s_FIH_Pro_League",
  w: "https://en.wikipedia.org/wiki/2026%E2%80%9327_Women%27s_FIH_Pro_League",
};

const VENUES: Record<string, { venue: string; country: string }> = {
  cordoba: { venue: 'Estadio de Hockey Soledad García, Córdoba', country: 'ARG' },
  rosario: { venue: 'Estadio Mundialista Luciana Aymar, Rosario', country: 'ARG' },
  valencia: { venue: 'Campo de Hockey Tarongers, Valencia', country: 'ESP' },
  goldcoast: { venue: 'Gold Coast Hockey Centre, Gold Coast', country: 'AUS' },
  rajgir: { venue: 'Rajgir Sports Complex, Rajgir', country: 'IND' },
  rourkela: { venue: 'Birsa Munda International Hockey Stadium, Rourkela', country: 'IND' },
  berlin: { venue: 'Ernst-Reuter-Sportfeld, Berlin', country: 'GER' },
  wavre: { venue: 'Belfius Hockey Arena, Wavre', country: 'BEL' },
  utrecht: { venue: 'SV Kampong, Utrecht', country: 'NED' },
  denbosch: { venue: "HC 's-Hertogenbosch, 's-Hertogenbosch", country: 'NED' },
  hamburg: { venue: 'Hamburger Polo Club, Hamburg', country: 'GER' },
};

/** g: m = férfi, w = női; at: kezdés UTC-ben; day: csak a nap ismert (helyi nap); h/a: hazai/vendég (NOB-kód). */
export interface ProLeagueRow {
  g: 'm' | 'w';
  at?: string;
  day?: string;
  h: string;
  a: string;
  v: keyof typeof VENUES;
}

export const PRO_LEAGUE_2026_27: ProLeagueRow[] = [
  { g: 'm', at: '2026-12-08T22:00Z', h: 'FRA', a: 'GBR', v: 'cordoba' },
  { g: 'w', at: '2026-12-09T00:30Z', h: 'CHN', a: 'GBR', v: 'cordoba' },
  { g: 'm', at: '2026-12-09T22:00Z', h: 'ARG', a: 'FRA', v: 'cordoba' },
  { g: 'w', at: '2026-12-10T00:30Z', h: 'ARG', a: 'CHN', v: 'cordoba' },
  { g: 'm', at: '2026-12-10T22:00Z', h: 'ARG', a: 'GBR', v: 'cordoba' },
  { g: 'w', at: '2026-12-11T00:30Z', h: 'ARG', a: 'GBR', v: 'cordoba' },
  { g: 'm', at: '2026-12-11T22:00Z', h: 'GBR', a: 'FRA', v: 'cordoba' },
  { g: 'w', at: '2026-12-12T00:30Z', h: 'GBR', a: 'CHN', v: 'cordoba' },
  { g: 'm', at: '2026-12-12T22:00Z', h: 'ARG', a: 'FRA', v: 'cordoba' },
  { g: 'w', at: '2026-12-13T00:30Z', h: 'ARG', a: 'CHN', v: 'cordoba' },
  { g: 'm', at: '2026-12-13T22:00Z', h: 'ARG', a: 'GBR', v: 'cordoba' },
  { g: 'w', at: '2026-12-14T00:30Z', h: 'ARG', a: 'GBR', v: 'cordoba' },
  { g: 'w', at: '2026-12-14T11:00Z', h: 'NED', a: 'BEL', v: 'valencia' },
  { g: 'm', at: '2026-12-14T13:30Z', h: 'NED', a: 'BEL', v: 'valencia' },
  { g: 'w', at: '2026-12-14T16:00Z', h: 'ESP', a: 'GER', v: 'valencia' },
  { g: 'm', at: '2026-12-14T18:30Z', h: 'ESP', a: 'GER', v: 'valencia' },
  { g: 'w', at: '2026-12-16T11:00Z', h: 'BEL', a: 'GER', v: 'valencia' },
  { g: 'm', at: '2026-12-16T13:30Z', h: 'BEL', a: 'GER', v: 'valencia' },
  { g: 'w', at: '2026-12-16T16:00Z', h: 'ESP', a: 'NED', v: 'valencia' },
  { g: 'm', at: '2026-12-16T18:30Z', h: 'ESP', a: 'NED', v: 'valencia' },
  { g: 'w', at: '2026-12-17T12:00Z', h: 'GER', a: 'NED', v: 'valencia' },
  { g: 'm', at: '2026-12-17T14:30Z', h: 'GER', a: 'NED', v: 'valencia' },
  { g: 'w', at: '2026-12-17T17:00Z', h: 'ESP', a: 'BEL', v: 'valencia' },
  { g: 'm', at: '2026-12-17T19:30Z', h: 'ESP', a: 'BEL', v: 'valencia' },
  { g: 'm', at: '2026-12-19T11:00Z', h: 'BEL', a: 'NED', v: 'valencia' },
  { g: 'w', at: '2026-12-19T13:30Z', h: 'BEL', a: 'NED', v: 'valencia' },
  { g: 'w', at: '2026-12-19T16:00Z', h: 'ESP', a: 'GER', v: 'valencia' },
  { g: 'm', at: '2026-12-19T18:30Z', h: 'ESP', a: 'GER', v: 'valencia' },
  { g: 'w', at: '2026-12-20T12:00Z', h: 'GER', a: 'BEL', v: 'valencia' },
  { g: 'm', at: '2026-12-20T14:30Z', h: 'GER', a: 'BEL', v: 'valencia' },
  { g: 'w', at: '2026-12-20T17:00Z', h: 'ESP', a: 'NED', v: 'valencia' },
  { g: 'm', at: '2026-12-20T19:30Z', h: 'ESP', a: 'NED', v: 'valencia' },
  { g: 'w', at: '2026-12-22T08:00Z', h: 'NED', a: 'GER', v: 'valencia' },
  { g: 'm', at: '2026-12-22T10:30Z', h: 'NED', a: 'GER', v: 'valencia' },
  { g: 'w', at: '2026-12-22T13:00Z', h: 'ESP', a: 'BEL', v: 'valencia' },
  { g: 'm', at: '2026-12-22T15:30Z', h: 'ESP', a: 'BEL', v: 'valencia' },
  { g: 'w', day: '2027-02-09', h: 'IND', a: 'GER', v: 'rosario' },
  { g: 'w', day: '2027-02-10', h: 'ARG', a: 'IND', v: 'rosario' },
  { g: 'w', day: '2027-02-11', h: 'ARG', a: 'GER', v: 'rosario' },
  { g: 'w', day: '2027-02-12', h: 'GER', a: 'IND', v: 'rosario' },
  { g: 'w', at: '2027-02-13T00:00Z', h: 'BEL', a: 'CHN', v: 'goldcoast' },
  { g: 'm', at: '2027-02-13T02:30Z', h: 'BEL', a: 'FRA', v: 'goldcoast' },
  { g: 'w', at: '2027-02-13T05:00Z', h: 'AUS', a: 'NED', v: 'goldcoast' },
  { g: 'm', at: '2027-02-13T07:30Z', h: 'AUS', a: 'NED', v: 'goldcoast' },
  { g: 'm', at: '2027-02-13T14:00Z', h: 'IND', a: 'GER', v: 'rajgir' },
  { g: 'w', day: '2027-02-13', h: 'ARG', a: 'IND', v: 'rosario' },
  { g: 'w', at: '2027-02-14T01:30Z', h: 'NED', a: 'CHN', v: 'goldcoast' },
  { g: 'w', at: '2027-02-14T04:00Z', h: 'AUS', a: 'BEL', v: 'goldcoast' },
  { g: 'm', at: '2027-02-14T06:30Z', h: 'AUS', a: 'BEL', v: 'goldcoast' },
  { g: 'm', at: '2027-02-14T09:00Z', h: 'NED', a: 'FRA', v: 'goldcoast' },
  { g: 'm', at: '2027-02-14T14:00Z', h: 'ARG', a: 'GER', v: 'rajgir' },
  { g: 'w', day: '2027-02-14', h: 'ARG', a: 'GER', v: 'rosario' },
  { g: 'm', at: '2027-02-15T14:00Z', h: 'IND', a: 'ARG', v: 'rajgir' },
  { g: 'm', at: '2027-02-16T06:30Z', h: 'AUS', a: 'FRA', v: 'goldcoast' },
  { g: 'w', at: '2027-02-16T09:00Z', h: 'AUS', a: 'CHN', v: 'goldcoast' },
  { g: 'm', at: '2027-02-16T14:00Z', h: 'IND', a: 'GER', v: 'rajgir' },
  { g: 'm', at: '2027-02-17T06:30Z', h: 'AUS', a: 'FRA', v: 'goldcoast' },
  { g: 'w', at: '2027-02-17T09:00Z', h: 'AUS', a: 'CHN', v: 'goldcoast' },
  { g: 'm', at: '2027-02-17T14:00Z', h: 'GER', a: 'ARG', v: 'rajgir' },
  { g: 'm', at: '2027-02-18T14:00Z', h: 'IND', a: 'ARG', v: 'rajgir' },
  { g: 'w', at: '2027-02-20T00:00Z', h: 'CHN', a: 'BEL', v: 'goldcoast' },
  { g: 'm', at: '2027-02-20T02:30Z', h: 'FRA', a: 'BEL', v: 'goldcoast' },
  { g: 'w', at: '2027-02-20T05:00Z', h: 'AUS', a: 'NED', v: 'goldcoast' },
  { g: 'm', at: '2027-02-20T07:30Z', h: 'AUS', a: 'NED', v: 'goldcoast' },
  { g: 'w', at: '2027-02-21T01:30Z', h: 'CHN', a: 'NED', v: 'goldcoast' },
  { g: 'w', at: '2027-02-21T04:00Z', h: 'AUS', a: 'BEL', v: 'goldcoast' },
  { g: 'm', at: '2027-02-21T06:30Z', h: 'AUS', a: 'BEL', v: 'goldcoast' },
  { g: 'm', at: '2027-02-21T09:00Z', h: 'FRA', a: 'NED', v: 'goldcoast' },
  { g: 'w', at: '2027-02-23T11:30Z', h: 'IND', a: 'GBR', v: 'rourkela' },
  { g: 'm', at: '2027-02-23T14:00Z', h: 'IND', a: 'GBR', v: 'rourkela' },
  { g: 'w', at: '2027-02-24T11:30Z', h: 'GBR', a: 'ESP', v: 'rourkela' },
  { g: 'm', at: '2027-02-24T14:00Z', h: 'GBR', a: 'ESP', v: 'rourkela' },
  { g: 'w', at: '2027-02-25T11:30Z', h: 'IND', a: 'ESP', v: 'rourkela' },
  { g: 'm', at: '2027-02-25T14:00Z', h: 'IND', a: 'ESP', v: 'rourkela' },
  { g: 'w', at: '2027-02-26T11:30Z', h: 'IND', a: 'GBR', v: 'rourkela' },
  { g: 'm', at: '2027-02-26T14:00Z', h: 'IND', a: 'GBR', v: 'rourkela' },
  { g: 'w', at: '2027-02-27T11:30Z', h: 'ESP', a: 'GBR', v: 'rourkela' },
  { g: 'm', at: '2027-02-27T14:00Z', h: 'ESP', a: 'GBR', v: 'rourkela' },
  { g: 'w', at: '2027-02-28T11:30Z', h: 'IND', a: 'ESP', v: 'rourkela' },
  { g: 'm', at: '2027-02-28T14:00Z', h: 'IND', a: 'ESP', v: 'rourkela' },
  { g: 'w', at: '2027-06-12T09:00Z', h: 'IND', a: 'CHN', v: 'berlin' },
  { g: 'm', at: '2027-06-12T11:30Z', h: 'IND', a: 'FRA', v: 'berlin' },
  { g: 'w', at: '2027-06-12T14:00Z', h: 'GER', a: 'AUS', v: 'berlin' },
  { g: 'w', at: '2027-06-12T15:30Z', h: 'BEL', a: 'GBR', v: 'wavre' },
  { g: 'm', at: '2027-06-12T17:00Z', h: 'GER', a: 'AUS', v: 'berlin' },
  { g: 'm', at: '2027-06-12T18:00Z', h: 'BEL', a: 'GBR', v: 'wavre' },
  { g: 'w', at: '2027-06-13T08:00Z', h: 'CHN', a: 'IND', v: 'berlin' },
  { g: 'm', at: '2027-06-13T10:30Z', h: 'FRA', a: 'IND', v: 'berlin' },
  { g: 'w', at: '2027-06-13T13:00Z', h: 'GER', a: 'AUS', v: 'berlin' },
  { g: 'w', at: '2027-06-13T15:30Z', h: 'BEL', a: 'GBR', v: 'wavre' },
  { g: 'm', at: '2027-06-13T16:00Z', h: 'GER', a: 'AUS', v: 'berlin' },
  { g: 'm', at: '2027-06-13T18:00Z', h: 'BEL', a: 'GBR', v: 'wavre' },
  { g: 'w', at: '2027-06-15T10:00Z', h: 'AUS', a: 'IND', v: 'berlin' },
  { g: 'w', at: '2027-06-15T10:30Z', h: 'ESP', a: 'ARG', v: 'utrecht' },
  { g: 'm', at: '2027-06-15T13:00Z', h: 'ESP', a: 'ARG', v: 'utrecht' },
  { g: 'm', at: '2027-06-15T13:30Z', h: 'AUS', a: 'IND', v: 'berlin' },
  { g: 'w', at: '2027-06-15T15:30Z', h: 'GBR', a: 'NED', v: 'utrecht' },
  { g: 'w', at: '2027-06-15T16:00Z', h: 'GER', a: 'CHN', v: 'berlin' },
  { g: 'm', at: '2027-06-15T18:00Z', h: 'GBR', a: 'NED', v: 'utrecht' },
  { g: 'm', at: '2027-06-15T18:30Z', h: 'GER', a: 'FRA', v: 'berlin' },
  { g: 'w', at: '2027-06-16T10:00Z', h: 'IND', a: 'AUS', v: 'berlin' },
  { g: 'w', at: '2027-06-16T10:30Z', h: 'ARG', a: 'ESP', v: 'utrecht' },
  { g: 'm', at: '2027-06-16T13:00Z', h: 'ARG', a: 'ESP', v: 'utrecht' },
  { g: 'm', at: '2027-06-16T13:30Z', h: 'IND', a: 'AUS', v: 'berlin' },
  { g: 'w', at: '2027-06-16T15:30Z', h: 'NED', a: 'GBR', v: 'utrecht' },
  { g: 'w', at: '2027-06-16T16:00Z', h: 'GER', a: 'CHN', v: 'berlin' },
  { g: 'm', at: '2027-06-16T18:00Z', h: 'NED', a: 'GBR', v: 'utrecht' },
  { g: 'm', at: '2027-06-16T18:30Z', h: 'GER', a: 'FRA', v: 'berlin' },
  { g: 'w', at: '2027-06-19T09:00Z', h: 'AUS', a: 'GBR', v: 'wavre' },
  { g: 'm', at: '2027-06-19T11:30Z', h: 'BEL', a: 'ARG', v: 'wavre' },
  { g: 'w', at: '2027-06-19T14:00Z', h: 'BEL', a: 'ARG', v: 'wavre' },
  { g: 'm', at: '2027-06-19T16:30Z', h: 'AUS', a: 'GBR', v: 'wavre' },
  { g: 'w', at: '2027-06-20T09:00Z', h: 'GBR', a: 'AUS', v: 'wavre' },
  { g: 'm', at: '2027-06-20T11:30Z', h: 'BEL', a: 'ARG', v: 'wavre' },
  { g: 'w', at: '2027-06-20T14:00Z', h: 'BEL', a: 'ARG', v: 'wavre' },
  { g: 'm', at: '2027-06-20T16:30Z', h: 'GBR', a: 'AUS', v: 'wavre' },
  { g: 'w', at: '2027-06-22T11:00Z', h: 'ARG', a: 'AUS', v: 'wavre' },
  { g: 'w', at: '2027-06-22T13:30Z', h: 'CHN', a: 'ESP', v: 'wavre' },
  { g: 'w', at: '2027-06-22T15:30Z', h: 'NED', a: 'IND', v: 'denbosch' },
  { g: 'm', at: '2027-06-22T16:00Z', h: 'AUS', a: 'ARG', v: 'wavre' },
  { g: 'm', at: '2027-06-22T18:00Z', h: 'NED', a: 'IND', v: 'denbosch' },
  { g: 'm', at: '2027-06-22T18:30Z', h: 'FRA', a: 'ESP', v: 'wavre' },
  { g: 'w', at: '2027-06-23T07:30Z', h: 'AUS', a: 'ARG', v: 'wavre' },
  { g: 'w', at: '2027-06-23T10:00Z', h: 'ESP', a: 'CHN', v: 'wavre' },
  { g: 'w', at: '2027-06-23T15:30Z', h: 'NED', a: 'IND', v: 'denbosch' },
  { g: 'm', at: '2027-06-23T16:30Z', h: 'AUS', a: 'ARG', v: 'wavre' },
  { g: 'm', at: '2027-06-23T18:00Z', h: 'NED', a: 'IND', v: 'denbosch' },
  { g: 'm', at: '2027-06-23T19:00Z', h: 'ESP', a: 'FRA', v: 'wavre' },
  { g: 'w', at: '2027-06-26T09:00Z', h: 'AUS', a: 'ESP', v: 'wavre' },
  { g: 'w', at: '2027-06-26T11:30Z', h: 'BEL', a: 'IND', v: 'wavre' },
  { g: 'w', at: '2027-06-26T12:00Z', h: 'GER', a: 'GBR', v: 'hamburg' },
  { g: 'w', at: '2027-06-26T12:00Z', h: 'NED', a: 'ARG', v: 'denbosch' },
  { g: 'm', at: '2027-06-26T14:00Z', h: 'AUS', a: 'ESP', v: 'wavre' },
  { g: 'm', at: '2027-06-26T14:30Z', h: 'NED', a: 'ARG', v: 'denbosch' },
  { g: 'm', at: '2027-06-26T15:00Z', h: 'GER', a: 'GBR', v: 'hamburg' },
  { g: 'm', at: '2027-06-26T16:30Z', h: 'BEL', a: 'IND', v: 'wavre' },
  { g: 'w', at: '2027-06-27T09:00Z', h: 'ESP', a: 'AUS', v: 'wavre' },
  { g: 'w', at: '2027-06-27T11:00Z', h: 'GER', a: 'GBR', v: 'hamburg' },
  { g: 'w', at: '2027-06-27T11:00Z', h: 'NED', a: 'ARG', v: 'denbosch' },
  { g: 'w', at: '2027-06-27T11:30Z', h: 'BEL', a: 'IND', v: 'wavre' },
  { g: 'm', at: '2027-06-27T13:30Z', h: 'NED', a: 'ARG', v: 'denbosch' },
  { g: 'm', at: '2027-06-27T14:00Z', h: 'GER', a: 'GBR', v: 'hamburg' },
  { g: 'm', at: '2027-06-27T14:00Z', h: 'ESP', a: 'AUS', v: 'wavre' },
  { g: 'm', at: '2027-06-27T16:30Z', h: 'BEL', a: 'IND', v: 'wavre' },
];

interface TourRow {
  id: string;
  name: string;
  start: string;
  end: string;
  venue: string | null;
  country: string | null;
  series: 'fih-champs' | 'fih-club';
}

/** A PDF szerint (TBC jelöléssel) – a férfi és a női torna ugyanakkor, ugyanott van, ezért egy esemény. */
export const FIH_TOURNAMENTS_2027: TourRow[] = [
  { id: '2027-ehl-final12', name: 'Euro Hockey League Final12 (férfi és női)', start: '2027-03-24', end: '2027-03-29', venue: null, country: null, series: 'fih-club' },
  { id: '2027-panam', name: 'Pánamerikai Játékok, gyephoki (férfi és női)', start: '2027-07-23', end: '2027-08-08', venue: 'Lima', country: 'PER', series: 'fih-champs' },
  { id: '2027-euro', name: 'Gyephoki-Európa-bajnokság (férfi és női)', start: '2027-07-28', end: '2027-08-08', venue: 'London', country: 'ENG', series: 'fih-champs' },
];

const HU_NAME: Record<string, string> = { GBR: 'Nagy-Britannia', ENG: 'Anglia' };
const team = (code: string): Participant => ({ name: HU_NAME[code] ?? huCountryFromIoc(code) ?? code, country: code });
const GENDER = { m: 'Férfiak', w: 'Nők' } as const;

export const fih: Adapter = {
  source: 'fih',
  label: 'Gyephoki (FIH naptár és Pro League-menetrend, kézzel átvéve)',
  async run(ctx: FetchContext): Promise<SportEvent[]> {
    const fetchedAt = ctx.now.toISOString();
    const from = new Date(ctx.now.getTime() - 14 * 86400_000).toISOString().slice(0, 10);
    const out: SportEvent[] = [];
    for (const r of PRO_LEAGUE_2026_27) {
      const date = r.at?.slice(0, 10) ?? r.day!;
      if (date < from) continue;
      const parts = [team(r.h), team(r.a)];
      const base = {
        id: `fih:pl2627-${r.g}-${date}-${r.h}-${r.a}`.toLowerCase(),
        sport: 'fieldhockey' as const,
        series: 'fih-pro-league',
        name: `${GENDER[r.g]}: ${parts[0]!.name} – ${parts[1]!.name}`,
        venue: VENUES[r.v]!.venue,
        country: VENUES[r.v]!.country,
        participants: parts,
        source: 'fih' as const,
        sourceUrl: PL_URL[r.g],
        fetchedAt,
      };
      out.push(r.at ? timedEvent({ ...base, start: r.at.replace('Z', ':00Z'), end: null, assumeMinutes: 120 }, ctx.now) : dayEvent({ ...base, startDate: r.day!, endDate: r.day! }, ctx.now));
    }
    for (const r of FIH_TOURNAMENTS_2027) {
      if (r.end < from) continue;
      out.push(
        dayEvent(
          { id: `fih:${r.id}`, sport: 'fieldhockey', series: r.series, name: r.name, startDate: r.start, endDate: r.end, venue: r.venue, country: r.country, featured: r.series === 'fih-champs', source: 'fih', sourceUrl: FIH_PDF_URL, fetchedAt },
          ctx.now,
        ),
      );
    }
    return out;
  },
};
