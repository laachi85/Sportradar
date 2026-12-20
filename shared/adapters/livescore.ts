import type { EventStatus, SportEvent } from '../types';
import type { LiveInfo } from '../types';
import { type Adapter, type FetchContext, SourceFormatError, dayEvent, fetchJson, timedEvent } from './common';
import { MATCH_SEP } from './tennis';
import { addDays, budapestDate } from '../time';
import { huStage, withStage } from '../stage';

/**
 * 12-19 Laachi: az ATP Challenger tornák hiányoztak, mert az ESPN nem listázza őket.
 * Forrás: a livescore.com nyilvános adatfelülete (prod-public-api.livescore.com), kulcs nélkül.
 * - /v1/api/app/date/tennis/YYYYMMDD/0 → az aznapi tornák (stage) és meccsek, UTC időponttal (a végén a 0 = időeltolás).
 * - /v1/api/app/stage/tennis/{Ccd}/{Scd}/0 → egy torna összes főtábla-meccse (egyes + páros), a játékosok országával.
 * Lekérés: a mai és a holnapi nap (2) + tornánként 1, legfeljebb MAX_STAGES.
 */
const BASE = 'https://prod-public-api.livescore.com/v1/api/app';
/** Livescore „kategória” → sorozat. Az ATP/WTA főtúra az ESPN-ből jön, itt csak az alsóbb szint. */
// A WTA 125 itt is szerepel („wta-challenger”), de az ESPN WTA-listája már hozza (pl. Open BLS de Limoges), ezért kimarad.
export const LS_SERIES: Record<string, string> = { 'atp-challenger': 'atp-challenger' };
/** A lekérés-keret miatt (az F csoport fele ≈ 31 + ez legfeljebb 14). */
export const MAX_STAGES = 12;

interface LsTeam {
  Nm?: string;
  CoNm?: string;
}
export interface LsEvent {
  Eid: string;
  T1?: LsTeam[];
  T2?: LsTeam[];
  Eps?: string;
  ErnInf?: string;
  /** 10 férfi egyes, 11 férfi páros, 15 női egyes, 16 női páros */
  Et?: number;
  /** YYYYMMDDHHMMSS (UTC) */
  Esd?: number;
  Tr1?: string;
  Tr2?: string;
  [k: string]: unknown;
}
interface LsStage {
  Sid: string;
  Snm: string;
  Scd: string;
  Ccd: string;
  Events?: LsEvent[];
}
interface LsDay {
  Stages?: LsStage[];
}

export function lsTime(esd: number | undefined): string | null {
  const m = /^(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})$/.exec(String(esd ?? ''));
  return m ? `${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}:${m[6]}Z` : null;
}

/** ErnInf: „4016” = 32-es tábla 16. meccse, „5…” 16-os, „6…” negyeddöntő, „7…” elődöntő, „final” döntő. */
export function lsRound(r: string | undefined): string | null {
  if (!r) return null;
  if (/^final$/i.test(r)) return 'döntő';
  const d = /^(\d)\d{3}$/.exec(r)?.[1];
  if (d === '7') return 'elődöntő';
  if (d === '6') return 'negyeddöntő';
  if (d === '5') return 'legjobb 16';
  if (d === '4') return 'legjobb 32';
  if (d === '3') return 'legjobb 64';
  return null;
}

const LATE = new Set(['negyeddöntő', 'elődöntő', 'döntő']);
const doubles = (e: LsEvent) => e.Et === 11 || e.Et === 16 || (e.T1?.length ?? 0) > 1;

/** Meccsállapot a livescore „Eps” mezőjéből. */
export function lsLive(e: LsEvent): LiveInfo | null {
  const p = e.Eps ?? '';
  const sets: [string, string] | null = e.Tr1 != null && e.Tr2 != null ? [String(e.Tr1), String(e.Tr2)] : null;
  if (!p || p === 'NS') return null;
  if (/^Canc/i.test(p)) return { state: 'post', score: null, label: '', off: 'cancelled' };
  if (/^Postp/i.test(p)) return { state: 'post', score: null, label: '', off: 'postponed' };
  if (p === 'FT' || p === 'AET') return { state: 'post', score: sets, label: 'Vége' };
  if (/^Ret/i.test(p)) return { state: 'post', score: sets, label: 'Vége (feladta)' };
  if (/^W\.?O/i.test(p)) return { state: 'post', score: null, label: 'Játék nélkül' };
  const s = /^S(\d)$/.exec(p)?.[1];
  if (s) {
    const g1 = e[`Tr1S${s}`];
    const g2 = e[`Tr2S${s}`];
    return { state: 'in', score: sets, label: g1 != null && g2 != null ? `${s}. szett ${String(g1)}–${String(g2)}` : `${s}. szett` };
  }
  return { state: 'in', score: sets, label: 'Élő' };
}

