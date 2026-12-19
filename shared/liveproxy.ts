import type { LiveInfo } from './types';
import { LS_SERIES, lsLive, type LsEvent } from './adapters/livescore';
import { LS_LEAGUES, lsTeamLive, type LsTeamEvent } from './adapters/livescoreLeagues';
import type { SportId } from './types';

/**
 * 12-18 Laachi: élő eredmények továbbítója azokhoz a forrásokhoz, amelyek a böngészőt nem engedik (CORS). Csak továbbad:
 * nem bontja a választ, nem ír D1-be; a Cloudflare 20 mp-ig gyorsítótárban tartja, így sok felhasználó is egy lekérés.
 */
export function liveUpstream(url: URL): string | null {
  const src = url.searchParams.get('src');
  if (src === 'ehf') return 'https://www.eurohandball.com/umbraco/api/livescoreapi/GetLiveScoreMatches/1069';
  if (src === 'uefa') {
    const ids = (url.searchParams.get('ids') ?? '').split(',').filter((x) => /^\d{4,10}$/.test(x));
    if (!ids.length || ids.length > 40) return null;
    return `https://match.uefa.com/v5/livescore?matchId=${[...new Set(ids)].sort().join(',')}`;
  }
  return null;
}

/** hunbasket.hu meccsoldal → állás és negyedek (csak a fejléc kis darabját nézzük, nem az egész oldalt). */
export function hunbasketScore(html: string): { score: [number, number] | null; quarters: string | null } {
  const i = html.indexOf('class="main-info-res"');
  const res = i >= 0 ? /^[^>]*>\s*(\d{1,3})\s*-\s*(\d{1,3})\s*</.exec(html.slice(i, i + 200)) : null;
  const j = html.indexOf('class="main-info-quarters"');
  const q = j >= 0 ? /^[^>]*>\s*\(([\d\s,-]+)\)/.exec(html.slice(j, j + 300)) : null;
  return { score: res ? [Number(res[1]), Number(res[2])] : null, quarters: q ? q[1]!.replace(/\s+/g, '') : null };
}


/**
 * 12-18 21:38 Laachi „Menjen”: 4. kör. Ezeknél a Worker maga bontja a választ, és csak a meccsenkénti kivonatot adja tovább
 * ({ items: { kulcs: LiveInfo } }), mert a forrás nagy (90–270 kB) vagy tokent kér; 20 mp-ig közös gyorstárban van, D1 nélkül.
 * - pdc: PDC-torna (tournaments.darts.web.gc), meccsek Fixture/Live/Result, szettállás. Élőben 12-18-án nem váltott Live-ra,
 *   a végeredmény pár perccel a meccs után jön.
 * - wst: WST-torna (tournaments.snooker.web.gc), Scheduled/Live/Completed, frame-állás (12-18 élőben igazolva).
 * - ea: European Aquatics klubidény (Microplus), OraStatus 0/1/2, OraResA/B; néhány régi meccs „RUNNING”-ban ragadt, ezért a
 *   hivatalos (OraOfficial 1) eredmény mindig vége.
 * - wp: magyar vízilabda (ivr.waterpolo.hu games/{id}), status scheduled/completed (az élő érték még nem ismert).
 */
export type LiveSrc = 'pdc' | 'wst' | 'ea' | 'wp' | 'wa' | 'ls' | 'lsm';

export interface LiveReq {
  src: LiveSrc;
  /** a forrás egy vagy több lekérendő címe */
  urls: string[];
  /** a gyorstár kulcsa (normalizált) */
  key: string;
}

