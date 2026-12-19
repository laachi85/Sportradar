/**
 * 12-19 Laachi: kedvenc csapat (és játékos). A források között nincs közös csapatazonosító, csak név (és sokszor logó),
 * ezért egy csapatot sportág + nem + névkulcsok azonosítanak. A kulcsokat a kliens állítja össze (névváltozatok az azonos
 * logóból és a kézi táblából), a szerver (iCal, értesítés) csak összeveti őket az esemény feleivel.
 * Szabály: a kedvenc soha nem lép át másik sportágba vagy nembe (foci-FTC ≠ kézi-FTC, férfi kézi-FTC ≠ női kézi-FTC).
 */
import type { SportEvent, SportId, TeamLogo } from './types';

export type Gender = 'm' | 'w';
export interface FavTeam {
  sport: SportId;
  g: Gender;
  /** Kiírt név (a leggyakoribb forrásbeli alak a mentéskor). */
  name: string;
  logo?: string;
  /** Összevetési kulcsok (teamKey); az első a fő kulcs. */
  keys: string[];
}

const CLUB_WORDS = new Set(['fc', 'cf', 'sc', 'ac', 'afc', 'sk', 'fk', 'kc', 'hc', 'se', 'tc', 'club', 'de', 'the', 'kk', 'cd', 'ssc', 'vfb', 'vfl', 'tsg', 'sv', 'calcio', 'rc', 'ud', 'sd', 'ca', 'bc', 'csm']);
/** Ékezet, szponzor-írásjel és általános klubszavak nélküli kulcs (a logópárosítás is ezt használja). */
export function clubKey(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((w) => w && !CLUB_WORDS.has(w))
    .join(' ');
}

/** A sportág neve a csapatnévben („FTC Telekom Waterpolo”) nem különbözteti meg a csapatot. */
const SPORT_WORDS = new Set(['waterpolo', 'vizilabda', 'handball', 'kezilabda', 'basketball', 'kosarlabda', 'volleyball', 'roplabda', 'hockey', 'jegkorong', 'football', 'futball', 'labdarugo', 'futsal']);

/**
 * Kézi tábla: ugyanaz a klub más néven, ahol a források logója nem köt össze (a TV-cím és az ESPN rövid, a szövetség hosszú
 * nevet ad). Kulcs → fő kulcs. Csak egyértelmű, ellenőrzött párok.
 */
export const TEAM_ALIAS: Record<string, string> = {
  ferencvarosi: 'ferencvaros',
  ftc: 'ferencvaros',
  'ftc telekom': 'ferencvaros',
  'ftc toyota kovacs': 'ferencvaros',
  'ftc rail cargo hungaria': 'ferencvaros',
  ujpesti: 'ujpest',
  ute: 'ujpest',
  'mtk budapest': 'mtk',
  'debreceni vsc': 'dvsc',
  debrecen: 'dvsc',
  'puskas akademia': 'puskas',
  'zalaegerszegi te': 'zte',
  zalaegerszeg: 'zte',
  'paksi': 'paks',
  'diosgyori vtk': 'dvtk',
  diosgyor: 'dvtk',
  'kisvarda master good': 'kisvarda',
  'nyiregyhaza spartacus': 'nyiregyhaza',
  'gyori eto': 'gyor',
  'eto': 'gyor',
  'one veszprem': 'veszprem',
  'telekom veszprem': 'veszprem',
  'otp bank pick szeged': 'szeged',
  'pick szeged': 'szeged',
  magyarorszag: 'hungary',
};

export function teamKey(name: string): string {
  const k = clubKey(name)
    .split(' ')
    .filter((w) => !SPORT_WORDS.has(w))
    .join(' ');
  return TEAM_ALIAS[k] ?? k;
}

/** Női-e az esemény (sorozat vagy cím alapján); minden más férfi (vagy vegyes) csapatnak számít. */
export function genderOf(e: Pick<SportEvent, 'series' | 'name'>): Gender {
  if (/women|wta|uwcl|-w$/.test(e.series)) return 'w';
  return /\b(női|Női|NŐI|Women|women|Ladies|Frauen|Féminine|Feminine)\b|\bnői\b/.test(e.name ?? '') ? 'w' : 'm';
}