function lsStatus(e: LsEvent): EventStatus | null {
  const l = lsLive(e);
  if (!l) return null;
  if (l.off) return l.off;
  return l.state === 'in' ? 'live' : 'finished';
}

/** „Nonthaburi 4, Thailand” → város „Nonthaburi”, ország „Thailand”, rövid név „Nonthaburi 4”. */
export function lsPlace(snm: string): { short: string; city: string; country: string | null } {
  const [a, ...rest] = snm.split(',').map((x) => x.trim());
  const short = a ?? snm;
  return { short, city: short.replace(/\s+\d+$/, ''), country: rest.length ? rest.join(', ') : null };
}

/** Az esemény azonosítója: torna = livescore:{Sid}:{Ccd}:{Scd}; meccs = torna + „:m:” + Eid (a Worker élő állása ebből kér). */
export const lsTourId = (s: Pick<LsStage, 'Sid' | 'Ccd' | 'Scd'>) => `livescore:${s.Sid}:${s.Ccd}:${s.Scd}`;

const side = (t: LsTeam[] | undefined) => ({
  name: (t ?? []).map((x) => x.Nm ?? '?').join(' / '),
  countries: (t ?? []).flatMap((x) => (x.CoNm ? [x.CoNm] : [])),
});

function ymd(d: Date): string {
  return d.toISOString().slice(0, 10).replaceAll('-', '');
}

export function stageEvents(st: LsStage, ctx: FetchContext): SportEvent[] {
  const series = LS_SERIES[st.Ccd];
  if (!series) return [];
  const fetchedAt = ctx.now.toISOString();
  const tourId = lsTourId(st);
  const place = lsPlace(st.Snm);
  // A fejléc már „ATP Challenger”, ezért a torna neve csak a hely („Nonthaburi 4”).
  const tourName = place.short;
  const sourceUrl = `https://www.livescore.com/en/tennis/${st.Ccd}/${st.Scd}/`;
  const out: SportEvent[] = [];
  const days: string[] = [];
  let singlesFinal = false;
  for (const e of st.Events ?? []) {
    const start = lsTime(e.Esd);
    if (!start || !e.Eid) continue;
    days.push(start);
    const dbl = doubles(e);
    const round = lsRound(e.ErnInf);
    if (!dbl && round === 'döntő') singlesFinal = true;
    // Az elmaradt (pl. sorsolás-csere miatt kivett) meccs nem kerül ki: a helyére másik jön.
    if (/^Canc/i.test(e.Eps ?? '')) continue;
    const a = side(e.T1);
    const b = side(e.T2);
    if (!a.name || !b.name) continue;
    const hun = [...a.countries, ...b.countries].includes('Hungary');
    out.push(
      timedEvent(
        {
          id: `${tourId}${MATCH_SEP}${e.Eid}`,
          sport: 'tennis',
          series,
          name: `${[`ATP Challenger ${tourName}`, round ? (dbl ? `páros ${round}` : round) : dbl ? 'páros' : null].filter(Boolean).join(' · ')}: ${a.name} – ${b.name}`,
          start,
          end: null,
          venue: place.city,
          country: place.country,
          participants: [a, b].map((x) => ({ name: x.name, country: x.countries[0] })),
          status: lsStatus(e),
          // Mint az ESPN-teniszben: kiemelt a magyar játékos meccse és az egyes negyeddöntőtől minden meccs.
          featured: hun || (!dbl && LATE.has(round ?? '')),
          source: 'livescore',
          sourceUrl,
          fetchedAt,
          assumeMinutes: 120,
        },
        ctx.now,
      ),
    );
  }
  if (!days.length) return out;
  days.sort();
  const startDate = budapestDate(days[0]!);
  const lastDate = budapestDate(days[days.length - 1]!);
  // A döntő napja a sorsolás végéig nem ismert: addig a kezdéstől számított hetedik napig tart (a Challenger egy hét).
  const endDate = singlesFinal ? lastDate : [lastDate, addDays(startDate, 6)].sort().at(-1)!;
  const allOver = (st.Events ?? []).some((e) => !doubles(e) && lsRound(e.ErnInf) === 'döntő' && lsStatus(e) === 'finished');
  out.push(
    dayEvent(
      {
        id: tourId,
        sport: 'tennis',
        series,
        name: tourName,
        startDate,
        endDate,
        venue: place.city,
        country: place.country,
        featured: false,
        status: allOver ? 'finished' : null,
        source: 'livescore',
        sourceUrl,
        fetchedAt,
      },
      ctx.now,
    ),
  );
  return out;
}

