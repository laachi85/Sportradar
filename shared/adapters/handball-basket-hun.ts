import { huStage, withStage } from '../stage';
import type { SportEvent } from '../types';
import { type Adapter, type FetchContext, SourceFormatError, dayEvent, fetchJson, timedEvent, titleCase } from './common';
import { addDays, budapestDate, budapestLocalToUtc } from '../time';

/* ---------- NB I (MLSZ adatbank) ---------- */

/** OTP Bank Liga 2026/27. Új idényben az MLSZ új azonosítót ad: ezt itt kell átírni. */
export const MLSZ_NB1 = { season: '67/0/33586', rounds: 33 };
const MLSZ = 'https://adatbank.mlsz.hu/league/';

interface MlszMatch {
  home: string;
  away: string;
  date: string | null;
  time: string | null;
  arena: string | null;
  homeLogo: string | null;
  awayLogo: string | null;
}

function blocks(html: string): string[] {
  return html.split('<div class="schedule').slice(1);
}
const pick = (b: string, re: RegExp) => re.exec(b)?.[1]?.trim() || null;
function parseBlock(b: string): MlszMatch | null {
  const home = pick(b, /home_team[\s\S]*?title="([^"]+)"/);
  const away = pick(b, /away_team[\s\S]*?title="([^"]+)"/);
  if (!home || !away) return null;
  const d = /team_sorsolas_date">\s*(\d{4})\. (\d{2})\. (\d{2})\.\s*<span>\s*([\d:]*)/.exec(b);
  return {
    home,
    away,
    date: d ? `${d[1]}-${d[2]}-${d[3]}` : null,
    time: d && /^\d{1,2}:\d{2}$/.test(d[4] ?? '') ? d[4]! : null,
    arena: pick(b, /team_sorsolas_arena">([^<]*)/),
    homeLogo: pick(b, /home_logo[\s\S]*?<img src="(https:\/\/adatbank\.mlsz\.hu\/img\/[^"]+)"/),
    awayLogo: pick(b, /away_logo[\s\S]*?<img src="(https:\/\/adatbank\.mlsz\.hu\/img\/[^"]+)"/),
  };
}

/** A forduló saját meccsei: az oldal első blokkcsoportja, az első üres blokkig. */
export function parseMlszRound(html: string): MlszMatch[] {
  const out: MlszMatch[] = [];
  for (const b of blocks(html)) {
    const m = parseBlock(b);
    if (!m) {
      if (out.length) break;
      continue;
    }
    out.push(m);
  }
  return out;
}

/** Egy csapat teljes sorsolása a lap alján: a sorszám a forduló. A még le nem játszottnál ott a dátum. */
export function mlszRoundDates(html: string, rounds: number): (string | null)[] {
  const all = blocks(html).map(parseBlock);
  const firstGap = all.findIndex((m, i) => i > 0 && !m && all[i - 1]);
  const team = all.slice(firstGap + 1).filter((m): m is MlszMatch => !!m).slice(0, rounds);
  return team.map((m) => m.date);
}

/** 12-13: a 3 betűs és ismert 4 betűs rövidítések nagybetűsek maradnak („TFSE”, „DEAC”, „Csepel FC USE”), a városnév nem („Eger”). */
const ACRONYM4 = new Set(['DVSC', 'DVTK', 'TFSE', 'DEAC', 'MVFC', 'BVSC', 'PMFC', 'SZEO', 'MAFC', 'BEAC', 'ELTE', 'NKSE', 'SZTE', 'MTVA']);
export const cap = (s: string) =>
  s
    .split(/(\s+|[–-])/)
    .map((w) => {
      const letters = w.replace(/[^\p{L}]/gu, '');
      if (letters && letters === letters.toUpperCase() && (letters.length <= 3 || ACRONYM4.has(letters))) return w;
      return w.toLowerCase().replace(/^(\P{L}*)(\p{L})/u, (_, a, b) => a + b.toUpperCase());
    })
    .join('');

