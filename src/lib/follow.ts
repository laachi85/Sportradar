import { useCallback, useEffect, useState } from 'react';
import { BY_ID, ITEMS, tvSeriesOf, upgradeLabels, type FollowState } from '../../shared/follow';
import { cleanTeams, sameTeam, type FavTeam } from '../../shared/teams';
import { SERIES } from '../../shared/catalog';
import { LS_LEAGUES } from '../../shared/lsLeagues';
import { lsLabel } from '../../shared/follow';
import type { SportEvent, SportId } from '../../shared/types';
export * from '../../shared/follow';


const KEY = 'sr.follow.v2';

/**
 * 13-12: a régi tételek (F1, F2 és F3, MotoGP… külön; „Sí, síugrás, snowboard” benne szánkóval és curlinggel)
 * átírása az új sportág-tételekre, hogy a meglévő követés ne vesszen el. A régi versenyválasztás a címkékkel átjön.
 */
const OLD: Record<string, { to: string; lg?: string[] }[]> = {
  f1: [{ to: 'autosport', lg: ['Forma–1'] }],
  f2f3: [{ to: 'autosport', lg: ['Formula 2', 'Formula 3'] }],
  formulae: [{ to: 'autosport', lg: ['Formula E'] }],
  wec: [{ to: 'autosport', lg: ['Hosszútávú-vb (WEC, Le Mans)'] }],
  wrc: [{ to: 'autosport', lg: ['Rali-vb (WRC)'] }],
  indycar: [{ to: 'autosport', lg: ['IndyCar'] }],
  nascar: [{ to: 'autosport', lg: ['NASCAR'] }],
  'motorsport-other': [{ to: 'autosport', lg: [] }],
  motogp: [{ to: 'motorbike', lg: ['MotoGP'] }],
  worldsbk: [{ to: 'motorbike', lg: ['Superbike-vb'] }],
  winter: [{ to: 'ski' }, { to: 'luge' }, { to: 'bob' }, { to: 'curling' }],
};

/** A sí 12-14 előtti szakágcímkéi (az upgradeLabels írja át őket az új sorokra). */
const OLD_SKI = ['Alpesi sí', 'Sífutás', 'Síugrás', 'Északi összetett', 'Freestyle sí', 'Snowboard'];

export function migrate(v: FollowState): FollowState {
  if (!v.items || v.items.every((x) => BY_ID.has(x))) return v;
  const items = new Set<string>();
  const leagues: Record<string, string[]> = { ...v.leagues };
  const picked: Record<string, Set<string>> = {};
  const oldWinter = v.leagues.winter;
  for (const id of v.items) {
    if (BY_ID.has(id)) {
      items.add(id);
      continue;
    }
    for (const m of OLD[id] ?? []) {
      if (id === 'winter' && oldWinter?.length) {
        if (m.to === 'curling' && !oldWinter.includes('Curling')) continue;
        if ((m.to === 'luge' || m.to === 'bob') && !oldWinter.includes('Szánkó, bob, szkeleton')) continue;
        if (m.to === 'ski') {
          const lg = oldWinter.filter((l) => BY_ID.get('ski')!.lg.some((x) => x.label === l) || OLD_SKI.includes(l));
          if (!lg.length) continue;
          leagues.ski = lg;
        }
      }
      items.add(m.to);
      if (m.lg) {
        const prev = id === 'f2f3' && v.leagues.f2f3?.length ? v.leagues.f2f3 : m.lg;
        (picked[m.to] ??= new Set()).add('');
        for (const l of prev) picked[m.to]!.add(l);
      }
    }
  }
  for (const [to, set] of Object.entries(picked)) {
    set.delete('');
    const all = BY_ID.get(to)!.lg;
    // ha a régi követés a tétel minden versenyét lefedte (vagy egyik címkét sem), nincs szűkítés
    if (set.size && set.size < all.length) leagues[to] = all.filter((l) => set.has(l.label)).map((l) => l.label);
    else delete leagues[to];
  }
  for (const k of Object.keys(leagues)) if (!BY_ID.has(k)) delete leagues[k];
  return { items: ITEMS.filter((i) => items.has(i.id)).map((i) => i.id), leagues };
}