export function liveRequest(url: URL): LiveReq | null {
  const src = url.searchParams.get('src');
  const t = url.searchParams.get('t') ?? '';
  if (src === 'pdc' && /^\d{1,8}$/.test(t)) return { src, urls: [`https://tournaments.darts.web.gc.pdcservices.co.uk/v2/${t}`, pdcFirestoreUrl(t)], key: `pdc/${t}` };
  if (src === 'wst' && /^[0-9a-f-]{36}$/.test(t)) return { src, urls: [`https://tournaments.snooker.web.gc.wstservices.co.uk/v2/${t}`], key: `wst/${t}` };
  if (src === 'ea' && /^EACLUB\d{2}$/.test(t)) return { src, urls: [`https://ea.microplustimingservices.com/api/wp/${t}/get/schedule/*/*/*/*/*`], key: `ea/${t}` };
  // World Aquatics (vízilabda-vk és Division 1): a futó versenyek eredményei egy listában (/fina/results/live)
  if (src === 'wa' && /^\d{3,6}$/.test(t)) return { src, urls: ['https://api.worldaquatics.com/fina/results/live'], key: `wa/${t}` };
  // 12-19: ATP Challenger / WTA 125 (livescore.com): a torna összes meccse egy kérésben (c = kategória, s = torna)
  const c = url.searchParams.get('c') ?? '';
  const s = url.searchParams.get('s') ?? '';
  if (src === 'ls' && LS_SERIES[c] && /^[a-z0-9-]{2,60}$/.test(s)) return { src, urls: [`https://prod-public-api.livescore.com/v1/api/app/stage/tennis/${c}/${s}/0?MD=1`], key: `ls/${c}/${s}` };
  // 12-19: livescore-ligák (foci, hoki, kosár): a szakasz összes meccse
  const sp = url.searchParams.get('sp') ?? '';
  if (src === 'lsm' && /^(soccer|hockey|basketball)$/.test(sp) && /^[a-z0-9-]{2,40}$/.test(c) && /^[a-z0-9-]{1,80}$/.test(s) && LS_LEAGUES.some((l) => l.sport === sp && l.ccd === c))
    return { src, urls: [`https://prod-public-api.livescore.com/v1/api/app/stage/${sp}/${c}/${s}/0?MD=1`], key: `lsm/${sp}/${c}/${s}` };
  if (src === 'wp') {
    const ids = [...new Set((url.searchParams.get('ids') ?? '').split(',').filter((x) => /^\d{3,9}$/.test(x)))].sort();
    if (!ids.length || ids.length > 12) return null;
    return { src, urls: ids.map((i) => `https://ivr.waterpolo.hu/api/public/games/${i}`), key: `wp/${ids.join(',')}` };
  }
  return null;
}

const sc = (a: unknown, b: unknown): [string, string] | null => (typeof a === 'number' && typeof b === 'number' ? [String(a), String(b)] : null);

interface PdcFix {
  fixtureID?: string;
  status?: string;
  participant1Score?: number | null;
  participant2Score?: number | null;
}
/** PDC-torna → fixtureID → állás (a „Fixture” kimarad, arra az idő alapján becsülünk). */
export function pdcLive(body: unknown): Record<string, LiveInfo> {
  const out: Record<string, LiveInfo> = {};
  const walk = (o: unknown): void => {
    if (Array.isArray(o)) for (const v of o) walk(v);
    else if (o && typeof o === 'object') {
      const f = o as PdcFix;
      if (typeof f.fixtureID === 'string' && typeof f.status === 'string') {
        const score = sc(f.participant1Score, f.participant2Score);
        if (f.status === 'Result') out[f.fixtureID] = { state: 'post', score, label: 'Vége' };
        else if (f.status === 'Live') out[f.fixtureID] = { state: 'in', score, label: 'Élő' };
        return;
      }
      for (const v of Object.values(o)) walk(v);
    }
  };
  walk(body);
  return out;
}

interface WstM {
  matchID?: string;
  status?: string | null;
  homePlayerScore?: number | null;
  awayPlayerScore?: number | null;
}
/** WST-torna → matchID → frame-állás; élőben a felirat a most zajló frame („7. frame”). */
export function wstLive(body: { data?: { attributes?: { matches?: WstM[] } } }): Record<string, LiveInfo> {
  const out: Record<string, LiveInfo> = {};
  for (const m of body.data?.attributes?.matches ?? []) {
    if (!m.matchID) continue;
    const score = sc(m.homePlayerScore, m.awayPlayerScore);
    if (/complete|result|finished/i.test(m.status ?? '')) out[m.matchID] = { state: 'post', score, label: 'Vége' };
    else if (/live|progress/i.test(m.status ?? '')) {
      const n = (m.homePlayerScore ?? 0) + (m.awayPlayerScore ?? 0) + 1;
      out[m.matchID] = { state: 'in', score, label: `${n}. frame` };
    }
  }
  return out;
}

