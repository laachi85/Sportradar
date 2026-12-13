import { useCallback, useEffect, useState } from 'react';
import { SERIES } from '../../shared/catalog';
import type { SportEvent, SportId } from '../../shared/types';

/**
 * Követhető tételek. Egy tétel egy sportág (vagy a motorsporton belül egy sorozat).
 * Az „org” sor mindenhol ugyanazt jelenti: a szervező szövetség vagy liga, nem az adatforrás.
 * A „lg” versenyek csak ott vannak, ahol az adat tényleg szétválasztható; a TV-műsorból jövő
 * események a sportág követésével mindig látszanak.
 */
export interface League {
  label: string;
  series: string[];
}
export interface FollowItem {
  id: string;
  name: string;
  sport: SportId;
  /** Ha meg van adva, csak ezek a sorozatok tartoznak a tételhez (pl. F1 és MotoGP külön). */
  only?: string[];
  org: string;
  /** Rövid magyarázat a tétel alatt, ha a név nem mondja meg, mi tartozik bele (több sorba is törhet). */
  note?: string;
  lg: League[];
}
export interface FollowGroup {
  g: string;
  items: FollowItem[];
}

const L = (label: string, ...series: string[]): League => ({ label, series });

export const CATALOG: FollowGroup[] = [
  {
    g: 'Labdajátékok',
    items: [
      {
        id: 'soccer', name: 'Labdarúgás', sport: 'soccer', org: 'MLSZ · UEFA · FIFA · Premier League · LaLiga · DFL · Serie A · LFP',
        lg: [L('NB I', 'hun-nb1'), L('Bajnokok Ligája', 'ucl'), L('Európa-liga', 'uel'), L('Konferencialiga', 'uecl'), L('Nemzetek Ligája', 'unl'), L('Világbajnokság', 'wc'), L('Premier League', 'epl'), L('La Liga', 'laliga'), L('Bundesliga', 'bundesliga'), L('Serie A', 'seriea'), L('Ligue 1', 'ligue1')],
      },
      { id: 'handball', name: 'Kézilabda', sport: 'handball', org: 'EHF · MKSZ', lg: [L('Férfi NB I, Magyar Kupa', 'hun-hb-men'), L('Női NB I, Magyar Kupa', 'hun-hb-women'), L('EHF (Eb, vb, BL)', 'ehf')] },
      { id: 'basketball', name: 'Kosárlabda', sport: 'basketball', org: 'Euroleague · NBA', lg: [L('Euroliga', 'euroleague'), L('NBA', 'nba')] },
      { id: 'volleyball', name: 'Röplabda', sport: 'volleyball', org: 'CEV · MRSZ', lg: [L('Férfi Extraliga, Magyar Kupa', 'hun-vb-men'), L('Női Extraliga, Magyar Kupa', 'hun-vb-women'), L('Bajnokok Ligája', 'cev-cl'), L('Eb, Európa-liga', 'cev-nt')] },
      { id: 'hockey', name: 'Jégkorong', sport: 'hockey', org: 'NHL', lg: [] },
      { id: 'americanfootball', name: 'Amerikai foci', sport: 'americanfootball', org: 'NFL', lg: [] },
      { id: 'rugby', name: 'Rögbi', sport: 'rugby', org: 'Six Nations · World Rugby · EPCR · Premiership · LNR · URC', lg: [L('Hat Nemzet', 'six-nations'), L('Világbajnokság', 'rugby-wc'), L('Bajnokok Kupája', 'rugby-cc'), L('Challenge Kupa', 'rugby-chc'), L('Premiership', 'rugby-prem'), L('Top 14', 'top14'), L('URC', 'urc')] },
      { id: 'baseball', name: 'Baseball', sport: 'baseball', org: 'MLB', lg: [] },
      { id: 'tennis', name: 'Tenisz', sport: 'tennis', org: 'ATP · WTA', lg: [L('ATP', 'atp'), L('WTA', 'wta'), L('Grand Slam', 'grand-slam')] },
    ],
  },
  {
    g: 'Motorsport',
    items: [
      { id: 'f1', name: 'Forma–1', sport: 'motorsport', only: ['f1'], org: 'FIA', lg: [] },
      { id: 'motogp', name: 'MotoGP', sport: 'motorsport', only: ['motogp'], org: 'FIM', lg: [] },
      { id: 'indycar', name: 'IndyCar', sport: 'motorsport', only: ['indycar'], org: 'IndyCar', lg: [] },
      { id: 'nascar', name: 'NASCAR', sport: 'motorsport', only: ['nascar'], org: 'NASCAR', lg: [] },
      { id: 'formulae', name: 'Formula E', sport: 'motorsport', only: ['formulae'], org: 'FIA', lg: [] },
      { id: 'wec', name: 'Hosszútávú-vb (WEC)', sport: 'motorsport', only: ['wec'], org: 'FIA · ACO', lg: [] },
      { id: 'worldsbk', name: 'Superbike-vb', sport: 'motorsport', only: ['worldsbk'], org: 'FIM', lg: [] },
      { id: 'f2f3', name: 'Formula 2 és 3', sport: 'motorsport', only: ['f2', 'f3'], org: 'FIA', lg: [L('Formula 2', 'f2'), L('Formula 3', 'f3')] },
      { id: 'wrc', name: 'Rali-vb (WRC)', sport: 'motorsport', only: ['wrc'], org: 'FIA', lg: [] },
      { id: 'motorsport-other', name: 'Rali és egyéb motorsport', sport: 'motorsport', only: ['motorsport-tv'], org: 'FIA · FIM', lg: [] },
    ],
  },
  {
    g: 'Vizes sportok',
    items: [
      { id: 'swimming', name: 'Úszás, műugrás, szinkronúszás', sport: 'swimming', org: 'World Aquatics · LEN', lg: [L('Úszás', 'wa-swimming'), L('Nyílt vízi úszás', 'wa-openwater'), L('Műugrás', 'wa-diving'), L('Szinkronúszás', 'wa-artistic'), L('Vizes vb', 'wa-championships')] },
      { id: 'waterpolo', name: 'Vízilabda', sport: 'waterpolo', org: 'World Aquatics · LEN · MVLSZ', lg: [] },
      { id: 'canoe', name: 'Kajak-kenu', sport: 'canoe', org: 'ICF · MKKSZ', lg: [L('Vb és világkupa', 'canoe-world'), L('Eb és Európa Játékok', 'canoe-euro'), L('Magyar bajnokság', 'canoe-ob')] },
      { id: 'rowing', name: 'Evezés', sport: 'rowing', org: 'World Rowing · MESZ', lg: [L('Nemzetközi versenyek', 'rowing-intl'), L('Országos bajnokságok', 'rowing-hun')] },
      { id: 'sailing', name: 'Vitorlázás', sport: 'sailing', org: 'SailGP', lg: [] },
      { id: 'surfing', name: 'Szörf', sport: 'surfing', org: 'WSL', lg: [] },
    ],
  },
  {
    g: 'Téli sportok',
    items: [
      { id: 'winter', name: 'Sí, síugrás, snowboard', sport: 'winter', org: 'FIS', lg: [L('Alpesi sí', 'fis-al'), L('Sífutás', 'fis-cc'), L('Síugrás', 'fis-jp'), L('Északi összetett', 'fis-nk'), L('Freestyle sí', 'fis-fs'), L('Snowboard', 'fis-sb'), L('Szánkó, bob, szkeleton', 'fil', 'ibsf', 'winter-tv'), L('Curling', 'curling')] },
      { id: 'biathlon', name: 'Biatlon', sport: 'biathlon', org: 'IBU', lg: [L('Világkupa', 'ibu-wc'), L('Világbajnokság', 'ibu-ch')] },
      { id: 'figureskating', name: 'Műkorcsolya', sport: 'figureskating', org: 'ISU', lg: [] },
      { id: 'speedskating', name: 'Rövidpálya és gyorskorcsolya', sport: 'speedskating', org: 'ISU', lg: [L('Rövidpálya', 'isu-st'), L('Gyorskorcsolya', 'isu-ss')] },
    ],
  },
  {
    g: 'Atlétika',
    items: [
      { id: 'athletics', name: 'Atlétika', sport: 'athletics', org: 'World Athletics', lg: [L('Világ- és Európa-bajnokság, olimpia', 'athletics-champs'), L('Gyémánt Liga', 'diamond-league'), L('Országúti futás', 'athletics-road'), L('Egyéb versenyek', 'athletics-other')] },
    ],
  },
  {
    g: 'Egyéni sportok',
    items: [
      { id: 'golf', name: 'Golf', sport: 'golf', org: 'PGA Tour · DP World Tour', lg: [L('PGA Tour', 'pga'), L('DP World Tour', 'dpwt')] },
      { id: 'cycling', name: 'Kerékpár', sport: 'cycling', org: 'UCI', lg: [L('Országúti', 'uci-road'), L('Ciklokrossz', 'uci-cx'), L('Pálya', 'uci-track'), L('Hegyikerékpár', 'uci-mtb'), L('BMX', 'uci-bmx'), L('Gravel', 'uci-gravel')] },
      { id: 'darts', name: 'Darts', sport: 'darts', org: 'PDC', lg: [] },
      { id: 'snooker', name: 'Snooker', sport: 'snooker', org: 'WST', lg: [] },
      { id: 'fencing', name: 'Vívás', sport: 'fencing', org: 'FIE', lg: [] },
      { id: 'pentathlon', name: 'Öttusa', sport: 'pentathlon', org: 'UIPM', lg: [] },
      { id: 'triathlon', name: 'Triatlon', sport: 'triathlon', org: 'World Triathlon · PTO', lg: [] },
      { id: 'gymnastics', name: 'Torna', sport: 'gymnastics', org: 'FIG', lg: [] },
      { id: 'climbing', name: 'Sportmászás', sport: 'climbing', org: 'World Climbing', lg: [] },
      { id: 'tabletennis', name: 'Asztalitenisz', sport: 'tabletennis', org: 'ITTF · ETTU · WTT · MOATSZ', lg: [] },
      { id: 'badminton', name: 'Tollaslabda', sport: 'badminton', org: 'BWF', lg: [] },
      { id: 'squash', name: 'Squash', sport: 'squash', org: 'PSA', lg: [] },
      { id: 'archery', name: 'Íjászat', sport: 'archery', org: 'World Archery', lg: [] },
      { id: 'shooting', name: 'Sportlövészet', sport: 'shooting', org: 'ISSF', lg: [] },
      { id: 'weightlifting', name: 'Súlyemelés', sport: 'weightlifting', org: 'IWF', lg: [] },
      { id: 'equestrian', name: 'Lovassport', sport: 'equestrian', org: 'FEI', lg: [] },
      { id: 'taekwondo', name: 'Taekwondo', sport: 'taekwondo', org: 'World Taekwondo', lg: [] },
      { id: 'judo', name: 'Cselgáncs', sport: 'combat', org: 'IJF', lg: [], only: ['ijf'] },
      { id: 'wrestling', name: 'Birkózás', sport: 'combat', org: 'UWW', lg: [], only: ['uww'] },
      { id: 'combat', name: 'Küzdősport', sport: 'combat', org: 'UFC', lg: [], only: ['ufc', 'combat-tv'] },
    ],
  },
  {
    g: 'Egyéb sportok',
    items: [
      { id: 'padel', name: 'Padel', sport: 'padel', org: 'Premier Padel', lg: [] },
      { id: 'cricket', name: 'Krikett', sport: 'cricket', org: 'ICC · IPL · Big Bash', lg: [L('Válogatottak és ICC-világesemények', 'cricket-intl'), L('Ligák (IPL, Big Bash, The Hundred…)', 'cricket-league')] },
      { id: 'fieldhockey', name: 'Gyephoki', sport: 'fieldhockey', org: 'FIH', lg: [] },
      { id: 'horseracing', name: 'Lóverseny', sport: 'horseracing', org: 'TV-műsor', lg: [] },
      {
        id: 'othersport', name: 'Egyéb sportok a TV-ben', sport: 'othersport', org: 'TV-műsor',
        // 09:18 Laachi: tudni kell, mit kapcsol be. A lista a porthu.ts classifyProgram „othersport” mintájával és a catchAllSport gyűjtővel egyezik.
        note: 'Floorball, bowling, teke, sakk, e-sport, biliárd, lacrosse, kerekesszékes sportok, ultrafutás, hegyi futás, lovaspóló, rodeó, és minden más élő közvetítés a sportcsatornákról, amely nem illik egyik sportágba sem.',
        lg: [],
      },
    ],
  },
];

