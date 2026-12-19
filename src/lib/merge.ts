import type { SportEvent, TeamLogo } from '../../shared/types';
import { titleParts } from './title';
import { countryFromHu, huNationName, placeInfo } from './flags';
import { isSubEvent } from '../../shared/catalog';
import { eventDiscipline } from '../../shared/winter';
import { isCoveredByTv } from '../../shared/fiscover';
import { tvTitlePlace } from '../../shared/places';
import { expectedEnd } from './ui';

const STOP = new Set(['the', 'and', 'of', 'de', 'des', 'du', 'la', 'le', 'del', 'di']);

function tokens(s: string): string[] {
  return s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length >= 3 && !/^\d+(st|nd|rd|th)?$/.test(w) && !STOP.has(w));
}

/** A port.hu adatlap címe az eredeti (angol) címet is tartalmazza: ebből párosítunk. */
function tvTokens(e: SportEvent): Set<string> {
  const m = /\/adatlap\/(.+)$/.exec(e.sourceUrl ?? '');
  return new Set([...tokens(e.name), ...(m ? tokens(m[1]!) : [])]);
}

/** Ugyanaz a verseny-e: a TV-műsor az egész napos verseny egy közvetítése az adott napon. */
export function isSameCompetition(allDay: SportEvent, tv: SportEvent): boolean {
  if (!allDay.allDay || tv.allDay || allDay.sport !== tv.sport) return false;
  if (tv.startDate < allDay.startDate || tv.startDate > allDay.endDate) return false;
  // 07:49 Laachi: téli sportban egy helyszínen több szakág is lehet (Innsbruck: bob és szánkó) — a szakág egyezzen.
  if (allDay.sport === 'winter') {
    const a = eventDiscipline(allDay.series, allDay.name);
    const b = eventDiscipline(tv.series, tv.name);
    if (a && b && a !== b) return false;
  }
  // FIS-futam (api.fis-ski.com, napra pontos): csak az azonos nemű, azonos versenyszámú TV-adás vonja össze
  // (Titisee-Neustadt: a férfi sáncverseny közvetítése nem rejtheti el a női versenyt).
  if (allDay.source === 'fis' && allDay.startDate === allDay.endDate) return isCoveredByTv(allDay, tv);
  // Hivatalos futam ugyanazon a helyszínen (pl. FIS-állomás és a futamai).
  if (tv.source !== 'porthu') {
    const place = tokens(allDay.venue ?? allDay.name);
    const at = new Set(tokens(tv.venue ?? ''));
    return place.length > 0 && place.every((w) => at.has(w));
  }
  const have = tvTokens(tv);
  // 23:17 Laachi: a hivatalos név angol („Cyclo-cross World Cup #3, Glasgow Scotland”), a műsor magyar
  // („Ciklokrossz: Világkupa Glasgow férfiak”) — ilyenkor a helyszín városa a kapocs (azonos sportág, azonos nap).
  const city = tokens(placeInfo(allDay.venue, allDay.country).parts.at(-1) ?? '')[0];
  if (city && city.length >= 4 && have.has(city)) return true;
  const need = tokens(allDay.name);
  if (need.length < 2) return false;
  return need.every((w) => have.has(w));
}

/**
 * Egész napos versenyek és a hozzájuk tartozó TV-közvetítések összevonása:
 * a közvetítés megkapja a verseny helyszínét és országát, a verseny pedig azon a napon,
 * amikor időponttal is szerepel, nem jelenik meg külön.
 */
