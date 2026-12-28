import type { Broadcast, SourceId, SourceRun, SportEvent } from './types';
import { type Adapter, type FetchContext, normalizeName } from './adapters/common';
import { espnF1, jolpicaF1 } from './adapters/f1';
import { motoGp } from './adapters/motogp';
import { espnAtp, espnWta } from './adapters/tennis';
import { livescoreHockeyNt, livescoreTeamTennis, livescoreTennis } from './adapters/livescore';
import { LS_LEAGUES, makeLsLeague } from './adapters/livescoreLeagues';
import { LS_L1 } from './lsLeagues';
import { worldAquatics } from './adapters/worldAquatics';
import { ijf } from './adapters/ijf';
import { uci } from './adapters/uci';
import { uipm } from './adapters/uipm';
import { fie } from './adapters/fie';
import { figAdapter } from './adapters/fig';
import { worldClimbing } from './adapters/climbing';
import { cev } from './adapters/cev';
import { worldSbk } from './adapters/worldsbk';
import { fiaWec } from './adapters/wec';
import { uefa, uefaNt } from './adapters/uefa';
import { uww } from './adapters/uww';
import { pdc, wst } from './adapters/darts-snooker';
import { isSubEvent } from './catalog';
import { formulaE } from './adapters/formulae';
import { ibsf } from './adapters/ibsf';
import { worldCurling } from './adapters/curling';
import { filLuge, wslSurf } from './adapters/luge-surf';
import { mkksz } from './adapters/mkksz';
import { moatsz } from './adapters/moatsz';
import { mesz } from './adapters/mesz';
import { worldArchery } from './adapters/worldarchery';
import { issf } from './adapters/issf';
import { iwf } from './adapters/iwf';
import { triathlon } from './adapters/triathlon';
import { apiSportsHandball, apiSportsVolleyball } from './adapters/apisports';
import { mergeMkszApiSports, mksz } from './adapters/mksz';
import { fei } from './adapters/fei';
import { sailgp } from './adapters/sailgp';
import { bwf } from './adapters/bwf';
import { psa } from './adapters/psa';
import { wrc } from './adapters/wrc';
import { padel } from './adapters/padel';
import { touring } from './adapters/touring';
import { rallyraid } from './adapters/rallyraid';
import { mx } from './adapters/mx';
import { spengler } from './adapters/spengler';
import { wjc } from './adapters/wjc';
import { fih } from './adapters/fih';
import { dataproject, isApiSportsHunVolleyDuplicate } from './adapters/dataproject';
import { cevclubs, isApiSportsCevDuplicate, isCevStageCovered } from './adapters/cevclubs';
import { f2f3 } from './adapters/f2f3';
import { espnCricket } from './adapters/cricket';
import { wt } from './adapters/wt';
import { worldAthletics } from './adapters/worldAthletics';
import { ibu } from './adapters/ibu';
import { isu } from './adapters/isu';
import { fisCalendar } from './adapters/fis';
import { ESPN_LEAGUES, makeEspnGolf, makeEspnLeague, makeEspnRacing } from './adapters/espn';
import { MLSZ_LEAGUES, ehf, eurocup, euroleague, makeMlszLeague, mlszCup } from './adapters/handball-basket-hun';
import { hunbasket } from './adapters/hunbasket';
import { ersteLiga } from './adapters/ersteliga';
import { mvlsz } from './adapters/mvlsz';
import { europeanAquatics } from './adapters/europeanAquatics';
import { dropCoveredMajors, majors } from './adapters/majors';
import { fetchTv2PlayPrograms } from './adapters/tv2play';
import { type TvProgram, fetchTvPrograms, genderOf, matchBroadcasts, teamTokens, tvEvents } from './adapters/porthu';
import { eventDiscipline, sledKind } from './winter';
import { addDays } from './time';

export interface RegisteredAdapter {
  /** Egyedi futtatási kulcs (egy forrásnak több adaptere is lehet, pl. FIS szakáganként). */
  key: string;
  adapter: Adapter;
}