interface EaM {
  OraCatCode?: string;
  OraGaraCode?: string;
  OraTurCode?: string;
  OraTeamCodeA?: string | null;
  OraTeamCodeB?: string | null;
  OraResA?: number | null;
  OraResB?: number | null;
  OraStatus?: number;
  OraScheduleStatus?: string;
  OraOfficial?: number;
}
/** European Aquatics menetrend → „ASM:2:A01:KOT-SBC” (az esemény-id idény utáni része) → állás. */
export function eaLive(body: { Schedule?: EaM[] }): Record<string, LiveInfo> {
  const out: Record<string, LiveInfo> = {};
  for (const m of body.Schedule ?? []) {
    if (!m.OraTeamCodeA || !m.OraTeamCodeB) continue;
    const k = `${m.OraCatCode}:${m.OraGaraCode}:${m.OraTurCode}:${m.OraTeamCodeA}-${m.OraTeamCodeB}`;
    const score = sc(m.OraResA, m.OraResB);
    if (m.OraStatus === 2 || m.OraOfficial === 1 || m.OraScheduleStatus === 'FINISHED') out[k] = { state: 'post', score, label: 'Vége' };
    else if (m.OraStatus === 1 || m.OraScheduleStatus === 'RUNNING') out[k] = { state: 'in', score, label: 'Élő' };
  }
  return out;
}

interface WpGame {
  id?: number;
  status?: string;
  is_postponed?: boolean;
  home_team_score?: number | null;
  away_team_score?: number | null;
}
/** waterpolo.hu meccs → id → állás. */
export function wpLive(games: WpGame[]): Record<string, LiveInfo> {
  const out: Record<string, LiveInfo> = {};
  for (const g of games) {
    if (g.id == null) continue;
    const id = String(g.id);
    const score = sc(g.home_team_score, g.away_team_score);
    if (g.is_postponed) out[id] = { state: 'post', score: null, label: '', off: 'postponed' };
    else if (g.status === 'completed') out[id] = { state: 'post', score, label: 'Vége' };
    else if (g.status && !/^(scheduled|planned|draft)$/.test(g.status)) out[id] = { state: 'in', score, label: 'Élő' };
  }
  return out;
}

interface WaHeat {
  PhaseType?: string;
  Name?: string;
  UtcDateTime?: string;
  ResultStatus?: string;
  Results?: { FinalScoreHome?: string | number | null; FinalScoreAway?: string | number | null }[];
}
/**
 * World Aquatics /fina/results/live → a verseny (compId) meccsei „Match N” szerint (az esemény-id „…:wp:m:N”).
 * 12-18: a még le nem játszott C csoportos meccsek is „OFFICIAL 0–0”-val jöttek, ezért a 0–0-s és a jövőbeli „vége” kimarad.
 */
export function waLive(body: { content?: { id?: number; schedule?: { events?: { Heats?: WaHeat[] } | null }[] }[] }, compId: string, now: number): Record<string, LiveInfo> {
  const out: Record<string, LiveInfo> = {};
  const comp = (body.content ?? []).find((c) => String(c.id) === compId);
  for (const s of comp?.schedule ?? [])
    for (const h of s.events?.Heats ?? []) {
      const n = /\bMatch (\d+)\b/.exec(h.Name ?? '')?.[1];
      if (h.PhaseType !== '1' || !n || out[n]) continue;
      const r = h.Results?.[0];
      const num = (x: unknown) => (x == null || x === '' || Number.isNaN(Number(x)) ? null : Number(x));
      const a = num(r?.FinalScoreHome);
      const b = num(r?.FinalScoreAway);
      const score = sc(a, b);
      const started = !h.UtcDateTime || Date.parse(`${h.UtcDateTime}Z`) <= now;
      if (h.ResultStatus === 'OFFICIAL') {
        if (started && score && !(a === 0 && b === 0)) out[n] = { state: 'post', score, label: 'Vége' };
      } else if (h.ResultStatus === 'LIVE' && started) out[n] = { state: 'in', score, label: 'Élő' };
    }
  return out;
}

