/**
 * Értesítések tervezése (tiszta függvény, a worker 5 percenként futtatja; teszt: tests/notify.test.ts).
 * 12-13 Laachi (jóváhagyva 19:25):
 * 1. kedvenc (csillagos) esemény kezdése előtt, alap 15 perc; egész napos versenynél a kezdőnapon 8:00-kor;
 * 2. változás a kedvenceknél: új időpont, új TV-közvetítés, elmarad/elhalasztva;
 * 3. reggeli összefoglaló 8:00-kor a követett sportágakból: 2–3 legfontosabb + „még N esemény”; üres napon nincs;
 * 4. csendes éjszaka 23–7 között alapból: semmi nem megy ki; a változás 7-kor megy ki, a lejárt emlékeztető elmarad.
 *
 * Az „ismert” kulcsok (D1 push_sent) mondják meg, mit küldtünk már és mit láttunk már a csillagozáskor:
 *   r:<id>               emlékeztető elment
 *   s:<id>:<start>       ismert kezdés
 *   st:<id>:<status>     ismert elmarad/elhalasztva állapot
 *   tv:<id>:<csatorna>:<start>   ismert közvetítés
 *   d:<nap>              reggeli összefoglaló elment
 * Az első látáskor csak alapállapot íródik (értesítés nélkül), így csillagozáskor nem jön „új közvetítés”.
 */
import { isSubEvent } from './catalog';
import { makeVisible, type FollowState } from './follow';
import { addDays, budapestDate, budapestOffsetMinutes } from './time';
import type { Broadcast, SportEvent } from './types';

export interface PushPrefs {
  lead: 5 | 15 | 30 | 60;
  favStart: boolean;
  favChange: boolean;
  digest: boolean;
  quiet: boolean;
}
export const DEFAULT_PUSH: PushPrefs = { lead: 15, favStart: true, favChange: true, digest: true, quiet: true };

export function cleanPrefs(p: Partial<PushPrefs> | null | undefined): PushPrefs {
  const lead = [5, 15, 30, 60].includes(Number(p?.lead)) ? (Number(p!.lead) as PushPrefs['lead']) : DEFAULT_PUSH.lead;
  const b = (k: keyof Omit<PushPrefs, 'lead'>) => (typeof p?.[k] === 'boolean' ? (p[k] as boolean) : DEFAULT_PUSH[k]);
  return { lead, favStart: b('favStart'), favChange: b('favChange'), digest: b('digest'), quiet: b('quiet') };
}

export interface PushPayload {
  title: string;
  body: string;
  /** Koppintásra megnyíló oldal. */
  url: string;
  /** Azonos tag felülírja a korábbi, még kint lévő értesítést. */
  tag: string;
}
export interface PlannedPush {
  key: string;
  payload: PushPayload;
  urgency: 'normal' | 'high';
  /** Ennyi másodpercig érdemes kézbesíteni (utána már nem igaz). */
  ttl: number;
  /** Az összefoglalóval együtt ismertté váló kulcsok (pl. benne lévő egész napos kedvenc). */
  alsoKeys?: string[];
}
export interface PlanInput {
  now: Date;
  prefs: PushPrefs;
  follow: FollowState;
  favs: string[];
  /** A kedvenc események (jövőbeliek vagy maiak). */
  favEvents: SportEvent[];
  /** A mai nap eseményei (csak az összefoglaló órájában kell). */
  todayEvents: SportEvent[];
  broadcasts: Broadcast[];
  known: Set<string>;
}

export const DIGEST_HOUR = 8;

export function budapestHour(now: Date): number {
  const m = now.getUTCHours() * 60 + now.getUTCMinutes() + budapestOffsetMinutes(now);
  return Math.floor((((m % 1440) + 1440) % 1440) / 60);
}

export function isQuiet(prefs: PushPrefs, now: Date): boolean {
  const h = budapestHour(now);
  return prefs.quiet && (h >= 23 || h < 7);
}

const hm = (iso: string) => new Date(iso).toLocaleTimeString('hu-HU', { timeZone: 'Europe/Budapest', hour: '2-digit', minute: '2-digit' });

