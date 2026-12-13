import type { EventStatus, SportEvent } from '../types';
import { type Adapter, type FetchContext, dayEvent, titleCase } from './common';

export interface MotoGpEvent {
  id: string;
  name: string;
  kind: string;
  status: string;
  date_start: string;
  date_end: string;
  show_in_calendar?: boolean;
  circuit?: { name?: string; country?: string; city?: string } | null;
  url?: string | null;
}

const STATUS: Record<string, EventStatus> = {
  'NOT-STARTED': 'upcoming',
  CURRENT: 'live',
  FINISHED: 'finished',
  CANCELLED: 'cancelled',
  POSTPONED: 'postponed',
};

/** A hivatalos angol név országa → magyar melléknév (a TV-műsor is így írja: „MotoGP: Katari Nagydíj”). */
const GP_HU: Record<string, string> = {
  THAILAND: 'Thaiföldi', QATAR: 'Katari', BRAZIL: 'Brazil', ARGENTINA: 'Argentin', 'THE UNITED STATES': 'Amerikai',
  SPAIN: 'Spanyol', FRANCE: 'Francia', ITALY: 'Olasz', CATALONIA: 'Katalán', 'THE NETHERLANDS': 'Holland', GERMANY: 'Német',
  CZECHIA: 'Cseh', 'GREAT BRITAIN': 'Brit', AUSTRIA: 'Osztrák', 'SAN MARINO AND THE RIMINI RIVIERA': 'San Marinó-i', ARAGON: 'Aragóniai',
  PORTUGAL: 'Portugál', JAPAN: 'Japán', MALAYSIA: 'Maláj', INDONESIA: 'Indonéz', AUSTRALIA: 'Ausztrál', VALENCIA: 'Valenciai',
  HUNGARY: 'Magyar', INDIA: 'Indiai', KAZAKHSTAN: 'Kazah', 'EMILIA-ROMAGNA': 'Emilia-romagnai',
};

/** „GRAND PRIX OF SPAIN” → „Spanyol Nagydíj” (ismeretlennél „Grand Prix of …”); teszteknél „Teszt: Sepang”. */
export function motoGpName(e: Pick<MotoGpEvent, 'name' | 'kind'>): string {
  const n = e.name.trim();
  if (e.kind === 'TEST') {
    const place = titleCase(n.replace(/\s*TEST$/i, ''));
    // „SHAKEDOWN TEST” (csak tesztpilóták és újoncok): helyszín a pálya nevéből.
    if (/^Shakedown$/i.test(place)) return 'Teszt: shakedown';
    return `Teszt: ${place}`;
  }
  const base = n.replace(/^MOTUL\s+/i, '');
  const of = /^GRAND PRIX OF (.+)$/i.exec(base);
  const hu = of ? GP_HU[of[1]!.toUpperCase().trim()] : undefined;
  return hu ? `${hu} Nagydíj` : titleCase(base);
}

/**
 * A MotoGP-naptár élőben nem kérhető le: az api.motogp.pulselive.com és a www.motogp.com a Cloudflare-ről 403-at ad.
 * Ezért a 2027-es naptárt 2026-12-13-án a hivatalos API-ból (ugyanez tölti a www.motogp.com/en/calendar oldalt) táblába vettük át:
 * 22 nagydíj + 5 teszt, a hivatalos esemény-azonosítóval. Szakaszidőket az API még nem ad (schedule üres), azokat a TV-műsor hozza.
 * Változáskor ezt a táblát kell frissíteni (a konténerből a fenti API elérhető); 2028-hoz új átvétel kell.
 */
export const MOTOGP_URL = 'https://www.motogp.com/en/calendar';

interface Row {
  id: string;
  kind: 'GP' | 'TEST';
  name: string;
  start: string;
  end: string;
  venue: string | null;
  country: string | null;
}

