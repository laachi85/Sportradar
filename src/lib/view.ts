import type { Broadcast, SportEvent, TeamLogo } from '../../shared/types';
import { dropSimulcasts, isSubEvent, parentIdOf } from '../../shared/catalog';
import { budapestDate } from '../../shared/time';
import { enrichSides, huNations, mergeCompetitions, mergeJointTennis, tvWindowMatches } from './merge';
import { addTvStages } from './title';
import { currentPair, expectedEnd, liveState } from './ui';

export interface View {
  /** A követés szerint látható események, a kiírt idő sorrendjében. */
  events: SportEvent[];
  /** Torna id → a meccsei időrendben. */
  matches: Map<string, SportEvent[]>;
  /** Egész napos verseny id → azok a napok, amikor TV-közvetítésként időponttal is szerepel. */
  covered: Map<string, Set<string>>;
  bmap: Map<string, Broadcast[]>;
}

export function broadcastsByEvent(list: Broadcast[]): Map<string, Broadcast[]> {
  const m = new Map<string, Broadcast[]>();
  for (const b of dropSimulcasts(list)) {
    const arr = m.get(b.eventId);
    if (arr) arr.push(b);
    else m.set(b.eventId, [b]);
  }
  return m;
}

/**
 * A nyers adatból az, ami a képernyőn látszik (összevonások, csapatlogók, szakaszok, kedvencek). Közös a telefonos appban,
 * a tévés felületen és a Workerben (a launcher kártyái), hogy ugyanaz az esemény mindenhol ugyanúgy jelenjen meg.
 */
export function buildView(data: { events: SportEvent[]; broadcasts: Broadcast[]; teams: TeamLogo[] }, visible: (e: SportEvent) => boolean, favs: Set<string>, now: Date): View {
  return viewOf(prepare(data), data.broadcasts, visible, favs, now);
}

/**
 * A nyers adat egyszeri előkészítése (logók, magyar országnevek, TV-szakaszok). Ez a drága rész, és csak az adattól függ:
 * az app a követés, az óra és az élő állás változásakor nem számolja újra (a tévé processzorán ez másodperceket tartana).
 */
export function prepare(data: { events: SportEvent[]; broadcasts: Broadcast[]; teams: TeamLogo[] }): SportEvent[] {
  return addTvStages(huNations(enrichSides(data.events, data.teams)), data.broadcasts);
}