export interface MlszLeague {
  key: string;
  /** Idény/megye/bajnokság az adatbank URL-jében (az idény a „67” = 2026/27). */
  season: string;
  rounds: number;
  series: string;
  label: string;
  /** A kártya alcíme („NB II”); az NB I-nél nincs, ott a fejléc maga a sorozat. */
  prefix?: string;
  minutes: number;
  /** Legfeljebb ennyi forduló lapját kérjük le (a lekérési keret miatt; az NB I-nél 5, a többinél kb. a következő 2 hét). */
  maxRounds: number;
}

/**
 * 12-13: az MLSZ adatbank további bajnokságai (ugyanaz a host és oldalszerkezet, mint az NB I-nél).
 * Ligánként 1 lekérés (1. forduló: a csapat teljes sorsolása a fordulók dátumával) + a 45 napon belüli fordulók, legfeljebb maxRounds.
 * Télen az NB II és a női NB I szünetel (csak 1 lekérés), a futsal végig játszik. Tavasszal mind az öt fut egyszerre:
 * legrosszabb eset 6 + 3 + 3 + 4 (A csoport) és 3 (női futsal, D csoport) lekérés.
 */
export const MLSZ_LEAGUES: MlszLeague[] = [
  { key: 'mlsz', season: MLSZ_NB1.season, rounds: MLSZ_NB1.rounds, series: 'hun-nb1', label: 'NB I (MLSZ adatbank)', minutes: 115, maxRounds: 5 },
  { key: 'mlsz-nb2', season: '67/0/33587', rounds: 30, series: 'hun-nb2', label: 'NB II (MLSZ adatbank)', prefix: 'NB II', minutes: 115, maxRounds: 2 },
  { key: 'mlsz-women', season: '67/0/33633', rounds: 22, series: 'hun-soccer-women', label: 'Női NB I (MLSZ adatbank)', prefix: 'Női NB I', minutes: 115, maxRounds: 2 },
  { key: 'mlsz-futsal', season: '67/0/33930', rounds: 22, series: 'hun-futsal-men', label: 'Férfi futsal NB I (MLSZ adatbank)', prefix: 'Férfi NB I', minutes: 90, maxRounds: 3 },
  { key: 'mlsz-futsal-women', season: '67/0/33939', rounds: 18, series: 'hun-futsal-women', label: 'Női futsal NB I (MLSZ adatbank)', prefix: 'Női NB I', minutes: 90, maxRounds: 2 },
];