export const ADAPTERS: RegisteredAdapter[] = [
  { key: 'jolpica', adapter: jolpicaF1 },
  { key: 'espn-f1', adapter: espnF1 },
  { key: 'motogp', adapter: motoGp },
  { key: 'espn-atp', adapter: espnAtp },
  { key: 'espn-wta', adapter: espnWta },
  { key: 'livescore-tennis', adapter: livescoreTennis },
  { key: 'worldaquatics', adapter: worldAquatics },
  { key: 'ijf', adapter: ijf },
  { key: 'worldathletics', adapter: worldAthletics },
  { key: 'fis', adapter: fisCalendar },
  { key: 'ibu', adapter: ibu },
  { key: 'isu', adapter: isu },
  ...MLSZ_LEAGUES.map((l) => ({ key: l.key, adapter: makeMlszLeague(l) })),
  { key: 'hunbasket', adapter: hunbasket },
  { key: 'ersteliga', adapter: ersteLiga },
  { key: 'mvlsz', adapter: mvlsz },
  { key: 'europeanaquatics', adapter: europeanAquatics },
  { key: 'ehf', adapter: ehf },
  { key: 'euroleague', adapter: euroleague },
  { key: 'eurocup', adapter: eurocup },
  { key: 'livescore-teams', adapter: livescoreTeamTennis },
  { key: 'livescore-hockey-nt', adapter: livescoreHockeyNt },
  { key: 'mlsz-cup', adapter: mlszCup },
  ...ESPN_LEAGUES.map((l) => ({ key: l.key, adapter: makeEspnLeague(l) })),
  { key: 'espn-golf-pga', adapter: makeEspnGolf('pga') },
  { key: 'espn-golf-eur', adapter: makeEspnGolf('eur') },
  { key: 'espn-golf-lpga', adapter: makeEspnGolf('lpga') },
  { key: 'espn-indycar', adapter: makeEspnRacing('irl', 'indycar') },
  { key: 'espn-nascar', adapter: makeEspnRacing('nascar-premier', 'nascar') },
  { key: 'espn-cricket', adapter: espnCricket },
  { key: 'uci', adapter: uci },
  { key: 'uipm', adapter: uipm },
  { key: 'fie', adapter: fie },
  { key: 'fig', adapter: figAdapter },
  { key: 'worldclimbing', adapter: worldClimbing },
  { key: 'cev', adapter: cev },
  { key: 'worldsbk', adapter: worldSbk },
  { key: 'fiawec', adapter: fiaWec },
  { key: 'uefa', adapter: uefa },
  { key: 'uefa-nt', adapter: uefaNt },
  { key: 'uww', adapter: uww },
  { key: 'pdc', adapter: pdc },
  { key: 'wst', adapter: wst },
  { key: 'formulae', adapter: formulaE },
  { key: 'ibsf', adapter: ibsf },
  { key: 'worldcurling', adapter: worldCurling },
  { key: 'fil', adapter: filLuge },
  { key: 'wsl', adapter: wslSurf },
  { key: 'mkksz', adapter: mkksz },
  { key: 'moatsz', adapter: moatsz },
  { key: 'mesz', adapter: mesz },
  { key: 'worldarchery', adapter: worldArchery },
  { key: 'issf', adapter: issf },
  { key: 'iwf', adapter: iwf },
  { key: 'triathlon', adapter: triathlon },
  { key: 'fei', adapter: fei },
  { key: 'sailgp', adapter: sailgp },
  { key: 'bwf', adapter: bwf },
  { key: 'psa', adapter: psa },
  { key: 'wt', adapter: wt },
  { key: 'wrc', adapter: wrc },
  { key: 'padel', adapter: padel },
  { key: 'touring', adapter: touring },
  { key: 'rallyraid', adapter: rallyraid },
  { key: 'mx', adapter: mx },
  { key: 'spengler', adapter: spengler },
  { key: 'wjc', adapter: wjc },
  { key: 'fih', adapter: fih },
  { key: 'f2f3', adapter: f2f3 },
  { key: 'mksz', adapter: mksz },
  { key: 'apisports-hb', adapter: apiSportsHandball },
  { key: 'apisports-vb', adapter: apiSportsVolleyball },
  { key: 'dataproject', adapter: dataproject },
  { key: 'cevclubs', adapter: cevclubs },
  { key: 'majors', adapter: majors },
  ...LS_LEAGUES.map((l) => ({ key: l.key, adapter: makeLsLeague(l) })),
];

/**
 * A Cloudflare ingyenes csomagjában egy futás legfeljebb 50 külső lekérést indíthat. Ezért az adaptereket
 * négy csoportban, óránként váltva futtatjuk (2026-12-12 mérés: A ≈ 38, B ≈ 30 lekérés, C ≈ 30, D ≈ 25, plusz a TV-műsor; 22:55 után lásd lent).
 * D: a 3. körben bekötött szövetségi források (torna, mászás, röpi, Superbike, WEC, UEFA, birkózás, darts, snooker, Formula E).
 */
const OWN_ESPN = ['espn-f1', 'espn-atp', 'espn-wta'];
// 12-13 08:00: krikett (ESPN scorepanel + legfeljebb 3 sorozat, 4–5 lekérés) a C csoportba (C ≈ 43 → ≈ 48).
const isC = (k: string) => (/^espn-(rugby|golf|indycar|nascar|cricket)/.test(k) && !RUGBY_ROUNDS.includes(k)) || k === 'uci' || k === 'uipm' || k === 'fie';
// 22:55: a FIS futamidőket 18 napra előre kérjük, ezért két szakág átkerül a B és a C csoportba (12-12 mérés a TV-vel: A 42, B 45, C 40; plusz 2 csapatlista B-ben és C-ben).
// 12-13: API-Sports (2-2 lekérés): a kézi a B-be, a röpi marad az A-ban (A ≈ 46, B ≈ 44).
// 12-13: a szövetségi röpi-menetrend (DataProject, 4 lekérés) a B-be (B ≈ 44 → ≈ 48).
// 12-13 11:40: az MKSZ menetrend (1 lekérés) az API-Sports kézi mellé, hogy egy futásban vonjuk össze őket (B ≈ 49).
// 12-13 (forduló): az öt rögbiliga (ESPN 2 + rugby365 forduló-lista 1 = 3 lekérés ligánként) a C-ből (élőben 47) a B-be (25 → ≈ 40).
const RUGBY_ROUNDS = ['espn-rugby-prem', 'espn-rugby-top14', 'espn-rugby-urc', 'espn-rugby-cc', 'espn-rugby-chc'];
const TO_B = new Set(['apisports-hb', 'dataproject', 'mksz', ...RUGBY_ROUNDS]);
const TO_C = new Set<string>();
// 12-13 11:20: az IBSF futamonként lapoz (legfeljebb 6 lekérés), ezért a D-ből az A csoportba került (élő mérés: A 24 → 30, D 47 → 41; scripts/count-requests.ts).
const GROUP_D = ['fig', 'worldclimbing', 'cev', 'worldsbk', 'fiawec', 'uefa', 'uww', 'pdc', 'wst', 'formulae', 'worldcurling', 'fil', 'wsl', 'ijf', 'worldaquatics', 'mkksz', 'moatsz', 'mesz', 'worldarchery', 'issf', 'iwf', 'triathlon', 'bwf', 'wt', 'wrc', 'padel', 'f2f3', 'motogp', 'fih', 'mlsz-futsal-women', 'majors', 'spengler', 'wjc', 'touring', 'rallyraid', 'mx'];  // 12-13 01:55: a FEI, a SailGP és 02:10-kor a PSA (1+1+2 lekérés) az A csoportba, mert D élőben 46 lekérés volt. 23:45: IJF és World Aquatics a meccs- és blokkidők miatt (+1–3 lekérés) az A csoportból ide
// 12-13: a női futsal NB I (MLSZ, legfeljebb 3 lekérés) a D-be, mert tavasszal az A-ban az öt MLSZ-liga együtt kb. 16 lekérés + kosár 1.
const isD = (k: string) => GROUP_D.includes(k);
/**
 * Élesben (Cloudflare) 403-mal tiltott források. Jelenleg egy sincs:
 * a FIS 12-13 óta a hivatalos api.fis-ski.com-ról jön (egy ZIP, egy lekérés), a MotoGP pedig táblából (motogp.ts, 0 lekérés).
 */
