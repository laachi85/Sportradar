/**
 * 12-18 Laachi: élő eredmények, 1. kör (ESPN + Euroliga). A böngésző közvetlenül kérdezi az ESPN-t (CORS *), a szerver és a D1 nem érintett.
 * Csak a követett, épp zajló (vagy ma már lezajlott, de eredmény nélküli) meccsek ligáit kérjük, ligánként egy kérést,
 * 30 másodpercenként, és csak amíg az app előtérben van.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import type { LiveInfo, SportEvent, SportId } from '../../shared/types';
import { budapestDate } from '../../shared/time';

export type { LiveInfo };

export const POLL_MS = 30_000;
const CACHE_KEY = 'sr.live.v1';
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

/** Kell-e most az eseményre élő adat? */
export function wants(e: SportEvent, info: LiveInfo | undefined, now: number): boolean {
  if (e.allDay || e.participants.length !== 2 || !(espnKey(e.id) || elKey(e.id))) return false;
  if (info?.state === 'post' || info?.off) return false;
  const s = Date.parse(e.start);
  if (now < s - 10 * 60_000) return false;
  const max = (MAX_MIN[e.sport] ?? 180) * 60_000;
  if (now <= s + max) return true;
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
  if (sport === 'soccer' || sport === 'rugby') return clock && clock !== "0'" ? clock : 'Élő';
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
    return new Map(Object.entries(raw).filter(([, v]) => now - v.at < KEEP_MS));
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
    for (const e of events) {
      if (!wants(e, map.get(e.id), t)) continue;
      const k = espnKey(e.id);
      g.add(k ? `espn|${k.path}|${espnDay(e.start)}` : `el|${elSeason(e.start)}|${elKey(e.id)}`);
    }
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
export function shortLabel(l: string): string {
  return l
    .replace(/ negyed/, ' n.')
    .replace(/ harmad/, ' h.')
    .replace(/ játékrész/, ' j.')
    .replace(/^Hosszabbítás/, 'Hossz.')
    .replace(/^Tizenegyesek/, '11-esek');
}

/** Az élő adat ráírása az eseményre (állapot is: a forrás „Vége”-je felülírja az időből becsült „Élő”-t). */
export function withLive(e: SportEvent, info: LiveInfo | undefined): SportEvent {
  if (!info) return e;
  const status = info.off ?? (info.state === 'in' ? 'live' : info.state === 'post' ? 'finished' : e.status);
  return { ...e, status, live: info };
}
