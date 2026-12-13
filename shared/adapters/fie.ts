import type { SportEvent } from '../types';
import { type Adapter, type FetchContext, SourceFormatError, dayEvent } from './common';

/**
 * Nemzetközi Vívószövetség (FIE) versenynaptára: fie.org/api/fie/competitions (JSON, kulcs nélkül).
 * Ugyanezt a végpontot hívja a fie.org/events „Download calendar” gombja (…/competitions/download?format=xls).
 * Egy kérés a teljes hátralévő szezont adja (level=S: csak felnőtt), nem csak a weboldal kb. egyhónapos ablakát.
 * Egy tétel = egy fegyvernem + nem + egyéni/csapat; ezeket helyszínenként egy versennyé vonjuk össze.
 */
export const FIE_API = 'https://fie.org/api/fie/competitions';

export interface FieItem {
  id: number;
  competitionId: number;
  season: number;
  name: string;
  /** I = egyéni, E = csapat. */
  type: string;
  /** Korosztály: S felnőtt, J junior, C kadet. */
  category: string;
  /** A világkupa, GP Grand Prix, CHM vb, CHZ kontinensbajnokság, JO olimpia, SA szatellit, OF olimpiai kvalifikáció. */
  competitionCategory: string;
  location: string | null;
  federation: string | null;
  country: string | null;
  startDate: string;
  endDate: string | null;
  /** E párbajtőr, F tőr, S kard. */
  weapon: string;
  /** M férfi, F női. */
  gender: string;
}

type Kind = 'wc' | 'gp' | 'wch' | 'ech' | 'og';

/** Csak a felnőtt vk, GP, vb, Eb és olimpia kell; a többi kontinensbajnokság, a szatellit és a kvalifikáció nem. */
export function fieKind(i: FieItem): Kind | null {
  if (i.category !== 'S') return null;
  switch (i.competitionCategory) {
    case 'A': return 'wc';
    case 'GP': return 'gp';
    case 'CHM': return 'wch';
    case 'JO': return 'og';
    case 'CHZ': return /europ/i.test(i.name) && !/junior|cadet/i.test(i.name) ? 'ech' : null;
    default: return null;
  }
}

const WEAPON: Record<string, string> = { F: 'tőr', E: 'párbajtőr', S: 'kard' };
const WEAPON_ORDER = ['F', 'E', 'S'];
const KIND: Record<Kind, string> = { wc: 'világkupa', gp: 'Grand Prix', wch: 'világbajnokság', ech: 'Európa-bajnokság', og: 'olimpia' };

export interface FieGroup {
  kind: Kind;
  season: number;
  city: string | null;
  country: string | null;
  start: string;
  end: string;
  items: FieItem[];
}

const cityOf = (i: FieItem) => {
  const c = i.location?.trim();
  return c && !/^(tbd|tba|fie)$/i.test(c) ? c : null;
};
const countryOf = (i: FieItem) => (i.federation && /^[A-Z]{3}$/.test(i.federation) && i.federation !== 'FIE' ? i.federation : null);

/** Ugyanaz a verseny (típus, szezon, helyszín), ha a napjai legfeljebb 2 nappal érnek el egymástól: egyéni + csapat, több fegyvernem. */
export function groupFie(items: FieItem[]): FieGroup[] {
  const rows = items
    .map((i) => ({ i, kind: fieKind(i) }))
    .filter((x): x is { i: FieItem; kind: Kind } => x.kind !== null && /^\d{4}-\d{2}-\d{2}$/.test(x.i.startDate))
    .sort((a, b) => a.i.startDate.localeCompare(b.i.startDate) || a.i.id - b.i.id);
  const out: FieGroup[] = [];
  const open = new Map<string, FieGroup>();
  for (const { i, kind } of rows) {
    const end = i.endDate && i.endDate >= i.startDate ? i.endDate : i.startDate;
    const key = `${kind}|${i.season}|${(cityOf(i) ?? countryOf(i) ?? '').toLowerCase()}`;
    const g = open.get(key);
    if (g && daysBetween(g.end, i.startDate) <= 2) {
      g.items.push(i);
      if (end > g.end) g.end = end;
      continue;
    }
    const ng: FieGroup = { kind, season: i.season, city: cityOf(i), country: countryOf(i), start: i.startDate, end, items: [i] };
    open.set(key, ng);
    out.push(ng);
  }
  return out;
}

const daysBetween = (a: string, b: string) => Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86400_000);

export function fieNameHu(g: FieGroup): string {
  const weapons = WEAPON_ORDER.filter((w) => g.items.some((i) => i.weapon === w));
  const men = g.items.some((i) => i.gender === 'M');
  const women = g.items.some((i) => i.gender === 'F');
  const gender = men && women ? '' : men ? ', férfi' : women ? ', női' : '';
  const city = g.city ? ` · ${g.city}` : '';
  let base: string;
  if (g.kind === 'og') base = 'Olimpiai vívótorna';
  else if (weapons.length === 3 || weapons.length === 0) base = g.kind === 'wc' || g.kind === 'gp' ? `Vívó ${KIND[g.kind]}` : `Vívó-${KIND[g.kind]}`;
  else base = `${weapons.map((w) => WEAPON[w]).join(' és ')} ${KIND[g.kind]}`;
  return `${base.charAt(0).toUpperCase()}${base.slice(1)}${gender}${city}`;
}

/** Nemzetközi Vívószövetség (FIE): felnőtt világkupa, Grand Prix, Európa-bajnokság, vb, olimpia, a teljes szezonra. */
export const fie: Adapter = {
  source: 'fie',
  label: 'Vívás (FIE)',
  async run(ctx: FetchContext): Promise<SportEvent[]> {
    const fetchedAt = ctx.now.toISOString();
    const from = new Date(ctx.now.getTime() - 14 * 86400_000).toISOString().slice(0, 10);
    const raw = JSON.parse(await ctx.fetchText(`${FIE_API}?level=S&fromDate=${from}&pageSize=500`)) as { items?: FieItem[] };
    if (!Array.isArray(raw.items)) throw new SourceFormatError('fie', 'nincs items tömb');
    const groups = groupFie(raw.items).filter((g) => g.end >= from);
    if (!groups.length && raw.items.length) throw new SourceFormatError('fie', 'egy felnőtt verseny sem ismerhető fel');
    return groups.map((g) => {
      const first = g.items.reduce((a, b) => (a.id <= b.id ? a : b));
      return dayEvent(
        {
          id: `fie:${g.season}-${first.id}`,
          sport: 'fencing',
          series: 'fie',
          name: fieNameHu(g),
          startDate: g.start,
          endDate: g.end,
          venue: g.city,
          country: g.country,
          featured: g.country === 'HUN' || g.kind === 'wch' || g.kind === 'ech' || g.kind === 'og',
          source: 'fie',
          sourceUrl: `https://fie.org/competitions/${g.season}/${first.competitionId}`,
          fetchedAt,
        },
        ctx.now,
      );
    });
  },
};