export const livescoreTennis: Adapter = {
  source: 'livescore',
  label: 'ATP Challenger (livescore.com)',
  async run(ctx: FetchContext): Promise<SportEvent[]> {
    // kulcs → [torna, van-e még le nem zárt meccse]; a keret szűkösségénél a még zajló torna előbb
    const stages = new Map<string, [LsStage, boolean]>();
    for (const d of [ctx.now, new Date(ctx.now.getTime() + 86400_000)]) {
      const day = await fetchJson<LsDay>(ctx, `${BASE}/date/tennis/${ymd(d)}/0?MD=1`);
      if (!Array.isArray(day.Stages)) throw new SourceFormatError('livescore', 'nincs Stages');
      for (const s of day.Stages) {
        if (!LS_SERIES[s.Ccd] || !/^[a-z0-9-]+$/.test(s.Scd ?? '')) continue;
        const k = `${s.Ccd}/${s.Scd}`;
        const open = (s.Events ?? []).some((e) => lsLive(e)?.state !== 'post');
        stages.set(k, [s, open || (stages.get(k)?.[1] ?? false)]);
      }
    }
    const list = [...stages.values()].sort((a, b) => Number(b[1]) - Number(a[1])).slice(0, MAX_STAGES).map((x) => x[0]);
    const out = new Map<string, SportEvent>();
    let failed = 0;
    for (const s of list) {
      // egy torna hibája ne vigye el a többit; ha mind hibás, a futás hibás (a tárolt adat marad)
      let body: LsDay;
      try {
        body = await fetchJson<LsDay>(ctx, `${BASE}/stage/tennis/${s.Ccd}/${s.Scd}/0?MD=1`);
      } catch (e) {
        if (++failed === list.length) throw e;
        continue;
      }
      for (const st of body.Stages ?? []) for (const e of stageEvents({ ...st, Ccd: st.Ccd ?? s.Ccd, Scd: st.Scd ?? s.Scd }, ctx)) out.set(e.id, e);
    }
    return [...out.values()];
  },
};

/**
 * 12-20 Laachi („Mehet minden”): tenisz csapatversenyek a livescore kategórialapjáról (versenyenként 1 lekérés, a teljes
 * idény szakaszaival): United Cup, Davis Kupa, Billie Jean King Kupa. Ahol a szakaszban van csapatmérkőzés (Et 1, „Czechia –
 * Canada”), csak az kerül ki; ahol nincs (United Cup csoportkör), az egyes meccsek. A zónacsoportok (pl. „Group 1:
 * Europe/Africa”) csak magyar részvétellel. Az ESPN egyiket sem adja (élő próba 12-20).
 */
export const TEAM_TENNIS: { ccd: string; comp: string }[] = [
  { ccd: 'united-cup', comp: 'United Cup' },
  { ccd: 'davis-cup', comp: 'Davis Kupa' },
  { ccd: 'fed-cup', comp: 'Billie Jean King Kupa' },
];
const ZONAL = /^group-\d|europe|americas|asia|africa/i;

