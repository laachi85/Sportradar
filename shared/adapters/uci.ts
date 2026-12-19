import type { SportEvent } from '../types';
import { type Adapter, type FetchContext, SourceFormatError, dayEvent, fetchJson, timedEvent } from './common';
import { budapestLocalToUtc, londonLocalToUtc } from '../time';

interface UciItem {
  name: string;
  venue?: string;
  country?: string;
  dates: string; // „11 Dec - 20 Dec 2026”, „31 Jan 2027”, „28 Dec 2026 - 03 Jan 2027”
  detailsLink?: { url?: string };
}
interface UciResponse {
  items?: { items?: { items?: UciItem[] }[] }[];
}

/** Lekérdezett szakág + osztály → sorozat. Csak a világkupa, World Tour és világbajnokság szintje. */
const QUERIES: { disc: string; cls: string; series: string; women?: boolean; keep?: RegExp }[] = [
  { disc: 'ROA', cls: '2.UWT', series: 'uci-road' },
  // 12-19 Laachi: a Tour de Hongrie (2.Pro) külön sorban; ebből az osztályból csak ez kell
  { disc: 'ROA', cls: '2.Pro', series: 'uci-road', keep: /Tour de Hongrie/i },
  { disc: 'ROA', cls: '1.UWT', series: 'uci-road' },
  { disc: 'ROA', cls: '2.WWT', series: 'uci-road', women: true },
  { disc: 'ROA', cls: '1.WWT', series: 'uci-road', women: true },
  { disc: 'ROA', cls: 'CM', series: 'uci-road' },
  { disc: 'CRO', cls: 'CDM', series: 'uci-cx' },
  { disc: 'CRO', cls: 'CM', series: 'uci-cx' },
  { disc: 'PIS', cls: 'CDM', series: 'uci-track' },
  { disc: 'PIS', cls: 'CM', series: 'uci-track' },
  { disc: 'MTB', cls: 'CDM', series: 'uci-mtb' },
  { disc: 'MTB', cls: 'CM', series: 'uci-mtb' },
  { disc: 'BMX', cls: 'CDM', series: 'uci-bmx' },
  { disc: 'BMX', cls: 'CM', series: 'uci-bmx' },
  { disc: 'GRA', cls: 'CM', series: 'uci-gravel' },
];

const MON: Record<string, string> = { Jan: '01', Feb: '02', Mar: '03', Apr: '04', May: '05', Jun: '06', Jul: '07', Aug: '08', Sep: '09', Oct: '10', Nov: '11', Dec: '12' };

/** „11 Dec - 20 Dec 2026” → [2026-12-11, 2026-12-20]; évváltásnál az első év külön szerepel. */
export function parseUciDates(s: string): [string, string] | null {
  const m = s.trim().match(/^(\d{1,2}) ([A-Z][a-z]{2})(?: (\d{4}))?(?:\s*-\s*(\d{1,2}) ([A-Z][a-z]{2}) (\d{4}))?(?: (\d{4}))?$/);
  if (!m) return null;
  const [, d1, m1, y1a, d2, m2, y2, y1b] = m;
  const endY = y2 ?? y1a ?? y1b;
  if (!endY || !MON[m1!]) return null;
  const startY = y1a ?? (d2 && MON[m1!]! > MON[m2!]! ? String(Number(endY) - 1) : endY);
  const start = `${startY}-${MON[m1!]}-${d1!.padStart(2, '0')}`;
  const end = d2 ? `${endY}-${MON[m2!]}-${d2.padStart(2, '0')}` : start;
  return [start, end];
}

const FEATURED = /Tour de France|Giro d'Italia|Vuelta.*España|Tour de Hongrie|Milano[- ]Sanremo|Ronde van Vlaanderen|Tour des Flandres|Paris[- ]Roubaix|Liège|Il Lombardia|World Championships/i;

/** Rövidebb, tisztább név: évszám, „UCI” előtag és dupla szóköz nélkül; a női verseny jelölve. */
export function uciName(name: string, women: boolean): string {
  let n = name.replace(/\s+/g, ' ').trim().replace(/^\d{4}(-\d{4})? /, '').replace(/ \d{4}$/, '');
  n = n.replace(/^UCI Cycling World Championships - /, 'Kerékpáros vb – ').replace(/^UCI /, '');
  if (women && !/women|donne|femmes|feminas|féminin|ladies|female|dames/i.test(n)) n += ' (női)';
  return n.trim();
}