export function mergeCompetitions(events: SportEvent[]): { events: SportEvent[]; coveredDays: Map<string, Set<string>>; tvComp: Map<string, string> } {
  const allDay = events.filter((e) => e.allDay);
  const coveredDays = new Map<string, Set<string>>();
  /** TV-adás id → az egész napos verseny id-je, amelynek aznapi közvetítése (a kártyán az adás idejére eső meccsek). */
  const tvComp = new Map<string, string>();
  const out = events.map((e0) => {
    // 12-13 Laachi: a TV-cím városa a helyszín (a régebben mentett TV-eseményeknél még nincs venue).
    const e = e0.source === 'porthu' && !e0.venue && !e0.allDay ? { ...e0, venue: tvTitlePlace(e0.name)?.place ?? null } : e0;
    // Torna alá tartozó meccs (tenisz, vízilabda): a torna kártyája marad, az nyitja a napi meccslistát.
    if (e.allDay || isSubEvent(e.id)) return e;
    // A tenisztorna kapszulája marad: az nyitja a napi meccslistát.
    const c = allDay.find((a) => a.sport !== 'tennis' && isSameCompetition(a, e));
    if (!c) return e;
    const days = coveredDays.get(c.id) ?? new Set<string>();
    days.add(e.startDate);
    coveredDays.set(c.id, days);
    if (e.source === 'porthu') tvComp.set(e.id, c.id);
    // A TV-címből vett város helyett a hivatalos helyszín (ékezettel, országgal: „Val d'Isère”, „Titisee-Neustadt”).
    if (e.source === 'porthu' && c.venue) return { ...e, venue: c.venue, country: c.country ?? e.country };
    return { ...e, venue: e.venue ?? c.venue, country: e.country ?? c.country };
  });
  return { events: out, coveredDays, tvComp };
}

const CLUB_WORDS = new Set(['fc', 'cf', 'sc', 'ac', 'afc', 'sk', 'fk', 'kc', 'hc', 'se', 'tc', 'club', 'de', 'the', 'kk', 'cd', 'ssc', 'vfb', 'vfl', 'tsg', 'sv', 'calcio', 'rc', 'ud', 'sd', 'ca', 'bc', 'csm']);
function clubKey(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((w) => w && !CLUB_WORDS.has(w))
    .join(' ');
}

/**
 * 22:44 Laachi: a TV-műsorból jövő meccseknél a klub nevéhez a hivatalos logót rendeljük,
 * ha ugyanaz a csapat egy másik forrás meccsén (ESPN, MLSZ, Euroliga) logóval szerepel.
 * Csak egyértelmű egyezés számít (azonos sportág; pontos név, vagy egyetlen csapat, amelynek a neve így kezdődik/végződik);
 * válogatottnál zászló. Ha nem mindkét félhez van kép, nem változtatunk.
 */
export function enrichSides(events: SportEvent[], teams: TeamLogo[] = []): SportEvent[] {
  const idx = new Map<string, Map<string, string>>();
  const add = (sport: string, name: string, logo: string) => {
    const m = idx.get(sport) ?? new Map<string, string>();
    const k = clubKey(name);
    if (k && !m.has(k)) m.set(k, logo);
    idx.set(sport, m);
  };
  for (const e of events) for (const p of e.participants) if (p.logo) add(e.sport, p.name, p.logo);
  for (const t of teams) add(t.sport, t.name, t.logo);
  const find = (sport: string, name: string): string | null => {
    const m = idx.get(sport);
    const k = clubKey(name);
    if (!m || k.length < 3) return null;
    if (m.has(k)) return m.get(k)!;
    if (k.length < 4) return null;
    const c = [...m].filter(([n]) => n.startsWith(`${k} `) || n.endsWith(` ${k}`) || k.startsWith(`${n} `) || k.endsWith(` ${n}`));
    return new Set(c.map(([, v]) => v)).size === 1 ? c[0]![1] : null;
  };
  return events.map((e) => {
    if (e.allDay) return e;
    // 12-13 MKSZ: a szövetség a csapatnevet adja, de logót nem (a sajátja nem átlátszó JPG). Ha egyik félnek sincs képe,
    // ugyanúgy a katalógusból keresünk, és csak akkor írjuk be, ha mindkét félhez egyértelmű a találat.
    if (e.participants.length) {
      // 12-16: akkor is, ha csak az egyik félnek nincs képe (kupameccs: az ESPN a kiscsapathoz nem ad logót).
      if (e.participants.length !== 2 || e.participants.some((p) => p.country) || e.participants.every((p) => p.logo)) return e;
      const logos = e.participants.map((p) => p.logo ?? find(e.sport, p.name));
      return logos.every(Boolean) ? { ...e, participants: e.participants.map((p, i) => ({ ...p, logo: logos[i]! })) } : e;
    }
    const sides = titleParts(e).sides;
    if (!sides) return e;
    const ps = sides.map((name) => {
      const country = countryFromHu(name);
      if (country) return { name, country };
      const logo = find(e.sport, name);
      return logo ? { name, logo } : null;
    });
    return ps.every(Boolean) ? { ...e, participants: ps as SportEvent['participants'] } : e;
  });
}

