import { useCallback, useEffect, useState } from 'react';
import { SERIES } from '../../shared/catalog';
import type { SportEvent, SportId } from '../../shared/types';

/**
 * Követhető tételek. Egy tétel egy sportág (a rendszer leírása a CATALOG fölött).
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
  /** A TV-műsorból jövő, több sportágat vegyesen hozó sorozatból (pl. winter-tv) csak az ide illő címek. */
  tv?: RegExp;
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

/**
 * 13-12 09:22 Laachi: rend a listában. Egy elv mindenhol:
 * - csoport = sportcsalád; a csoporton belül a tételek ábécérendben (az „Egyéb sportok a TV-ben” mindig a végén);
 * - tétel = egy sportág (egy szakszövetség sportága), sosem egy sorozat, sosem több sportág összevonva;
 * - a sportág sorozatai, ligái, szakágai a „Versenyek” alatt, ha legalább kettő van;
 *   sorrendjük: magyar → világesemény → európai → klub- és profi sorozatok.
 * Teszt: tests/client.test.ts „Követés: rendszer”.
 */
const RAW: FollowGroup[] = [
  {
    // 12-13 Laachi: „… valamint olimpiák”. A játékok egésze itt; a sportágak olimpiai tornái a sportágaknál (vb, Eb mellett).
    g: 'Olimpia',
    items: [
      { id: 'multisport', name: 'Olimpia, Európa Játékok', sport: 'multisport', org: 'NOB · EOC', lg: [L('Nyári olimpia (Los Angeles 2028)', 'og-summer'), L('Téli olimpia (Francia-Alpok 2030)', 'og-winter'), L('Európa Játékok', 'european-games')] },
    ],
  },
  {
    g: 'Csapatsportok',
    items: [
      { id: 'americanfootball', name: 'Amerikai foci', sport: 'americanfootball', org: 'NFL', lg: [L('Olimpia (flag football)', 'af-og'), L('NFL', 'nfl')] },
      { id: 'baseball', name: 'Baseball', sport: 'baseball', org: 'MLB', lg: [L('Olimpia (baseball, softball)', 'baseball-og'), L('MLB', 'mlb')] },
      { id: 'fieldhockey', name: 'Gyephoki', sport: 'fieldhockey', org: 'FIH · EuroHockey', lg: [L('FIH Pro League', 'fih-pro-league'), L('Eb, Pánamerikai Játékok', 'fih-champs'), L('Euro Hockey League', 'fih-club')] },
      { id: 'hockey', name: 'Jégkorong', sport: 'hockey', org: 'MJSZ · IIHF · NHL', lg: [L('Erste Liga', 'hun-hockey'), L('Magyar Kupa', 'hun-hockey-cup'), L('Világbajnokság', 'iihf'), L('NHL', 'nhl')] },
      { id: 'handball', name: 'Kézilabda', sport: 'handball', org: 'MKSZ · IHF · EHF', lg: [L('Férfi NB I, Magyar Kupa', 'hun-hb-men'), L('Női NB I, Magyar Kupa', 'hun-hb-women'), L('Vb, Eb, olimpia', 'hb-champs'), L('EHF (Eb, vb, BL)', 'ehf')] },
      { id: 'basketball', name: 'Kosárlabda', sport: 'basketball', org: 'MKOSZ · FIBA · Euroleague · NBA', lg: [L('Férfi NB I A', 'hun-bb-men'), L('Női NB I A', 'hun-bb-women'), L('Vb, Eb, olimpia', 'bb-champs'), L('Euroliga', 'euroleague'), L('NBA', 'nba')] },
      { id: 'cricket', name: 'Krikett', sport: 'cricket', org: 'ICC · IPL · Big Bash', lg: [L('Válogatottak és ICC-világesemények', 'cricket-intl'), L('Ligák (IPL, Big Bash, The Hundred…)', 'cricket-league')] },
      {
        id: 'soccer', name: 'Labdarúgás', sport: 'soccer', org: 'MLSZ · FIFA · UEFA · Premier League · LaLiga · DFL · Serie A · LFP',
        lg: [L('NB I', 'hun-nb1'), L('NB II', 'hun-nb2'), L('Női NB I', 'hun-soccer-women'), L('Férfi futsal NB I', 'hun-futsal-men'), L('Női futsal NB I', 'hun-futsal-women'), L('Világbajnokság', 'wc'), L('Olimpia', 'soccer-og'), L('Európa-bajnokság', 'euro'), L('Nemzetek Ligája', 'unl'), L('U21-es Eb', 'euro-u21'), L('Női Eb', 'euro-women'), L('Bajnokok Ligája', 'ucl'), L('Európa-liga', 'uel'), L('Konferencialiga', 'uecl'), L('Női Bajnokok Ligája', 'uwcl'), L('Futsal Bajnokok Ligája', 'futsal-cl'), L('Premier League', 'epl'), L('La Liga', 'laliga'), L('Bundesliga', 'bundesliga'), L('Serie A', 'seriea'), L('Ligue 1', 'ligue1')],
      },
      { id: 'rugby', name: 'Rögbi', sport: 'rugby', org: 'World Rugby · Six Nations · EPCR · Premiership · LNR · URC', lg: [L('Világbajnokság', 'rugby-wc'), L('Hat Nemzet', 'six-nations'), L('Bajnokok Kupája', 'rugby-cc'), L('Challenge Kupa', 'rugby-chc'), L('Premiership', 'rugby-prem'), L('Top 14', 'top14'), L('URC', 'urc')] },
      { id: 'volleyball', name: 'Röplabda', sport: 'volleyball', org: 'MRSZ · FIVB · CEV', lg: [L('Férfi Extraliga, Magyar Kupa', 'hun-vb-men'), L('Női Extraliga, Magyar Kupa', 'hun-vb-women'), L('Vb, olimpia', 'fivb-champs'), L('Eb, Európa-liga', 'cev-nt'), L('Bajnokok Ligája', 'cev-cl'), L('CEV Kupa, Challenge Kupa', 'cev-cups'), L('Strandröplabda', 'cev-beach')] },
      { id: 'waterpolo', name: 'Vízilabda', sport: 'waterpolo', org: 'MVLSZ · World Aquatics · LEN', lg: [L('Férfi OB I', 'hun-wp-men'), L('Női OB I', 'hun-wp-women'), L('Férfi Magyar Kupa', 'hun-wp-cup-men'), L('Női Magyar Kupa', 'hun-wp-cup-women'), L('World Aquatics (vb, világkupa)', 'wa-waterpolo')] },
    ],
  },
  {
    g: 'Ütős sportok',
    items: [
      { id: 'tabletennis', name: 'Asztalitenisz', sport: 'tabletennis', org: 'MOATSZ · ITTF · ETTU · WTT', lg: [L('OB és TOP 10', 'tt-hun'), L('Vb és világkupa', 'tt-world'), L('Eb és Európa Játékok', 'tt-euro'), L('WTT-versenyek', 'tt-wtt')] },
      { id: 'padel', name: 'Padel', sport: 'padel', org: 'Premier Padel', lg: [] },
      { id: 'squash', name: 'Squash', sport: 'squash', org: 'PSA', lg: [L('Vb, World Tour Finals', 'psa-champs'), L('PSA World Tour', 'psa-tour')] },
      { id: 'tennis', name: 'Tenisz', sport: 'tennis', org: 'ATP · WTA', lg: [L('Grand Slam', 'grand-slam'), L('Olimpia', 'tennis-og'), L('ATP', 'atp'), L('WTA', 'wta')] },
      { id: 'badminton', name: 'Tollaslabda', sport: 'badminton', org: 'BWF', lg: [L('Magyar rendezésű versenyek', 'bwf-hun'), L('Vb, Sudirman-kupa, World Tour Finals', 'bwf-champs'), L('BWF World Tour', 'bwf-tour')] },
    ],
  },
  {
    g: 'Motorsport',
    items: [
      {
        id: 'autosport', name: 'Autóverseny', sport: 'motorsport', org: 'FIA · IndyCar · NASCAR',
        only: ['f1', 'f2', 'f3', 'formulae', 'wec', 'wrc', 'indycar', 'nascar', 'motorsport-tv'],
        tv: /^(?!.*(Motokrossz|Motocross|Superstock|Speedway|Salakmotor))/i,
        lg: [L('Forma–1', 'f1'), L('Formula 2', 'f2'), L('Formula 3', 'f3'), L('Formula E', 'formulae'), L('Hosszútávú-vb (WEC)', 'wec'), L('Rali-vb (WRC)', 'wrc'), L('IndyCar', 'indycar'), L('NASCAR', 'nascar')],
      },
      {
        id: 'motorbike', name: 'Motorverseny', sport: 'motorsport', org: 'FIM',
        only: ['motogp', 'worldsbk', 'motorsport-tv'],
        tv: /Motokrossz|Motocross|Superstock|Speedway|Salakmotor|Dakar/i,
        lg: [L('MotoGP', 'motogp'), L('Superbike-vb', 'worldsbk')],
      },
    ],
  },
  {
    g: 'Téli sportok',
    items: [
      { id: 'biathlon', name: 'Biatlon', sport: 'biathlon', org: 'IBU', lg: [L('Világbajnokság', 'ibu-ch'), L('Világkupa', 'ibu-wc')] },
      { id: 'bob', name: 'Bob és szkeleton', sport: 'winter', org: 'IBSF', only: ['ibsf', 'ibsf-ec', 'winter-tv'], tv: /^(Bob|Szkeleton)/i, lg: [L('Világkupa, vb, Eb', 'ibsf'), L('Európa-kupa', 'ibsf-ec')] },
      { id: 'curling', name: 'Curling', sport: 'winter', org: 'World Curling', only: ['curling'], lg: [] },
      { id: 'speedskating', name: 'Gyorskorcsolya', sport: 'speedskating', org: 'ISU', lg: [L('Rövidpálya', 'isu-st'), L('Hosszúpálya', 'isu-ss')] },
      { id: 'figureskating', name: 'Műkorcsolya', sport: 'figureskating', org: 'ISU', lg: [] },
      {
        id: 'ski', name: 'Sí és snowboard', sport: 'winter', org: 'FIS', only: ['fis-al', 'fis-cc', 'fis-jp', 'fis-nk', 'fis-fs', 'fis-sb', 'winter-tv'], tv: /^(?!(Bob|Szkeleton|Szánkó))/i,
        lg: [L('Alpesi sí', 'fis-al'), L('Sífutás', 'fis-cc'), L('Síugrás', 'fis-jp'), L('Északi összetett', 'fis-nk'), L('Freestyle sí', 'fis-fs'), L('Snowboard', 'fis-sb')],
      },
      { id: 'luge', name: 'Szánkó', sport: 'winter', org: 'FIL', only: ['fil', 'winter-tv'], tv: /^Szánkó/i, lg: [] },
    ],
  },
  {
    g: 'Vízi sportok',
    items: [
      { id: 'rowing', name: 'Evezés', sport: 'rowing', org: 'MESZ · World Rowing', lg: [L('Országos bajnokságok', 'rowing-hun'), L('Vb, Eb, világkupa', 'rowing-intl')] },
      { id: 'canoe', name: 'Kajak-kenu', sport: 'canoe', org: 'MKKSZ · ICF', lg: [L('Magyar bajnokság', 'canoe-ob'), L('Vb és világkupa', 'canoe-world'), L('Eb és Európa Játékok', 'canoe-euro')] },
      { id: 'surfing', name: 'Szörf', sport: 'surfing', org: 'WSL', lg: [] },
      { id: 'swimming', name: 'Úszás', sport: 'swimming', org: 'World Aquatics · LEN', lg: [L('Vizes vb', 'wa-championships'), L('Medencés úszás', 'wa-swimming'), L('Nyílt vízi úszás', 'wa-openwater'), L('Műugrás', 'wa-diving'), L('Szinkronúszás', 'wa-artistic')] },
      { id: 'sailing', name: 'Vitorlázás', sport: 'sailing', org: 'SailGP · World Sailing', lg: [L('Olimpia', 'sailing-og'), L('SailGP', 'sailgp')] },
    ],
  },
  {
    g: 'Állóképességi sportok',
    items: [
      { id: 'athletics', name: 'Atlétika', sport: 'athletics', org: 'World Athletics', lg: [L('Világ- és Európa-bajnokság, olimpia', 'athletics-champs'), L('Gyémánt Liga', 'diamond-league'), L('Országúti futás', 'athletics-road'), L('Egyéb versenyek', 'athletics-other')] },
      { id: 'cycling', name: 'Kerékpár', sport: 'cycling', org: 'UCI', lg: [L('Országúti', 'uci-road'), L('Ciklokrossz', 'uci-cx'), L('Pálya', 'uci-track'), L('Hegyikerékpár', 'uci-mtb'), L('BMX', 'uci-bmx'), L('Gravel', 'uci-gravel')] },
      { id: 'pentathlon', name: 'Öttusa', sport: 'pentathlon', org: 'UIPM', lg: [] },
      { id: 'triathlon', name: 'Triatlon', sport: 'triathlon', org: 'World Triathlon · PTO', lg: [L('Vb, Eb, olimpia', 'tri-champs'), L('T50 vb-sorozat', 'tri-wtcs'), L('T100 (hosszú táv)', 'tri-t100'), L('Világkupa, Európa-kupa', 'tri-wc')] },
    ],
  },
  {
    g: 'Küzdősportok',
    items: [
      { id: 'wrestling', name: 'Birkózás', sport: 'combat', org: 'UWW', lg: [], only: ['uww'] },
      { id: 'judo', name: 'Cselgáncs', sport: 'combat', org: 'IJF', lg: [], only: ['ijf'] },
      { id: 'combat', name: 'MMA és ökölvívás', sport: 'combat', org: 'UFC · World Boxing', lg: [L('Ökölvívás: olimpia', 'boxing-champs'), L('UFC', 'ufc')], only: ['ufc', 'boxing-champs', 'combat-tv'] },
      { id: 'taekwondo', name: 'Taekwondo', sport: 'taekwondo', org: 'World Taekwondo', lg: [L('Vb, Eb', 'tkd-champs'), L('Grand Prix, Grand Slam', 'tkd-gp')] },
      { id: 'fencing', name: 'Vívás', sport: 'fencing', org: 'FIE', lg: [] },
    ],
  },
  {
    g: 'További sportágak',
    items: [
      { id: 'darts', name: 'Darts', sport: 'darts', org: 'PDC', lg: [] },
      { id: 'golf', name: 'Golf', sport: 'golf', org: 'PGA Tour · DP World Tour', lg: [L('Olimpia', 'golf-og'), L('PGA Tour', 'pga'), L('DP World Tour', 'dpwt')] },
      { id: 'archery', name: 'Íjászat', sport: 'archery', org: 'World Archery', lg: [L('Vb, Eb, olimpia', 'archery-champs'), L('Világkupa', 'archery-wc')] },
      { id: 'equestrian', name: 'Lovassport', sport: 'equestrian', org: 'FEI', lg: [L('Vb, Eb', 'fei-champs'), L('Világkupa-döntők', 'fei-wc')] },
      { id: 'horseracing', name: 'Lóverseny', sport: 'horseracing', org: 'TV-műsor', lg: [] },
      { id: 'snooker', name: 'Snooker', sport: 'snooker', org: 'WST', lg: [] },
      { id: 'shooting', name: 'Sportlövészet', sport: 'shooting', org: 'ISSF', lg: [L('Vb', 'issf-champs'), L('Világkupa, Grand Prix', 'issf-wc')] },
      { id: 'climbing', name: 'Sportmászás', sport: 'climbing', org: 'World Climbing', lg: [L('Vb, Eb, olimpia', 'climbing-champs'), L('Világkupa', 'climbing-wc')] },
      { id: 'weightlifting', name: 'Súlyemelés', sport: 'weightlifting', org: 'IWF', lg: [L('Vb, Eb, Európa Játékok', 'iwf-champs'), L('Olimpiai kvalifikáció', 'iwf-qual')] },
      { id: 'gymnastics', name: 'Torna', sport: 'gymnastics', org: 'FIG', lg: [L('Szertorna', 'fig-artistic'), L('Ritmikus gimnasztika', 'fig-rhythmic'), L('Gumiasztal', 'fig-trampoline'), L('Akrobatikus torna, aerobik, parkour', 'fig-other')] },
      {
        id: 'othersport', name: 'Egyéb sportok a TV-ben', sport: 'othersport', org: 'TV-műsor',
        // 09:18 Laachi: tudni kell, mit kapcsol be. A lista a porthu.ts classifyProgram „othersport” mintájával és a catchAllSport gyűjtővel egyezik.
        note: 'Floorball, bowling, teke, sakk, e-sport, biliárd, lacrosse, kerekesszékes sportok, ultrafutás, hegyi futás, lovaspóló, rodeó, és minden más élő közvetítés a sportcsatornákról, amely nem illik egyik sportágba sem.',
        lg: [],
      },
    ],
  },
];