/** A livescore szakaszneve magyarul; kieséses szakaszban a forduló (ErnInf) a döntő. */
export function teamStage(snm: string, round: string | null): string {
  const s = snm.replace(/^(United Cup|Davis Cup|Billie Jean King Cup):\s*/i, '').trim();
  const cap = (x: string) => x.charAt(0).toLocaleUpperCase('hu') + x.slice(1);
  const g = /^(?:Finals?:\s*)?Group ([A-Z])$/i.exec(s);
  if (g) return /^Finals?:/i.test(s) ? `Döntő, ${g[1]!.toUpperCase()} csoport` : `${g[1]!.toUpperCase()} csoport`;
  if (/final stage|play-?offs?$/i.test(s)) return round ? cap(round) : /^Finals?/i.test(s) ? 'Döntő' : 'Rájátszás';
  const wg = /^World Group (I{1,2})$/i.exec(s);
  if (wg) return `${wg[1]!.toUpperCase()}. világcsoport`;
  if (/qualif/i.test(s)) return 'Selejtező';
  return huStage(s) || (round ? cap(round) : '');
}

export const livescoreTeamTennis: Adapter = {
  source: 'livescore',
  label: 'Tenisz csapatversenyek (livescore.com)',
  async run(ctx: FetchContext): Promise<SportEvent[]> {
    const fetchedAt = ctx.now.toISOString();
    const from = new Date(ctx.now.getTime() - 3 * 86400_000).toISOString();
    const to = new Date(ctx.now.getTime() + 180 * 86400_000).toISOString();
    const out: SportEvent[] = [];
    let failed = 0;
    for (const { ccd, comp } of TEAM_TENNIS) {
      let body: LsDay;
      try {
        body = await fetchJson<LsDay>(ctx, `${BASE}/category/tennis/${ccd}/0?MD=1`);
      } catch (e) {
        if (++failed === TEAM_TENNIS.length) throw e;
        continue;
      }
      for (const st of body.Stages ?? []) {
        if (!/^[a-z0-9-]+$/.test(st.Scd ?? '')) continue;
        const evs = (st.Events ?? []).filter((e) => {
          const t = lsTime(e.Esd);
          return t && t >= from && t <= to && e.Eid && !/^Canc/i.test(e.Eps ?? '');
        });
        if (!evs.length) continue;
        const ties = evs.filter((e) => e.Et === 1);
        const list = ties.length ? ties : evs;
        const hunIn = list.some((e) => [...(e.T1 ?? []), ...(e.T2 ?? [])].some((t) => t.Nm === 'Hungary' || t.CoNm === 'Hungary'));
        if (ZONAL.test(st.Scd) && !hunIn) continue;
        const tourId = lsTourId({ Sid: st.Sid, Ccd: ccd, Scd: st.Scd });
        for (const e of list) {
          const a = side(e.T1);
          const b = side(e.T2);
          if (!a.name || !b.name) continue;
          const hun = [a.name, b.name, ...a.countries, ...b.countries].includes('Hungary');
          out.push(
            timedEvent(
              {
                id: `${tourId}${MATCH_SEP}${e.Eid}`,
                sport: 'tennis',
                series: 'tennis-teams',
                name: withStage(comp, teamStage(st.Snm, lsRound(e.ErnInf)), `${a.name} – ${b.name}`),
                start: lsTime(e.Esd)!,
                end: null,
                venue: null,
                country: null,
                participants: [a, b].map((x) => ({ name: x.name, ...(x.countries[0] ? { country: x.countries[0] } : {}) })),
                status: lsStatus(e),
                featured: hun,
                source: 'livescore',
                sourceUrl: `https://www.livescore.com/en/tennis/${ccd}/${st.Scd}/`,
                fetchedAt,
                // csapatmérkőzés: 3–5 meccs egy napon; egyes meccs: mint a Challengernél
                assumeMinutes: e.Et === 1 ? 360 : 120,
              },
              ctx.now,
            ),
          );
        }
      }
    }
    return out;
  },
};

/**
 * 12-20 Laachi („Mehet”, téli sportok): válogatott hokitornák a livescore.com nemzetközi kategóriájából (1 lekérés).
 * - Euro Hockey Tour (Karjala, Channel One, Beijer, Cseh, Svéd játékok) és a Deutschland Cup: minden meccs.
 * - Euro Ice Hockey Challenge (EIHC) és a felkészülési meccsek („Friendlies”): csak a magyar válogatott meccsei,
 *   mert a többi (pl. Észtország–Spanyolország) zaj lenne. A tornáknak évente új szakasza (Sid) születik.
 * A kategórialap minden szakasz közeli meccseit adja; egy 3–4 napos tornánál ez a teljes műsor.
 */