export const MOTOGP_2027: Row[] = [
  { id: "91070c61-441c-4bdb-8a1c-979196e44674", kind: 'TEST', name: "SHAKEDOWN TEST", start: '2027-01-29', end: '2027-01-30', venue: "Petronas Sepang International Circuit", country: "Malaysia" },
  { id: "89f05940-52b9-49b8-827d-30f1bb2d4fc9", kind: 'TEST', name: "SEPANG TEST", start: '2027-01-31', end: '2027-02-01', venue: "Petronas Sepang International Circuit", country: "Malaysia" },
  { id: "18908c3a-29d3-4900-912c-f5621b08c647", kind: 'TEST', name: "BURIRAM TEST", start: '2027-02-06', end: '2027-02-07', venue: "Chang International Circuit", country: "Thailand" },
  { id: "1f0cf494-7a18-4e0e-9ef0-890125eb1441", kind: 'TEST', name: "JEREZ MOTO3 TEST", start: '2027-02-18', end: '2027-02-19', venue: "Circuito de Jerez - Ángel Nieto", country: "Spain" },
  { id: "d3377e25-c98a-4aca-b128-2f3842a7c3d7", kind: 'TEST', name: "JEREZ MOTO2 TEST", start: '2027-02-20', end: '2027-02-21', venue: "Circuito de Jerez - Ángel Nieto", country: "Spain" },
  { id: "8ab8c4e8-5069-499c-a330-42176595b117", kind: 'GP', name: "GRAND PRIX OF THAILAND", start: '2027-03-05', end: '2027-03-07', venue: "Chang International Circuit", country: "Thailand" },
  { id: "e1d60873-b02b-4f4b-bb8c-a7a6c5636d46", kind: 'GP', name: "GRAND PRIX OF QATAR", start: '2027-03-12', end: '2027-03-14', venue: "Lusail International Circuit", country: "Qatar" },
  { id: "bf5f3555-1a6a-4f3c-9855-eaaeaae5dec0", kind: 'GP', name: "GRAND PRIX OF BRAZIL", start: '2027-04-02', end: '2027-04-04', venue: "Autódromo Internacional de Goiânia – Ayrton Senna", country: "Brazil" },
  { id: "c10a7ebf-311d-4ad4-9e70-5cdedb820d0e", kind: 'GP', name: "GRAND PRIX OF ARGENTINA", start: '2027-04-09', end: '2027-04-11', venue: "Autódromo Oscar y Juan Gálvez", country: "Argentina" },
  { id: "40e6cf1f-72ea-4d93-8e47-3bfbdbcb7482", kind: 'GP', name: "GRAND PRIX OF THE UNITED STATES", start: '2027-04-23', end: '2027-04-25', venue: "Circuit Of The Americas", country: "United States" },
  { id: "a86a970e-bcb1-4f61-a401-6a1d440537a3", kind: 'GP', name: "GRAND PRIX OF SPAIN", start: '2027-05-07', end: '2027-05-09', venue: "Circuito de Jerez - Ángel Nieto", country: "Spain" },
  { id: "4a935298-8a46-4435-9bdb-2a6e0dfac50b", kind: 'GP', name: "GRAND PRIX OF FRANCE", start: '2027-05-14', end: '2027-05-16', venue: "Le Mans", country: "France" },
  { id: "2dc1370c-ddde-46ad-aae0-556f6660b015", kind: 'GP', name: "GRAND PRIX OF ITALY", start: '2027-05-28', end: '2027-05-30', venue: "Autodromo Internazionale del Mugello", country: "Italy" },
  { id: "87010858-4f81-4546-9cfb-2bc0684cc849", kind: 'GP', name: "GRAND PRIX OF CATALONIA", start: '2027-06-11', end: '2027-06-13', venue: "Circuit de Barcelona-Catalunya", country: "Spain" },
  { id: "42712efa-4a99-4af3-8869-66197fc5248c", kind: 'GP', name: "GRAND PRIX OF THE NETHERLANDS", start: '2027-06-25', end: '2027-06-27', venue: "TT Circuit Assen", country: "Netherlands" },
  { id: "5c4fc7f1-eeca-4f47-b6ef-9187d17da865", kind: 'GP', name: "GRAND PRIX OF GERMANY", start: '2027-07-09', end: '2027-07-11', venue: "Sachsenring", country: "Germany" },
  { id: "519574ff-f733-4630-bbc8-5c8ae7040d16", kind: 'GP', name: "GRAND PRIX OF CZECHIA", start: '2027-07-16', end: '2027-07-18', venue: "CREDITAS Autodrom Brno", country: "Czechia" },
  { id: "adb67418-cf62-4369-b074-e998c2e0d951", kind: 'GP', name: "GRAND PRIX OF GREAT BRITAIN", start: '2027-08-13', end: '2027-08-15', venue: "Silverstone Circuit", country: "United Kingdom" },
  { id: "4cbd9219-9732-4f03-9a45-e3dac1d669f4", kind: 'GP', name: "GRAND PRIX OF AUSTRIA", start: '2027-08-27', end: '2027-08-29', venue: "Red Bull Ring - Spielberg", country: "Austria" },
  { id: "4e69f9e9-fb52-4549-ac1e-1177500d33f8", kind: 'GP', name: "GRAND PRIX OF SAN MARINO AND THE RIMINI RIVIERA", start: '2027-09-10', end: '2027-09-12', venue: "Misano World Circuit Marco Simoncelli", country: "Italy" },
  { id: "f119aae5-3e39-4cf3-9801-9fdec5b5c651", kind: 'GP', name: "GRAND PRIX OF ARAGON", start: '2027-09-17', end: '2027-09-19', venue: "MotorLand Aragón", country: "Spain" },
  { id: "211e69f0-b521-4df4-95c8-7f890b878a2b", kind: 'GP', name: "GRAND PRIX OF PORTUGAL", start: '2027-10-01', end: '2027-10-03', venue: "Autódromo Internacional do Algarve", country: "Portugal" },
  { id: "8a664b84-83d8-4eee-9425-e2e9f8af4da5", kind: 'GP', name: "GRAND PRIX OF JAPAN", start: '2027-10-15', end: '2027-10-17', venue: "Mobility Resort Motegi", country: "Japan" },
  { id: "440d38d4-f8db-41fc-810d-a0eb6edcbe7f", kind: 'GP', name: "GRAND PRIX OF MALAYSIA", start: '2027-10-22', end: '2027-10-24', venue: "Petronas Sepang International Circuit", country: "Malaysia" },
  { id: "5eabdb09-9562-48c5-b570-95f45340662c", kind: 'GP', name: "GRAND PRIX OF INDONESIA", start: '2027-10-29', end: '2027-10-31', venue: "Pertamina Mandalika International Circuit", country: "Indonesia" },
  { id: "de1c5927-dde4-4b23-ae70-7e2ab9320bf7", kind: 'GP', name: "GRAND PRIX OF AUSTRALIA", start: '2027-11-12', end: '2027-11-14', venue: "Adelaide Street Circuit", country: "Australia" },
  { id: "196eecc2-c3c7-41d5-a472-fbe01d8515bb", kind: 'GP', name: "GRAND PRIX OF VALENCIA", start: '2027-11-26', end: '2027-11-28', venue: "Circuit Ricardo Tormo", country: "Spain" },
];

