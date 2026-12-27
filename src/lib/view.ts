import type { Broadcast, SportEvent, TeamLogo } from '../../shared/types';
import { dropSimulcasts, isSubEvent, parentIdOf } from '../../shared/catalog';
import { budapestDate } from '../../shared/time';
import { enrichSides, huNations, mergeCompetitions, mergeJointTennis, tvWindowMatches } from './merge';
import { addTvStages } from './title';
import { currentPair } from './ui';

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
  for (const [tv, comp] of merged.tvComp) {
    const ev = sorted.find((x) => x.id === tv);
    const list = ev ? tvWindowMatches(ev, matches.get(comp) ?? [], now.getTime()) : [];
    if (list.length) matches.set(tv, list);
  }
  // 12-14: a kiemelt (külön kártyás) meccs megkapja az adás csatornáját; amíg az adás épp őt mutatná, az adás kártyája
  // nem jelenik meg külön, hogy ugyanaz a meccs ne legyen kétszer.
  // 12-19: a kedvenc torna-meccs ugyanígy jár el, mint a kiemelt (Laachi: az adás kártyája a műsor szerint frissül, ne legyen kétszer).
  const own = (m: SportEvent) => m.featured || favs.has(m.id);
  const extraB: Broadcast[] = [];
  const hideTv = new Set<string>();
  const today = budapestDate(now);
  for (const [tv, list] of matches) {
    if (!merged.tvComp.has(tv)) continue;
    const chs = broadcasts.filter((b) => b.eventId === tv);
    for (const m of list) if (own(m)) for (const b of chs) extraB.push({ ...b, eventId: m.id });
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
      .map((x) => x.e),
    matches,
    covered: merged.coveredDays,
    bmap: broadcastsByEvent(extraB.length ? [...broadcasts, ...extraB] : broadcasts),
  };
}