/**
 * 12-13: új, saját menetrendű versenyek, amelyek eddig az „Egyéb TV-közvetítések” sorban látszottak (német 2. liga, portugál,
 * török… foci). Aki szűkítette a versenyeit, de a TV-sort bekapcsolva hagyta, eddig is látta ezeket a meccseket: a frissítés
 * után se tűnjenek el. Egyszer fut (a „tvlg” jelzőig), utána a felhasználó szabadon ki-be kapcsolhatja őket.
 */
export const TV_TO_OWN: { v: number; item: string; labels: string[]; ifHas?: string }[] = [
  {
    v: 1,
    item: 'soccer',
    labels: ['Bundesliga 2', 'Német Kupa', 'Angol másodosztály', 'FA-kupa', 'Angol Ligakupa', 'Spanyol Kupa', 'Spanyol Szuperkupa', 'Olasz Kupa', 'Olasz Szuperkupa', 'Portugál bajnokság', 'Portugál Kupa', 'Török bajnokság', 'Skót bajnokság', 'Szaúdi bajnokság'],
  },
  // 12-13 21:37: a lefedett országok többi kupája és szuperkupája
  { v: 2, item: 'soccer', labels: ['Angol Szuperkupa', 'Német Szuperkupa', 'Francia Kupa', 'Francia Szuperkupa', 'Skót Kupa', 'Skót Ligakupa', 'Szaúdi Király-kupa'] },
  // 12-13: a német kézi saját sort kapott (eddig „Egyéb TV-közvetítések”).
  { v: 3, item: 'handball', labels: ['Német bajnokság', 'Német Kupa, Szuperkupa'] },
  // 12-14: a spanyol másodosztály saját sort kapott (a Spíler X adja; eddig „Egyéb TV-közvetítések” lett volna).
  { v: 4, item: 'soccer', labels: ['Spanyol másodosztály'] },
  // 12-19: új tenisz-sorok (Challenger); aki az ATP-t követte szűkítve, annak bekapcsoljuk
  { v: 5, item: 'tennis', labels: ['ATP Challenger'], ifHas: 'ATP' },
  // 12-19 Laachi „Mind jöhet”: a livescore-ligák eddig az „Egyéb TV-közvetítések” sorban látszottak
  ...(['soccer', 'hockey', 'basketball'] as const).map((sp, i) => ({ v: 6 + i, item: sp, labels: LS_LEAGUES.filter((l) => l.sport === sp).map((l) => lsLabel(l.name)) })),
  // 12-19 Laachi: túraautó, GT, kamion, Dakar, terepralli, motokrossz, supercross saját sort kapott (eddig „Egyéb TV-közvetítések”)
  { v: 9, item: 'autosport', labels: ['Dakar-rali (autó, motor, kamion)', 'Terepralli-vb (W2RC)', 'Túraautó-világkupa (TCR World Tour)', 'TCR Európa', 'GT World Challenge Europe', 'Kamion-Eb (ETRC)', 'DTM', 'Brit túraautó (BTCC)', 'IMSA (Daytona 24 órás, Sebring)', 'Nürburgringi 24 órás'] },
  { v: 10, item: 'motorbike', labels: ['Motokrossz-vb (MXGP)', 'Supercross (AMA)'] },
  // 12-20 Laachi („Mehet minden”): általános versenyek saját sort kaptak (eddig „Egyéb TV-közvetítések”)
  { v: 11, item: 'soccer', labels: ['MOL Magyar Kupa', 'Női világbajnokság', 'Barátságos válogatott meccsek', 'Ázsia-kupa', 'Afrika-kupa', 'Copa América', 'CONCACAF Gold Cup', 'CONCACAF Nemzetek Ligája', 'Osztrák bajnokság', 'Brazil bajnokság', 'Mexikói bajnokság', 'Copa Libertadores', 'CONCACAF Bajnokok Kupája', 'Leagues Cup (MLS–Liga MX)'] },
  { v: 12, item: 'basketball', labels: ['EuroCup', 'WNBA', 'NCAA-torna (March Madness)'] },
  { v: 13, item: 'americanfootball', labels: ['Egyetemi rájátszás (NCAA)'] },
  { v: 14, item: 'golf', labels: ['Ryder Cup', 'LPGA (női)'] },
  { v: 15, item: 'tennis', labels: ['United Cup', 'Davis Kupa', 'Billie Jean King Kupa'] },
  { v: 16, item: 'hockey', labels: ['U20-as világbajnokság', 'Bajnokok Ligája'] },
  { v: 17, item: 'basketball', labels: ['FIBA Bajnokok Ligája'] },
  { v: 18, item: 'rugby', labels: ['Rugby Championship', 'Válogatott tesztmeccsek', 'Super Rugby Pacific'] },
];
export function keepTvLeagues(f: FollowState, done: number): FollowState {
  let leagues = f.leagues;
  for (const m of TV_TO_OWN) {
    if (m.v <= done) continue;
    const cur = leagues[m.item];
    if (!cur || (m.ifHas ? !cur.includes(m.ifHas) : f.tvOff?.includes(m.item))) continue;
    const it = BY_ID.get(m.item);
    if (!it) continue;
    const set = new Set([...cur, ...m.labels]);
    leagues = { ...leagues, [m.item]: it.lg.filter((l) => set.has(l.label)).map((l) => l.label) };
  }
  return leagues === f.leagues ? f : { ...f, leagues };
}
const TVLG_DONE = Math.max(...TV_TO_OWN.map((m) => m.v));