/** A gyűjtőtétel mindig a csoport végén, a többi ábécérendben. */
const LAST = new Set(['othersport']);
export const CATALOG: FollowGroup[] = RAW.map((g) => ({
  g: g.g,
  items: [...g.items].sort((a, b) => Number(LAST.has(a.id)) - Number(LAST.has(b.id)) || a.name.localeCompare(b.name, 'hu')),
}));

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
  const allowed = new Map<SportId, { only: Set<string> | null; series: Set<string> | null; tv: RegExp | null }[]>();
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
    arr.push({ only: it.only ? new Set(it.only) : null, series, tv: it.tv ?? null });
    allowed.set(it.sport, arr);
  }
  return (e) => {
    const rules = allowed.get(e.sport);
    if (!rules) return false;
    return rules.some(
      (r) => (!r.only || r.only.has(e.series)) && (!r.series || r.series.has(e.series)) && (!r.tv || !e.name || !TV_SERIES.has(e.series) || r.tv.test(e.name)),
    );
  };
}

const TV_SERIES = new Set(SERIES.filter((s) => s.tvOnly).map((s) => s.id));

const KEY = 'sr.follow.v2';

/**
 * 13-12: a régi tételek (F1, F2 és F3, MotoGP… külön; „Sí, síugrás, snowboard” benne szánkóval és curlinggel)
 * átírása az új sportág-tételekre, hogy a meglévő követés ne vesszen el. A régi versenyválasztás a címkékkel átjön.
 */