/** Egyéni sportágak: itt a résztvevő ember, a nevét nem fordítjuk (pl. egy „Jordan” nevű játékos). */
const SOLO = new Set(['tennis', 'combat', 'badminton', 'tabletennis', 'squash', 'padel', 'darts', 'snooker', 'fencing', 'golf']);

/**
 * 12-13 Laachi: a válogatottak neve magyarul („Kazakhstan – Hungary” → „Kazahsztán – Magyarország”) a kártyán,
 * a lapon és a címben. Csak a megjelenítés változik: a TV-párosítás a szerveren az eredeti névvel fut.
 */
export function huNations(events: SportEvent[]): SportEvent[] {
  return events.map((e) => {
    if (e.participants.length !== 2 || SOLO.has(e.sport)) return e;
    const hu = e.participants.map((p) => huNationName(p.name));
    if (!hu.some(Boolean)) return e;
    let name = e.name;
    const participants = e.participants.map((p, i) => {
      const h = hu[i];
      if (!h) return p;
      name = name.split(p.name).join(h);
      // A zászló a magyar névből is megvan, de az eredeti országkód marad, ha volt.
      return { ...p, name: h, country: p.country ?? countryFromHu(h) ?? undefined };
    });
    return { ...e, name, participants };
  });
}

/**
 * 12-13 Laachi („3 igen együtt”): az ATP és a WTA közös tornája (Brisbane, Indian Wells, Miami, Madrid, Róma…) egy kártya,
 * mindkét logóval (sorozat „atp-wta”). Csak azonos nevű és azonos napon kezdődő, mindkét touron követett torna vonódik össze;
 * a WTA-torna meccsei az alias révén az összevont torna lapján is látszanak.
 */
export function mergeJointTennis(events: SportEvent[]): { events: SportEvent[]; alias: Map<string, string> } {
  const alias = new Map<string, string>();
  const key = (e: SportEvent) => `${e.name.trim().toLowerCase()}|${e.startDate}`;
  const wta = new Map(events.filter((e) => e.allDay && e.series === 'wta').map((e) => [key(e), e]));
  const joint = new Map<string, SportEvent>();
  for (const a of events) {
    if (!a.allDay || a.series !== 'atp') continue;
    const w = wta.get(key(a));
    if (!w) continue;
    alias.set(w.id, a.id);
    joint.set(a.id, { ...a, series: 'atp-wta', endDate: a.endDate > w.endDate ? a.endDate : w.endDate, featured: a.featured || w.featured });
  }
  if (!alias.size) return { events, alias };
  return { events: events.filter((e) => !alias.has(e.id)).map((e) => joint.get(e.id) ?? e), alias };
}

/**
 * 12-14 Laachi: a közvetítés kártyáján az aznapi párosítások. A verseny meccsei közül azok, amelyek az adás ideje alatt
 * kezdődnek (15 perccel korábbtól, mert a stúdió előbb kapcsol). Vége nélküli adásnál 4 óra.
 */
export function tvWindowMatches(tv: SportEvent, matches: SportEvent[], now = Date.now()): SportEvent[] {
  const s = Date.parse(tv.start) - 15 * 60_000;
  const end = tv.end ? Date.parse(tv.end) : Date.parse(tv.start) + 240 * 60_000;
  // 12-19 Laachi: a snooker-elődöntő 14:00-kor kezdődött, az Eurosport 14:59-kor kapcsolódott be. Az adás kezdetekor még
  // zajló meccs is az adásé (élő forrás szerint, vagy a sportág szokásos hosszával), különben két külön kártya lett.
  const t0 = Date.parse(tv.start);
  // 12-19 Laachi: duplán volt a darts-kártya. A délutáni meccs élő állása az ESTI adáshoz is odakötötte (még el sem kezdődött),
  // így a két adás ugyanazt a meccset mutatta. Az élő forrás csak akkor számít, ha az adás már elkezdődött: ami az adás előtt
  // indult és most is zajlik, az az adás kezdetekor is zajlott.
  const running = (m: SportEvent) =>
    m.status !== 'finished' && m.live?.state !== 'post' && ((m.live?.state === 'in' && t0 <= now) || expectedEnd(m) > t0);
  return matches.filter((m) => {
    if (m.allDay || m.participants.length !== 2) return false;
    const ms = Date.parse(m.start);
    return ms < end && (ms >= s || running(m));
  });
}