const TABLES: Record<number, Row[]> = { 2027: MOTOGP_2027 };

/** A hivatalos API listájából esemény (élő lekéréshez és a tábla frissítéséhez). */
export function motoGpFromApi(list: MotoGpEvent[], now: Date): SportEvent[] {
  const fetchedAt = now.toISOString();
  const out: SportEvent[] = [];
  for (const e of list) {
    if (e.show_in_calendar === false) continue;
    // A dátum a pálya helyi napja („2027-03-05T08:00:00+07:00” → 2027-03-05).
    const status = STATUS[e.status];
    out.push(
      dayEvent(
        {
          id: `motogp:${e.id}`,
          sport: 'motorsport',
          series: 'motogp',
          name: motoGpName(e),
          startDate: e.date_start.slice(0, 10),
          endDate: e.date_end.slice(0, 10),
          venue: e.circuit?.name ?? null,
          country: e.circuit?.country ?? null,
          status: status === 'upcoming' || status === 'finished' ? null : (status ?? null),
          featured: false,
          source: 'motogp',
          sourceUrl: MOTOGP_URL,
          fetchedAt,
        },
        now,
      ),
    );
  }
  return out;
}

export const motoGp: Adapter = {
  source: 'motogp',
  label: 'MotoGP naptár (motogp.com, táblából)',
  async run(ctx: FetchContext): Promise<SportEvent[]> {
    const y = ctx.now.getUTCFullYear();
    const from = new Date(ctx.now.getTime() - 14 * 86400_000).toISOString().slice(0, 10);
    const rows: MotoGpEvent[] = [];
    for (const year of [y, y + 1])
      for (const r of TABLES[year] ?? []) {
        if (r.end < from) continue;
        rows.push({ id: r.id, name: r.name, kind: r.kind, status: 'NOT-STARTED', date_start: r.start, date_end: r.end, circuit: { name: r.venue ?? undefined, country: r.country ?? undefined } });
      }
    return motoGpFromApi(rows, ctx.now);
  },
};
