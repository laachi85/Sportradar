import type { SportEvent } from '../types';
import { type Adapter, type FetchContext, SourceFormatError, fetchJson, timedEvent } from './common';
import { budapestDate } from '../time';

/**
 * Krikett az ESPN nyilvános API-jából (site.api.espn.com, élő próba 2026-12-13).
 * 1) /sports/cricket/scorepanel → az épp futó sorozatok (liga-azonosító, név);
 * 2) /sports/cricket/{liga}/scoreboard?dates=ÉÉÉÉHH → a sorozat összes meccse abban a hónapban (tartomány nem működik).
 * Csak a fontos sorozatok: ICC-világesemények, a 12 teljes jogú tagország férfi válogatottjainak egymás elleni túrái,
 * és a nagy franchise-ligák. Legfeljebb 3 sorozat × 1–2 hónap, összesen ≤ 5 lekérés.
 */
const API = 'https://site.api.espn.com/apis/site/v2/sports/cricket';
export const FULL_MEMBERS: Record<string, string> = {
  Afghanistan: 'Afganisztán',
  Australia: 'Ausztrália',
  Bangladesh: 'Banglades',
  England: 'Anglia',
  India: 'India',
  Ireland: 'Írország',
  'New Zealand': 'Új-Zéland',
  Pakistan: 'Pakisztán',
  'South Africa': 'Dél-Afrika',
  'Sri Lanka': 'Srí Lanka',
  'West Indies': 'Nyugat-India',
  Zimbabwe: 'Zimbabwe',
};
const LEAGUES = /^(Indian Premier League|Big Bash League|The Hundred Men|SA20|Pakistan Super League)\b/;
const MAX_LEAGUES = 3;

interface Comp {
  homeAway?: string;
  team?: { displayName?: string; logo?: string };
}
interface CkEvent {
  id: string;
  name: string;
  date: string;
  endDate?: string;
  status?: { type?: { state?: string; name?: string } };
  competitions?: { description?: string; venue?: { fullName?: string; address?: { city?: string; country?: string } }; competitors?: Comp[] }[];
}
interface Panel {
  scores?: { leagues?: { id?: string; name?: string }[]; events?: { status?: { type?: { state?: string } } }[] }[];
}

/** 0: nem kell; 1: liga; 2: túra; 3: ICC-világesemény (nagyobb = előbb). */
export function cricketRank(name: string): number {
  if (/Under-?19|Women|Qualifier|\bA tour\b|Lions|Emerging|Associate/i.test(name)) return 0;
  if (/^ICC .*(World Cup|Champions Trophy|World Test Championship)/i.test(name)) return 3;
  const t = /^(.+?) tour of (.+?) \d{4}/.exec(name);
  if (t && FULL_MEMBERS[t[1]!] && FULL_MEMBERS[t[2]!]) return 2;
  if (LEAGUES.test(name)) return 1;
  return 0;
}

const ORD: [RegExp, string][] = [
  [/^(\d+)(?:st|nd|rd|th) Test$/i, '$1. tesztmeccs'],
  [/^(\d+)(?:st|nd|rd|th) ODI$/i, '$1. egynapos meccs'],
  [/^(\d+)(?:st|nd|rd|th) T20I?$/i, '$1. T20 meccs'],
  [/^(\d+)(?:st|nd|rd|th) Match$/i, '$1. meccs'],
  [/^Only Test$/i, 'Tesztmeccs'],
  [/^Only ODI$/i, 'Egynapos meccs'],
  [/^Only T20I$/i, 'T20 meccs'],
  [/^Final$/i, 'Döntő'],
  [/^(\d+)(?:st|nd|rd|th) Semi-?Final$/i, '$1. elődöntő'],
  [/^Semi-?Final$/i, 'Elődöntő'],
];
export function cricketStage(desc: string | undefined): string {
  const d = (desc ?? '').trim();
  for (const [re, to] of ORD) if (re.test(d)) return d.replace(re, to);
  return d;
}

/** Mérkőzés hossza a „most élő” becsléshez. */
const minutesOf = (desc: string) => (/Test/i.test(desc) ? null : /ODI/i.test(desc) ? 480 : 210);

/** „Barabati Stadium, Cuttack” + Cuttack → nem ismétli a várost. */
export function venueOf(v?: { fullName?: string; address?: { city?: string } }): string | null {
  const full = v?.fullName?.trim() ?? '';
  const city = v?.address?.city?.trim() ?? '';
  if (!full) return city || null;
  return city && !full.toLowerCase().includes(city.toLowerCase()) ? `${full}, ${city}` : full;
}

const monthKey = (d: Date) => budapestDate(d).slice(0, 7).replace('-', '');