/** A két fél neve: a forrás feleiből, vagy a TV-cím végéről („… – Ferencváros - Újpest”). */
export function sidesOf(e: Pick<SportEvent, 'participants' | 'name'>): string[] {
  if (e.participants.length === 2) return e.participants.map((p) => p.name);
  if (e.participants.length) return [];
  let t = (e.name ?? '').split(/\s[–—]\s|:\s/).pop() ?? '';
  t = t.replace(/,\s*[^,]*\d+\.\s*(forduló|nap|kör|játéknap)$/i, '').replace(/\s*\([^)]*\)\s*$/, '');
  const s = t.split(' - ').map((x) => x.trim());
  return s.length === 2 && s.every(Boolean) ? s : [];
}

/** Az esemény mely kedvenc csapathoz tartozik (ha bármelyikhez). Sportág és nem egyezése nélkül soha. */
export function favTeamMatcher(teams: FavTeam[] | undefined): (e: SportEvent) => FavTeam | null {
  if (!teams?.length) return () => null;
  const by = new Map<string, { t: FavTeam; keys: Set<string> }[]>();
  for (const t of teams) {
    const k = `${t.sport}|${t.g}`;
    (by.get(k) ?? by.set(k, []).get(k)!).push({ t, keys: new Set(t.keys) });
  }
  return (e) => {
    const list = by.get(`${e.sport}|${genderOf(e)}`);
    if (!list) return null;
    const sides = sidesOf(e).map(teamKey).filter(Boolean);
    if (!sides.length) return null;
    for (const x of list) if (sides.some((s) => x.keys.has(s))) return x.t;
    return null;
  };
}

export const sameTeam = (a: Pick<FavTeam, 'sport' | 'g' | 'keys'>, b: Pick<FavTeam, 'sport' | 'g' | 'keys'>) =>
  a.sport === b.sport && a.g === b.g && a.keys[0] === b.keys[0];

/** Kívülről érkező lista megtisztítása (push, naptár): korlátozott méret. */
export function cleanTeams(v: unknown): FavTeam[] {
  if (!Array.isArray(v)) return [];
  const out: FavTeam[] = [];
  for (const x of v.slice(0, 40)) {
    const t = x as Partial<FavTeam>;
    if (typeof t?.sport !== 'string' || (t.g !== 'm' && t.g !== 'w') || typeof t.name !== 'string' || !Array.isArray(t.keys)) continue;
    const keys = t.keys.filter((k): k is string => typeof k === 'string' && k.length > 0 && k.length <= 80).slice(0, 24);
    if (!keys.length) continue;
    out.push({ sport: t.sport as SportId, g: t.g, name: t.name.slice(0, 80), ...(typeof t.logo === 'string' && t.logo.length < 400 ? { logo: t.logo } : {}), keys });
  }
  return out;
}

const HOME_SOURCES = new Set<string>(['mlsz', 'mksz', 'mkosz', 'mjsz', 'mvlsz', 'dataproject']);

export interface TeamEntry extends FavTeam {
  /** Hány (jövőbeli vagy friss) eseményben szerepel; a keresés ezzel rangsorol. */
  n: number;
  /** A sorozatok, amelyekben szerepel (gyakoriság szerint). */
  series: string[];
}

/**
 * A kliens csapatkatalógusa az eseményekből: sportág + nem + fő kulcs szerint egy tétel. Az azonos sportágban azonos logóval
 * szereplő nevek egy klubhoz tartoznak (pl. „FTC-Toyota Kovács” és „Ferencvárosi TC”), kivéve a sok csapatnál ismétlődő
 * (helyőrző) logót. A nem az eseményből jön, így a férfi és a női csapat azonos logóval is külön tétel.
 */