export const CF_BLOCKED = new Set<string>();

/**
 * 12-13 11:47 Laachi „Igen, 5. csoport”: az Erste Liga 10 csapatnaptára (10 lekérés) saját, ötödik csoportba kerül, és a
 * B csoportból (élőben 49/50) ide jön a röpi-menetrend (DataProject, 4 lekérés). Így minden csoport 5 óránként fut (UTC óra % 5).
 */
// 12-13: a vízilabda OB I és Magyar Kupa (waterpolo.hu, 2 lekérés) is ide jön (E ≈ 17 lekérés).
// 12-13 (forduló): az öt nagy bajnokság ESPN-lekérése (2 hónap) + a football-data.org forduló-lista (1) ligánként = 15,
// a B csoportból ide jön, mert a B a BL/EL/KL UEFA-fordulóival (+3) túllépné az 50-et.
// 12-13: a válogatott Eb-k selejtezőkkel (UEFA, 3 lekérés, egy évre előre) is ide.
// 12-13: a European Aquatics (4 lekérés: token, klubmenetrend, két naptárév) is ide (E ≈ 41).
// 12-20: az API-Sports röpi (2 lekérés) az A csoportból ide, a DataProject röpi mellé: az A élőben 50 fölött járt (EHF-lapozás),
// és az API-Sports röpi 12-19 óta ötször „Too many subrequests” hibát kapott. E élőben ≈ 36 + 2.
const GROUP_E = ['ersteliga', 'dataproject', 'mvlsz', 'europeanaquatics', 'uefa-nt', 'espn-epl', 'espn-laliga', 'espn-bundesliga', 'espn-seriea', 'espn-ligue1', 'apisports-vb'];
const isE = (k: string) => GROUP_E.includes(k);
/**
 * 12-13 Laachi („menjünk utána”): a TV-ben látható további foci (német 2. liga és kupa, portugál, török, szaúdi, skót bajnokság,
 * angol másodosztály, spanyol/olasz/angol kupák és szuperkupák) az ESPN-ből. 14 liga × 2 hónap + 2 forduló-lista ≈ 30 lekérés,
 * ami egyik csoportba sem fér (A 43, B 40, C 36, D 44, E 30 + 5 élőben). Ezért külön csoport, saját cronnal
 * (EXTRA_SOCCER_CRON, kétóránként :37-kor), hogy a többi forrás 5 órás frissítése ne lassuljon.
 */
const F_KEYS = ['laliga2', 'bundesliga2', 'dfb-pokal', 'dfl-supercup', 'liga-portugal', 'taca-portugal', 'super-lig', 'saudi-pro', 'kings-cup', 'championship', 'efl-cup', 'fa-cup', 'community-shield', 'scottish-prem', 'scottish-cup', 'scottish-league-cup', 'copa-del-rey', 'supercopa', 'coppa-italia', 'supercoppa', 'coupe-de-france', 'trophee-champions'];
export const GROUP_F: string[] = F_KEYS.map((k) => `espn-${k}`).filter((k) => ESPN_LEAGUES.some((l) => l.key === k));
/**
 * 12-19: az ATP Challenger / WTA 125 (livescore.com, 2 + tornánként 1 lekérés, legfeljebb 14) az F cronnal fut, mindkét félben,
 * így kétóránként frissül (a másnapi játékrend este jelenik meg). Nem része a GROUP_F foci-listának.
 */
export const TENNIS_F = 'livescore-tennis';
const isF = (k: string) => GROUP_F.includes(k) || k === TENNIS_F;
/**
 * 12-19 Laachi „Mind jöhet”: a livescore további 31 ligája (ligánként ország-lista + 1–2 szakasz, a szakasz ~200–300 kB).
 * Saját cronon (LS_CRON, óránként :47), három részre bontva, így egy liga 3 óránként frissül, egy futás ≈ 10 liga ≈ 25 lekérés.
 */
const LS_KEYS = LS_LEAGUES.map((l) => l.key);
const LS_ROT = LS_KEYS.filter((k) => !LS_L1.has(k));
/**
 * 12-20: a CEV klubkupák (www-old.cev.eu, 6 lap) a C csoportból ide. A szerver 12-19 óta a kérések kb. felére 503-at ad
 * (mindenkinek, nem csak a Cloudflare-nek), ezért lapjait újrapróbáljuk; ez a C csoport 50-es keretébe nem fért.
 * Az L1 rész ≈ 22 lekérés, így 3 óránként fut (eddig 5).
 */