/** Rövid cím értesítéshez: két résztvevőnél „A – B”, különben az esemény neve. */
export function shortTitle(e: SportEvent): string {
  return e.participants.length === 2 ? `${e.participants[0]!.name} – ${e.participants[1]!.name}` : e.name;
}

function tvOf(e: SportEvent, bcs: Broadcast[]): Broadcast | undefined {
  return bcs
    .filter((b) => b.eventId === e.id && b.kind === 'tv')
    .sort((a, b) => Number(b.live) - Number(a.live) || Math.abs(Date.parse(a.start) - Date.parse(e.start)) - Math.abs(Date.parse(b.start) - Date.parse(e.start)))[0];
}

function untilText(ms: number): string {
  const m = Math.max(1, Math.round(ms / 60000));
  if (m < 60) return `${m} perc múlva`;
  const h = Math.floor(m / 60);
  const r = m % 60;
  return r ? `${h} óra ${r} perc múlva` : `${h} óra múlva`;
}

function dayText(iso: string, now: Date): string {
  const d = budapestDate(iso);
  const t = budapestDate(now);
  if (d === t) return 'ma';
  if (d === addDays(t, 1)) return 'holnap';
  return new Date(iso).toLocaleDateString('hu-HU', { timeZone: 'Europe/Budapest', month: 'short', day: 'numeric', weekday: 'short' });
}

const URL_MA = '/#/ma';

export function planPushes(inp: PlanInput): { send: PlannedPush[]; baseline: string[] } {
  const { now, prefs, known } = inp;
  const t = now.getTime();
  const today = budapestDate(now);
  const send: PlannedPush[] = [];
  const baseline: string[] = [];
  const favSet = new Set(inp.favs);
  const has = (prefix: string) => [...known].some((k) => k.startsWith(prefix));

  for (const e of inp.favEvents) {
    if (!favSet.has(e.id) || e.status === 'finished') continue;
    const endT = Date.parse(e.end ?? e.start) || Date.parse(e.start);
    if (e.allDay ? e.endDate < today : endT < t - 3 * 3600_000) continue;
    const sKey = `s:${e.id}:${e.start}`;
    const tvs = inp.broadcasts.filter((b) => b.eventId === e.id && b.kind === 'tv' && Date.parse(b.start) > t);
    const first = !has(`s:${e.id}:`);
    if (first) {
      // Most csillagozta: csak megjegyezzük, mi volt ismert.
      baseline.push(sKey, ...tvs.map((b) => `tv:${e.id}:${b.channel}:${b.start}`));
      if (e.status === 'cancelled' || e.status === 'postponed') baseline.push(`st:${e.id}:${e.status}`);
    }
    const title = shortTitle(e);
    const future = Date.parse(e.start) > t;
    if (first) {
      /* a változásokat csak az első látás után figyeljük */
    } else if (prefs.favChange) {
      if ((e.status === 'cancelled' || e.status === 'postponed') && !known.has(`st:${e.id}:${e.status}`)) {
        send.push({
          key: `st:${e.id}:${e.status}`,
          payload: { title: e.status === 'cancelled' ? `Elmarad: ${title}` : `Elhalasztva: ${title}`, body: e.status === 'cancelled' ? 'A szervező törölte az eseményt.' : 'Az új időpont még nem ismert.', url: URL_MA, tag: `chg-${e.id}` },
          urgency: 'normal',
          ttl: 12 * 3600,
        });
      } else if (future && !known.has(sKey)) {
        send.push({
          key: sKey,
          payload: { title: `Új időpont: ${title}`, body: e.allDay ? `Kezdés: ${dayText(e.start, now)}` : `${dayText(e.start, now)} ${hm(e.start)}`, url: URL_MA, tag: `chg-${e.id}` },
          urgency: 'normal',
          ttl: 12 * 3600,
        });
      }
      for (const b of tvs) {
        const k = `tv:${e.id}:${b.channel}:${b.start}`;
        if (known.has(k)) continue;
        // Ugyanaz a csatorna, csak percet csúszott (a műsorújság gyakran igazít): nem új közvetítés.
        const sameCh = [...known].some((x) => x.startsWith(`tv:${e.id}:${b.channel}:`));
        if (sameCh) {
          baseline.push(k);
          continue;
        }
        send.push({
          key: k,
          payload: { title: `Közvetítés: ${title}`, body: `${b.channel} · ${dayText(b.start, now)} ${hm(b.start)}${b.live ? ', élőben' : ''}`, url: URL_MA, tag: `tv-${e.id}` },
          urgency: 'normal',
          ttl: 12 * 3600,
        });
      }
    } else {
      // Kikapcsolt változás-értesítésnél is frissítjük az ismert állapotot, hogy visszakapcsoláskor ne jöjjön régi hír.
      if (future && !known.has(sKey)) baseline.push(sKey);
      for (const b of tvs) if (!known.has(`tv:${e.id}:${b.channel}:${b.start}`)) baseline.push(`tv:${e.id}:${b.channel}:${b.start}`);
    }

    if (prefs.favStart && !known.has(`r:${e.id}`) && e.status !== 'cancelled' && e.status !== 'postponed') {
      if (!e.allDay) {
        const st = Date.parse(e.start);
        if (st - prefs.lead * 60_000 <= t && t < st) {
          const tv = tvOf(e, inp.broadcasts);
          send.push({
            key: `r:${e.id}`,
            payload: { title: `${untilText(st - t)}: ${title}`, body: [hm(e.start), tv?.channel ?? e.venue].filter(Boolean).join(' · '), url: URL_MA, tag: `r-${e.id}` },
            urgency: 'high',
            ttl: Math.max(60, Math.round((st - t) / 1000)),
          });
        }
      } else if (e.startDate === today && budapestHour(now) >= DIGEST_HOUR && !prefs.digest) {
        // Összefoglaló nélkül saját értesítés; összefoglalóval abban szerepel.
        send.push({ key: `r:${e.id}`, payload: { title: `Ma kezdődik: ${title}`, body: e.venue ?? '', url: URL_MA, tag: `r-${e.id}` }, urgency: 'normal', ttl: 6 * 3600 });
      }
    }
  }

  const dKey = `d:${today}`;
  if (prefs.digest && budapestHour(now) === DIGEST_HOUR && !known.has(dKey)) {
    const d = digest(inp, today);
    if (d) send.push(d);
  }

  if (isQuiet(prefs, now)) return { send: [], baseline };
  return { send, baseline };
}