export const ITEMS: FollowItem[] = CATALOG.flatMap((g) => g.items);
const BY_ID = new Map(ITEMS.map((i) => [i.id, i]));

export interface FollowState {
  /** null: még nem választott (első indulás). */
  items: string[] | null;
  /** Tételenként a kiválasztott versenyek címkéi; ha hiányzik, mind. */
  leagues: Record<string, string[]>;
}

/** Az esemény látszik-e a követés alapján. */
export function makeVisible(f: FollowState): (e: SportEvent) => boolean {
  const allowed = new Map<SportId, { only: Set<string> | null; series: Set<string> | null }[]>();
  for (const id of f.items ?? []) {
    const it = BY_ID.get(id);
    if (!it) continue;
    let series: Set<string> | null = null;
    const chosen = f.leagues[id];
    if (it.lg.length > 1 && chosen && chosen.length) {
      const mapped = new Set(it.lg.flatMap((l) => l.series));
      series = new Set(it.lg.filter((l) => chosen.includes(l.label)).flatMap((l) => l.series));
      // A TV-műsorból jövő sorozat, ha nem önálló verseny, mindig marad.
      for (const s of SERIES) if (s.sport === it.sport && s.tvOnly && !mapped.has(s.id)) series.add(s.id);
    }
    const arr = allowed.get(it.sport) ?? [];
    arr.push({ only: it.only ? new Set(it.only) : null, series });
    allowed.set(it.sport, arr);
  }
  return (e) => {
    const rules = allowed.get(e.sport);
    if (!rules) return false;
    return rules.some((r) => (!r.only || r.only.has(e.series)) && (!r.series || r.series.has(e.series)));
  };
}

