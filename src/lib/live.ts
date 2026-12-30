/**
 * 12-18 Laachi: élő eredmények: ESPN és Euroliga közvetlenül, EHF és UEFA a Worker továbbítóján (/api/live) át. A böngésző közvetlenül kérdezi az ESPN-t (CORS *), a szerver és a D1 nem érintett.
 * Csak a követett, épp zajló (vagy ma már lezajlott, de eredmény nélküli) meccsek ligáit kérjük, ligánként egy kérést,
 * 30 másodpercenként, és csak amíg az app előtérben van.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import type { LiveInfo, SportEvent, SportId } from '../../shared/types';
import { budapestDate } from '../../shared/time';

export type { LiveInfo };

export const POLL_MS = 30_000;
// v2: a v1-ben az EHF félidei „1st half ended” tévesen „Vége” lett, és a vége után nincs több lekérés; a régi tárolót eldobjuk.
const CACHE_KEY = 'sr.live.v2';
const KEEP_MS = 36 * 3600_000;

/** Meddig tarthat legfeljebb egy meccs (perc) – ennyi után már nem kérdezünk, ha a forrás nem mondta, hogy vége. */
const MAX_MIN: Partial<Record<SportId, number>> = {
  soccer: 150,
  basketball: 180,
  hockey: 200,
  americanfootball: 260,
  baseball: 300,
  rugby: 130,
  handball: 120,
  volleyball: 180,
  waterpolo: 120,
  darts: 240,
  // snooker: egy meccs akár két ülésszakon át tart
  snooker: 600,
};