function digest(inp: PlanInput, today: string): PlannedPush | null {
  const t = inp.now.getTime();
  const vis = makeVisible(inp.follow);
  const favSet = new Set(inp.favs);
  const seen = new Set<string>();
  const list = [...inp.favEvents, ...inp.todayEvents].filter((e) => {
    if (seen.has(e.id)) return false;
    seen.add(e.id);
    if (e.status === 'cancelled' || e.status === 'postponed' || e.status === 'finished') return false;
    if (!favSet.has(e.id) && (!vis(e) || (isSubEvent(e.id) && !e.featured))) return false;
    // Ma kezdődő verseny, vagy ma még hátralévő időzített esemény.
    return e.allDay ? e.startDate === today : e.startDate === today && Date.parse(e.start) > t;
  });
  if (!list.length) return null;
  const tv = new Map(list.map((e) => [e.id, tvOf(e, inp.broadcasts)]));
  const rank = (e: SportEvent) => (favSet.has(e.id) ? 0 : tv.get(e.id)?.live ? 1 : e.featured ? 2 : 3);
  const top = [...list].sort((a, b) => rank(a) - rank(b) || a.start.localeCompare(b.start)).slice(0, 3).sort((a, b) => Number(a.allDay) - Number(b.allDay) || a.start.localeCompare(b.start));
  const lines = top.map((e) => {
    const ch = tv.get(e.id)?.channel;
    return e.allDay ? shortTitle(e) : `${hm(e.start)} ${shortTitle(e)}${ch ? ` (${ch})` : ''}`;
  });
  const rest = list.length - top.length;
  if (rest > 0) lines.push(`+ még ${rest} esemény a követett sportágaidban`);
  const alsoKeys = list.filter((e) => favSet.has(e.id) && e.allDay).map((e) => `r:${e.id}`);
  return { key: `d:${today}`, payload: { title: 'Ma a SportRadarban', body: lines.join('\n'), url: URL_MA, tag: `d-${today}` }, urgency: 'normal', ttl: 4 * 3600, alsoKeys };
}