export function cricketEvents(e: CkEvent, rank: number, league: string, now: Date): SportEvent | null {
  const comp = e.competitions?.[0];
  const cs = [...(comp?.competitors ?? [])].sort((a, b) => (a.homeAway === 'home' ? -1 : 0) - (b.homeAway === 'home' ? -1 : 0));
  const parts = cs
    .map((c) => {
      const n = c.team?.displayName ?? '';
      const logo = c.team?.logo;
      return { name: FULL_MEMBERS[n] ?? n, ...(logo && /^https:\/\/a\.espncdn\.com\//.test(logo) ? { logo } : {}) };
    })
    .filter((p) => p.name);
  if (parts.length !== 2) return null;
  const desc = comp?.description ?? '';
  const stage = cricketStage(desc);
  const isTest = /Test/i.test(desc);
  const st = e.status?.type;
  const status = /CANCEL|ABANDON/.test(st?.name ?? '') ? 'cancelled' : st?.state === 'post' ? 'finished' : st?.state === 'in' ? 'live' : null;
  const head = rank === 1 ? league.replace(/\s+\d{4}(\/\d{2})?$/, '') : '';
  return timedEvent(
    {
      id: `espn:cricket:${e.id}`,
      sport: 'cricket',
      series: rank === 1 ? 'cricket-league' : 'cricket-intl',
      // „1. tesztmeccs: Ausztrália – Új-Zéland” → cím a párosítás, alcím a forduló (mint a teniszmeccsnél).
      name: `${[head, stage].filter(Boolean).join(' · ')}: ${parts[0]!.name} – ${parts[1]!.name}`,
      start: e.date,
      // Az ESPN végideje a záró nap 23:59Z-je, ami Budapesten már a következő nap: a nap közepére tesszük.
      end: isTest && e.endDate && e.endDate > e.date ? e.endDate.slice(0, 10) + 'T12:00:00Z' : null,
      venue: venueOf(comp?.venue),
      country: comp?.venue?.address?.country || null,
      participants: parts,
      status,
      featured: rank === 3,
      source: 'espn',
      sourceUrl: null,
      fetchedAt: now.toISOString(),
      assumeMinutes: minutesOf(desc) ?? 480,
    },
    now,
  );
}

export const espnCricket: Adapter = {
  source: 'espn',
  label: 'cricket (ESPN)',
  async run(ctx: FetchContext): Promise<SportEvent[]> {
    const panel = await fetchJson<Panel>(ctx, `${API}/scorepanel`);
    if (!Array.isArray(panel.scores)) throw new SourceFormatError('espn', 'cricket: nincs scores');
    const leagues = new Map<string, { name: string; rank: number; active: boolean }>();
    for (const s of panel.scores) {
      const l = s.leagues?.[0];
      if (!l?.id || !l.name) continue;
      const rank = cricketRank(l.name);
      // 12-19: a sorozat „aktív”, ha a panelen van élő vagy közelgő meccse (nem csak a ma lezajlott).
      const active = (s.events ?? []).some((e) => e.status?.type?.state !== 'post');
      if (rank) leagues.set(l.id, { name: l.name, rank, active: (leagues.get(l.id)?.active ?? false) || active });
    }
    // 12-19 Laachi képe: a ma véget ért India–Srí Lanka egynapos sorozat (túra, 2. rang) kiszorította a BBL-t (liga, 1. rang)
    // a 3 helyből, pedig a BBL-nek holnap meccse van. Elöl az aktív sorozatok, azokon belül a rang.
    const top = [...leagues.entries()].sort((a, b) => Number(b[1].active) - Number(a[1].active) || b[1].rank - a[1].rank).slice(0, MAX_LEAGUES);
    // A hónap utolsó tíz napjában a következő hónap is kell (csak az első két sorozatnál, a lekérés-korlát miatt).
    const later = new Date(ctx.now.getTime() + 10 * 86400_000);
    const months = [...new Set([monthKey(ctx.now), monthKey(later)])];
    const out: SportEvent[] = [];
    const seen = new Set<string>();
    for (const [i, [id, l]] of top.entries()) {
      for (const m of i < 2 ? months : months.slice(0, 1)) {
        const sb = await fetchJson<{ events?: CkEvent[] }>(ctx, `${API}/${id}/scoreboard?dates=${m}`);
        if (!Array.isArray(sb.events)) throw new SourceFormatError('espn', `cricket ${id}: nincs events`);
        for (const e of sb.events) {
          if (seen.has(e.id)) continue;
          seen.add(e.id);
          const ev = cricketEvents(e, l.rank, l.name, ctx.now);
          if (ev) out.push(ev);
        }
      }
    }
    return out;
  },
};
