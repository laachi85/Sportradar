import type { SportEvent } from '../types';
import { type Adapter, type FetchContext, SourceFormatError, dayEvent } from './common';

/**
 * Magyar Asztalitenisz Szövetség (MOATSZ) éves versenynaptára: nyilvános Google-táblázat (Laachi linkje, 2026-12-13).
 * A „pubhtml/sheet” végpont szerveroldalon rendereli a táblát (a CSV-export egy változó googleusercontent hostra irányít).
 * Sorok: hónap-fejléc („Január”), majd esemény | helyszín | napok („19-24”). A hónapon átnyúló esemény két sorban szerepel.
 * Új év: a szövetség új táblázatot tesz közzé; a linket itt kell cserélni.
 */
export const MOATSZ_SHEETS: Record<number, string> = {
  2027: 'https://docs.google.com/spreadsheets/d/e/2PACX-1vRLTNJgQtu0b9b6oLgY782iO0XhvGfyeOGipkWDPJkZvIBTkAYmKJTEhJ_CVXfP-g/pubhtml/sheet?headers=false&gid=2133494635',
};
const VIEW = (y: number) => MOATSZ_SHEETS[y]!.replace('/pubhtml/sheet?headers=false&', '/pubhtml?single=true&');

const MONTHS = ['január', 'február', 'március', 'április', 'május', 'június', 'július', 'augusztus', 'szeptember', 'október', 'november', 'december'];
const unesc = (s: string) => s.replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&nbsp;/g, ' ').trim();
const pad = (n: number) => String(n).padStart(2, '0');

export interface MoatszRow {
  name: string;
  place: string | null;
  start: string;
  end: string;
}

