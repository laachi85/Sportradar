import type { SportEvent } from '../types';
import { type Adapter, type FetchContext, SourceFormatError, timedEvent } from './common';

/**
 * Bob és szkeleton (IBSF): az ibsf.org/en/races-and-results versenylistája (szerveroldali HTML, nincs külön API).
 * Soronként egy futam percre pontos UTC-kezdéssel (data-dateutc), versenyszámmal, helyszínnel és zászlóval.
 * Az edzéseket az oldal csak kérésre mutatja (trainings=1), alapból nincsenek benne; biztos, ami biztos, az is_training sort is nézzük.
 * Lapozós, 15 sor egy lapon. Szűrő nélküli kérésre az oldal az aktuális lapot adja (a mai nap körüli futamokkal),
 * innen lapozunk előre. Élő próba 2026-12-13: világkupa + Európa-kupa + vb + Eb = 8 lap, az aktuális a 3.
 */
const BASE = 'https://www.ibsf.org/en/races-and-results';
/** IBSF World Cup (2), Europe Cup (4), World Championships (5), European Championships (20). */
const TYPES = '2,4,5,20';
/** Lekérési keret: az aktuális lap + legfeljebb 5 további (≈ 90 futam, kb. 2 hónap előre). A távolabbiak a következő futásokban jönnek. */
export const IBSF_MAX_PAGES = 6;

export const ibsfListUrl = (page?: number) =>
  `${BASE}?tx_fmresults_list%5Bsession_type_ids%5D=${TYPES}${page ? `&tx_fmresults_list%5Bpage%5D=${page}` : ''}`;

export interface IbsfRace {
  id: string;
  /** UTC ISO. */
  start: string;
  type: string;
  discipline: string;
  place: string;
  country: string | null;
  cancelled: boolean;
  training: boolean;
}