export function readFollow(): FollowState {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const v = JSON.parse(raw) as Partial<FollowState> & { tvlg?: number };
      const m = upgradeLabels(migrate({ items: Array.isArray(v.items) ? v.items : null, leagues: v.leagues ?? {} }));
      const tvOff = Array.isArray(v.tvOff) ? v.tvOff.filter((x) => BY_ID.has(x)) : [];
      // 12-19: a kedvenc csapatok és a „Csak a kedvenc” is átjön (különben minden olvasás elhagyná őket).
      const teams = cleanTeams(v.teams);
      const favOnly = Array.isArray(v.favOnly) ? v.favOnly.filter((x) => BY_ID.has(x)) : [];
      const base: FollowState = { items: m.items ? m.items.filter((x) => BY_ID.has(x)) : null, leagues: m.leagues, ...(tvOff.length ? { tvOff } : {}), ...(teams.length ? { teams } : {}), ...(favOnly.length ? { favOnly } : {}) };
      const done = typeof v.tvlg === 'number' ? v.tvlg : 0;
      if (done >= TVLG_DONE) return base;
      const next = keepTvLeagues(base, done);
      try {
        localStorage.setItem(KEY, JSON.stringify({ ...next, tvlg: TVLG_DONE }));
      } catch {
        /* a következő betöltéskor újra lefut, ugyanazzal az eredménnyel */
      }
      return next;
    }
  } catch {
    /* sérült tároló: kezdjük elölről */
  }
  return { items: null, leagues: {} };
}

const listeners = new Set<() => void>();

export function useFollow() {
  const [state, setState] = useState<FollowState>(readFollow);
  useEffect(() => {
    const l = () => setState(readFollow());
    listeners.add(l);
    const onStorage = (e: StorageEvent) => e.key === KEY && l();
    window.addEventListener('storage', onStorage);
    return () => {
      listeners.delete(l);
      window.removeEventListener('storage', onStorage);
    };
  }, []);
  const save = useCallback((next: FollowState) => {
    try {
      localStorage.setItem(KEY, JSON.stringify({ ...next, tvlg: TVLG_DONE }));
    } catch {
      /* a változás a munkamenetben így is él */
    }
    setState(next);
    for (const l of listeners) l();
  }, []);
  return [state, save] as const;
}

export function toggleItem(f: FollowState, id: string): FollowState {
  const cur = new Set(f.items ?? []);
  if (cur.has(id)) cur.delete(id);
  else cur.add(id);
  return { ...f, items: ITEMS.filter((i) => cur.has(i.id)).map((i) => i.id) };
}

