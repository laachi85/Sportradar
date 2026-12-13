import type { SportEvent } from '../types';
import { type Adapter, type FetchContext, dayEvent } from './common';

/**
 * Nemzetközi Súlyemelő-szövetség (IWF) 2027-es naptára: iwf.sport/events/calendar-2026/?cy=2027 (felnőtt, IWF + kontinens +
 * olimpiai kvalifikáció + multisport). Az oldal gépi lekérésre bot-ellenőrzést ad (403), azt nem kerüljük meg:
 * Laachi 2026-12-13-án elmentette az oldalt, ebből vettük át kézzel. Változáskor ezt a táblát kell frissíteni.
 * „DATE TO BE CONFIRMED” tétel csak a vb (egész hónap, a névben jelölve); a többi bizonytalan selejtező kimarad.
 */
export const IWF_URL = 'https://iwf.sport/events/calendar-2026/?cy=2027';

interface Row {
  id: string;
  name: string;
  start: string;
  end: string;
  venue: string;
  country: string;
  series: 'iwf-champs' | 'iwf-qual';
  featured: boolean;
}

export const IWF_2027: Row[] = [
  { id: 'q2', name: 'Súlyemelő olimpiai kvalifikációs verseny (IWF Qualifier II)', start: '2027-03-15', end: '2027-03-24', venue: 'Taskent', country: 'UZB', series: 'iwf-qual', featured: false },
  { id: 'eb', name: 'Súlyemelő Európa-bajnokság', start: '2027-04-11', end: '2027-04-18', venue: 'Antalya', country: 'TUR', series: 'iwf-champs', featured: true },
  { id: 'ej', name: 'Súlyemelés, Európa Játékok', start: '2027-06-16', end: '2027-06-27', venue: 'Isztambul', country: 'TUR', series: 'iwf-champs', featured: false },
  { id: 'vb', name: 'Súlyemelő-világbajnokság (pontos dátum később)', start: '2027-09-01', end: '2027-09-30', venue: 'Jereván', country: 'ARM', series: 'iwf-champs', featured: true },
];

const TABLES: Record<number, Row[]> = { 2027: IWF_2027 };

export const iwf: Adapter = {
  source: 'iwf',
  label: 'Súlyemelés (IWF naptár, kézzel átvéve)',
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
              id: `iwf:${year}-${r.id}`,
              sport: 'weightlifting',
              series: r.series,
              name: `${r.name} · ${r.venue}`,
              startDate: r.start,
              endDate: r.end,
              venue: r.venue,
              country: r.country,
              featured: r.featured,
              source: 'iwf',
              sourceUrl: IWF_URL,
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
