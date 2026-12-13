import type { SportEvent } from '../types';
import { type Adapter, type FetchContext, dayEvent } from './common';

/**
 * World Taekwondo 2027-es eseménynaptára: worldtaekwondo.org/calendar/event-calendar/list?typeCd=TW&year=2027.
 * A lista a böngészőben, a háttérből tölt be (belső hívás, nem használjuk); Laachi 2026-12-13-án elmentette
 * az oldalt (.mht, 97 esemény), ebből vettük át kézzel. Benne: felnőtt vb, Grand Prix (+ döntő), Grand Prix Challenge,
 * Grand Slam Champions Series, felnőtt Eb (olimpiai súlycsoportok). Kimarad: poomsae, kadett, junior, para, virtuális,
 * csapat-vk, nyílt versenyek, és ami csak hónapra pontos (Európa Játékok: „June”). Magyar rendezés 2027-re nincs.
 * Változáskor ezt a táblát kell frissíteni; 2028-hoz új mentés kell.
 */
export const WT_URL = 'https://www.worldtaekwondo.org/calendar/event-calendar/list?typeCd=TW&year=2027';

interface Row {
  id: string;
  name: string;
  start: string;
  end: string;
  venue: string | null;
  country: string | null;
  series: 'tkd-champs' | 'tkd-gp';
  featured: boolean;
}

export const WT_2027: Row[] = [
  { id: 'gpc-pune', name: 'Taekwondo Grand Prix Challenge', start: '2027-02-12', end: '2027-02-14', venue: 'Pune', country: 'IND', series: 'tkd-gp', featured: false },
  { id: 'gpc-samarkand', name: 'Taekwondo Grand Prix Challenge', start: '2027-05-21', end: '2027-05-23', venue: 'Szamarkand', country: 'UZB', series: 'tkd-gp', featured: false },
  { id: 'gp-roma', name: 'Taekwondo Grand Prix', start: '2027-06-03', end: '2027-06-06', venue: 'Róma', country: 'ITA', series: 'tkd-gp', featured: true },
  { id: 'vb-astana', name: 'Taekwondo-világbajnokság', start: '2027-07-07', end: '2027-07-13', venue: 'Asztana', country: 'KAZ', series: 'tkd-champs', featured: true },
  { id: 'gpc-muju', name: 'Taekwondo Grand Prix Challenge', start: '2027-08-14', end: '2027-08-16', venue: 'Muju', country: 'KOR', series: 'tkd-gp', featured: false },
  { id: 'gp-paris', name: 'Taekwondo Grand Prix', start: '2027-08-26', end: '2027-08-29', venue: 'Párizs', country: 'FRA', series: 'tkd-gp', featured: true },
  { id: 'eb-owc', name: 'Taekwondo Európa-bajnokság (olimpiai súlycsoportok, helyszín később)', start: '2027-10-16', end: '2027-10-17', venue: null, country: null, series: 'tkd-champs', featured: true },
  { id: 'gp-manchester', name: 'Taekwondo Grand Prix', start: '2027-10-21', end: '2027-10-24', venue: 'Manchester', country: 'GBR', series: 'tkd-gp', featured: true },
  { id: 'gp-final', name: 'Taekwondo Grand Prix, döntő', start: '2027-12-03', end: '2027-12-05', venue: "Tai'an", country: 'CHN', series: 'tkd-gp', featured: true },
  { id: 'gs-wuxi', name: 'Taekwondo Grand Slam Champions Series', start: '2027-12-12', end: '2027-12-13', venue: 'Vuhszi', country: 'CHN', series: 'tkd-gp', featured: false },
];

const TABLES: Record<number, Row[]> = { 2027: WT_2027 };

export const wt: Adapter = {
  source: 'wt',
  label: 'Taekwondo (World Taekwondo naptár, kézzel átvéve)',
  async run(ctx: FetchContext): Promise<SportEvent[]> {
    const fetchedAt = ctx.now.toISOString();
    const y = ctx.now.getUTCFullYear();
    const from = new Date(ctx.now.getTime() - 14 * 86400_000).toISOString().slice(0, 10);
    const out: SportEvent[] = [];
    for (const year of [y, y + 1]) {
      for (const r of TABLES[year] ?? []) {
        if (r.end < from) continue;
        out.push(
          dayEvent(
            {
              id: `wt:${year}-${r.id}`,
              sport: 'taekwondo',
              series: r.series,
              name: r.venue ? `${r.name} · ${r.venue}` : r.name,
              startDate: r.start,
              endDate: r.end,
              venue: r.venue,
              country: r.country,
              featured: r.featured,
              source: 'wt',
              sourceUrl: WT_URL,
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
