import type { SportEvent } from '../types';
import { type Adapter, type FetchContext, dayEvent } from './common';

/**
 * BWF (tollaslabda) 2027-es naptára: bwfbadminton.com/calendar/ (250 esemény). Az oldal gépi lekérésre bot-védett,
 * azt nem kerüljük meg: Laachi 2026-12-13-án elmentette (3 .mht, 100+100+50 kártya), ebből vettük át.
 * Benne: World Tour Super 1000/750/500/300, World Tour Finals, vb, Sudirman-kupa, Európa Játékok, vegyes csapat-Eb,
 * és a felnőtt magyar rendezésű versenyek. Kimarad: Super 100 és alatta, junior, para, szenior, más kontinensek.
 * Változáskor (pl. a Korea és Canada Open helyszíne „TBC”) ezt a táblát kell frissíteni; 2028-hoz új mentés kell.
 */
export const BWF_URL = 'https://bwfbadminton.com/calendar/';

interface Row {
  id: string;
  name: string;
  start: string;
  end: string;
  venue: string | null;
  country: string | null;
  series: 'bwf-champs' | 'bwf-tour' | 'bwf-hun';
  featured: boolean;
}

export const BWF_2027: Row[] = [
  { id: '6032', name: "Vegyes csapat Európa-bajnokság", start: '2027-01-06', end: '2027-01-10', venue: "Tallinn", country: "EST", series: 'bwf-champs', featured: false },
  { id: '5945', name: "Malaysia Open (Super 1000)", start: '2027-01-21', end: '2027-01-31', venue: "Kuala Lumpur", country: "MAS", series: 'bwf-tour', featured: true },
  { id: '5947', name: "India Open (Super 750)", start: '2027-02-02', end: '2027-02-07', venue: "New Delhi", country: "IND", series: 'bwf-tour', featured: false },
  { id: '5944', name: "Indonesia Masters (Super 500)", start: '2027-02-09', end: '2027-02-14', venue: "Jakarta", country: "INA", series: 'bwf-tour', featured: false },
  { id: '5993', name: "Thailand Masters (Super 300)", start: '2027-02-16', end: '2027-02-21', venue: "Bangkok", country: "THA", series: 'bwf-tour', featured: false },
  { id: '5971', name: "German Open (Super 500)", start: '2027-02-23', end: '2027-02-28', venue: "Mülheim", country: "GER", series: 'bwf-tour', featured: false },
  { id: '5966', name: "All England Open (Super 1000)", start: '2027-03-04', end: '2027-03-14', venue: "Birmingham", country: "GBR", series: 'bwf-tour', featured: true },
  { id: '5967', name: "Swiss Open (Super 300)", start: '2027-03-16', end: '2027-03-21', venue: "Basel", country: "SUI", series: 'bwf-tour', featured: false },
  { id: '5963', name: "Orleans Masters (Super 300)", start: '2027-03-23', end: '2027-03-28', venue: "Orléans", country: "FRA", series: 'bwf-tour', featured: false },
  { id: '6008', name: "Hungarian Future Series", start: '2027-04-07', end: '2027-04-10', venue: "Pécs", country: "HUN", series: 'bwf-hun', featured: true },
  { id: '6091', name: "Sudirman-kupa (vegyes csapat-vb)", start: '2027-04-21', end: '2027-05-02', venue: "Beijing", country: "CHN", series: 'bwf-champs', featured: true },
  { id: '5970', name: "Taipei Open (Super 300)", start: '2027-05-04', end: '2027-05-09', venue: "Taipei", country: "TPE", series: 'bwf-tour', featured: false },
  { id: '5961', name: "Korea Open (Super 500)", start: '2027-05-11', end: '2027-05-16', venue: null, country: "KOR", series: 'bwf-tour', featured: false },
  { id: '5962', name: "Hong Kong Open (Super 750)", start: '2027-05-18', end: '2027-05-23', venue: "Hong Kong", country: "HKG", series: 'bwf-tour', featured: false },
  { id: '5968', name: "Indonesia Open (Super 1000)", start: '2027-05-27', end: '2027-06-06', venue: "Jakarta", country: "INA", series: 'bwf-tour', featured: true },
  { id: '5959', name: "Singapore Open (Super 500)", start: '2027-06-08', end: '2027-06-13', venue: "Singapore", country: "SGP", series: 'bwf-tour', featured: false },
  { id: '6037', name: "Tollaslabda, Európa Játékok", start: '2027-06-20', end: '2027-06-26', venue: "Isztambul", country: "TUR", series: 'bwf-champs', featured: false },
  { id: '5958', name: "Canada Open (Super 300)", start: '2027-06-29', end: '2027-07-04', venue: null, country: "CAN", series: 'bwf-tour', featured: false },
  { id: '5964', name: "US Open (Super 300)", start: '2027-07-06', end: '2027-07-11', venue: "Los Angeles", country: "USA", series: 'bwf-tour', featured: false },
  { id: '6144', name: "Tollaslabda-világbajnokság", start: '2027-07-14', end: '2027-07-25', venue: "Mississauga", country: "CAN", series: 'bwf-champs', featured: true },
  { id: '5977', name: "Macau Open (Super 300)", start: '2027-08-03', end: '2027-08-08', venue: "Macau", country: "MAC", series: 'bwf-tour', featured: false },
  { id: '5988', name: "Thailand Open (Super 500)", start: '2027-08-10', end: '2027-08-15', venue: "Bangkok", country: "THA", series: 'bwf-tour', featured: false },
  { id: '5986', name: "Malaysia Masters (Super 500)", start: '2027-08-17', end: '2027-08-22', venue: "Kuala Lumpur", country: "MAS", series: 'bwf-tour', featured: false },
  { id: '5985', name: "Japan Open (Super 750)", start: '2027-08-24', end: '2027-08-29', venue: "Tokyo", country: "JPN", series: 'bwf-tour', featured: false },
  { id: '5983', name: "China Open (Super 1000)", start: '2027-09-02', end: '2027-09-12', venue: "Chengdu", country: "CHN", series: 'bwf-tour', featured: true },
  { id: '5980', name: "Arctic Open (Super 500)", start: '2027-09-28', end: '2027-10-03', venue: "Vantaa", country: "FIN", series: 'bwf-tour', featured: false },
  { id: '5969', name: "French Open (Super 750)", start: '2027-10-05', end: '2027-10-10', venue: "Paris", country: "FRA", series: 'bwf-tour', featured: false },
  { id: '5979', name: "Denmark Open (Super 1000)", start: '2027-10-14', end: '2027-10-24', venue: "Odense", country: "DEN", series: 'bwf-tour', featured: true },
  { id: '5976', name: "HYLO Open (Super 300)", start: '2027-10-26', end: '2027-10-31', venue: "Saarbrücken", country: "GER", series: 'bwf-tour', featured: false },
  { id: '5973', name: "China Masters (Super 750)", start: '2027-11-02', end: '2027-11-07', venue: "Shenzhen", country: "CHN", series: 'bwf-tour', featured: false },
  { id: '6103', name: "Hungarian International", start: '2027-11-03', end: '2027-11-06', venue: "Budapest", country: "HUN", series: 'bwf-hun', featured: true },
  { id: '5972', name: "Kumamoto Masters Japan (Super 500)", start: '2027-11-09', end: '2027-11-14', venue: "Kumamoto", country: "JPN", series: 'bwf-tour', featured: false },
  { id: '5975', name: "Australian Open (Super 500)", start: '2027-11-16', end: '2027-11-21', venue: "Sydney", country: "AUS", series: 'bwf-tour', featured: false },
  { id: '5984', name: "BWF World Tour Finals", start: '2027-12-01', end: '2027-12-05', venue: null, country: null, series: 'bwf-champs', featured: true },
];

const TABLES: Record<number, Row[]> = { 2027: BWF_2027 };

export const bwf: Adapter = {
  source: 'bwf',
  label: 'Tollaslabda (BWF naptár, kézzel átvéve)',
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
              id: `bwf:${r.id}`,
              sport: 'badminton',
              series: r.series,
              name: r.venue ? `${r.name} · ${r.venue}` : r.name,
              startDate: r.start,
              endDate: r.end,
              venue: r.venue,
              country: r.country,
              featured: r.featured,
              source: 'bwf',
              sourceUrl: BWF_URL,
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