/** Versenyválasztás. 12-13 Laachi: üres is lehet („Mind ki”, utána a kevés kívánt verseny), ekkor a tételből semmi nem látszik. */
export function toggleLeague(f: FollowState, id: string, label: string): FollowState {
  const it = BY_ID.get(id);
  if (!it) return f;
  const cur = new Set(f.leagues[id] ?? it.lg.map((l) => l.label));
  if (cur.has(label)) cur.delete(label);
  else cur.add(label);
  return { ...f, leagues: { ...f.leagues, [id]: it.lg.filter((l) => cur.has(l.label)).map((l) => l.label) } };
}

/** Egy tétel összes versenye be (alapállapot: nincs szűkítés) vagy ki (üres választás). */
export function setAllLeagues(f: FollowState, id: string, on: boolean): FollowState {
  const leagues = { ...f.leagues };
  if (on) delete leagues[id];
  else leagues[id] = [];
  return withTv({ ...f, leagues }, id, on);
}

/**
 * Több verseny egyszerre be vagy ki (egy szakasz, vagy egyetlen sor a tévén). Nem követett sportágnál a bekapcsolás a sportágat is
 * követi, de csak a kért versenyekkel. Ha minden verseny be van kapcsolva, nincs szűkítés (alapállapot).
 */
export function setLeagues(f: FollowState, id: string, labels: string[], on: boolean): FollowState {
  const it = BY_ID.get(id);
  if (!it) return f;
  const followed = !!f.items?.includes(id);
  if (!followed && !on) return f;
  const cur = new Set(followed ? (f.leagues[id] ?? it.lg.map((l) => l.label)) : []);
  for (const l of labels) on ? cur.add(l) : cur.delete(l);
  const next = followed ? f : withTv(toggleItem(f, id), id, false);
  const leagues = { ...next.leagues };
  if (it.lg.every((l) => cur.has(l.label))) delete leagues[id];
  else leagues[id] = it.lg.filter((l) => cur.has(l.label)).map((l) => l.label);
  return { ...next, leagues };
}

/** Az „Egyéb TV-közvetítések” sor be/ki. */
export function toggleTv(f: FollowState, id: string): FollowState {
  return withTv(f, id, !!f.tvOff?.includes(id));
}
function withTv(f: FollowState, id: string, on: boolean): FollowState {
  const off = new Set(f.tvOff ?? []);
  if (on) off.delete(id);
  else off.add(id);
  const next: FollowState = { ...f, tvOff: [...off] };
  if (!off.size) delete next.tvOff;
  return next;
}

/**
 * Csoportszintű kapcsoló: a csoport minden tétele be vagy ki (a többi csoport érintetlen).
 * 12-14 Laachi: a „Mind be” teljesen bekapcsol: a tétel minden versenye és az Egyéb TV-közvetítések sor is.
 */
export function setGroup(f: FollowState, ids: string[], on: boolean): FollowState {
  const cur = new Set(f.items ?? []);
  for (const id of ids) on ? cur.add(id) : cur.delete(id);
  let next: FollowState = { ...f, items: ITEMS.filter((i) => cur.has(i.id)).map((i) => i.id) };
  if (on) for (const id of ids) next = setAllLeagues(next, id, true);
  return next;
}

/** A tétel teljesen be van-e kapcsolva: követett, nincs versenyszűkítés, és a TV-sor sincs kikapcsolva. */
export function isFull(f: FollowState, id: string): boolean {
  const it = BY_ID.get(id);
  if (!it || !(f.items ?? []).includes(id)) return false;
  const sel = f.leagues[id];
  return (!sel || it.lg.every((l) => sel.includes(l.label))) && !f.tvOff?.includes(id);
}

/**
 * 12-14 Laachi: a Követés fő kapcsolója MINDENT be- vagy kikapcsol: minden sportág, minden verseny, minden
 * Egyéb TV-közvetítések sor. Kikapcsolásnál a versenyszűkítés is törlődik, így egy sportág újra bekapcsolva teljes.
 */