export function makeMlszLeague(l: MlszLeague): Adapter {
  return {
    source: 'mlsz',
    label: l.label,
    async run(ctx: FetchContext): Promise<SportEvent[]> {
      const fetchedAt = ctx.now.toISOString();
      const today = budapestDate(ctx.now);
      const until = addDays(today, 45);
      const first = await ctx.fetchText(`${MLSZ}${l.season}/1.html`);
      const dates = mlszRoundDates(first, l.rounds);
      if (!dates.length) throw new SourceFormatError('mlsz', `nincs sorsolás (${l.key})`);
      // A forduló, amelynek ismert dátuma a -3…+45 napba esik.
      const dated = dates.map((d, i) => (d && d >= addDays(today, -3) && d <= until ? i + 1 : 0)).filter(Boolean);
      // 12-19 Ok: a csapat sorsolásában a forduló dátuma helyett meccslink áll, ha az első csapat már lejátszotta, de az
      // adatbank a meccslapot már napokkal a meccs ELŐTT kiteszi (NB I 18. forduló 12-19/20, futsal 15. forduló 12-21).
      // A dátum nélküli forduló tehát nem feltétlenül lezajlott. A régi szabály csak a 7 napon belüli első dátumos forduló
      // előtti dátum nélkülit kérte le; téli szünet előtt (következő dátum 01-30) kimaradt, és két futás után „Elmarad”
      // lett a hétvégi forduló minden meccséből. Most az első dátumos előtti dátum nélküli forduló mindig kell, és ha annak
      // minden meccse még hátravan, az előtte lévő is (legfeljebb 2 lap).
      const firstDated = dates.findIndex((d) => !!d);
      const lastPending = firstDated === -1 ? dates.length : firstDated; // 1-alapú sorszám = index
      const pending = [lastPending, lastPending - 1].filter((r) => r >= 1 && !dates[r - 1]);
      const maxPages = l.maxRounds <= 2 ? l.maxRounds : l.maxRounds + 1;
      const out: SportEvent[] = [];
      const pages: { r: number; html: string }[] = [];
      for (const r of pending) {
        const html = r === 1 ? first : await ctx.fetchText(`${MLSZ}${l.season}/${r}.html`);
        pages.push({ r, html });
        // Ha a forduló már elkezdődött (az elmúlt 2 hétben vagy ma volt meccse), az előtte lévő lezajlott. A jóval
        // korábbra előrehozott meccs (futsal 15. forduló: egy meccs 10-22-én) nem számít kezdésnek.
        // Ha minden meccse a -3 napos ablak előtt volt (téli szünet), az előtte lévő is lezajlott: nem kérjük le.
        const ms = parseMlszRound(html).filter((m) => !!m.date);
        const started = ms.some((m) => m.date! >= addDays(today, -14) && m.date! <= today);
        const over = ms.every((m) => m.date! < addDays(today, -3));
        if (started || over) break;
      }
      const want = dated.slice(0, Math.max(0, maxPages - pages.length));
      for (const r of want) pages.push({ r, html: r === 1 ? first : await ctx.fetchText(`${MLSZ}${l.season}/${r}.html`) });
      pages.sort((a, b) => a.r - b.r);
      for (const { r, html } of pages) {
        for (const m of parseMlszRound(html)) {
          // A forduló egyes meccsei a csapat sorsolásában szereplő napnál jóval korábban is lehetnek (női futsal): a régieket elhagyjuk.
          if (!m.date || m.date < addDays(today, -3)) continue;
          const name = withStage(l.prefix, huStage(r), `${cap(m.home)} – ${cap(m.away)}`);
          const base = {
            id: `mlsz:${l.season}:${r}:${m.home}:${m.away}`,
            sport: 'soccer' as const,
            series: l.series,
            name,
            venue: m.arena,
            country: 'HUN',
            participants: [
              { name: cap(m.home), ...(m.homeLogo ? { logo: m.homeLogo } : {}) },
              { name: cap(m.away), ...(m.awayLogo ? { logo: m.awayLogo } : {}) },
            ],
            featured: false,
            source: 'mlsz' as const,
            sourceUrl: `${MLSZ}${l.season}/${r}.html`,
            fetchedAt,
          };
          // Ha a kezdés még nincs kiírva, csak a napot mutatjuk, időpontot nem találunk ki.
          out.push(m.time ? timedEvent({ ...base, start: budapestLocalToUtc(m.date, m.time), end: null, assumeMinutes: l.minutes }, ctx.now) : dayEvent({ ...base, startDate: m.date, endDate: m.date }, ctx.now));
        }
      }
      return out;
    },
  };
}

export const mlszNb1: Adapter = makeMlszLeague(MLSZ_LEAGUES[0]!);

/**
 * 12-20 Laachi („Mehet minden”): MOL Magyar Kupa (MLSZ adatbank 33589, 2026/27: 8 forduló, az 1. lap átirányít).
 * A kupánál nincs csapatsorsolás a fordulók dátumával, ezért hátulról (döntő) lapozunk visszafelé, amíg egy forduló minden
 * meccse a -3 napos ablak előtt nincs; legfeljebb 5 lap. A még ki nem sorsolt forduló „Sportszervezet - nincs” párokkal áll:
 * abból napi egy „a párosítás még nem ismert” sor lesz. A szakasz a döntőtől visszafelé (8. forduló = döntő, 5. = nyolcaddöntő).
 */