/** Az ESPN-es csapatmeccs kulcsa: „espn:soccer/ita.1:401875016” → liga útvonal és ESPN-azonosító. */
export function espnKey(id: string): { path: string; id: string } | null {
  const m = /^espn:([a-z]+\/[^:]+):(\d+)$/.exec(id);
  if (!m) return null;
  // golf és motorsport nem kétszereplős állás
  if (/^(golf|racing)\//.test(m[1]!)) return null;
  return { path: m[1]!, id: m[2]! };
}

/** Euroliga-meccs (incrowd feed) UUID-je az esemény id-jéből. */
export function elKey(id: string): string | null {
  return /^euroleague:([0-9a-f-]{36})$/.exec(id)?.[1] ?? null;
}

/** Az Euroliga-idény kódja a meccs dátumából (augusztustól új idény), mint a lekérőben. */
export function elSeason(iso: string): string {
  const d = budapestDate(iso);
  return `E${Number(d.slice(0, 4)) - (Number(d.slice(5, 7)) < 8 ? 1 : 0)}`;
}

interface ElGame {
  id?: string;
  code?: number;
  status?: string;
  quarter?: number | null;
  remainingTime?: string | null;
  home?: { score?: number | null };
  away?: { score?: number | null };
}

/** Euroliga-meccs élő adata (status: confirmed / live / result). */
export function parseEl(g: ElGame): LiveInfo | null {
  const s = (g.status ?? '').toLowerCase();
  const q = g.quarter ?? 0;
  const rem = (g.remainingTime ?? '').replace(/^0(\d:)/, '$1');
  const score: [string, string] | null = g.home?.score != null && g.away?.score != null ? [String(g.home.score), String(g.away.score)] : null;
  if (/postpon/.test(s)) return { state: 'post', score: null, label: '', off: 'postponed' };
  if (/cancel/.test(s)) return { state: 'post', score: null, label: '', off: 'cancelled' };
  if (s === 'result')
    return {
      state: 'post',
      score,
      label: q > 4 ? 'Vége (hosszabbítás)' : 'Vége',
    };
  if (s !== 'live') return s ? { state: 'pre', score: null, label: '' } : null;
  const ended = !rem || /^0?0:00$/.test(rem);
  const label = !q
    ? 'Élő'
    : ended
      ? q === 2
        ? 'Félidő'
        : q > 4
          ? 'Hosszabbítás vége'
          : `${q}. negyed vége`
      : q > 4
        ? `Hosszabbítás ${rem}`
        : `${q}. negyed ${rem}`;
  return { state: 'in', score, label };
}

/** EHF-meccs (eurohandball.com) azonosítója: „ehf:202612010101043”. */
export const ehfKey = (id: string): string | null => /^ehf:(\d{6,})$/.exec(id)?.[1] ?? null;
/** UEFA-meccs (match.uefa.com) azonosítója: „uefa:2050575”. */
export const uefaKey = (id: string): string | null => /^uefa:(\d{4,10})$/.exec(id)?.[1] ?? null;

interface EhfLive {
  match?: { matchID?: string };
  homeStats?: { totalGoals?: number | null };
  guestStats?: { totalGoals?: number | null };
  matchStats?: { time?: string | null; phase?: string | null; state?: number | null; isLive?: boolean };
}

/** EHF élő lista (a Worker továbbítja, mert a böngészőt nem engedi) → meccsazonosító szerinti állás. */
export function parseEhf(body: { days?: { liveScoreMatches?: EhfLive[] }[] }): Map<string, LiveInfo> {
  const out = new Map<string, LiveInfo>();
  for (const d of body.days ?? [])
    for (const lm of d.liveScoreMatches ?? []) {
      const id = lm.match?.matchID;
      const st = lm.matchStats;
      if (!id || !st) continue;
      const h = lm.homeStats?.totalGoals;
      const g = lm.guestStats?.totalGoals;
      const score: [string, string] | null = h != null && g != null ? [String(h), String(g)] : null;
      const phase = st.phase ?? '';
      if (/postpon/i.test(phase)) {
        out.set(id, { state: 'post', score: null, label: '', off: 'postponed' });
        continue;
      }
      // Élőben a szakasz vége is „ended” („1st half ended”): vége csak, ha a meccs már nem élő (state 2 vagy isLive false).
      if (st.state === 2 || (/ended|final/i.test(phase) && !st.isLive)) {
        out.set(id, { state: 'post', score, label: /extra|overtime|penalt|7m/i.test(phase) ? 'Vége (hosszabbítás)' : 'Vége' });
        continue;
      }
      if (!st.isLive) {
        out.set(id, { state: 'pre', score: null, label: '' });
        continue;
      }
      const mm = /^(\d{1,3}):\d{2}$/.exec(st.time ?? '')?.[1];
      const label = /half.?time|break|pause|(1st|first) half ended/i.test(phase) ? 'Félidő' : /ended/i.test(phase) ? (/extra|overtime/i.test(phase) ? 'Hosszabbítás vége' : 'Rendes játékidő vége') : /penalt|7m|shoot/i.test(phase) ? 'Hétméteresek' : mm != null ? `${Number(mm) + 1}'` : 'Élő';
      out.set(id, { state: 'in', score, label });
    }
  return out;
}

interface UefaLive {
  id?: string;
  status?: string;
  phase?: string;
  minute?: { normal?: number; injury?: number } | null;
  score?: { total?: { home?: number; away?: number }; penalty?: { home?: number; away?: number } } | null;
}

/** UEFA élő állás (match.uefa.com/v5/livescore, a Worker továbbítja). */
export function parseUefa(list: UefaLive[]): Map<string, LiveInfo> {
  const out = new Map<string, LiveInfo>();
  for (const m of Array.isArray(list) ? list : []) {
    if (!m.id) continue;
    const st = (m.status ?? '').toUpperCase();
    const tot = m.score?.total;
    const score: [string, string] | null = tot?.home != null && tot?.away != null ? [String(tot.home), String(tot.away)] : null;
    const phase = (m.phase ?? '').toUpperCase();
    if (/POSTPON/.test(st)) out.set(m.id, { state: 'post', score: null, label: '', off: 'postponed' });
    else if (/CANCEL|ABANDON/.test(st)) out.set(m.id, { state: 'post', score: null, label: '', off: 'cancelled' });
    else if (st === 'FINISHED') out.set(m.id, { state: 'post', score, label: m.score?.penalty ? 'Vége (11-esek)' : /EXTRA/.test(phase) ? 'Vége (hosszabbítás)' : 'Vége' });
    else if (st === 'LIVE') {
      const n = m.minute?.normal;
      const inj = m.minute?.injury;
      const label = /HALF_TIME|BREAK/.test(phase) ? 'Félidő' : /PENALTY/.test(phase) ? 'Tizenegyesek' : n ? `${n}'${inj ? `+${inj}'` : ''}` : 'Élő';
      out.set(m.id, { state: 'in', score, label });
    } else out.set(m.id, { state: 'pre', score: null, label: '' });
  }
  return out;
}

/**
 * 4. kör (Worker-kivonat, /api/live?src=pdc|wst|ea|wp): a csoport lekérdezése (q) és a meccs kulcsa a válasz items-ében.
 * A magyar vízilabda meccsenként kérhető, ezért ott a q csak „wp”, a lekérés a csoport id-it gyűjti össze.
 */
export function xKey(id: string): { q: string; key: string } | null {
  let m = /^pdc:(\d{1,8}):m:(\d+)$/.exec(id);
  if (m) return { q: `src=pdc&t=${m[1]}`, key: m[2]! };
  m = /^wst:([0-9a-f-]{36}):m:([0-9a-f-]{36})$/.exec(id);
  if (m) return { q: `src=wst&t=${m[1]}`, key: m[2]! };
  m = /^ea:(EACLUB\d{2}):(.+)$/.exec(id);
  if (m) return { q: `src=ea&t=${m[1]}`, key: m[2]! };
  m = /^worldaquatics:(\d{3,6}):wp:m:(\d{1,3})$/.exec(id);
  if (m) return { q: `src=wa&t=${m[1]}`, key: m[2]! };
  // livescore:{Sid}:{Ccd}:{Scd}:m:{Eid} (ATP Challenger, WTA 125)
  m = /^livescore:\d+:([a-z-]+):([a-z0-9-]+):m:(\d+)$/.exec(id);
  if (m) return { q: `src=ls&c=${m[1]}&s=${m[2]}`, key: m[3]! };
  // lsm:{sport}:{Ccd}:{Scd}:{Eid} (livescore-ligák)
  m = /^lsm:(soccer|hockey|basketball):([a-z0-9-]+):([a-z0-9-]+):(\d+)$/.exec(id);
  if (m) return { q: `src=lsm&sp=${m[1]}&c=${m[2]}&s=${m[3]}`, key: m[4]! };
  m = /^mvlsz:(\d{3,9})$/.exec(id);
  if (m) return { q: 'wp', key: m[1]! };
  return null;
}

/** hunbasket.hu (kosár NB I) meccs útvonala a forrás-URL-ből: „x2627/whun/whun_135615”. */
export function hunbasketPath(e: Pick<SportEvent, 'id' | 'sourceUrl'>): string | null {
  if (!/^mkosz:/.test(e.id)) return null;
  return /^https:\/\/hunbasket\.hu\/merkozes\/(x\d{4}\/[a-z0-9]{2,8}\/[a-z0-9]{2,8}_\d{3,9})$/.exec(e.sourceUrl ?? '')?.[1] ?? null;
}

/** A Worker hunbasket-kivonata → állapot: a negyedek csak a meccs végén jelennek meg, addig az állás élő. */
export function parseHunbasket(b: { score?: [number, number] | null; quarters?: string | null }, start: string, now: number): LiveInfo | null {
  if (b.quarters && b.score) return { state: 'post', score: [String(b.score[0]), String(b.score[1])], label: b.quarters.split(',').length > 4 ? 'Vége (hosszabbítás)' : 'Vége' };
  if (b.score && now >= Date.parse(start)) return { state: 'in', score: [String(b.score[0]), String(b.score[1])], label: 'Élő' };
  return null;
}

/** Az élő továbbító címe (a Worker /api/live végpontja; fejlesztésnél a VITE_LIVE_URL felülírhatja). */
const LIVE_PROXY = (import.meta.env?.VITE_LIVE_URL as string | undefined) ?? '/api/live';

const EL_BASE = 'https://feeds.incrowdsports.com/provider/euroleague-feeds/v2/competitions/E/seasons';
const EL_CODES = 'sr.elcodes.v1';

/** UUID → meccskód az idényre (egyszer, a teljes menetrendből; utána meccsenként ~3 kB kérés). */
async function elCode(season: string, uuid: string): Promise<number | null> {
  let all: Record<string, Record<string, number>> = {};
  try {
    all = JSON.parse(localStorage.getItem(EL_CODES) ?? '{}') as typeof all;
  } catch {
    /* sérült: újratöltjük */
  }
  if (all[season]?.[uuid] != null) return all[season][uuid]!;
  const r = await fetch(`${EL_BASE}/${season}/games?limit=400`);
  if (!r.ok) return null;
  const list = ((await r.json()) as { data?: ElGame[] }).data ?? [];
  all = {
    [season]: Object.fromEntries(list.filter((g) => g.id && g.code != null).map((g) => [g.id!, g.code!])),
  };
  try {
    localStorage.setItem(EL_CODES, JSON.stringify(all));
  } catch {
    /* tele a tárhely */
  }
  return all[season]?.[uuid] ?? null;
}

/** Az ESPN a dates= napot amerikai keleti idő szerint érti. */
export function espnDay(iso: string): string {
  const p = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/New_York',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date(iso));
  return p.replaceAll('-', '');
}

/**
 * 12-19: a menetrendes (játéksoros) sportoknál a kiírt idő csak becslés: a darts-, snooker- és teniszmeccs
 * gyakran korábban kezdődik. Ezeknél már 3 órával a kiírt kezdés előtt kérdezünk, hogy a korán indult meccs
 * élő állása megjelenjen (különben a kártya visszaszámlálót mutat, miközben már folyik a játék).
 * A lekérés tornánként közös, ezért ez alig jár többletkéréssel.
 */
const EARLY_MIN: Partial<Record<SportId, number>> = { darts: 180, snooker: 180, tennis: 180 };

/** Kell-e most az eseményre élő adat? */
export function wants(e: SportEvent, info: LiveInfo | undefined, now: number): boolean {
  if (e.allDay || e.participants.length !== 2 || !(espnKey(e.id) || elKey(e.id) || ehfKey(e.id) || uefaKey(e.id) || hunbasketPath(e) || xKey(e.id))) return false;
  if (info?.state === 'post' || info?.off) return false;
  const s = Date.parse(e.start);
  if (now < s - (EARLY_MIN[e.sport] ?? 10) * 60_000) return false;
  const max = (MAX_MIN[e.sport] ?? 180) * 60_000;
  if (now <= s + max) return true;
  // 12-18: hosszabbítás, szünet, csúszás: legfeljebb 4 órával tovább kérdezünk (különben beragad).
  // 12-31: éjfél után frissen megnyitott appban is, amikor még nincs állapotunk, vagy a csúszó meccs el sem kezdődött.
  if (now <= s + max + 4 * 3600_000) return true;
  // ma lezajlott, de még nincs végeredményünk: egyszer lekérjük
  return !info && budapestDate(e.start) === budapestDate(new Date(now));
}

interface EspnCompetitor {
  homeAway?: string;
  score?: string | { displayValue?: string };
  team?: { displayName?: string };
}
interface EspnEvent {
  id: string;
  status?: {
    displayClock?: string;
    clock?: number;
    period?: number;
    type?: { name?: string; state?: string; shortDetail?: string };
  };
  competitions?: { competitors?: EspnCompetitor[] }[];
}

const ord = (n: number) => `${n}.`;

/** Magyar állapotfelirat az ESPN státuszából, sportáganként. */
export function labelOf(sport: SportId, st: NonNullable<EspnEvent['status']>): string {
  const name = st.type?.name ?? '';
  const clock = st.displayClock ?? '';
  const p = st.period ?? 0;
  if (st.type?.state === 'post') {
    if (/_PEN\b|PENALT|SHOOTOUT/.test(name)) return sport === 'soccer' ? 'Vége (11-esek)' : 'Vége (büntetők)';
    if (/AET|EXTRA|OVERTIME/.test(name) || (sport !== 'soccer' && /OT/.test(st.type?.shortDetail ?? ''))) return 'Vége (hosszabbítás)';
    return 'Vége';
  }
  if (/HALFTIME/.test(name)) return 'Félidő';
  if (/SUSPENDED|DELAYED/.test(name)) return 'Szünetel';
  if (/_PEN\b|SHOOTOUT|PENALT/.test(name)) return sport === 'soccer' ? 'Tizenegyesek' : 'Büntetők';
  // 12-19 Laachi: a rögbinél az ESPN órája nem jár (clock 0, displayClock mindig „1'”), a 2. félidő 27. percében is „1'” állt.
  // Ilyenkor a félidőt írjuk ki; ha egyszer valódi óra jön (clock > 0), azt.
  if (sport === 'rugby') return (st.clock ?? 0) > 0 && clock ? clock : p > 2 ? 'Hosszabbítás' : p ? `${ord(p)} félidő` : 'Élő';
  if (sport === 'soccer') return clock && clock !== "0'" ? clock : 'Élő';
  const unit = sport === 'hockey' ? 'harmad' : sport === 'baseball' ? 'játékrész' : 'negyed';
  const regular = sport === 'hockey' ? 3 : sport === 'baseball' ? 9 : 4;
  if (sport === 'baseball') return p ? `${ord(p)} ${unit}` : 'Élő';
  if (/END_PERIOD/.test(name)) return p > regular ? 'Hosszabbítás vége' : `${ord(p)} ${unit} vége`;
  if (p > regular) return clock ? `Hosszabbítás ${clock}` : 'Hosszabbítás';
  if (p) return clock && !/^0[:.]0/.test(clock) ? `${ord(p)} ${unit} ${clock}` : `${ord(p)} ${unit}`;
  return 'Élő';
}

const scoreOf = (c: EspnCompetitor | undefined) => (typeof c?.score === 'object' ? (c.score.displayValue ?? '') : (c?.score ?? ''));

/** Egy ESPN scoreboard válasz → ESPN-azonosító szerinti élő adatok. */
export function parseEspn(sport: SportId, body: { events?: EspnEvent[] }): Map<string, LiveInfo> {
  const out = new Map<string, LiveInfo>();
  for (const ev of body.events ?? []) {
    const st = ev.status;
    const state = st?.type?.state;
    if (!st || (state !== 'pre' && state !== 'in' && state !== 'post')) continue;
    const name = st.type?.name ?? '';
    const off = /POSTPONED/.test(name) ? 'postponed' : /CANCEL|ABANDON|FORFEIT/.test(name) ? 'cancelled' : undefined;
    const cs = ev.competitions?.[0]?.competitors ?? [];
    const home = cs.find((c) => c.homeAway === 'home') ?? cs[0];
    const away = cs.find((c) => c.homeAway === 'away') ?? cs[1];
    const a = scoreOf(home);
    const b = scoreOf(away);
    out.set(ev.id, {
      state: off ? 'post' : state,
      score: state !== 'pre' && !off && a !== '' && b !== '' ? [a, b] : null,
      label: off ? '' : state === 'pre' ? '' : labelOf(sport, st),
      ...(off ? { off } : {}),
    });
  }
  return out;
}

function readCache(now: number): Map<string, LiveInfo & { at: number }> {
  try {
    const raw = JSON.parse(localStorage.getItem(CACHE_KEY) ?? '{}') as Record<string, LiveInfo & { at: number }>;
    // a régi „élő” állapot (20 percnél régebbi) nem igaz már: eldobjuk, a következő lekérés vagy az idő dönt
    return new Map(Object.entries(raw).filter(([, v]) => now - v.at < (v.state === 'in' ? 20 * 60_000 : KEEP_MS)));
  } catch {
    return new Map();
  }
}

/** A követett események élő adatai (esemény-id → LiveInfo). Hibánál csendben a régi adat marad. */
export function useLive(events: SportEvent[], now: Date): Map<string, LiveInfo> {
  const [map, setMap] = useState(() => readCache(Date.now()));
  const mapRef = useRef(map);
  mapRef.current = map;
  const evRef = useRef(events);
  evRef.current = events;
  // a lekérendő ligák kulcsa: amíg nem változik, az időzítő sem indul újra
  const groupsKey = useMemo(() => {
    const t = now.getTime();
    const g = new Set<string>();
    const uefa: string[] = [];
    const wp: string[] = [];
    for (const e of events) {
      if (!wants(e, map.get(e.id), t)) continue;
      const k = espnKey(e.id);
      if (k) g.add(`espn|${k.path}|${espnDay(e.start)}`);
      else if (elKey(e.id)) g.add(`el|${elSeason(e.start)}|${elKey(e.id)}`);
      else if (ehfKey(e.id)) g.add('ehf|all|');
      else if (uefaKey(e.id)) uefa.push(uefaKey(e.id)!);
      else if (hunbasketPath(e)) g.add(`hb|${hunbasketPath(e)}|${e.id}`);
      else {
        const x = xKey(e.id);
        if (x?.q === 'wp') wp.push(x.key);
        else if (x) g.add(`x|${x.q}|`);
      }
    }
    if (wp.length) g.add(`x|src=wp&ids=${[...new Set(wp)].sort().slice(0, 12).join('+')}|`);
    // a UEFA-meccsek egy kérésben (legfeljebb 40), rendezve, hogy a Worker gyorsítótára közös legyen
    if (uefa.length) g.add(`uefa|${[...new Set(uefa)].sort().slice(0, 40).join('+')}|`);
    return [...g].sort().join(',');
  }, [events, now, map]);

  useEffect(() => {
    if (!groupsKey) return;
    let stop = false;
    let timer = 0;
    const run = async () => {
      if (document.visibilityState !== 'visible') return;
      const t = Date.now();
      const next = new Map(mapRef.current);
      let changed = false;
      await Promise.all(
        groupsKey.split(',').map(async (g) => {
          const [kind, path, day] = g.split('|') as [string, string, string];
          const put = (id: string, info: LiveInfo) => {
            const old = next.get(id);
            if (!old || old.state !== info.state || old.label !== info.label || old.score?.join() !== info.score?.join()) changed = true;
            next.set(id, { ...info, at: t });
          };
          try {
            if (kind === 'hb') {
              const r = await fetch(`${LIVE_PROXY}?src=hunbasket&g=${encodeURIComponent(path)}`);
              if (!r.ok) return;
              const ev = evRef.current.find((e) => e.id === day);
              const info = ev ? parseHunbasket((await r.json()) as { score?: [number, number] | null; quarters?: string | null }, ev.start, Date.now()) : null;
              if (info) put(day, info);
              return;
            }
            if (kind === 'x') {
              const r = await fetch(`${LIVE_PROXY}?${path.replaceAll('+', ',')}`);
              if (!r.ok) return;
              const items = ((await r.json()) as { items?: Record<string, LiveInfo> }).items ?? {};
              const isWp = path.startsWith('src=wp&');
              for (const e of evRef.current) {
                const k = xKey(e.id);
                const info = k && (k.q === path || (isWp && k.q === 'wp')) ? items[k.key] : undefined;
                if (info) put(e.id, info);
              }
              return;
            }
            if (kind === 'ehf' || kind === 'uefa') {
              const r = await fetch(kind === 'ehf' ? `${LIVE_PROXY}?src=ehf` : `${LIVE_PROXY}?src=uefa&ids=${path.split('+').join(',')}`);
              if (!r.ok) return;
              const body: unknown = await r.json();
              const got = kind === 'ehf' ? parseEhf(body as { days?: { liveScoreMatches?: EhfLive[] }[] }) : parseUefa(body as UefaLive[]);
              for (const e of evRef.current) {
                const k = kind === 'ehf' ? ehfKey(e.id) : uefaKey(e.id);
                const info = k ? got.get(k) : undefined;
                if (info) put(e.id, info);
              }
              return;
            }
            if (kind === 'el') {
              const code = await elCode(path, day);
              if (code == null) return;
              const r = await fetch(`${EL_BASE}/${path}/games/${code}`);
              if (!r.ok) return;
              const info = parseEl(((await r.json()) as { data?: ElGame }).data ?? {});
              if (info) put(`euroleague:${day}`, info);
              return;
            }
            const r = await fetch(`https://site.api.espn.com/apis/site/v2/sports/${path}/scoreboard?dates=${day}&limit=1000`);
            if (!r.ok) return;
            const sport = evRef.current.find((e) => espnKey(e.id)?.path === path)?.sport ?? 'soccer';
            const got = parseEspn(sport, (await r.json()) as { events?: EspnEvent[] });
            for (const e of evRef.current) {
              const k = espnKey(e.id);
              const info = k?.path === path ? got.get(k.id) : undefined;
              if (info) put(e.id, info);
            }
          } catch {
            /* hálózati hiba: a régi állás marad, a következő körben újra */
          }
        }),
      );
      if (stop || !changed) return;
      setMap(next);
      try {
        localStorage.setItem(CACHE_KEY, JSON.stringify(Object.fromEntries([...next].filter(([, v]) => t - v.at < KEEP_MS))));
      } catch {
        /* tele a tárhely: csak memóriában */
      }
    };
    void run();
    timer = window.setInterval(() => void run(), POLL_MS);
    const vis = () => {
      if (document.visibilityState === 'visible') void run();
    };
    document.addEventListener('visibilitychange', vis);
    return () => {
      stop = true;
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', vis);
    };
  }, [groupsKey]);

  return map;
}

/** Rövid felirat a keskeny listasorba: „3. negyed 4:55” → „3. n. 4:55”, „Hosszabbítás 2:10” → „Hossz. 2:10”. */
/**
 * 12-19 Laachi: az élő felirat mindenhol ugyanaz a rövid szöveg, két részben: szakasz („1. h.”) és óra („17:10”).
 * A szakaszon belül keskeny, nem törő szóköz, hogy a keskeny oszlopban se törjön szét.
 */
export function liveParts(label: string): string[] {
  return shortLabel(label)
    .split(/ (?=\d+[:']\S*$)/)
    .map((x) => x.replace(/ /g, '\u202f'));
}

export function shortLabel(l: string): string {
  return l
    .replace(/ negyed/, ' n.')
    .replace(/ harmad/, ' h.')
    .replace(/ félidő$/, ' fi.')
    .replace(/ játékrész/, ' j.')
    .replace(/^Hosszabbítás/, 'Hossz.')
    .replace(/^Rendes játékidő vége$/, 'Játékidő vége')
    .replace(/^Tizenegyesek/, '11-esek').replace(/^Hétméteresek/, '7-esek');
}

/** Az élő adat ráírása az eseményre (állapot is: a forrás „Vége”-je felülírja az időből becsült „Élő”-t). */
export function withLive(e: SportEvent, info: LiveInfo | undefined): SportEvent {
  if (!info) return e;
  const status = info.off ?? (info.state === 'in' ? 'live' : info.state === 'post' ? 'finished' : e.status);
  return { ...e, status, live: info };
}