const KEY = 'sr.follow.v2';

function read(): FollowState {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const v = JSON.parse(raw) as Partial<FollowState>;
      return { items: Array.isArray(v.items) ? v.items.filter((x) => BY_ID.has(x)) : null, leagues: v.leagues ?? {} };
    }
  } catch {
    /* sérült tároló: kezdjük elölről */
  }
  return { items: null, leagues: {} };
}

const listeners = new Set<() => void>();

export function useFollow() {
  const [state, setState] = useState<FollowState>(read);
  useEffect(() => {
    const l = () => setState(read());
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
      localStorage.setItem(KEY, JSON.stringify(next));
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

/** Versenyválasztás: legalább egy verseny mindig marad. */
export function toggleLeague(f: FollowState, id: string, label: string): FollowState {
  const it = BY_ID.get(id);
  if (!it) return f;
  const cur = new Set(f.leagues[id] ?? it.lg.map((l) => l.label));
  if (cur.has(label)) cur.delete(label);
  else cur.add(label);
  if (!cur.size) return f;
  return { ...f, leagues: { ...f.leagues, [id]: it.lg.filter((l) => cur.has(l.label)).map((l) => l.label) } };
}

/** A követett sportágak listája (az iCal-hivatkozáshoz). */
export function followedSports(f: FollowState): SportId[] {
  return [...new Set((f.items ?? []).map((id) => BY_ID.get(id)?.sport).filter((x): x is SportId => !!x))];
}

/** A követett sorozatok listája, ha a követés sorozatra szűkít (iCal). */
export function followedSeries(f: FollowState): string[] {
  const out = new Set<string>();
  for (const id of f.items ?? []) {
    const it = BY_ID.get(id);
    if (!it) continue;
    const vis = makeVisible({ items: [id], leagues: f.leagues });
    for (const s of SERIES) if (s.sport === it.sport && vis({ sport: s.sport, series: s.id } as SportEvent)) out.add(s.id);
  }
  return [...out];
}