/**
 * 12-20 Laachi („Mehet minden”): az új általános versenyek (válogatott és kontinentális tornák, barátságos meccsek, osztrák,
 * brazil, mexikói foci, Libertadores, WNBA, NCAA, LPGA, EuroCup, MOL Magyar Kupa) egyik 5 órás csoportba sem fértek
 * (A–E élőben 44–50). Az L0 és L2 rész ≈ 25 lekérés, ide kerülnek két felé osztva (≈ +15–16 részenként, decemberben az
 * éves lekérések miatt +2–3), így 3 óránként frissülnek. Lekérés: a 9 tornás/éves liga 1 (nov–dec 2), a havi 2, a többi 1–5.
 */
export const NEW_GENERAL: string[][] = [
  ['espn-friendly', 'espn-asian-cup', 'espn-copa-america', 'espn-concacaf-nl', 'espn-leagues-cup', 'espn-libertadores', 'espn-brasileirao', 'espn-wnba', 'espn-ncaaf', 'eurocup', 'espn-rugby-champ', 'espn-rugby-tests'],
  ['espn-wwc', 'espn-afcon', 'espn-gold-cup', 'espn-concacaf-cc', 'espn-aut-bl', 'espn-liga-mx', 'espn-ncaab', 'espn-golf-lpga', 'mlsz-cup', 'espn-super-rugby'],
];
// A tenisz csapatversenyei (3 lekérés) az L1 részbe, a CEV klubkupák mellé (L1 ≈ 22 → 25).
const LS_EXTRA: string[][] = [NEW_GENERAL[0]!, ['cevclubs', 'livescore-teams', 'livescore-hockey-nt', ...LS_L1], NEW_GENERAL[1]!];
const isL = (k: string) => LS_KEYS.includes(k) || LS_EXTRA.some((g) => g.includes(k));
export const LS_GROUPS: string[][] = [0, 1, 2].map((h) => [...LS_ROT.filter((_, i) => i % 3 === h), ...LS_EXTRA[h]!]);
const ALL_GROUPS: string[][] = [
  ADAPTERS.filter((a) => (!a.key.startsWith('espn-') || OWN_ESPN.includes(a.key)) && !isF(a.key) && !isL(a.key) && !isC(a.key) && !isD(a.key) && !isE(a.key) && !TO_B.has(a.key) && !TO_C.has(a.key)).map((a) => a.key),
  ADAPTERS.filter((a) => ((a.key.startsWith('espn-') && !OWN_ESPN.includes(a.key) && !isC(a.key)) || TO_B.has(a.key)) && !isE(a.key) && !isF(a.key) && !isL(a.key)).map((a) => a.key),
  ADAPTERS.filter((a) => (isC(a.key) || TO_C.has(a.key)) && !isL(a.key)).map((a) => a.key),
  ADAPTERS.filter((a) => isD(a.key)).map((a) => a.key),
  ADAPTERS.filter((a) => isE(a.key)).map((a) => a.key),
];
export const ADAPTER_GROUPS: string[][] = ALL_GROUPS.map((g) => g.filter((k) => !CF_BLOCKED.has(k)));
/** A külön cronon futó foci-csoport (GROUP_F); nem része az óránkénti forgásnak. */
/**
 * 12-13 21:37: 21 sorozat (ligák 2 havi + kupák 1–2 éves lekérés + 2 forduló-lista) egy futásban decemberben ≈ 50 lenne,
 * ezért két felére bontva váltakozva fut (a cron 2 óránként, így egy sorozat 4 óránként frissül, a többi csoport 5 óránként).
 */
export const EXTRA_SOCCER_GROUPS: string[][] = [0, 1].map((h) => [...GROUP_F.filter((k, i) => i % 2 === h && !CF_BLOCKED.has(k)), TENNIS_F]);

/** A kézi frissítés csoportja: forráskulcs alapján (pl. europeanaquatics), csoportszámmal, vagy paraméter nélkül az óra szerinti. */
export type RefreshGroup = number | 'F' | 'L0' | 'L1' | 'L2';
export function refreshGroup(source: string | null, group: string | null, now = new Date()): RefreshGroup | null {
  if (source) {
    const i = ADAPTER_GROUPS.findIndex((g) => g.includes(source));
    if (i >= 0) return i;
    const l = LS_GROUPS.findIndex((g) => g.includes(source));
    if (l >= 0) return `L${l}` as RefreshGroup;
    return EXTRA_SOCCER_GROUPS.some((g) => g.includes(source)) ? 'F' : null;
  }
  if (group === 'F') return 'F';
  if (group === 'L0' || group === 'L1' || group === 'L2') return group;
  if (group !== null) return /^\d$/.test(group) && Number(group) < ADAPTER_GROUPS.length ? Number(group) : null;
  return now.getUTCHours() % ADAPTER_GROUPS.length;
}

export const EXTRA_SOCCER_GROUP: string[] = GROUP_F.filter((k) => !CF_BLOCKED.has(k));

/** Ha ugyanaz az esemény több forrásból jön, a listában előbb álló forrás nyer. */
const SOURCE_PRIORITY: SourceId[] = ['jolpica', 'espn-f1', 'motogp', 'espn-atp', 'espn-wta', 'livescore', 'worldaquatics', 'worldathletics', 'ijf', 'uci', 'uipm', 'fie', 'fig', 'worldclimbing', 'cev', 'worldsbk', 'fiawec', 'uefa', 'uww', 'pdc', 'wst', 'formulae', 'ibsf', 'worldcurling', 'fil', 'wsl', 'mkksz', 'moatsz', 'mesz', 'worldarchery', 'issf', 'iwf', 'triathlon', 'fei', 'sailgp', 'bwf', 'psa', 'wt', 'wrc', 'padel', 'touring', 'rallyraid', 'mx', 'spengler', 'iihf', 'f2f3', 'fih', 'fis', 'ibu', 'isu', 'mlsz', 'mkosz', 'mjsz', 'mvlsz', 'europeanaquatics', 'ehf', 'mksz', 'dataproject', 'cevclubs', 'apisports', 'euroleague', 'espn', 'majors', 'porthu'];