export function parseMoatsz(html: string, year: number): MoatszRow[] {
  const raw: MoatszRow[] = [];
  let month = -1;
  for (const tr of html.match(/<tr[^>]*>[\s\S]*?<\/tr>/g) ?? []) {
    const head = tr.split('freezebar-cell')[0] ?? tr;
    const cells = [...head.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map((m) => unesc(m[1]!));
    const filled = cells.filter(Boolean);
    if (!filled.length) continue;
    const mi = MONTHS.indexOf(filled[0]!.toLowerCase());
    if (mi >= 0) {
      month = mi;
      continue;
    }
    if (month < 0) continue;
    let ri = -1;
    cells.forEach((c, i) => {
      if (/^\d{1,2}(\s*-\s*\d{1,2})?\.?$/.test(c)) ri = i;
    });
    if (ri < 0) continue;
    const name = filled[0]!;
    const [a, b] = cells[ri]!.replace('.', '').split('-').map((x) => Number(x.trim()));
    const place = cells.slice(0, ri).filter(Boolean).slice(1).pop() ?? null;
    const last = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
    if (!a || a > last) continue;
    const e = b && b >= a && b <= last ? b : a;
    raw.push({ name, place, start: `${year}-${pad(month + 1)}-${pad(a)}`, end: `${year}-${pad(month + 1)}-${pad(e)}` });
  }
  // Hónapon átnyúló esemény: ugyanaz a név a hónap utolsó napján végződik, és a következő hónap 1-jén folytatódik.
  const out: MoatszRow[] = [];
  for (const r of raw) {
    const prev = out.find((p) => p.name === r.name && r.start.endsWith('-01') && new Date(Date.parse(p.end) + 86400_000).toISOString().slice(0, 10) === r.start);
    if (prev) prev.end = r.end;
    else out.push({ ...r });
  }
  return out;
}

/** „Lille (FRA)” → Lille + FRA; „(USA)” → csak ország; „TBC”, „pályázható” → ismeretlen. Hazai sor ország nélkül: Magyarország. */
export function moatszPlace(place: string | null, hazai: boolean): { venue: string | null; country: string | null } {
  const p = (place ?? '').trim();
  const m = p.match(/^(.*?)\s*\(([A-Z]{3})\)$/);
  if (m) return { venue: m[1] || null, country: m[2]! };
  if (!p || /^(tbc|pályázható|\?)$/i.test(p)) return { venue: null, country: hazai ? 'HUN' : null };
  return { venue: p, country: hazai ? 'HUN' : null };
}

/** Felnőtt csúcsversenyek (WTT, Smash, ITTF vb/vk, Eb, Európa Játékok, olimpia) és a felnőtt OB, TOP 10. */
export function moatszKind(name: string): { name: string; series: string; featured: boolean; hazai: boolean } | null {
  if (/youth|para|junior|cadet|veteran|feeder|masters|u1\d|u2\d|abilitysport|pacific games|continental|oceania|trophy|region/i.test(name)) return null;
  if (/^felnőtt országos bajnokság/i.test(name)) return { name: 'Asztalitenisz felnőtt országos bajnokság', series: 'tt-hun', featured: false, hazai: true };
  if (/^felnőtt top ?10/i.test(name)) return { name: 'Asztalitenisz felnőtt TOP 10', series: 'tt-hun', featured: false, hazai: true };
  if (/olympic games|olimpiai játékok/i.test(name)) return { name: 'Asztalitenisz, olimpia', series: 'tt-world', featured: true, hazai: false };
  if (/world (team )?championships/i.test(name)) return { name: 'Asztalitenisz-világbajnokság', series: 'tt-world', featured: true, hazai: false };
  const wc = name.match(/^ITTF (Singles|Doubles|Mixed Team) World Cup/i);
  if (wc) {
    const k = { singles: 'egyéni', doubles: 'páros', 'mixed team': 'vegyes csapat' }[wc[1]!.toLowerCase()]!;
    return { name: `Asztalitenisz ${k} világkupa`, series: 'tt-world', featured: k === 'egyéni', hazai: false };
  }
  if (/^european games/i.test(name)) return { name: 'Asztalitenisz, Európa Játékok', series: 'tt-euro', featured: true, hazai: false };
  if (/^european (team )?championships/i.test(name)) return { name: /team/i.test(name) ? 'Asztalitenisz csapat-Európa-bajnokság' : 'Asztalitenisz Európa-bajnokság', series: 'tt-euro', featured: true, hazai: false };
  if (/^WTT Finals/i.test(name)) return { name: 'WTT Finals', series: 'tt-wtt', featured: true, hazai: false };
  if (/smash/i.test(name)) return { name: name.replace(/\s+20\d\d$/, ''), series: 'tt-wtt', featured: /europe smash/i.test(name), hazai: false };
  const wtt = name.match(/^WTT (Champions|Star Contender|Contender)\b/);
  if (wtt) return { name: `WTT ${wtt[1]}`, series: 'tt-wtt', featured: false, hazai: false };
  return null;
}

/** A WTT-név végén gyakran ország vagy régió áll, nem város. */
const NOT_CITY = /^(asia|europe|india|japan|france|germany|china|brazil|usa|united states|\(.*\))$/i;

export const moatsz: Adapter = {
  source: 'moatsz',
  label: 'Asztalitenisz (MOATSZ versenynaptár)',
  async run(ctx: FetchContext): Promise<SportEvent[]> {
    const fetchedAt = ctx.now.toISOString();
    const y = ctx.now.getUTCFullYear();
    const from = new Date(ctx.now.getTime() - 14 * 86400_000).toISOString().slice(0, 10);
    const years = [y, y + 1].filter((x) => MOATSZ_SHEETS[x]);
    if (!years.length) return []; // nincs még az évre táblázat: üres, nem hiba
    const out: SportEvent[] = [];
    for (const year of years) {
      const rows = parseMoatsz(await ctx.fetchText(MOATSZ_SHEETS[year]!), year);
      if (!rows.length) throw new SourceFormatError('moatsz', `nincs sor a ${year}-es táblázatban`);
      for (const r of rows) {
        const k = moatszKind(r.name);
        if (!k || r.end < from) continue;
        // Helyszín a névből is: „WTT Contender Lille” → Lille; „Asia”, „Japan” régió/ország, nem város.
        const p = moatszPlace(r.place, k.hazai);
        const nameCity = r.name.match(/^WTT (?:Champions|Star Contender|Contender|Finals) (.+)$/)?.[1]?.trim() ?? '';
        const venue = p.venue ?? (nameCity && !NOT_CITY.test(nameCity) ? nameCity : null);
        const slug = `${r.name}-${r.start}`.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
        out.push(
          dayEvent(
            {
              id: `moatsz:${slug}`,
              sport: 'tabletennis',
              series: k.series,
              name: venue && !k.name.includes(venue) ? `${k.name} · ${venue}` : k.name,
              startDate: r.start,
              endDate: r.end,
              venue,
              country: p.country,
              featured: k.featured || p.country === 'HUN',
              source: 'moatsz',
              sourceUrl: VIEW(year),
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