const OLD: Record<string, { to: string; lg?: string[] }[]> = {
  f1: [{ to: 'autosport', lg: ['Forma–1'] }],
  f2f3: [{ to: 'autosport', lg: ['Formula 2', 'Formula 3'] }],
  formulae: [{ to: 'autosport', lg: ['Formula E'] }],
  wec: [{ to: 'autosport', lg: ['Hosszútávú-vb (WEC)'] }],
  wrc: [{ to: 'autosport', lg: ['Rali-vb (WRC)'] }],
  indycar: [{ to: 'autosport', lg: ['IndyCar'] }],
  nascar: [{ to: 'autosport', lg: ['NASCAR'] }],
  'motorsport-other': [{ to: 'autosport', lg: [] }],
  motogp: [{ to: 'motorbike', lg: ['MotoGP'] }],
  worldsbk: [{ to: 'motorbike', lg: ['Superbike-vb'] }],
  winter: [{ to: 'ski' }, { to: 'luge' }, { to: 'bob' }, { to: 'curling' }],
};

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
          const lg = oldWinter.filter((l) => BY_ID.get('ski')!.lg.some((x) => x.label === l));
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

function read(): FollowState {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const v = JSON.parse(raw) as Partial<FollowState>;
      const m = migrate({ items: Array.isArray(v.items) ? v.items : null, leagues: v.leagues ?? {} });
      return { items: m.items ? m.items.filter((x) => BY_ID.has(x)) : null, leagues: m.leagues };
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
