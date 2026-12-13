import type { SportEvent } from '../types';
import { type Adapter, type FetchContext, SourceFormatError, dayEvent } from './common';

/**
 * Magyar Kajak-Kenu Szövetség eseménynaptára: kajakkenusport.hu/naptar/{év} (Nuxt, a __NUXT_DATA__ JSON-ban
 * minden eseményhez date_start, date_end, location). 2026-12-12: a 2027-es naptár teljes (vb Szegeden, vk, Eb).
 */
export interface MkkszEvent {
  slug: string;
  name: string;
  start: string;
  end: string;
  location: string | null;
}

/** A Nuxt-payload („devalue”) objektumai: minden mező egy index a tömbbe. */
export function parseMkksz(html: string): MkkszEvent[] {
  const raw = html.match(/<script type="application\/json" id="__NUXT_DATA__"[^>]*>([\s\S]*?)<\/script>/)?.[1];
  if (!raw) return [];
  let arr: unknown[];
  try {
    arr = JSON.parse(raw) as unknown[];
  } catch {
    return [];
  }
  const val = (i: unknown) => (typeof i === 'number' ? arr[i] : undefined);
  const out: MkkszEvent[] = [];
  for (const o of arr) {
    if (!o || typeof o !== 'object' || Array.isArray(o)) continue;
    const r = o as Record<string, unknown>;
    if (!('date_start' in r && 'slug' in r && 'name' in r)) continue;
    const slug = val(r.slug);
    const name = val(r.name);
    const start = val(r.date_start);
    const end = val(r.date_end);
    const loc = val(r.location);
    if (typeof slug !== 'string' || typeof name !== 'string' || typeof start !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(start)) continue;
    const e = typeof end === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(end) && end >= start ? end : start;
    out.push({ slug, name: name.trim(), start, end: e, location: typeof loc === 'string' && loc.trim() && loc.trim() !== '-' ? loc.trim() : null });
  }
  return out;
}

const COUNTRY: Record<string, string> = {
  magyarország: 'hu', németország: 'de', lengyelország: 'pl', portugália: 'pt', szlovénia: 'si', törökország: 'tr',
  bulgária: 'bg', olaszország: 'it', dánia: 'dk', spanyolország: 'es', japán: 'jp', 'fülöp-szigetek': 'ph', thaiföld: 'th',
  csehország: 'cz', szlovákia: 'sk', ausztria: 'at', horvátország: 'hr', szerbia: 'rs', románia: 'ro', franciaország: 'fr',
  'egyesült királyság': 'gb', 'nagy-britannia': 'gb', kanada: 'ca', ausztrália: 'au', kína: 'cn', brazília: 'br',
  'egyesült államok': 'us', usa: 'us', belgium: 'be', hollandia: 'nl', svédország: 'se', finnország: 'fi', norvégia: 'no',
  oroszország: 'ru', ukrajna: 'ua', litvánia: 'lt', lettország: 'lv', görögország: 'gr', svájc: 'ch', írország: 'ie', mexikó: 'mx',
};

/** „Szeged, Magyarország”, „Tokió. Japán”, „Tacen (Ljubljana, Szlovénia)” → város + ISO-kód; csak várossal: Magyarország. */
export function mkkszPlace(loc: string | null): { venue: string | null; country: string | null } {
  if (!loc) return { venue: null, country: null };
  const paren = loc.match(/^(.*?)\s*\(([^,()]+),\s*([^()]+)\)$/);
  if (paren) return { venue: `${paren[1]!.trim()} (${paren[2]!.trim()})`, country: COUNTRY[paren[3]!.trim().toLowerCase()] ?? null };
  const m = loc.match(/^(.*)[,.]\s*([^,.]+)$/);
  if (m) {
    const code = COUNTRY[m[2]!.trim().toLowerCase()];
    if (code) return { venue: m[1]!.trim(), country: code };
  }
  return { venue: loc, country: 'hu' };
}

/** Felnőtt csúcsversenyek (vb, vk, Eb, Európa Játékok, olimpia) és a felnőtt gyorsasági OB. Utánpótlás, sárkányhajó, válogató kimarad. */
export function mkkszKind(name: string): { name: string; series: string; featured: boolean } | null {
  // A felnőtt OB-hoz gyakran U23 válogató is tartozik („… Felnőtt Magyar Bajnokság és II. U23 Válogató Verseny”): előbb ezt nézzük.
  if (/felnőtt magyar bajnokság/i.test(name) && !/maraton/i.test(name)) return { name: 'Kajak-kenu felnőtt magyar bajnokság', series: 'canoe-ob', featured: false };
  if (/ifjúsági|u2[0-9]|junior|serdülő|kölyök|gyermek|utánpótlás|eyof|sárkányhajó|masters|szabadidő/i.test(name)) return null;
  const disc = /szlalom/i.test(name)
    ? 'Szlalom'
    : /maraton/i.test(name)
      ? 'Maraton'
      : /para/i.test(name) && /gyorsasági/i.test(name)
        ? 'Gyorsasági és para'
        : /gyorsasági/i.test(name)
          ? 'Gyorsasági'
          : null;
  const pre = disc ? `${disc} kajak-kenu` : 'Kajak-kenu';
  if (/olimpi/i.test(name)) return { name: 'Kajak-kenu, olimpia', series: 'canoe-world', featured: true };
  if (/világbajnokság/i.test(name)) return { name: `${pre} világbajnokság`, series: 'canoe-world', featured: disc !== 'Maraton' };
  if (/világkupa/i.test(name)) return { name: `${pre} világkupa`, series: 'canoe-world', featured: false };
  if (/európa-bajnokság/i.test(name)) return { name: `${pre} Európa-bajnokság`, series: 'canoe-euro', featured: disc !== 'Maraton' };
  if (/európa játékok/i.test(name)) return { name: 'Kajak-kenu, Európa Játékok', series: 'canoe-euro', featured: true };
  return null;
}

export const mkksz: Adapter = {
  source: 'mkksz',
  label: 'Kajak-kenu (Magyar Kajak-Kenu Szövetség)',
  async run(ctx: FetchContext): Promise<SportEvent[]> {
    const fetchedAt = ctx.now.toISOString();
    const y = ctx.now.getUTCFullYear();
    const from = new Date(ctx.now.getTime() - 14 * 86400_000).toISOString().slice(0, 10);
    const out: SportEvent[] = [];
    let pages = 0;
    for (const year of [y, y + 1]) {
      let html: string;
      try {
        html = await ctx.fetchText(`https://kajakkenusport.hu/naptar/${year}`);
      } catch (e) {
        if (year === y) throw e;
        continue; // a következő év naptára még nem létezhet
      }
      if (!html.includes('__NUXT_DATA__')) continue;
      pages++;
      for (const ev of parseMkksz(html)) {
        const k = mkkszKind(ev.name);
        if (!k || ev.end < from) continue;
        const p = mkkszPlace(ev.location);
        out.push(
          dayEvent(
            {
              id: `mkksz:${ev.slug}`,
              sport: 'canoe',
              series: k.series,
              name: p.venue ? `${k.name} · ${p.venue}` : k.name,
              startDate: ev.start,
              endDate: ev.end,
              venue: p.venue,
              country: p.country,
              featured: k.featured || (k.series !== 'canoe-ob' && p.country === 'hu'),
              source: 'mkksz',
              sourceUrl: `https://kajakkenusport.hu/naptar/${year}/${ev.slug}`,
              fetchedAt,
            },
            ctx.now,
          ),
        );
      }
    }
    if (!pages) throw new SourceFormatError('mkksz', 'nincs naptár-adat');
    return out;
  },
};