export interface RunResult {
  key: string;
  run: SourceRun;
  events: SportEvent[];
}

export interface PipelineResult {
  runs: RunResult[];
  /** Sikeres futásból származó, duplikátummentes események. */
  events: SportEvent[];
  /** Esemény-azonosító → futáskulcs. */
  runKeyOf: Map<string, string>;
  /** Minden adapter által visszaadott azonosító, duplikátumszűrés előtt. */
  rawIds: Set<string>;
  broadcasts: Broadcast[];
  tvOk: boolean;
  /** A Spíler X (TV2 Play) műsorát ebben a futásban sikerült-e lekérni; ha nem, a tárolt Spíler X-sorok maradnak. */
  tv2playOk: boolean;
}

/**
 * 12-20 Laachi „Igen, építsd meg”: szétosztott frissítés. A Cloudflare ingyenes csomagja hívásonként 50 külső lekérést enged,
 * de a Worker önmagát hívva (service binding) minden hívás saját 50-es keretet kap (mérve: 8 hívás × 45 = 360 lekérés egy futásból).
 * A frissítés ezért csomagokra bontja a csoport adaptereit, minden csomag külön hívásban tölt le; az összefésülés és a mentés marad.
 * Egy kérés legfeljebb 32 Workert hívhat, és minden hívás a hívó 50-es keretébe is beleszámít (a gyökérben a TV-műsor ≈ 15 lekérés).
 */
export const CHILD_BUDGET = 40;
export const MAX_CHILDREN = 16;
/** Mért lekérésszám adapterenként (scripts/per-adapter-requests.ts, 12-20), ráhagyással; ami nincs itt, az 3-mal számít. */
export const REQ_WEIGHT: Record<string, number> = {
  uci: 22, ehf: 20, cevclubs: 18, 'livescore-tennis': 14, ersteliga: 12, ibsf: 8, cev: 8, fig: 6, 'mlsz-cup': 6,
  worldathletics: 5, uipm: 5, europeanaquatics: 5, 'espn-cricket': 5, dataproject: 5, 'apisports-hb': 6, 'apisports-vb': 6, mksz: 6,
};
export const reqWeight = (k: string): number => REQ_WEIGHT[k] ?? 3;

/** Az adapterkulcsok csomagokba osztása: a nehezebbek előre, mindegyik a legkevésbé terhelt csomagba (legfeljebb MAX_CHILDREN csomag). */
export function packAdapters(keys: string[], budget = CHILD_BUDGET, maxBins = MAX_CHILDREN): string[][] {
  const total = keys.reduce((a, k) => a + reqWeight(k), 0);
  const n = Math.min(maxBins, keys.length, Math.max(1, Math.ceil(total / budget)));
  const bins: { keys: string[]; w: number }[] = Array.from({ length: n }, () => ({ keys: [], w: 0 }));
  const order = keys.map((k, i) => ({ k, i, w: reqWeight(k) })).sort((a, b) => b.w - a.w || a.i - b.i);
  for (const { k, w } of order) {
    const b = bins.reduce((m, x) => (x.w < m.w ? x : m));
    b.keys.push(k);
    b.w += w;
  }
  // A csomagon belül a regisztrált sorrend marad (a dedupe a források sorrendjét nem nézi, de így olvashatóbb a napló).
  return bins.filter((b) => b.keys.length).map((b) => b.keys.sort((x, y) => keys.indexOf(x) - keys.indexOf(y)));
}

/** A megadott adapterek futtatása ebben a hívásban (a szétosztott frissítés gyerekhívása ezt végzi). */
export async function runAdapters(ctx: FetchContext, keys: string[]): Promise<RunResult[]> {
  return Promise.all(ADAPTERS.filter((a) => keys.includes(a.key)).map((a) => runOne(a.key, a.adapter, ctx)));
}

/** Távoli csomag futtatása; ha maga a hívás bukik el, a csomag minden adaptere hibás futásként jelenik meg (a tárolt adat marad). */
async function runPacked(keys: string[], remote: (keys: string[]) => Promise<RunResult[]>): Promise<RunResult[]> {
  const startedAt = new Date().toISOString();
  try {
    return await remote(keys);
  } catch (e) {
    const msg = `szétosztott hívás: ${e instanceof Error ? e.message : String(e)}`.slice(0, 500);
    return ADAPTERS.filter((a) => keys.includes(a.key)).map((a) => ({ key: a.key, events: [], run: { source: a.adapter.source, startedAt, ok: false, error: msg, items: 0 } }));
  }
}

async function runOne(key: string, adapter: Adapter, ctx: FetchContext): Promise<RunResult> {
  const startedAt = new Date().toISOString();
  try {
    const events = await adapter.run(ctx);
    return { key, events, run: { source: adapter.source, startedAt, ok: true, error: null, items: events.length } };
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    return { key, events: [], run: { source: adapter.source, startedAt, ok: false, error: msg.slice(0, 500), items: 0 } };
  }
}

const seriesGender = (s: string): 'f' | 'n' | null => (/-women$/.test(s) ? 'n' : /-men$/.test(s) ? 'f' : null);