export function teamCatalog(events: SportEvent[], logos: TeamLogo[] = []): TeamEntry[] {
  // 1. logó → kulcsok sportáganként (névváltozatok összekötése)
  const byLogo = new Map<string, Set<string>>();
  const addLogo = (sport: string, logo: string | undefined, name: string) => {
    if (!logo) return;
    const k = teamKey(name);
    if (!k) return;
    const id = `${sport}|${logo}`;
    (byLogo.get(id) ?? byLogo.set(id, new Set()).get(id)!).add(k);
  };
  for (const e of events) for (const p of e.participants) if (!p.country) addLogo(e.sport, p.logo, p.name);
  for (const t of logos) addLogo(t.sport, t.logo, t.name);
  // unió-keresés a kulcsokon, sportáganként
  const parent = new Map<string, string>();
  const find = (x: string): string => {
    let r = x;
    while (parent.has(r) && parent.get(r) !== r) r = parent.get(r)!;
    parent.set(x, r);
    return r;
  };
  for (const [id, keys] of byLogo) {
    if (keys.size > 4) continue; // helyőrző logó
    const sport = id.slice(0, id.indexOf('|'));
    const arr = [...keys].map((k) => `${sport}|${k}`);
    for (const a of arr.slice(1)) {
      const ra = find(arr[0]!);
      const rb = find(a);
      if (ra !== rb) parent.set(rb, ra);
    }
  }
  // 2. csapatok eseményekből: sportág + nem + klub
  type Acc = { sport: SportId; g: Gender; names: Map<string, number>; keys: Set<string>; logo?: string; n: number; series: Map<string, number> };
  const acc = new Map<string, Acc>();
  for (const e of events) {
    const sides = sidesOf(e);
    if (sides.length !== 2) continue;
    const g = genderOf(e);
    sides.forEach((name, i) => {
      const k = teamKey(name);
      if (k.length < 2) return;
      const p = e.participants[i];
      const root = find(`${e.sport}|${k}`);
      const id = `${root}|${g}`;
      const a = acc.get(id) ?? (acc.set(id, { sport: e.sport, g, names: new Map(), keys: new Set(), n: 0, series: new Map() }).get(id) as Acc);
      // a hazai szövetség írásmódja (ékezettel, teljes névvel) a kiírt név, ha van
      a.names.set(name, (a.names.get(name) ?? 0) + (HOME_SOURCES.has(e.source) ? 1000 : 1));
      a.keys.add(k);
      if (p?.logo && !a.logo) a.logo = p.logo;
      a.n++;
      a.series.set(e.series, (a.series.get(e.series) ?? 0) + 1);
    });
  }
  // a fő kulcs a gyökér, a többi kulcs a klub minden ismert neve (a logóval összekötöttek is)
  const members = new Map<string, Set<string>>();
  for (const x of parent.keys()) {
    const r = find(x);
    (members.get(r) ?? members.set(r, new Set()).get(r)!).add(x.slice(x.indexOf('|') + 1));
  }
  const out: TeamEntry[] = [];
  for (const [id, a] of acc) {
    const root = id.slice(0, id.lastIndexOf('|'));
    const main = root.slice(root.indexOf('|') + 1);
    const keys = [main, ...[...new Set([...a.keys, ...(members.get(root) ?? [])])].filter((k) => k !== main)].slice(0, 24);
    const name = [...a.names].sort((x, y) => y[1] - x[1] || x[0].length - y[0].length)[0]![0];
    out.push({ sport: a.sport, g: a.g, name, ...(a.logo ? { logo: a.logo } : {}), keys, n: a.n, series: [...a.series].sort((x, y) => y[1] - x[1]).map(([s]) => s) });
  }
  return out.sort((x, y) => y.n - x.n);
}

/** 12-19 Laachi: egyéni sportágban a fél játékos, nem csapat (a feliratok ezt követik). */
const PLAYER_SPORTS = new Set<SportId>(['tennis', 'darts', 'snooker', 'tabletennis', 'badminton', 'squash', 'combat', 'fencing']);
export const isPlayerSport = (sport: SportId): boolean => PLAYER_SPORTS.has(sport);
/** „csapat” vagy „játékos” a sportághoz. */
export const sideNoun = (sport: SportId): 'csapat' | 'játékos' => (isPlayerSport(sport) ? 'játékos' : 'csapat');
/** Fejléc egy vegyes listához: „Csapatok”, „Játékosok” vagy mindkettő. */
export function sidesHeading(sports: SportId[], plural: [string, string, string]): string {
  const p = sports.some(isPlayerSport);
  const t = sports.some((s) => !isPlayerSport(s));
  return p && t ? plural[2] : p ? plural[1] : plural[0];
}
