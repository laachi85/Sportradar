import type { SportEvent } from '../types';
import { type Adapter, type FetchContext, dayEvent } from './common';

/**
 * Magyar Evezős Szövetség (MESZ) 2027-es versenynaptára. Csak PDF-ben jelenik meg (Laachi linkje, 2026-12-13),
 * amit a Worker nem tud megbízhatóan olvasni, ezért a felnőtt nemzetközi versenyeket és a hazai OB-kat
 * kézzel vettük át innen. A zárójeles (tényleges) versenynapokat használjuk.
 * Ha a szövetség frissíti a PDF-et, ezt a táblát kell frissíteni. A bizonytalan tételek
 * (pl. „Világkupa ? / Szeged”) csak megerősítés után kerülnek be.
 */
export const MESZ_PDF: Record<number, string> = {
  2027: 'https://www.hunrowing.hu/wp-content/uploads/2026/12/MESZ_2027_versenynaptar.pdf',
};

interface Row {
  id: string;
  name: string;
  start: string;
  end: string;
  venue: string | null;
  country: string;
  series: 'rowing-intl' | 'rowing-hun';
  featured: boolean;
}

export const MESZ_2027: Row[] = [
  { id: 'ergo-ob', name: 'Evezős ergométeres országos bajnokság', start: '2027-02-20', end: '2027-02-21', venue: 'Sukoró', country: 'HUN', series: 'rowing-hun', featured: false },
  { id: 'eb', name: 'Evezős Európa-bajnokság', start: '2027-05-28', end: '2027-05-30', venue: 'Bled', country: 'SLO', series: 'rowing-intl', featured: true },
  { id: 'vk3', name: 'Evezős világkupa', start: '2027-07-09', end: '2027-07-11', venue: 'Račice', country: 'CZE', series: 'rowing-intl', featured: false },
  { id: 'ob', name: 'Evezős országos bajnokság', start: '2027-07-15', end: '2027-07-18', venue: 'Szeged', country: 'HUN', series: 'rowing-hun', featured: false },
  { id: 'bs-ob', name: 'Beach sprint országos bajnokság', start: '2027-08-14', end: '2027-08-15', venue: 'Tata', country: 'HUN', series: 'rowing-hun', featured: false },
  { id: 'vb', name: 'Evezős világbajnokság (olimpiai kvalifikáció)', start: '2027-08-23', end: '2027-08-29', venue: 'Luzern', country: 'SUI', series: 'rowing-intl', featured: true },
  { id: 'bs-eb', name: 'Beach sprint Európa-bajnokság', start: '2027-09-22', end: '2027-09-26', venue: 'Harderwijk', country: 'NED', series: 'rowing-intl', featured: false },
  { id: 'bs-vb', name: 'Beach sprint világbajnokság (olimpiai kvalifikáció)', start: '2027-10-07', end: '2027-10-10', venue: 'Oeiras', country: 'POR', series: 'rowing-intl', featured: false },
];

const TABLES: Record<number, Row[]> = { 2027: MESZ_2027 };

export const mesz: Adapter = {
  source: 'mesz',
  label: 'Evezés (MESZ versenynaptár, PDF-ből átvéve)',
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
              id: `mesz:${year}-${r.id}`,
              sport: 'rowing',
              series: r.series,
              name: r.venue ? `${r.name} · ${r.venue}` : r.name,
              startDate: r.start,
              endDate: r.end,
              venue: r.venue,
              country: r.country,
              featured: r.featured,
              source: 'mesz',
              sourceUrl: MESZ_PDF[year] ?? null,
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