export function dedupe(events: SportEvent[]): SportEvent[] {
  const best = new Map<string, SportEvent>();
  const rank = (e: SportEvent) => SOURCE_PRIORITY.indexOf(e.source);
  for (const e of events) {
    const cur = best.get(e.dedupeKey);
    if (!cur || rank(e) < rank(cur)) best.set(e.dedupeKey, e);
  }
  let list = dropCoveredMajors(mergeMkszApiSports([...best.values()]));
  // F1: ha egy hétvégéhez már vannak pontos szakaszidők, a napra pontos hétvége-esemény felesleges.
  const raceDays = new Set(list.filter((e) => e.dedupeKey.startsWith('f1|race|')).map((e) => e.startDate));
  list = list.filter((e) => !(e.dedupeKey.startsWith('f1|weekend|') && raceDays.has(e.endDate)));
  return list.sort((a, b) => a.start.localeCompare(b.start) || a.name.localeCompare(b.name));
}

/** Egy hivatalos esemény mellett felesleges-e a TV-műsorból készült esemény (azonos sportág, ±45 perc, nem, csapat). */
export function tvEventRedundant(o: SportEvent, e: SportEvent): boolean {
  if (o.sport !== e.sport || Math.abs(Date.parse(o.start) - Date.parse(e.start)) > 45 * 60_000) return false;
  // 12-14 Laachi („megy a Sport1-en a darts és nincs az appban”): a többnapos verseny rejtett meccse (PDC-vb, snooker
  // „:m:” alesemény, csak a verseny lapján látszik) nem teheti feleslegessé a verseny párosítás nélküli napi adását
  // („Darts: PDC Világbajnokság – 4. nap”), különben aznap semmi sem jelzi a kártyákon, hogy épp megy a TV-ben.
  // A tenisz kivétel: ott a torna kapszulája nyitja a napi meccseket (mergeCompetitions).
  if (isSubEvent(o.id ?? '') && !o.featured && o.sport !== 'tennis' && !/ - /.test(e.name)) return false;
  // Női futam mellett a férfi futam TV-eseménye nem felesleges (és fordítva). A sorozat is jelzi a nemet („hun-hb-women”).
  const g1 = genderOf(o.name) ?? seriesGender(o.series);
  const g2 = genderOf(e.name);
  if (g1 && g2 && g1 !== g2) return false;
  // Téli sportban egy időben több szakág fut (bobfutam mellett szánkó- vagy síadás): a szakág is egyezzen.
  if (o.sport === 'winter') {
    const d1 = eventDiscipline(o.series, o.name);
    const d2 = eventDiscipline(e.series, e.name);
    if (!d1 || !d2 || d1 !== d2) return false;
    // Bobon belül: szkeleton és bob külön (a TV-cím „Bob: …” vagy „Szkeleton: …”).
    if (d1 === 'bob' && sledKind(o.name) && sledKind(e.name) && sledKind(o.name) !== sledKind(e.name)) return false;
    // Csak ha az adás címe a helyszínt is mondja (egy időben két állomás is lehet); különben a TV-esemény marad.
    const words = ` ${normalizeName(e.name)} `;
    if (!normalizeName(o.venue ?? '').split(' ').some((w) => w.length >= 4 && words.includes(` ${w} `))) return false;
  }
  // 12-13: ha a műsorcím maga is párosítás („A - B”), a hivatalos meccs csak akkor teszi feleslegessé, ha legalább az egyik
  // csapat neve szerepel benne (egy 18:00-s NB I-meccs ne vigye el az ugyanakkor kezdődő Eb-meccs adását; élő adaton
  // 14 nap alatt 20-nál több ilyen téves kiesés volt, pl. Bundesliga 2, portugál bajnokság). Párosítás nélküli címnél
  // („PDC Világbajnokság – 3. nap”, „NFL – 15. hét”) marad a régi szabály.
  // Hazai bajnoki/kupameccs nem viszi el a nemzetközi torna párosítás nélküli adását („Női kézilabda Európa-bajnokság – Középdöntő mérkőzés”).
  if (/^hun-/.test(o.series) && /európa-bajnokság|világbajnokság|bajnokok ligája|európa-liga|olimpi/i.test(e.name)) return false;
  if (/^hun-/.test(o.series)) {
    // 12-13: futsal csak futsaladást tesz feleslegessé (és fordítva): egy 18:00-s futsal NB I-meccs ne vigye el a foci-adást.
    if (/futsal/.test(o.series) !== /futsal/i.test(e.name)) return false;
    // Párosítás nélküli címnél a hazai meccs csak hazai adást tesz feleslegessé: a „Labdarúgás: Bundesliga” adás marad,
    // ha ugyanakkor NB II-, női NB I- vagy kosár NB I-meccs kezdődik.
    if (!/ - /.test(e.name) && !/\bNB\b|NB I|Magyar Kupa|magyar|Extraliga|OB I|Erste|futsal|MOL|OTP|Merkantil|Simple/i.test(e.name)) return false;
  }
  if (o.participants.length === 2 && / - /.test(e.name)) {
    const text = ` ${normalizeName(e.name)} `;
    return o.participants.some((p) => teamTokens(p.name).some((t) => text.includes(` ${t} `)));
  }
  return true;
}

/**
 * 12-13 Laachi: a „Műkorcsolya és Jégtánc Grand Prix – Gála” adás csak TV-eseményként jelent meg, helyszín és ISU-jel nélkül.
 * Az ISU a Grand Prix-döntőt 12-10–12-ig adja, a gálát (12-13) a menetrendje nem tartalmazza, az M4 Sport+ pedig
 * este, késleltetve adja. Ha egy műkorcsolya/gyorskorcsolya TV-esemény napja a hivatalos ISU-verseny napjaira vagy az
 * utolsó utáni napra esik, és a „Grand Prix” szó mindkét névben szerepel vagy egyikben sem (a TV-címben akkor a helyszín
 * kell), a TV-esemény a verseny sorozatát (ISU-jel, követés) és helyszínét kapja. Kétes esetben (két jelölt) nem változik.
 */