export function viewOf(prepared: SportEvent[], broadcasts: Broadcast[], visible: (e: SportEvent) => boolean, favs: Set<string>, now: Date): View {
  const joint = mergeJointTennis(prepared.filter(visible));
  const merged = mergeCompetitions(joint.events);
  const sorted = merged.events.sort((a, b) => a.start.localeCompare(b.start));
  const matches = new Map<string, SportEvent[]>();
  for (const e of sorted) {
    const p0 = parentIdOf(e.id);
    const p = p0 ? (joint.alias.get(p0) ?? p0) : null;
    if (p) matches.set(p, [...(matches.get(p) ?? []), e]);
  }
  // A verseny napi TV-adása megkapja az adás idejére eső meccseket (kártya és részletlap).
  // 12-31 Laachi: „Ha tart még éjfél után egy esemény, az ne zárjuk le.” A darts-vb adása a műsor szerint éjfélig tartott,
  // a kártya ezért éjfélkor lezárult, miközben a meccs ment. Amíg az élő forrás szerint van hátra meccse, az adás is élő.
  const t = now.getTime();
  const day = budapestDate(now);
  const open = (m: SportEvent) => m.live?.state === 'in' || (m.live?.state === 'pre' && ['live', 'upcoming'].includes(liveState(m, t, day)));
  const running = new Set<string>();
  const shows = new Map<string, SportEvent[]>();
  for (const [tv, comp] of merged.tvComp) {
    const ev = sorted.find((x) => x.id === tv);
    if (ev && Date.parse(ev.start) <= t) shows.set(comp, [...(shows.get(comp) ?? []), ev]);
    const list = ev ? tvWindowMatches(ev, matches.get(comp) ?? [], t) : [];
    if (list.length) matches.set(tv, list);
  }
  for (const [comp, evs] of shows) {
    // Ha a versenynek épp megy egy másik adása, a zajló meccs azé: ne legyen két kártyája.
    if (evs.some((e) => expectedEnd(e) >= t)) continue;
    const ev = evs.reduce((a, b) => (expectedEnd(b) > expectedEnd(a) ? b : a));
    const end = expectedEnd(ev);
    const list = matches.get(ev.id) ?? [];
    // Az utolsó meccs annyit is csúszhat, hogy csak az adás kiírt vége után kezdődik.
    const late = (matches.get(comp) ?? []).filter((m) => m.participants.length === 2 && !list.includes(m) && open(m) && Date.parse(m.start) >= end && Date.parse(m.start) < end + 90 * 60_000);
    if (![...list, ...late].some(open)) continue;
    running.add(ev.id);
    if (late.length) matches.set(ev.id, [...list, ...late]);
  }
  // A torna utolsó napján éjfél után is tartó meccs a torna kártyáját is nyitva tartja.
  for (const e of sorted) if (e.allDay && e.endDate < day && matches.get(e.id)?.some((m) => m.live?.state === 'in')) running.add(e.id);
  // 12-14: a kiemelt (külön kártyás) meccs megkapja az adás csatornáját; amíg az adás épp őt mutatná, az adás kártyája
  // nem jelenik meg külön, hogy ugyanaz a meccs ne legyen kétszer.
  // 12-19: a kedvenc torna-meccs ugyanígy jár el, mint a kiemelt (Laachi: az adás kártyája a műsor szerint frissül, ne legyen kétszer).
  const own = (m: SportEvent) => m.featured || favs.has(m.id);
  const extraB: Broadcast[] = [];
  const byEvent = new Map<string, Broadcast[]>();
  for (const b of broadcasts) byEvent.set(b.eventId, [...(byEvent.get(b.eventId) ?? []), b]);
  const hideTv = new Set<string>();
  const today = budapestDate(now);
  const has = new Set(broadcasts.map((b) => `${b.eventId}|${b.channel}|${b.start}`));
  const give = (m: SportEvent, chs: Broadcast[]) => {
    for (const b of chs) {
      const k = `${m.id}|${b.channel}|${b.start}`;
      if (has.has(k)) continue;
      has.add(k);
      extraB.push({ ...b, eventId: m.id });
    }
  };
  for (const [tv, list] of matches) {
    if (!merged.tvComp.has(tv)) {
      // Magához a tornához kötött adás: az idejére eső meccseké is.
      for (const b of byEvent.get(tv) ?? []) for (const m of tvWindowMatches(b, list, now.getTime())) give(m, [b]);
      continue;
    }
    const chs = byEvent.get(tv) ?? [];
    // 12-27 Laachi: a tornából megnyitott meccs lapján „még nem ismert” állt, pedig az adás a torna kártyáján ott volt.
    // Ezért az adás idejére eső minden meccs megkapja a csatornát, nem csak a külön kártyás.
    for (const m of list) give(m, chs);
    const cur = currentPair(list, now.getTime(), today)?.m;
    if (cur && own(cur)) hideTv.add(tv);
  }
  return {
    // A közvetítés kártyája a meccs idejét mutatja, a sorrend is ahhoz igazodik (20:15-ös meccs a 20:00-s után).
    events: sorted
      // 12-19 Laachi: a kedvenc (csillagos vagy kedvenc játékos/csapat) torna-meccse saját sort kap, nem csak a torna kártyáján látszik.
      .filter((e) => (!isSubEvent(e.id) || own(e)) && !hideTv.has(e.id))
      .map((e) => ({ e, t: currentPair(matches.get(e.id), now.getTime(), today)?.m.start ?? e.start }))
      .sort((a, b) => a.t.localeCompare(b.t))
      .map((x) => (running.has(x.e.id) ? { ...x.e, live: { state: 'in' as const, score: null, label: '' } } : x.e)),
    matches,
    covered: merged.coveredDays,
    bmap: broadcastsByEvent(extraB.length ? [...broadcasts, ...extraB] : broadcasts),
  };
}