export function setEverything(f: FollowState, on: boolean): FollowState {
  const { tvOff: _tv, ...rest } = f;
  return { ...rest, items: on ? ITEMS.map((i) => i.id) : [], leagues: {} };
}

/** A követett sportágak listája (az iCal-hivatkozáshoz). */
export function followedSports(f: FollowState): SportId[] {
  const empty = (id: string) => (BY_ID.get(id)?.lg.length ?? 0) > 1 && f.leagues[id]?.length === 0 && (!!f.tvOff?.includes(id) || !tvSeriesOf(BY_ID.get(id)!).length);
  return [...new Set((f.items ?? []).filter((id) => !empty(id)).map((id) => BY_ID.get(id)?.sport).filter((x): x is SportId => !!x))];
}

/**
 * A követett sorozatok listája, ha a követés sorozatra szűkít (iCal). 12-14: egy sorozat akkor van benne, ha bármelyik
 * kiválasztott sor fedi; a vb/Eb/olimpia szétválasztása (név szerint) az iCal-ben nem érvényesül, ott a sorozat egésze jön.
 */
export function followedSeries(f0: FollowState): string[] {
  const f = upgradeLabels(f0);
  const out = new Set<string>();
  for (const id of f.items ?? []) {
    const it = BY_ID.get(id);
    if (!it) continue;
    const chosen = f.leagues[id];
    const tvOn = !f.tvOff?.includes(id);
    const inItem = (s: string) => s && (!it.only || it.only.includes(s));
    if (it.lg.length < 2 || (!chosen && tvOn)) {
      for (const s of SERIES) if (s.sport === it.sport && inItem(s.id)) out.add(s.id);
      continue;
    }
    for (const l of it.lg) if (!chosen || chosen.includes(l.label)) for (const s of l.series) out.add(s);
    if (tvOn) for (const s of tvSeriesOf(it)) out.add(s);
  }
  return [...out];
}

/** 12-19 Laachi: kedvenc csapat be/ki (sportág + nem + fő kulcs azonosít). Az utolsó kedvenc törlésével a „Csak a kedvenc” is megszűnik abban a sportágban. */
export function toggleTeam(f: FollowState, t: FavTeam): FollowState {
  const cur = f.teams ?? [];
  const has = cur.some((x) => sameTeam(x, t));
  const teams = has ? cur.filter((x) => !sameTeam(x, t)) : [...cur, { sport: t.sport, g: t.g, name: t.name, ...(t.logo ? { logo: t.logo } : {}), keys: t.keys }];
  const { teams: _t, favOnly: _o, ...rest } = f;
  const sports = new Set(teams.map((x) => x.sport));
  const favOnly = (f.favOnly ?? []).filter((id) => sports.has(BY_ID.get(id)?.sport as SportId));
  return { ...rest, ...(teams.length ? { teams } : {}), ...(favOnly.length ? { favOnly } : {}) };
}

export function toggleFavOnly(f: FollowState, id: string): FollowState {
  const cur = new Set(f.favOnly ?? []);
  if (cur.has(id)) cur.delete(id);
  else cur.add(id);
  const { favOnly: _o, ...rest } = f;
  return { ...rest, ...(cur.size ? { favOnly: [...cur] } : {}) };
}

/** A mentett kedvencek kulcsainak frissítése a mostani katalógusból (új névváltozat, szponzorcsere), ha változott. */
export function refreshTeams(f: FollowState, cat: FavTeam[]): FollowState {
  if (!f.teams?.length) return f;
  let changed = false;
  const teams = f.teams.map((t) => {
    const c = cat.find((x) => x.sport === t.sport && x.g === t.g && x.keys.some((k) => t.keys.includes(k)));
    if (!c) return t;
    const keys = [t.keys[0]!, ...new Set([...t.keys.slice(1), ...c.keys].filter((k) => k !== t.keys[0]))].slice(0, 24);
    if (keys.length === t.keys.length && keys.every((k, i) => k === t.keys[i])) return t;
    changed = true;
    return { ...t, keys };
  });
  return changed ? { ...f, teams } : f;
}