export function adoptIsuContext(e: SportEvent, official: SportEvent[]): SportEvent {
  if (e.source !== 'porthu' || (e.sport !== 'figureskating' && e.sport !== 'speedskating')) return e;
  const day = e.startDate;
  const tvText = ` ${normalizeName(e.name)} `;
  const tvGp = tvText.includes(' grand prix ');
  const cands = official.filter((o) => {
    if (o.source !== 'isu' || o.sport !== e.sport || !o.allDay) return false;
    if (day < o.startDate || day > addDays(o.endDate, 1)) return false;
    const gp = /grand prix/i.test(o.name);
    if (gp !== tvGp) return false;
    if (gp) return true;
    return !!o.venue && normalizeName(o.venue).split(' ').some((w) => w.length >= 4 && tvText.includes(` ${w} `));
  });
  if (cands.length !== 1) return e;
  const o = cands[0]!;
  return { ...e, series: o.series, venue: e.venue ?? o.venue, country: e.country ?? o.country, featured: e.featured || o.featured };
}

const progKey = (start: string, title: string) => `${Date.parse(start)}|${normalizeName(title)}`;
const hasPairing = (s: string) => / - /.test(s);

/**
 * 12-13 Laachi: néhány nagy meccs adása a hivatalos meccs mellett külön TV-eseményként is megjelent („Egyéb TV-közvetítések”),
 * pl. a női kézi Eb Norvégia–Spanyolország (az M4 Sport egy órával a kezdés után kapcsolódik be, így a ±45 perces szabály
 * nem fogta meg), vagy a glasgow-i ciklokrossz férfiverseny (az adás a női futammal kezdődik).
 * 1. Ha egy műsort a közvetítés-párosítás egy percre pontos hivatalos eseményhez (vagy időpont nélküli meccshez) kötött, a műsorból készült TV-esemény
 *    felesleges: a hivatalos kártyán ott az adás.
 * 2. Csapatnév nélküli adás („Női kézilabda Európa-bajnokság – Középdöntő mérkőzés”), amelynek sorozata hivatalos (nem *-tv):
 *    ha a kezdése pontosan egy, azonos sorozatú és nemű hivatalos meccs idejére esik (kezdés előtt 30 perctől a vége előtt
 *    15 percig), a TV-esemény megszűnik, és az adás ahhoz a meccshez kerül. Kétes esetben (több jelölt) marad, ahogy volt.
 */
export function pairTvWithOfficial(events: SportEvent[], context: SportEvent[], broadcasts: Broadcast[]): { events: SportEvent[]; broadcasts: Broadcast[] } {
  const official = [...events, ...context].filter((e) => e.source !== 'porthu');
  const timedOfficial = official.filter((e) => !e.allDay);
  // Percre pontos esemény, vagy időpont nélküli meccs, amelyhez az adás mindkét csapat nevével párosult.
  const officialIds = new Set(official.filter((e) => !e.allDay || e.participants.length === 2).map((e) => e.id));
  const pairedProgs = new Set(broadcasts.filter((b) => officialIds.has(b.eventId)).map((b) => progKey(b.start, b.programTitle)));
  const dropped = new Set<string>();
  const moved = new Map<string, string>();
  for (const e of events) {
    if (e.source !== 'porthu') continue;
    if (pairedProgs.has(progKey(e.start, e.name))) {
      dropped.add(e.id);
      continue;
    }
    if (/-tv$/.test(e.series) || hasPairing(e.name)) continue;
    const t = Date.parse(e.start);
    const g = genderOf(e.name);
    const cands = timedOfficial.filter((o) => {
      if (o.series !== e.series || o.sport !== e.sport || o.participants.length !== 2) return false;
      const og = genderOf(o.name) ?? seriesGender(o.series);
      if (g && og && g !== og) return false;
      const s = Date.parse(o.start);
      const end = o.end ? Date.parse(o.end) : s + 100 * 60_000;
      return t >= s - 30 * 60_000 && t <= end - 15 * 60_000;
    });
    if (cands.length !== 1) continue;
    dropped.add(e.id);
    moved.set(e.id, cands[0]!.id);
  }
  // 3. Többnapos hivatalos verseny (napos kártya: snooker Skót Open, PDC-vb, ciklokrossz-vk, cselgáncs Masters) adása
  //    TV-eseményként marad, mert az adja a napi kezdést, de ha az adás pontosan egy ilyen versenyhez párosult, a verseny
  //    sorozatába (és helyszínére) kerül, nem az „Egyéb TV-közvetítések” közé.
  const dayOfficial = new Map(official.filter((e) => e.allDay && e.participants.length !== 2).map((e) => [e.id, e]));
  const dayPairs = new Map<string, Set<string>>();
  for (const b of broadcasts) if (dayOfficial.has(b.eventId)) {
    const k = progKey(b.start, b.programTitle);
    dayPairs.set(k, (dayPairs.get(k) ?? new Set()).add(b.eventId));
  }
  const adopted = events.map((e) => {
    if (e.source !== 'porthu' || !/-tv$/.test(e.series) || dropped.has(e.id)) return e;
    const ids = dayPairs.get(progKey(e.start, e.name));
    if (!ids || ids.size !== 1) return e;
    const o = dayOfficial.get([...ids][0]!)!;
    if (o.sport !== e.sport) return e;
    return { ...e, series: o.series, venue: e.venue ?? o.venue, country: e.country ?? o.country, featured: e.featured || o.featured };
  });
  if (!dropped.size) return { events: adopted, broadcasts };
  const out: Broadcast[] = [];
  const seen = new Set<string>();
  for (const b of broadcasts) {
    const target = dropped.has(b.eventId) ? moved.get(b.eventId) : b.eventId;
    if (!target) continue;
    const k = `${target}|${b.channel}|${b.start}`;
    if (seen.has(k)) continue;
    seen.add(k);
    out.push(target === b.eventId ? b : { ...b, eventId: target });
  }
  return { events: adopted.filter((e) => !dropped.has(e.id)), broadcasts: out };
}