const unesc = (s: string) =>
  s
    .replace(/<[^>]+>/g, '')
    .replace(/&shy;/g, '')
    .replace(/&amp;/g, '&')
    .replace(/&#0?39;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

export function parseIbsfList(html: string): { races: IbsfRace[]; page: number | null; last: number | null } {
  const races: IbsfRace[] = [];
  for (const chunk of html.split('<tr data-competition-id="').slice(1)) {
    const row = chunk.split('</tr>')[0]!;
    const id = row.match(/^(\d+)"/)?.[1];
    const utc = row.match(/data-dateutc="(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2})?)"/)?.[1];
    const type = row.match(/<p class="h4 mb-0">([\s\S]*?)<\/p>/)?.[1];
    const small = [...row.matchAll(/text-small text-nowrap">([\s\S]*?)<\/div>/g)].map((m) => unesc(m[1]!));
    if (!id || !utc || !type || small.length < 2) continue;
    const cancelled = row.match(/cancelled:[ \t]*([^\s<]*)/)?.[1] ?? '';
    races.push({
      id,
      start: `${utc.length === 16 ? `${utc}:00` : utc}Z`,
      type: unesc(type),
      discipline: small[0]!,
      place: small[1]!.replace(/\s*-\s*/g, '-'),
      country: row.match(/Flags\/\d+x\d+\/([A-Z]{3})\.png/)?.[1] ?? null,
      cancelled: cancelled !== '' && cancelled !== '0',
      training: /is_training:\s*[1-9]/.test(row),
    });
  }
  const page = Number(html.match(/paginator--browselink__active">(\d+)/)?.[1]) || null;
  const last = Number(html.match(/page%5D=(\d+)[^"]*" class="paginator--button paginator--button__next paginator--button__last"/)?.[1]) || page;
  return { races, page, last };
}

/** Versenyszám magyarul, nemmel elöl, ahogy a FIS-futamoknál („női szkeleton”, „férfi kettesbob”). */
const DISC_HU: [RegExp, string][] = [
  [/^Men.s Skeleton$/i, 'férfi szkeleton'],
  [/^Women.s Skeleton$/i, 'női szkeleton'],
  [/^Skeleton Mixed Team$/i, 'szkeleton, vegyes csapat'],
  [/^Women.s Monobob$/i, 'női monobob'],
  [/^Men.s Monobob$/i, 'férfi monobob'],
  [/^2-man Bob/i, 'férfi kettesbob'],
  [/^2-woman Bob/i, 'női kettesbob'],
  [/^4-man Bob/i, 'férfi négyesbob'],
  [/^4-woman Bob/i, 'női négyesbob'],
  [/^Bob\w* Mixed Team$/i, 'bob, vegyes csapat'],
];
export function ibsfDisciplineHu(d: string): string {
  for (const [re, hu] of DISC_HU) if (re.test(d)) return hu;
  return d;
}

/** Versenytípus → sorozat és jelölés a névben. A világkupa a fő sorozat, az Európa-kupa külön követhető. */
const KIND: Record<string, { series: 'ibsf' | 'ibsf-ec'; tag: string | null; featured: boolean }> = {
  'IBSF World Cup': { series: 'ibsf', tag: null, featured: false },
  'World Championships': { series: 'ibsf', tag: 'vb', featured: true },
  'European Championships': { series: 'ibsf', tag: 'Eb', featured: true },
  'Europe Cup': { series: 'ibsf-ec', tag: 'Európa-kupa', featured: false },
};

export function ibsfRaceEvents(races: IbsfRace[], now: Date): SportEvent[] {
  const fetchedAt = now.toISOString();
  // Az Európa-bajnokság egy világkupa-futam külön értékelése (2027: Winterberg): ugyanaz az idő, hely és versenyszám → egy esemény.
  const groups = new Map<string, IbsfRace[]>();
  for (const r of races) {
    if (r.training || !KIND[r.type]) continue;
    const key = `${KIND[r.type]!.series}|${r.start}|${r.discipline.toLowerCase()}|${r.place}`;
    groups.set(key, [...(groups.get(key) ?? []), r]);
  }
  const out: SportEvent[] = [];
  for (const g of groups.values()) {
    const kinds = g.map((r) => KIND[r.type]!);
    const main = g.find((r) => r.type === 'IBSF World Cup') ?? g[0]!;
    const tags = kinds.map((k) => k.tag).filter((t): t is string => !!t);
    out.push(
      timedEvent(
        {
          id: `ibsf:race:${main.id}`,
          sport: 'winter',
          series: KIND[main.type]!.series,
          // „Innsbruck: női kettesbob”, „Winterberg: férfi szkeleton, Eb” — a cím a versenyszám, a helyszín a pin sorban (title.ts).
          name: `${main.place}: ${[ibsfDisciplineHu(main.discipline), ...tags].join(', ')}`,
          start: main.start,
          end: null,
          venue: main.place,
          country: main.country,
          status: g.every((r) => r.cancelled) ? 'cancelled' : null,
          featured: kinds.some((k) => k.featured),
          source: 'ibsf',
          sourceUrl: `https://www.ibsf.org/en/result/${main.id}/`,
          fetchedAt,
          // Két futam (csapatversenynél egy) + szünet: kb. 2,5 óráig „élő”.
          assumeMinutes: 150,
        },
        now,
      ),
    );
  }
  return out;
}

export const ibsf: Adapter = {
  source: 'ibsf',
  label: 'Bob és szkeleton (IBSF)',
  async run(ctx: FetchContext): Promise<SportEvent[]> {
    const first = parseIbsfList(await ctx.fetchText(ibsfListUrl()));
    if (!first.races.length) throw new SourceFormatError('ibsf', 'nincs futamlista');
    const races = [...first.races];
    const from = first.page ?? 1;
    let budget = IBSF_MAX_PAGES - 1;
    // Ha az aktuális lap már a jövőben kezdődik, az előző lapon is lehet még el nem kezdett futam: azt is kérjük (különben tévesen „elmaradt” lenne).
    if (from > 1 && first.races.every((r) => Date.parse(r.start) > ctx.now.getTime())) {
      races.push(...parseIbsfList(await ctx.fetchText(ibsfListUrl(from - 1))).races);
      budget--;
    }
    const to = Math.min(first.last ?? from, from + budget);
    // Egy hibás lap az egész futást hibássá teszi: így a meglévő adat marad, és nem jelölünk tévesen töröltnek távolabbi futamot.
    for (let p = from + 1; p <= to; p++) races.push(...parseIbsfList(await ctx.fetchText(ibsfListUrl(p))).races);
    const seen = new Set<string>();
    return ibsfRaceEvents(
      races.filter((r) => !seen.has(r.id) && seen.add(r.id)),
      ctx.now,
    );
  },
};
