import type { SportEvent } from '../types';
import { type Adapter, type FetchContext, SourceFormatError, dayEvent } from './common';

const MON: Record<string, string> = { Jan: '01', Feb: '02', Mar: '03', Apr: '04', May: '05', Jun: '06', Jul: '07', Aug: '08', Sep: '09', Oct: '10', Nov: '11', Dec: '12' };
const iso = (d: string) => {
  const m = d.trim().match(/^(\d{1,2}) ([A-Z][a-z]{2}) (\d{4})$/);
  return m && MON[m[2]!] ? `${m[3]}-${MON[m[2]!]}-${m[1]!.padStart(2, '0')}` : null;
};
const text = (s: string) =>
  s.replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/&#0?39;|&rsquo;/g, '’').replace(/&quot;/g, '"').replace(/\s+/g, ' ').trim();

export interface UipmRow {
  url: string;
  name: string;
  start: string;
  end: string;
  country: string | null;
  city: string | null;
}

/** Az UIPM eseménylista egy oldala (Drupal HTML). */
export function parseUipmPage(html: string): UipmRow[] {
  const out: UipmRow[] = [];
  for (const r of html.split('views-row ').slice(1)) {
    const t = r.match(/<h2><a href="(\/event\/[^"]+)">([\s\S]*?)<\/a>/);
    const dates = [...r.matchAll(/<time datetime="([^"]+)"/g)].map((m) => iso(m[1]!));
    if (!t || !dates[0]) continue;
    const country = r.match(/flag-icon-suffix">([^<]*)</)?.[1]?.trim() || null;
    const city = r.match(/field--name-field-city[\s\S]*?field__item even">([^<]*)</)?.[1]?.trim() || null;
    out.push({ url: t[1]!, name: text(t[2]!), start: dates[0], end: dates[1] ?? dates[0], country, city: city && !/^TBC$/i.test(city) ? city : null });
  }
  return out;
}

/** Csak a felnőtt csúcsversenyek: világkupa, vb, Eb, olimpia. Utánpótlás, masters, challenger, open nem. */
export function uipmKind(name: string): 'wc' | 'champs' | 'og' | null {
  if (/U1\d|U2\d|junior|youth|masters|para|challenger|open|memorial|cup for|military|games(?! LA)/i.test(name) && !/Olympic/i.test(name)) return null;
  if (/Olympic Games/i.test(name)) return 'og';
  if (/Pentathlon World Cup/i.test(name)) return 'wc';
  if (/(World|European) (Pentathlon )?Championships|Pentathlon (World|European) Championships/i.test(name)) return 'champs';
  return null;
}

export function uipmNameHu(name: string, city: string | null): string {
  const n = name.replace(/^TBD-/, '').replace(/\s+/g, ' ').trim();
  const at = city ? ` · ${city}` : '';
  if (/Olympic Games/i.test(n)) return `Olimpia, öttusa${at}`;
  if (/World Cup Final/i.test(n)) return `Öttusa világkupa-döntő${at}`;
  if (/World Cup/i.test(n)) return `Öttusa világkupa${at}`;
  if (/World/i.test(n)) return `Öttusa-világbajnokság${at}`;
  if (/European/i.test(n)) return `Öttusa Európa-bajnokság${at}`;
  return n;
}

/** Nemzetközi Öttusa-szövetség (UIPM) versenynaptára, napos eseményekként. */
export const uipm: Adapter = {
  source: 'uipm',
  label: 'Öttusa (UIPM)',
  async run(ctx: FetchContext): Promise<SportEvent[]> {
    const fetchedAt = ctx.now.toISOString();
    const from = new Date(ctx.now.getTime() - 14 * 86400_000).toISOString().slice(0, 10);
    const rows: UipmRow[] = [];
    for (let page = 0; page < 4; page++) {
      const html = await ctx.fetchText(`https://www.uipmworld.org/events/pentathlon-tetrathlon?page=${page}`).catch((e) => {
        if (page === 0) throw e;
        return '';
      });
      const got = parseUipmPage(html);
      if (page === 0 && !got.length) throw new SourceFormatError('uipm', 'üres eseménylista');
      if (!got.length) break;
      rows.push(...got);
    }
    const seen = new Set<string>();
    const out: SportEvent[] = [];
    for (const r of rows) {
      if (seen.has(r.url) || r.end < from) continue;
      seen.add(r.url);
      const kind = uipmKind(r.name);
      if (!kind) continue;
      out.push(
        dayEvent(
          {
            id: `uipm:${r.url.replace('/event/', '')}`,
            sport: 'pentathlon',
            series: 'uipm',
            name: uipmNameHu(r.name, r.city),
            startDate: r.start,
            endDate: r.end < r.start ? r.start : r.end,
            venue: r.city,
            country: r.country,
            featured: kind !== 'wc' || r.country === 'Hungary',
            source: 'uipm',
            sourceUrl: `https://www.uipmworld.org${r.url}`,
            fetchedAt,
          },
          ctx.now,
        ),
      );
    }
    return out;
  },
};