/**
 * Minden adapter lefut, egymástól függetlenül: egy forrás hibája nem akasztja meg a többit.
 * A TV-műsorból készül a biatlon/műkorcsolya/atlétika esemény és minden közvetítés-párosítás.
 */
/**
 * @param context a most nem futó adapterek korábban mentett eseményei: a TV-műsor ezekhez is párosít,
 *   és ezek mellett sem készül külön TV-esemény. A visszaadott eseménylistába nem kerülnek bele.
 */
export async function runPipeline(ctx: FetchContext, only?: string[], context: SportEvent[] = [], opts: { tv2play?: boolean; remote?: (keys: string[]) => Promise<RunResult[]> } = {}): Promise<PipelineResult> {
  const selected = only ? ADAPTERS.filter((a) => only.includes(a.key)) : ADAPTERS;
  // 12-20: a TV-műsor lekérése indul ELSŐKÉNT. A Cloudflare egy futásban legfeljebb 50 külső lekérést enged; korábban a
  // TV-műsor az adapterek után jött, így telt csoportban (A) ez kapta a „Too many subrequests” hibát, pedig minden adás ebből jön.
  const tvStarted = new Date().toISOString();
  const tvPrograms = fetchTvPrograms(ctx).then(
    (p) => ({ ok: true as const, p }),
    (e: unknown) => ({ ok: false as const, e }),
  );
  const remote = opts.remote;
  const runs = remote
    ? (await Promise.all(packAdapters(selected.map((a) => a.key)).map((keys) => runPacked(keys, remote)))).flat()
    : await Promise.all(selected.map((a) => runOne(a.key, a.adapter, ctx)));

  let programs: TvProgram[] = [];
  let tvRun: RunResult;
  try {
    const tv = await tvPrograms;
    if (!tv.ok) throw tv.e;
    programs = tv.p;
    const evs = tvEvents(programs, ctx.now);
    tvRun = { key: 'porthu', events: evs, run: { source: 'porthu', startedAt: tvStarted, ok: true, error: null, items: programs.length } };
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    tvRun = { key: 'porthu', events: [], run: { source: 'porthu', startedAt: tvStarted, ok: false, error: msg.slice(0, 500), items: 0 } };
  }
  runs.push(tvRun);
  // 12-14: a Spíler X (TV2 Play) adásai csak párosításra kellenek, önálló esemény nem lesz belőlük (ezért a tvEvents után).
  // Hibánál a korábban tárolt Spíler X-sorok maradnak (tv2playOk: false).
  let tv2playOk = false;
  if (opts.tv2play && tvRun.run.ok) {
    try {
      const t2 = await fetchTv2PlayPrograms(ctx);
      programs = [...programs, ...t2];
      tv2playOk = true;
      // 12-14 Laachi „vegyük fel”: amelyik Spíler X-meccsnek nincs hivatalos forrása (pl. szaúdi Szuperkupa), TV-eseményként
      // jelenik meg; saját futáskulccsal, hogy a Spíler X nélküli futások ne töröljék.
      runs.push({ key: 'tv2play', events: tvEvents(t2, ctx.now), run: { source: 'porthu', startedAt: tvStarted, ok: true, error: null, items: t2.length } });
    } catch (e) {
      console.warn('tv2play', e instanceof Error ? e.message : e);
    }
  }

  const runKeyOf = new Map<string, string>();
  for (const r of runs) for (const e of r.events) runKeyOf.set(e.id, r.key);
  const merged = dedupe(runs.flatMap((r) => r.events));
  // A TV-műsorból készült esemény felesleges, ha hivatalos forrás ugyanarra az időre percre pontos versenyt ad.
  const ctxEvents = context.filter((e) => e.source !== 'porthu' && !runKeyOf.has(e.id));
  const official = [...merged, ...ctxEvents].filter((e) => e.source !== 'porthu' && !e.allDay);
  // A magyar röpiben a szövetségi menetrend (DataProject) mellett az API-Sports meccse felesleges; a nyers azonosító
  // a rawIds-ben marad, így a korábban tárolt API-Sports-változat törlődik.
  const vbOfficial = [...merged, ...ctxEvents].filter((e) => e.source === 'dataproject');
  const cevOfficial = [...merged, ...ctxEvents].filter((e) => e.source === 'cevclubs');
  const isuDays = [...merged, ...ctxEvents].filter((e) => e.source === 'isu' && e.allDay);
  const events = merged
    .filter(
      (e) =>
        !isApiSportsHunVolleyDuplicate(e, vbOfficial) &&
        !isApiSportsCevDuplicate(e, cevOfficial) &&
        !isCevStageCovered(e, cevOfficial) &&
        (e.source !== 'porthu' || !official.some((o) => tvEventRedundant(o, e))),
    )
    .map((e) => adoptIsuContext(e, isuDays));
  const matched = tvRun.run.ok ? matchBroadcasts([...events, ...ctxEvents], programs, ctx.now) : [];
  const paired = pairTvWithOfficial(events, ctxEvents, matched);
  return { runs, events: paired.events, broadcasts: paired.broadcasts, tvOk: tvRun.run.ok, tv2playOk, runKeyOf, rawIds: new Set(runKeyOf.keys()) };
}
