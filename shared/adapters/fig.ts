import type { SportEvent } from '../types';
import { type Adapter, type FetchContext, SourceFormatError, dayEvent, fetchJson } from './common';

/** „PUURS-SINT-AMANDS” → „Puurs-Sint-Amands”. */
export const cityCase = (s: string) => s.trim().toLowerCase().replace(/(^|[\s-])(\p{L})/gu, (_, a: string, b: string) => a + b.toUpperCase());

/**
 * Nemzetközi Tornaszövetség (FIG) versenynaptára: a gymnastics.sport saját keresője ezt a JSON-t olvassa
 * (/api/sportevents/?from&to&level). Élő próba 2026-12-12.
 */
export interface FigEvent {
  id: number;
  startevent: string;
  endevent: string;
  title: string;
  city?: { name?: string; country?: { code?: string } } | null;
  status?: string;
  disciplines?: { code: string }[];
}

/** FIG versenyszint-azonosító → magyar versenytípus. A kontinensbajnokságból csak az Európa-bajnokság kell. */
export const FIG_LEVELS: { level: number; kind: string; featured: boolean }[] = [
  { level: 1, kind: 'olimpia', featured: true },
  { level: 6, kind: 'világbajnokság', featured: true },
  { level: 24, kind: 'világkupa', featured: false },
  { level: 25, kind: 'Challenge-világkupa', featured: false },
  { level: 11, kind: 'Európa-bajnokság', featured: true },
];

type Group = 'artistic' | 'rhythmic' | 'trampoline' | 'other';
const GROUP_OF: Record<string, Group> = {
  MAG: 'artistic', WAG: 'artistic', RGI: 'rhythmic', RGG: 'rhythmic', TRA: 'trampoline', TUM: 'trampoline', DMT: 'trampoline', TRTD: 'trampoline',
};
const GROUP_HU: Record<Group, string> = { artistic: 'Szertorna', rhythmic: 'Ritmikus gimnasztika', trampoline: 'Gumiasztal', other: 'Torna' };
const OTHER_HU: Record<string, string> = { ACRO: 'Akrobatikus torna', AER: 'Aerobik', PKSP: 'Parkour', PKFS: 'Parkour', GFA: 'Torna mindenkinek' };

export function figGroup(codes: string[]): Group {
  return (codes.map((c) => GROUP_OF[c]).find(Boolean) as Group | undefined) ?? 'other';
}

export function figNameHu(e: FigEvent, kind: string): string {
  const codes = (e.disciplines ?? []).map((d) => d.code);
  const g = figGroup(codes);
  const disc = g === 'other' ? (codes.map((c) => OTHER_HU[c]).find(Boolean) ?? 'Torna') : GROUP_HU[g];
  const city = e.city?.name ? ` · ${cityCase(e.city.name)}` : '';
  return `${disc} ${kind}${city}`;
}

export const figAdapter: Adapter = {
  source: 'fig',
  label: 'Torna (FIG)',
  async run(ctx: FetchContext): Promise<SportEvent[]> {
    const fetchedAt = ctx.now.toISOString();
    const from = new Date(ctx.now.getTime() - 14 * 86400_000).toISOString().slice(0, 10);
    const to = new Date(ctx.now.getTime() + 400 * 86400_000).toISOString().slice(0, 10);
    const out: SportEvent[] = [];
    let answered = 0;
    for (const lv of FIG_LEVELS) {
      const res = await fetchJson<{ data?: FigEvent[] }>(ctx, `https://www.gymnastics.sport/api/sportevents/?from=${from}&to=${to}&level=${lv.level}`);
      if (!Array.isArray(res.data)) continue;
      answered++;
      for (const e of res.data) {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(e.startevent ?? '') || e.status === 'cancelled') continue;
        if (lv.level === 11 && !/European/i.test(e.title)) continue;
        if (/junior|youth|age group/i.test(e.title)) continue;
        const codes = (e.disciplines ?? []).map((d) => d.code);
        const end = /^\d{4}-\d{2}-\d{2}$/.test(e.endevent ?? '') && e.endevent >= e.startevent ? e.endevent : e.startevent;
        out.push(
          dayEvent(
            {
              id: `fig:${e.id}`,
              sport: 'gymnastics',
              series: `fig-${figGroup(codes)}`,
              name: figNameHu(e, lv.kind),
              startDate: e.startevent,
              endDate: end,
              venue: e.city?.name ? cityCase(e.city.name) : null,
              country: e.city?.country?.code ?? null,
              featured: lv.featured || e.city?.country?.code === 'HUN',
              source: 'fig',
              sourceUrl: `https://www.gymnastics.sport/site/events/detail.php?id=${e.id}`,
              fetchedAt,
            },
            ctx.now,
          ),
        );
      }
    }
    if (!answered) throw new SourceFormatError('fig', 'nincs data tömb');
    return out;
  },
};