export const MLSZ_CUP = { key: 'mlsz-cup', season: '67/0/33589', rounds: 8, series: 'hun-cup', prefix: 'MOL Magyar Kupa' };
/** A szakasz a döntőtől visszafelé számolva (az utolsó forduló a döntő). */
const CUP_STAGE = ['Döntő', 'Elődöntő', 'Negyeddöntő', 'Nyolcaddöntő'];
const noTeam = (n: string) => /sportszervezet\s*-+\s*nincs/i.test(n);
export const mlszCup: Adapter = {
  source: 'mlsz',
  label: 'MOL Magyar Kupa (MLSZ adatbank)',
  async run(ctx: FetchContext): Promise<SportEvent[]> {
    const fetchedAt = ctx.now.toISOString();
    const today = budapestDate(ctx.now);
    const out: SportEvent[] = [];
    const l = MLSZ_CUP;
    for (let r = l.rounds, pages = 0; r >= 2 && pages < 5; r--, pages++) {
      const url = `${MLSZ}${l.season}/${r}.html`;
      const ms = parseMlszRound(await ctx.fetchText(url)).filter((m) => !!m.date);
      if (!ms.length) {
        if (r === l.rounds) throw new SourceFormatError('mlsz', 'nincs kupadöntő-lap');
        continue;
      }
      const stage = CUP_STAGE[l.rounds - r] ?? huStage(r);
      const unknownDays = new Set<string>();
      for (const m of ms) {
        if (m.date! < addDays(today, -3)) continue;
        if (noTeam(m.home) || noTeam(m.away)) {
          if (unknownDays.has(m.date!)) continue;
          unknownDays.add(m.date!);
          out.push(
            dayEvent(
              { id: `mlsz:${l.season}:${r}:tbd:${m.date}`, sport: 'soccer', series: l.series, name: withStage(l.prefix, stage, 'a párosítás még nem ismert'), startDate: m.date!, endDate: m.date!, venue: null, country: 'HUN', participants: [], source: 'mlsz', sourceUrl: url, fetchedAt },
              ctx.now,
            ),
          );
          continue;
        }
        const base = {
          id: `mlsz:${l.season}:${r}:${m.home}:${m.away}`,
          sport: 'soccer' as const,
          series: l.series,
          name: withStage(l.prefix, stage, `${cap(m.home)} – ${cap(m.away)}`),
          venue: m.arena,
          country: 'HUN',
          participants: [
            { name: cap(m.home), ...(m.homeLogo ? { logo: m.homeLogo } : {}) },
            { name: cap(m.away), ...(m.awayLogo ? { logo: m.awayLogo } : {}) },
          ],
          featured: false,
          source: 'mlsz' as const,
          sourceUrl: url,
          fetchedAt,
        };
        out.push(m.time ? timedEvent({ ...base, start: budapestLocalToUtc(m.date!, m.time), end: null, assumeMinutes: 130 }, ctx.now) : dayEvent({ ...base, startDate: m.date!, endDate: m.date! }, ctx.now));
      }
      if (ms.every((m) => m.date! < addDays(today, -3))) break;
    }
    return out;
  },
};

/* ---------- EHF (eurohandball.com élő eredmény lista) ---------- */

interface EhfTeam {
  fullName?: string;
  nationAbbreviation?: string | null;
  isClub?: boolean;
  logoSmall?: string | null;
}
/** Válogatottnál a zászló (nemzetkód), klubnál a hivatalos logó, ha az EHF megadja. */
function ehfSide(t: EhfTeam | undefined, name: string) {
  const logo = t?.isClub && t.logoSmall && /^https:\/\/(www\.)?eurohandball\.com\//.test(t.logoSmall) ? { logo: t.logoSmall } : {};
  const country = !t?.isClub && t?.nationAbbreviation && /^[A-Z]{3}$/.test(t.nationAbbreviation) ? { country: t.nationAbbreviation } : {};
  return { name, ...country, ...logo };
}
interface EhfMatch {
  match: {
    id: string;
    matchID?: string;
    isClub?: boolean;
    competitionShortName?: string;
    competitionType?: string;
    homeTeam?: EhfTeam;
    guestTeam?: EhfTeam;
    url?: string;
  };
  matchStats?: { startTime?: string; phase?: string; isLive?: boolean };
}
interface EhfResponse {
  days?: { dayDatumFormatted: string; liveScoreMatches?: EhfMatch[] }[];
}