const HOCKEY_NT_ALL = /Hockey Games|Channel One Cup|Karjala Cup|Deutschland Cup|Hockey Tour/i;
const HOCKEY_NT_HUN = /^EIHC|^Friendlies$/i;
/** Angol országnév → NOB-kód (a kártya ebből ír magyar nevet és zászlót). */
const HOCKEY_IOC: Record<string, string> = {
  Hungary: 'HUN', Slovenia: 'SLO', France: 'FRA', Norway: 'NOR', 'Great Britain': 'GBR', Italy: 'ITA', Poland: 'POL', Ukraine: 'UKR',
  Switzerland: 'SUI', Finland: 'FIN', 'Czech Republic': 'CZE', Czechia: 'CZE', Sweden: 'SWE', Slovakia: 'SVK', Germany: 'GER',
  Austria: 'AUT', Denmark: 'DEN', Latvia: 'LAT', Kazakhstan: 'KAZ', Canada: 'CAN', USA: 'USA', 'United States': 'USA', Japan: 'JPN',
  'South Korea': 'KOR', Lithuania: 'LTU', Romania: 'ROU', Estonia: 'EST', Spain: 'ESP', Netherlands: 'NED', Croatia: 'CRO', Serbia: 'SRB',
  Belgium: 'BEL', Russia: 'RUS', Belarus: 'BLR',
};
export function hockeyNtComp(snm: string): string | null {
  if (/^EIHC/i.test(snm)) return 'Euro Ice Hockey Challenge';
  if (/^Friendlies$/i.test(snm)) return 'Felkészülési mérkőzés';
  if (/Deutschland Cup/i.test(snm)) return 'Deutschland Cup';
  if (HOCKEY_NT_ALL.test(snm)) return `Euro Hockey Tour · ${snm.replace(/^NOCCO Hockey Games$/, 'Svéd játékok')}`;
  return null;
}

export const livescoreHockeyNt: Adapter = {
  source: 'livescore',
  label: 'Válogatott hokitornák (livescore.com)',
  async run(ctx: FetchContext): Promise<SportEvent[]> {
    const fetchedAt = ctx.now.toISOString();
    const from = new Date(ctx.now.getTime() - 3 * 86400_000).toISOString();
    const to = new Date(ctx.now.getTime() + 200 * 86400_000).toISOString();
    const body = await fetchJson<LsDay>(ctx, `${BASE}/category/hockey/international/0?MD=1`);
    if (!Array.isArray(body.Stages)) throw new SourceFormatError('livescore', 'hiányzó Stages (hoki, nemzetközi)');
    const out: SportEvent[] = [];
    for (const st of body.Stages) {
      const snm = st.Snm ?? '';
      const comp = hockeyNtComp(snm);
      if (!comp || !/^[a-z0-9-]+$/.test(st.Scd ?? '')) continue;
      const hunOnly = HOCKEY_NT_HUN.test(snm);
      const tourId = lsTourId({ Sid: st.Sid, Ccd: 'international', Scd: st.Scd });
      for (const e of st.Events ?? []) {
        const start = lsTime(e.Esd);
        if (!start || start < from || start > to || !e.Eid || /^Canc/i.test(e.Eps ?? '')) continue;
        const a = side(e.T1).name;
        const b = side(e.T2).name;
        if (!a || !b) continue;
        const hun = a === 'Hungary' || b === 'Hungary';
        if (hunOnly && !hun) continue;
        out.push(
          timedEvent(
            {
              id: `${tourId}${MATCH_SEP}${e.Eid}`,
              sport: 'hockey',
              series: 'hockey-nt',
              name: `${comp}: ${a} – ${b}`,
              start,
              end: null,
              venue: null,
              country: null,
              participants: [a, b].map((n) => ({ name: n, ...(HOCKEY_IOC[n] ? { country: HOCKEY_IOC[n] } : {}) })),
              status: lsStatus(e),
              featured: hun,
              source: 'livescore',
              sourceUrl: `https://www.livescore.com/en/ice-hockey/international/${st.Scd}/`,
              fetchedAt,
              assumeMinutes: 150,
            },
            ctx.now,
          ),
        );
      }
    }
    return out;
  },
};