/** livescore.com torna → Eid → állás (szettek; élőben „2. szett 5–3”). */
export function lsStageLive(body: { Stages?: { Events?: LsEvent[] }[] }): Record<string, LiveInfo> {
  const out: Record<string, LiveInfo> = {};
  for (const st of body.Stages ?? [])
    for (const e of st.Events ?? []) {
      const l = e.Eid ? lsLive(e) : null;
      if (l) out[e.Eid] = l;
    }
  return out;
}

/** livescore-liga szakasza → Eid → állás (foci perc, hoki harmad, kosár negyed). */
export function lsmStageLive(body: { Stages?: { Events?: LsTeamEvent[] }[] }, sport: SportId): Record<string, LiveInfo> {
  const out: Record<string, LiveInfo> = {};
  for (const st of body.Stages ?? [])
    for (const e of st.Events ?? []) {
      const l = e.Eid ? lsTeamLive(sport, e) : null;
      if (l) out[e.Eid] = l;
    }
  return out;
}

/**
 * 12-19 Laachi („Frissült a szettek száma” a pdc.tv-n): a pdc.tv élő része a PDC saját Firestore-adatbázisából olvas
 * (tournaments/{torna}/matches/{fixtureID}: status O = folyik, C = vége; setScore, legScore). A webes kulcs nyilvános
 * (a pdc.tv oldalába van írva), bejelentkezés nélkül olvasható; csak a négy kellő mezőt kérjük (kb. 50 kB tornánként).
 */
const PDC_FS_KEY = 'AIzaSyCjME19V2rot9OJqrt96Yigqcx3B0nYMgI';
export function pdcFirestoreUrl(t: string): string {
  const mask = ['status', 'setScore', 'legScore', 'currentSet'].map((f) => `mask.fieldPaths=${f}`).join('&');
  return `https://firestore.googleapis.com/v1/projects/professional-darts-corporation/databases/(default)/documents/tournaments/${t}/matches?pageSize=300&${mask}&key=${PDC_FS_KEY}`;
}

type FsVal = { integerValue?: string; stringValue?: string; mapValue?: { fields?: Record<string, FsVal> } };
interface FsDoc {
  name?: string;
  fields?: Record<string, FsVal>;
}
const fsPair = (v: FsVal | undefined): [string, string] | null => {
  const f = v?.mapValue?.fields;
  const h = f?.home?.integerValue;
  const a = f?.away?.integerValue;
  return h != null && a != null ? [String(Number(h)), String(Number(a))] : null;
};
/** PDC Firestore → fixtureID → állás: szettes meccsnél a szett az állás, a felirat a leg („2–1 leg”); szett nélkül a leg az állás. */
export function pdcFsLive(body: { documents?: FsDoc[] }): Record<string, LiveInfo> {
  const out: Record<string, LiveInfo> = {};
  for (const d of body.documents ?? []) {
    const id = /\/matches\/(\d+)$/.exec(d.name ?? '')?.[1];
    const st = d.fields?.status?.stringValue;
    if (!id || !st) continue;
    const sets = fsPair(d.fields?.setScore);
    const legs = fsPair(d.fields?.legScore);
    const bySets = sets && (sets[0] !== '0' || sets[1] !== '0' || st === 'O');
    if (st === 'C') out[id] = { state: 'post', score: bySets ? sets : legs, label: 'Vége' };
    else if (st === 'O') out[id] = { state: 'in', score: sets ?? legs, label: sets && legs ? `${legs[0]}–${legs[1]} leg` : 'Élő' };
  }
  return out;
}