/** Az EHF-lista a ki nem írt kezdést hajnali időponttal jelöli („01:00”); Európában ilyenkor nincs meccs. */
export const ehfTimeUnknown = (t: string) => Number(t.split(':')[0]) < 6;

/** „EHF EURO 2026 - W” → „Női kézilabda Eb” stb. */
export function ehfCompetitionHu(short = ''): string {
  const w = /- W\b|Women/i.test(short);
  const g = w ? 'Női' : 'Férfi';
  if (/EURO/i.test(short)) return `${g} kézilabda Eb`;
  if (/World|WCh/i.test(short)) return `${g} kézilabda-vb`;
  if (/Champions League|EHF CL|^CL/i.test(short)) return `${g} EHF Bajnokok Ligája`;
  if (/European League|EL\b/i.test(short)) return `${g} EHF Európa-liga`;
  if (/European Cup|\bEC\b/i.test(short)) return `${g} EHF Európa-kupa`;
  return short;
}

/** Az EHF tornaoldalának meccse: szakasz, csoport és forduló (legName). */
interface EhfFullMatch {
  matchID: string;
  venue?: { date?: { utc?: string } };
  comp?: { legName?: number; phase?: { name?: string }; group?: { name?: string | null } | null; competitionMainType?: string };
}

/** „Main Round” + „I” → „Középdöntő, I. csoport”; klubtornán a forduló is („Csoportkör, B csoport, 9. forduló”). */
export function ehfStage(c: EhfFullMatch['comp'], club: boolean): string {
  const ph = (c?.phase?.name ?? '').trim();
  const g = (c?.group?.name ?? '').trim();
  const PH: [RegExp, string][] = [
    [/^preliminary round$/i, 'Csoportkör'],
    [/^main round$/i, 'Középdöntő'],
    [/^group phase$/i, 'Csoportkör'],
    [/^league phase$/i, 'Ligaszakasz'],
    [/^play-?offs?$/i, 'Rájátszás'],
    [/^knockout (phase|round)$/i, 'Egyenes kiesés'],
    [/^placement match 3\/4$/i, 'Bronzmeccs'],
    [/^placement match (\d+)\/\d+$/i, '$1. helyért'],
    [/^president'?s cup$/i, 'Elnöki kupa'],
  ];
  let phase = '';
  for (const [re, hu] of PH)
    if (re.test(ph)) {
      phase = ph.replace(re, hu);
      break;
    }
  if (!phase) phase = huStage(ph);
  if (!phase) return '';
  const grp = g ? (/^[IVX]+$/.test(g) ? `${g}. csoport` : `${g.toUpperCase()} csoport`) : '';
  const leg = club && /csoportkör|ligaszakasz/i.test(phase) && c?.legName ? `${c.legName}. forduló` : '';
  return [phase, grp, leg].filter(Boolean).join(', ');
}

/**
 * A tornaoldal meccslistája (GetMatches): a végéről 5-ösével visszafelé lapoz (a matchId előtti 5 meccs).
 * Válogatott tornánál a vége közel van; klubsorozatnál a döntő hónapokkal később, ott a keret (6 lekérés) előbb fogy el,
 * és a szakasz a TV-adás címéből jön.
 */
async function ehfStages(ctx: FetchContext, compId: string, need: Set<string>, club: boolean, budget: { left: number }): Promise<Map<string, string>> {
  const out = new Map<string, string>();
  let anchor = '';
  for (let i = 0; i < 6 && budget.left > 0 && [...need].some((id) => !out.has(id)); i++) {
    budget.left--;
    const r = await fetchJson<{ matches?: EhfFullMatch[] }>(
      ctx,
      `https://www.eurohandball.com/umbraco/api/competitionmatchesapi/GetMatches?competitionId=${encodeURIComponent(compId)}${anchor ? `&matchId=${anchor}` : ''}`,
    );
    const ms = (r.matches ?? []).filter((m) => m.matchID);
    if (!ms.length) break;
    for (const m of ms) out.set(m.matchID, ehfStage(m.comp, club));
    const first = [...ms].sort((a, b) => (a.venue?.date?.utc ?? '').localeCompare(b.venue?.date?.utc ?? ''))[0]!;
    if (first.matchID === anchor) break;
    anchor = first.matchID;
  }
  return out;
}

/** Az EHF szakasz-lapozás lekérés-kerete futásonként (az A csoport 50-es keretén belül). */
export const EHF_STAGE_PAGES = 8;

export const ehf: Adapter = {
  source: 'ehf',
  label: 'EHF meccsek (eurohandball.com)',
  async run(ctx: FetchContext): Promise<SportEvent[]> {
    const fetchedAt = ctx.now.toISOString();
    const r = await fetchJson<EhfResponse>(ctx, 'https://www.eurohandball.com/umbraco/api/livescoreapi/GetLiveScoreMatches/1069');
    if (!Array.isArray(r.days)) throw new SourceFormatError('ehf', 'nincs days');
    // Szakasz versenyenként (a lista „id”-je a verseny azonosítója, a meccsé a „matchID”). Hiba esetén szakasz nélkül megy tovább.
    const byComp = new Map<string, { ids: Set<string>; club: boolean }>();
    for (const d of r.days)
      for (const lm of d.liveScoreMatches ?? []) {
        const c = byComp.get(lm.match.id) ?? { ids: new Set<string>(), club: !!lm.match.isClub };
        if (lm.match.matchID) c.ids.add(lm.match.matchID);
        byComp.set(lm.match.id, c);
      }
    const stages = new Map<string, string>();
    // 12-20: a szakasz-lapozás közös kerete versenyenkénti 6 helyett összesen EHF_STAGE_PAGES. Decemberben (Eb + BL + Európa-liga
    // + Európa-kupa, férfi és női) 19 lapozó lekérés ment el, és az A csoport átlépte a Cloudflare 50-es keretét (port.hu, API-Sports röpi
    // hibát kapott). A válogatott tornák előbb jönnek (ott a vége közel, a szakasz megtalálható); klubsorozatnál a TV-cím is adja.
    const budget = { left: EHF_STAGE_PAGES };
    for (const [cid, c] of [...byComp].sort((a, b) => Number(a[1].club) - Number(b[1].club))) {
      try {
        for (const [k, v] of await ehfStages(ctx, cid, c.ids, c.club, budget)) stages.set(k, v);
      } catch {
        /* a szakasz nem kötelező: a meccs enélkül is megjelenik */
      }
    }
    const out: SportEvent[] = [];
    for (const d of r.days) {
      for (const lm of d.liveScoreMatches ?? []) {
        const m = lm.match;
        const t = lm.matchStats?.startTime;
        const home = m.homeTeam?.fullName;
        const away = m.guestTeam?.fullName;
        if (!home || !away || !t || !/^\d{1,2}:\d{2}$/.test(t)) continue;
        // A startTime közép-európai idő (a lista CET-ben ad), ez egyezik a budapestivel.
        const day = d.dayDatumFormatted.slice(0, 10);
        const comp = ehfCompetitionHu(m.competitionShortName);
        const ended = /ended/i.test(lm.matchStats?.phase ?? '');
        const base = {
          // Ok: a lista „id”-je a versenyé, nem a meccsé — azzal minden Eb-meccs egy eseménnyé olvadt össze.
          id: `ehf:${m.matchID ?? m.id}`,
          sport: 'handball' as const,
          series: 'ehf',
          name: withStage(comp, (m.matchID && stages.get(m.matchID)) || '', `${home} – ${away}`),
          participants: [ehfSide(m.homeTeam, home), ehfSide(m.guestTeam, away)],
          status: lm.matchStats?.isLive ? ('live' as const) : ended ? ('finished' as const) : null,
          featured: /Hungary/.test(`${home} ${away}`),
          source: 'ehf' as const,
          sourceUrl: m.url?.replace(/^http:/, 'https:') ?? null,
          fetchedAt,
        };
        // 12-13: a még ki nem írt kezdés helyén „01:00” áll (Eb-elődöntők): hajnali időpontot nem mutatunk, csak a napot.
        if (ehfTimeUnknown(t)) {
          out.push(dayEvent({ ...base, startDate: day, endDate: day }, ctx.now));
          continue;
        }
        out.push(timedEvent({ ...base, start: budapestLocalToUtc(day, t), end: null, assumeMinutes: 100 }, ctx.now));
      }
    }
    return out;
  },
};

/* ---------- Euroliga (hivatalos feed) ---------- */

interface ElTeam {
  name?: string;
  imageUrls?: { crest?: string };
}
const crest = (t: ElTeam) => {
  const u = t.imageUrls?.crest;
  return u && /^https:\/\/media-cdn\.(incrowdsports\.com|cortextech\.io)\//.test(u) ? { logo: u } : {};
};
interface ElGame {
  id: string;
  date: string;
  status?: string;
  home?: ElTeam;
  away?: ElTeam;
  venue?: { name?: string; address?: string };
  round?: { round?: number; name?: string };
  phaseType?: { code?: string; name?: string };
}

/** 12-20: az EuroCup ugyanabból a feedből jön („U” verseny), mint az Euroliga („E”). */
export function makeEuroleague(comp: 'E' | 'U'): Adapter {
  const series = comp === 'E' ? 'euroleague' : 'eurocup';
  const site = comp === 'E' ? 'euroleague' : 'eurocup';
  return {
  source: 'euroleague',
  label: comp === 'E' ? 'Euroliga (hivatalos feed)' : 'EuroCup (hivatalos feed)',
  async run(ctx: FetchContext): Promise<SportEvent[]> {
    const fetchedAt = ctx.now.toISOString();
    const y = Number(budapestDate(ctx.now).slice(0, 4)) - (Number(budapestDate(ctx.now).slice(5, 7)) < 8 ? 1 : 0);
    const r = await fetchJson<{ data?: ElGame[] }>(ctx, `https://feeds.incrowdsports.com/provider/euroleague-feeds/v2/competitions/${comp}/seasons/${comp}${y}/games?limit=400`);
    if (!Array.isArray(r.data)) throw new SourceFormatError('euroleague', 'nincs data');
    const from = ctx.now.getTime() - 3 * 86400_000;
    const to = ctx.now.getTime() + 60 * 86400_000;
    return r.data
      .filter((g) => g.home?.name && g.away?.name && Date.parse(g.date) >= from && Date.parse(g.date) <= to)
      .map((g) =>
        timedEvent(
          {
            id: comp === 'E' ? `euroleague:${g.id}` : `eurocup:${g.id}`,
            sport: 'basketball',
            series,
            // Alapszakaszban a forduló („19. forduló”), utána a szakasz („Rájátszás”, „Négyes döntő”).
            name: withStage(null, huStage(g.phaseType?.code === 'RS' ? null : g.phaseType?.name, g.phaseType?.code === 'RS' ? g.round?.round : null), `${g.home!.name} – ${g.away!.name}`),
            start: g.date,
            end: null,
            venue: g.venue?.name ? (g.venue.name === g.venue.name.toUpperCase() ? titleCase(g.venue.name) : g.venue.name) : null,
            participants: [{ name: g.home!.name!, ...crest(g.home!) }, { name: g.away!.name!, ...crest(g.away!) }],
            status: /postponed/i.test(g.status ?? '') ? 'postponed' : /cancel/i.test(g.status ?? '') ? 'cancelled' : null,
            source: 'euroleague',
            sourceUrl: `https://www.euroleaguebasketball.net/${site}/game-center/`,
            fetchedAt,
            assumeMinutes: 120,
          },
          ctx.now,
        ),
      );
  },
  };
}
export const euroleague: Adapter = makeEuroleague('E');
export const eurocup: Adapter = makeEuroleague('U');