/** UCI versenynaptár: országúti World Tour, ciklokrossz, pálya, MTB, BMX, gravel világkupa és vb. */
export const uci: Adapter = {
  source: 'uci',
  label: 'Kerékpár (UCI)',
  async run(ctx: FetchContext): Promise<SportEvent[]> {
    const fetchedAt = ctx.now.toISOString();
    const from = new Date(ctx.now.getTime() - 14 * 86400_000).toISOString().slice(0, 10);
    const seen = new Map<string, SportEvent>();
    let ok = 0;
    let lastErr: unknown = null;
    for (const q of QUERIES) {
      let data: UciResponse;
      try {
        data = await fetchJson<UciResponse>(ctx, `https://www.uci.org/api/calendar/upcoming?discipline=${q.disc}&raceClass=${encodeURIComponent(q.cls)}`);
        if (!Array.isArray(data.items)) throw new SourceFormatError('uci', 'nincs items');
        ok++;
      } catch (e) {
        lastErr = e;
        continue;
      }
      for (const month of data.items ?? []) {
        for (const d of month.items ?? []) {
          for (const it of d.items ?? []) {
            const key = it.detailsLink?.url ?? `${q.disc}:${it.name}:${it.dates}`;
            if (seen.has(key) || /junior|U23|snow bike|eliminator|marathon/i.test(it.name) || (q.keep && !q.keep.test(it.name))) continue;
            const dates = parseUciDates(it.dates);
            if (!dates || dates[1] < from) continue;
            const id = key.match(/(\d+)$/)?.[1] ?? key;
            const venue = it.venue && !/^TBC$/i.test(it.venue) ? it.venue.trim() : null;
            const country = it.country && /^[A-Z]{3}$/.test(it.country) ? it.country : null;
            seen.set(
              key,
              dayEvent(
                {
                  id: `uci:${q.disc}:${id}`,
                  sport: 'cycling',
                  series: q.series,
                  name: uciName(it.name, !!q.women),
                  startDate: dates[0],
                  endDate: dates[1],
                  venue,
                  country,
                  featured: FEATURED.test(it.name) && !q.women ? true : /World Championships/i.test(it.name),
                  source: 'uci',
                  sourceUrl: it.detailsLink?.url ? `https://www.uci.org${it.detailsLink.url}` : null,
                  fetchedAt,
                },
                ctx.now,
              ),
            );
          }
        }
      }
    }
    if (ok === 0) throw lastErr ?? new SourceFormatError('uci', 'egy lekérés sem sikerült');
    const out = [...seen.values()];
    try {
      out.push(...(await cxRaces(ctx, out)));
    } catch {
      /* a futamidők kiegészítők: hiba esetén a napos esemény marad */
    }
    return out;
  },
};

/* ---------- Terepfutás-vk futamidők (www.ucicyclocrossworldcup.com, 23:45 Laachi „Oké”) ---------- */

const CX = 'https://www.ucicyclocrossworldcup.com';
export const CX_DAYS = 18;
export const CX_MAX = 2;
const fold = (x: string) => x.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];

/** A naptároldal állomásai: város (a slug száma nélkül) → oldal. */
export function cxSlugs(html: string): Map<string, string> {
  const out = new Map<string, string>();
  for (const m of html.matchAll(/href="https:\/\/www\.ucicyclocrossworldcup\.com\/en\/calendar\/(\d{4}-\d{4})\/([a-z0-9-]+)"/g)) {
    const city = m[2]!.replace(/-\d+$/, '');
    if (!out.has(city)) out.set(city, `${CX}/en/calendar/${m[1]}/${m[2]}`);
  }
  return out;
}

/** Az állomás oldala: dátum + „Programme” (kategória, helyi idő). Csak a felnőtt elit futamok. */
export function parseCxProgramme(html: string): { date: string; races: { women: boolean; time: string }[] } | null {
  const t = html.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/g, '').replace(/<[^>]+>/g, '\n').replace(/\s*\n\s*/g, '\n');
  const d = /(?:Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday) (\d{1,2}) ([A-Z][a-z]+) (20\d\d)/.exec(t);
  const mi = d ? MONTHS.indexOf(d[2]!.toLowerCase()) : -1;
  const i = t.indexOf('\nProgramme\n');
  if (!d || mi < 0 || i < 0) return null;
  const lines = t.slice(i + 11).split('\n');
  const races: { women: boolean; time: string }[] = [];
  for (let k = 0; k + 1 < lines.length && !/^Buy tickets|^Calendar$/.test(lines[k]!); k++) {
    const m = /^(Women|Men) Elite$/.exec(lines[k]!.trim());
    const tm = /^(\d{1,2}):(\d{2})$/.exec(lines[k + 1]!.trim());
    if (m && tm) races.push({ women: m[1] === 'Women', time: `${tm[1]!.padStart(2, '0')}:${tm[2]}` });
  }
  return { date: `${d[3]}-${String(mi + 1).padStart(2, '0')}-${d[1]!.padStart(2, '0')}`, races };
}

async function cxRaces(ctx: FetchContext, events: SportEvent[]): Promise<SportEvent[]> {
  const today = ctx.now.toISOString().slice(0, 10);
  const until = new Date(ctx.now.getTime() + CX_DAYS * 86400_000).toISOString().slice(0, 10);
  const wc = events.filter((e) => e.series === 'uci-cx' && /World Cup/i.test(e.name) && e.endDate >= today && e.startDate <= until).slice(0, CX_MAX);
  if (!wc.length) return [];
  const slugs = cxSlugs(await ctx.fetchText(`${CX}/en/calendar`));
  const out: SportEvent[] = [];
  for (const e of wc) {
    const city = fold(/,\s*([^,]+)$/.exec(e.name)?.[1] ?? e.venue ?? '').split(/\s+/)[0] ?? '';
    const url = slugs.get(city);
    if (!url) continue;
    const pg = parseCxProgramme(await ctx.fetchText(url));
    if (!pg || pg.date < e.startDate || pg.date > e.endDate) continue;
    const uk = e.country === 'GBR' || e.country === 'IRL' || e.country === 'POR';
    for (const r of pg.races) {
      out.push(
        timedEvent(
          {
            id: `${e.id}:m:${r.women ? 'we' : 'me'}`,
            sport: 'cycling',
            series: e.series,
            name: `${r.women ? 'Női' : 'Férfi'} elit verseny`,
            start: uk ? londonLocalToUtc(pg.date, r.time) : budapestLocalToUtc(pg.date, r.time),
            end: null,
            assumeMinutes: 60,
            venue: e.venue,
            country: e.country,
            featured: true,
            source: 'uci',
            sourceUrl: url,
            fetchedAt: ctx.now.toISOString(),
          },
          ctx.now,
        ),
      );
    }
  }
  return out;
}
