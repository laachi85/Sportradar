/** Követhető tételek és a láthatósági szabály: a kliens és a worker (értesítések) közösen használja. */
import { SERIES } from './catalog';
import { LS_LEAGUES } from './lsLeagues';
import type { SportEvent, SportId } from './types';
import { cleanTeams, favTeamMatcher, type FavTeam } from './teams';

/**
 * Követhető tételek. Egy tétel egy sportág (a rendszer leírása a CATALOG fölött).
 * Az „org” sor mindenhol ugyanazt jelenti: a szervező szövetség vagy liga, nem az adatforrás.
 * A „lg” versenyek csak ott vannak, ahol az adat tényleg szétválasztható; a TV-műsorból jövő
 * események a sportág követésével mindig látszanak.
 */
/**
 * 12-14 Laachi: a nagy tornák (olimpia, vb, Eb) mindenhol ugyanazzal a névvel és külön sorban, a versenyek szakaszokba tagolva.
 * kind: a sor csak a sorozat ilyen típusú eseményeit fogja (a név alapján, champKind); kind nélkül a sorozat többi eseményét.
 */
export type Kind = 'og' | 'wc' | 'ec' | 'eg';
export type Section = 'hun' | 'world' | 'europe' | 'pro';
export const SECTION_LABEL: Record<Section, string> = { hun: 'Hazai', world: 'Világverseny', europe: 'Európai', pro: 'Ligák és profi sorozatok' };
export const KIND_LABEL: Record<Kind, string> = { og: 'Olimpia', wc: 'Világbajnokság', ec: 'Európa-bajnokság', eg: 'Európa Játékok' };
export interface League {
  label: string;
  series: string[];
  sec: Section;
  kind?: Kind;
  /** 12-14 Laachi: a sor csak a sorozat ilyen nevű eseményeit fogja (pl. a kupa a bajnokságtól külön sorban, egy forrásból). */
  re?: RegExp;
  /**
   * 12-19 Laachi: a TV-műsorból jövő, versenyhez nem párosított adás ide tartozik, ha a címe illik (pl. „Ciklokrossz: X2O …”),
   * nem az „Egyéb TV-közvetítések” sorba. Ha több sor illik (a „Terepkerékpár” télen ciklokrossz, nyáron MTB), bármelyik elég.
   */
  tvRe?: RegExp;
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

/**
 * Az esemény nagy torna-e, és melyik. Csak ott számít, ahol a tételnek van ilyen sora az esemény sorozatára
 * (így pl. az Euroligában az „Olimpia Milano” nem olimpia). Selejtező és kvalifikáció nem a torna maga, kivéve a foci
 * Eb-t, amely sorozat szinten (euro) jön, nem név alapján.
 */
export function champKind(name: string | undefined): Kind | null {
  if (!name) return null;
  const s = name.toLowerCase();
  if (/olimpia|olimpiai játék|olympic/.test(s) && !/kvalifik|selejtez|qualif/.test(s)) return 'og';
  if (/európa játék|european games/.test(s)) return 'eg';
  if (/világbajnok|(^|[\s(-])vb\b|world championship|sudirman/.test(s)) return 'wc';
  if (/európa-bajnok|európa bajnok|(^|[\s(-])eb\b|european championship/.test(s)) return 'ec';
  return null;
}

const H = (label: string, ...series: string[]): League => ({ label, series, sec: 'hun' });
const W = (label: string, ...series: string[]): League => ({ label, series, sec: 'world' });
/** 12-19 Laachi: a három nagy körverseny (a női változatukkal) és az öt monumentum külön sorban az országúti versenyek közül. */
const GRAND_TOUR = /Tour de France|Giro d'Italia|Vuelta(?! a (?!Espa))/i;
const MONUMENT = /Milano[- ]?San ?remo|Ronde van Vlaanderen|Tour des Flandres|Paris[- ]Roubaix|Liège[- ]Bastogne[- ]Liège|Il Lombardia/i;
const E = (label: string, ...series: string[]): League => ({ label, series, sec: 'europe' });
const P = (label: string, ...series: string[]): League => ({ label, series, sec: 'pro' });
/** 12-19: a livescore-ligák sportáganként (a Követés-címke a név zárójel nélkül). */
const LSX = (series: string): League => P(lsLabel(LS_LEAGUES.find((l) => l.series === series)!.name), series);
/** Ami nincs külön helyre téve (LS_PLACED), az a sportág végére kerül. */
const LS_PLACED = new Set(['league-one', 'league-two', 'de-3liga', 'serieb', 'frauen-bl', 'wsl', 'chl', 'bcl']);
const LSP = (sport: SportId): League[] => LS_LEAGUES.filter((l) => l.sport === sport && !LS_PLACED.has(l.series)).map((l) => P(lsLabel(l.name), l.series));
export const lsLabel = (name: string): string => name.replace(/\s*\([^)]*\)\s*$/, '');
/** Kupasor: ugyanabból a sorozatból a „Kupa” nevű események (a bajnokság sora a többit kapja). */
const CUP = /Kupa|Pokal/i;
const HC = (label: string, ...series: string[]): League => ({ label, series, sec: 'hun', re: CUP });
const PC = (label: string, ...series: string[]): League => ({ label, series, sec: 'pro', re: CUP });
/** 12-19 Laachi: egy forrás több ligája se legyen egy sorba összevonva; a sor a liga nevét fogja az esemény nevében. */
const PR = (label: string, re: RegExp, ...series: string[]): League => ({ label, series, sec: 'pro', re });
const ER = (label: string, re: RegExp, ...series: string[]): League => ({ label, series, sec: 'europe', re });
const K = (kind: Kind, ...series: string[]): League => ({ label: KIND_LABEL[kind], series, sec: kind === 'og' || kind === 'wc' ? 'world' : 'europe', kind });
/** Sorozat szinten teljes torna (pl. a foci-vb sorozata csak a vb), a név nem kell hozzá. */
const KS = (kind: Kind, ...series: string[]): League => ({ label: KIND_LABEL[kind], series, sec: kind === 'og' || kind === 'wc' ? 'world' : 'europe' });

/**
 * 13-12 09:22 Laachi: rend a listában. Egy elv mindenhol:
 * - csoport = sportcsalád; a csoporton belül a tételek ábécérendben (az „Egyéb sportok a TV-ben” mindig a végén);
 * - tétel = egy sportág (egy szakszövetség sportága), sosem egy sorozat, sosem több sportág összevonva;
 * - a sportág versenyei a „Versenyek” alatt, szakaszokban: Hazai → Világverseny → Európai → Ligák és profi sorozatok
 *   (12-14 Laachi). A Világverseny eleje mindig Olimpia, Világbajnokság; az Európaié Európa-bajnokság, Európa Játékok.
 *   12-13 Laachi: a klubfociban országonként együtt: első osztály → másodosztály → kupa → szuperkupa; az országok sorrendje
 *   a nagy ötös (angol, spanyol, német, olasz, francia), utána a többi európai ábécérendben, a végén az Európán kívüli.
 * Teszt: tests/client.test.ts „Követés: rendszer”, tests/majors-follow.test.ts.
 */
const RAW: FollowGroup[] = [
  {
    // 12-13 Laachi: „… valamint olimpiák”. Itt a játékok egésze; a sportágak olimpiai versenyei a sportágaknál, az „Olimpia” sorban.
    g: 'Olimpia',
    items: [
      {
        id: 'multisport', name: 'Olimpia, Európa Játékok', sport: 'multisport', org: 'NOB · EOC',
        note: 'A játékok egésze: megnyitó, záróünnepség. Az egyes sportágak olimpiai versenyei a sportágnál, az Olimpia sorban.',
        lg: [W('Nyári olimpia (Los Angeles 2028)', 'og-summer'), W('Téli olimpia (Francia-Alpok 2030)', 'og-winter'), E('Európa Játékok', 'european-games')],
      },
    ],
  },
  {
    g: 'Csapatsportok',
    items: [
      { id: 'americanfootball', name: 'Amerikai foci', sport: 'americanfootball', org: 'NFL · NCAA', lg: [KS('og', 'af-og'), P('NFL', 'nfl'), P('Egyetemi rájátszás (NCAA)', 'ncaaf')] },
      { id: 'baseball', name: 'Baseball', sport: 'baseball', org: 'MLB', lg: [KS('og', 'baseball-og'), P('MLB', 'mlb')] },
      { id: 'fieldhockey', name: 'Gyephoki', sport: 'fieldhockey', org: 'FIH · EuroHockey', lg: [K('og', 'fih-champs'), W('FIH Pro League', 'fih-pro-league'), W('Pánamerikai Játékok', 'fih-champs'), K('ec', 'fih-champs'), E('Euro Hockey League', 'fih-club')] },
      { id: 'hockey', name: 'Jégkorong', sport: 'hockey', org: 'MJSZ · IIHF · NHL', lg: [H('Erste Liga', 'hun-hockey'), H('Magyar Kupa', 'hun-hockey-cup'), KS('wc', 'iihf'), { ...W('U20-as világbajnokság', 'iihf-u20'), tvRe: /U20|U-20|junior/i }, { ...W('Női világbajnokság', 'iihf-women'), tvRe: /női.*(vb|világbajnok)/i }, { ...W('Válogatott tornák', 'hockey-nt'), tvRe: /felkészülési|Euro Ice Hockey|EIHC|Euro Hockey Tour|Deutschland Cup/i }, E('Bajnokok Ligája', 'chl'), E('Spengler-kupa', 'spengler'), P('NHL', 'nhl'), ...LSP('hockey')] },
      {
        id: 'handball', name: 'Kézilabda', sport: 'handball', org: 'MKSZ · IHF · EHF · HBL',
        lg: [H('K&H Férfi Liga (NB I)', 'hun-hb-men'), H('K&H Női Liga (NB I)', 'hun-hb-women'), HC('Férfi Magyar Kupa', 'hun-hb-men'), HC('Női Magyar Kupa', 'hun-hb-women'), K('og', 'hb-champs'), K('wc', 'hb-champs', 'ehf'), K('ec', 'hb-champs', 'ehf'), E('EHF Bajnokok Ligája', 'ehf'), ER('EHF Európa-liga', /Európa-liga|European League/i, 'ehf'), ER('EHF Európa-kupa', /Európa-kupa|European Cup|EHF EC\b/i, 'ehf'), P('Német bajnokság', 'hbl'), PC('Német Kupa, Szuperkupa', 'hbl')],
      },
      {
        id: 'basketball', name: 'Kosárlabda', sport: 'basketball', org: 'MKOSZ · FIBA · Euroleague · NBA · NCAA',
        lg: [H('Férfi NB I A', 'hun-bb-men'), H('Női NB I A', 'hun-bb-women'), K('og', 'bb-champs'), K('wc', 'bb-champs'), K('ec', 'bb-champs'), E('Euroliga', 'euroleague'), E('EuroCup', 'eurocup'), E('FIBA Bajnokok Ligája', 'bcl'), P('NBA', 'nba'), P('WNBA', 'wnba'), P('NCAA-torna (March Madness)', 'ncaab'), ...LSP('basketball')],
      },
      { id: 'cricket', name: 'Krikett', sport: 'cricket', org: 'ICC · IPL · Big Bash', lg: [K('og', 'cricket-intl'), W('Válogatottak és ICC-tornák', 'cricket-intl'), PR('Indian Premier League (IPL)', /^Indian Premier League/, 'cricket-league'), PR('Big Bash League', /^Big Bash/, 'cricket-league'), PR('The Hundred', /^The Hundred/, 'cricket-league'), PR('SA20', /^SA20/, 'cricket-league'), PR('Pakistan Super League', /^Pakistan Super League/, 'cricket-league')] },
      {
        id: 'soccer', name: 'Labdarúgás', sport: 'soccer', org: 'MLSZ · FIFA · UEFA · Premier League · LaLiga · DFL · Serie A · LFP · Liga Portugal · TFF · SPL',
        lg: [H('NB I', 'hun-nb1'), H('NB II', 'hun-nb2'), H('MOL Magyar Kupa', 'hun-cup'), H('Női NB I', 'hun-soccer-women'), H('Férfi futsal NB I', 'hun-futsal-men'), H('Női futsal NB I', 'hun-futsal-women'), KS('og', 'soccer-og'), KS('wc', 'wc'), W('Női világbajnokság', 'wwc'), W('Barátságos válogatott meccsek', 'friendly'), W('Ázsia-kupa', 'asian-cup'), W('Afrika-kupa', 'afcon'), W('Copa América', 'copa-america'), W('CONCACAF Gold Cup', 'gold-cup'), W('CONCACAF Nemzetek Ligája', 'concacaf-nl'), KS('ec', 'euro'), E('Nemzetek Ligája', 'unl'), E('U21-es Európa-bajnokság', 'euro-u21'), E('Női Európa-bajnokság', 'euro-women'), E('Bajnokok Ligája', 'ucl'), E('Európa-liga', 'uel'), E('Konferencialiga', 'uecl'), E('Női Bajnokok Ligája', 'uwcl'), E('Futsal Bajnokok Ligája', 'futsal-cl'), P('Premier League', 'epl'), P('Angol másodosztály', 'championship'), LSX('league-one'), LSX('league-two'), P('FA-kupa', 'fa-cup'), P('Angol Ligakupa', 'efl-cup'), P('Angol Szuperkupa', 'community-shield'), P('La Liga', 'laliga'), P('Spanyol másodosztály', 'laliga2'), P('Spanyol Kupa', 'copa-del-rey'), P('Spanyol Szuperkupa', 'supercopa'), P('Bundesliga', 'bundesliga'), P('Bundesliga 2', 'bundesliga2'), LSX('de-3liga'), P('Német Kupa', 'dfb-pokal'), P('Német Szuperkupa', 'dfl-supercup'), P('Serie A', 'seriea'), LSX('serieb'), P('Olasz Kupa', 'coppa-italia'), P('Olasz Szuperkupa', 'supercoppa'), P('Ligue 1', 'ligue1'), P('Francia Kupa', 'coupe-de-france'), P('Francia Szuperkupa', 'trophee-champions'), P('Osztrák bajnokság', 'aut-bl'), P('Portugál bajnokság', 'liga-portugal'), P('Portugál Kupa', 'taca-portugal'), P('Skót bajnokság', 'scottish-prem'), P('Skót Kupa', 'scottish-cup'), P('Skót Ligakupa', 'scottish-league-cup'), P('Török bajnokság', 'super-lig'), P('Szaúdi bajnokság', 'saudi-pro'), P('Szaúdi Király-kupa', 'kings-cup'), P('Brazil bajnokság', 'brasileirao'), P('Mexikói bajnokság', 'liga-mx'), P('Copa Libertadores', 'libertadores'), P('CONCACAF Bajnokok Kupája', 'concacaf-cc'), P('Leagues Cup (MLS–Liga MX)', 'leagues-cup'), ...LSP('soccer'), LSX('frauen-bl'), LSX('wsl')],
      },
      {
        id: 'rugby', name: 'Rögbi', sport: 'rugby', org: 'World Rugby · Six Nations · SANZAAR · EPCR · Premiership · LNR · URC',
        lg: [K('og', 'rugby-wc'), K('wc', 'rugby-wc'), W('Rugby Championship', 'rugby-champ'), W('Válogatott tesztmeccsek', 'rugby-tests'), E('Hat Nemzet', 'six-nations'), E('Bajnokok Kupája', 'rugby-cc'), E('Challenge Kupa', 'rugby-chc'), P('Premiership', 'rugby-prem'), P('Top 14', 'top14'), P('URC', 'urc'), P('Super Rugby Pacific', 'super-rugby')],
      },
      {
        id: 'volleyball', name: 'Röplabda', sport: 'volleyball', org: 'MRSZ · FIVB · CEV',
        lg: [H('Férfi Extraliga', 'hun-vb-men'), H('Női Extraliga', 'hun-vb-women'), HC('Férfi Magyar Kupa', 'hun-vb-men'), HC('Női Magyar Kupa', 'hun-vb-women'), K('og', 'fivb-champs'), K('wc', 'fivb-champs'), K('ec', 'cev-nt'), E('Európa-liga', 'cev-nt'), E('Bajnokok Ligája', 'cev-cl'), ER('CEV Kupa', /CEV Kupa|CEV Cup|Volleyball Cup/i, 'cev-cups'), ER('Challenge Kupa', /Challenge/i, 'cev-cups'), E('Strandröplabda', 'cev-beach')],
      },
      {
        id: 'waterpolo', name: 'Vízilabda', sport: 'waterpolo', org: 'MVLSZ · World Aquatics · European Aquatics',
        lg: [H('Férfi OB I', 'hun-wp-men'), H('Női OB I', 'hun-wp-women'), H('Férfi Magyar Kupa', 'hun-wp-cup-men'), H('Női Magyar Kupa', 'hun-wp-cup-women'), K('og', 'wa-waterpolo'), K('wc', 'wa-waterpolo'), W('Világkupa', 'wa-waterpolo'), KS('ec', 'ea-wp-champs'), E('Korosztályos Eb-k', 'ea-wp-youth'), E('Bajnokok Ligája', 'ea-wp-cl'), ER('Euro Kupa', /Euro Kupa|Euro Cup/i, 'ea-wp-cups'), ER('Conference Kupa', /Conference/i, 'ea-wp-cups'), ER('Challenger Kupa', /Challenger/i, 'ea-wp-cups')],
      },
    ],
  },
  {
    g: 'Ütős sportok',
    items: [
      {
        id: 'tabletennis', name: 'Asztalitenisz', sport: 'tabletennis', org: 'MOATSZ · ITTF · ETTU · WTT',
        lg: [H('OB és TOP 10', 'tt-hun'), K('og', 'tt-world'), K('wc', 'tt-world'), W('Világkupa', 'tt-world'), W('WTT-versenyek', 'tt-wtt'), K('ec', 'tt-euro'), K('eg', 'tt-euro')],
      },
      {
        id: 'padel', name: 'Padel', sport: 'padel', org: 'MAPASZ · Premier Padel',
        lg: [{ ...H('MAPASZ Major és Finals', 'mapasz'), re: /MAPASZ/ }, { ...H('HPT-tornák', 'mapasz'), re: /^HPT/ }, { ...H('Junior HPT', 'mapasz'), re: /^Junior/ }, { ...H('Országos bajnokságok', 'mapasz'), re: /OB/ }, W('FIP-világversenyek', 'fip-padel'), { ...P('Premier Padel', 'premier-padel'), tvRe: /Premier Padel/i }],
      },
      { id: 'squash', name: 'Squash', sport: 'squash', org: 'PSA', lg: [K('og', 'psa-champs'), K('wc', 'psa-champs'), P('PSA World Tour és döntő', 'psa-tour', 'psa-champs')] },
      { id: 'tennis', name: 'Tenisz', sport: 'tennis', org: 'ATP · WTA · ITF', lg: [KS('og', 'tennis-og'), { ...W('United Cup', 'tennis-teams'), re: /^United Cup/, tvRe: /United Cup/i }, { ...W('Davis Kupa', 'tennis-teams'), re: /^Davis Kupa/, tvRe: /Davis/i }, { ...W('Billie Jean King Kupa', 'tennis-teams'), re: /^Billie Jean King Kupa/, tvRe: /Billie Jean|BJK/i }, P('Grand Slam', 'grand-slam'), P('ATP', 'atp'), P('WTA', 'wta'), P('ATP Challenger', 'atp-challenger')] },
      {
        id: 'badminton', name: 'Tollaslabda', sport: 'badminton', org: 'BWF',
        lg: [H('Magyar rendezésű versenyek', 'bwf-hun'), K('og', 'bwf-champs'), K('wc', 'bwf-champs'), W('BWF World Tour és döntő', 'bwf-tour', 'bwf-champs'), K('ec', 'bwf-champs'), K('eg', 'bwf-champs')],
      },
    ],
  },
  {
    g: 'Motorsport',
    items: [
      {
        id: 'autosport', name: 'Autóverseny', sport: 'motorsport', org: 'FIA · IndyCar · NASCAR',
        only: ['f1', 'f2', 'f3', 'formulae', 'wec', 'wrc', 'indycar', 'nascar', 'dtm', 'tcr-world', 'tcr-europe', 'btcc', 'gtwc', 'imsa', 'n24', 'etrc', 'dakar', 'w2rc', 'motorsport-tv'],
        tv: /^(?!.*(Motokrossz|Motocross|Superstock|Speedway|Salakmotor))/i,
        // 12-19 Laachi: túraautó, GT, kamion, Dakar, terepralli (Le Mans a WEC sorában)
        lg: [W('Forma–1', 'f1'), W('Formula 2', 'f2'), W('Formula 3', 'f3'), W('Formula E', 'formulae'), W('Hosszútávú-vb (WEC, Le Mans)', 'wec'), W('Rali-vb (WRC)', 'wrc'),
          W('Dakar-rali (autó, motor, kamion)', 'dakar'), W('Terepralli-vb (W2RC)', 'w2rc'), W('Túraautó-világkupa (TCR World Tour)', 'tcr-world'),
          E('TCR Európa', 'tcr-europe'), E('GT World Challenge Europe', 'gtwc'), E('Kamion-Eb (ETRC)', 'etrc'),
          P('DTM', 'dtm'), P('Brit túraautó (BTCC)', 'btcc'), P('IMSA (Daytona 24 órás, Sebring)', 'imsa'), P('Nürburgringi 24 órás', 'n24'), P('IndyCar', 'indycar'), P('NASCAR', 'nascar')],
      },
      {
        id: 'motorbike', name: 'Motorverseny', sport: 'motorsport', org: 'FIM',
        only: ['motogp', 'worldsbk', 'mxgp', 'supercross', 'motorsport-tv'],
        tv: /Motokrossz|Motocross|Superstock|Speedway|Salakmotor/i,
        lg: [W('MotoGP', 'motogp'), W('Superbike-vb', 'worldsbk'), W('Motokrossz-vb (MXGP)', 'mxgp'), P('Supercross (AMA)', 'supercross')],
      },
    ],
  },
  {
    g: 'Téli sportok',
    items: [
      { id: 'biathlon', name: 'Biatlon', sport: 'biathlon', org: 'IBU', lg: [KS('wc', 'ibu-ch'), W('Világkupa', 'ibu-wc')] },
      { id: 'bob', name: 'Bob és szkeleton', sport: 'winter', org: 'IBSF', only: ['ibsf', 'ibsf-ec', 'winter-tv'], tv: /^(Bob|Szkeleton)/i, lg: [K('wc', 'ibsf'), W('Világkupa', 'ibsf'), K('ec', 'ibsf'), E('Európa-kupa', 'ibsf-ec')] },
      { id: 'curling', name: 'Curling', sport: 'winter', org: 'World Curling', only: ['curling'], lg: [K('wc', 'curling'), K('ec', 'curling')] },
      { id: 'speedskating', name: 'Gyorskorcsolya', sport: 'speedskating', org: 'ISU', lg: [K('wc', 'isu-st', 'isu-ss'), W('Rövidpálya-világkupa', 'isu-st'), W('Hosszúpálya-világkupa', 'isu-ss'), K('ec', 'isu-st', 'isu-ss')] },
      { id: 'figureskating', name: 'Műkorcsolya', sport: 'figureskating', org: 'ISU', lg: [K('wc', 'isu-fs'), W('Grand Prix, Négy kontinens', 'isu-fs'), K('ec', 'isu-fs')] },
      {
        id: 'ski', name: 'Sí és snowboard', sport: 'winter', org: 'FIS', only: ['fis-al', 'fis-cc', 'fis-jp', 'fis-nk', 'fis-fs', 'fis-sb', 'winter-tv'], tv: /^(?!(Bob|Szkeleton|Szánkó))/i,
        lg: [K('wc', 'fis-al', 'fis-cc', 'fis-jp', 'fis-nk', 'fis-fs', 'fis-sb'), W('Alpesi sí-világkupa', 'fis-al'), W('Sífutó-világkupa', 'fis-cc'), W('Síugró-világkupa', 'fis-jp'), W('Északi összetett világkupa', 'fis-nk'), W('Freestyle-világkupa', 'fis-fs'), W('Snowboard-világkupa', 'fis-sb')],
      },
      { id: 'luge', name: 'Szánkó', sport: 'winter', org: 'FIL', only: ['fil', 'winter-tv'], tv: /^Szánkó/i, lg: [K('wc', 'fil'), W('Világkupa', 'fil')] },
    ],
  },
  {
    g: 'Vízi sportok',
    items: [
      { id: 'rowing', name: 'Evezés', sport: 'rowing', org: 'MESZ · World Rowing', lg: [H('Országos bajnokságok', 'rowing-hun'), K('og', 'rowing-intl'), K('wc', 'rowing-intl'), W('Világkupa', 'rowing-intl'), K('ec', 'rowing-intl')] },
      { id: 'canoe', name: 'Kajak-kenu', sport: 'canoe', org: 'MKKSZ · ICF', lg: [H('Magyar bajnokság', 'canoe-ob'), K('og', 'canoe-world'), K('wc', 'canoe-world'), W('Világkupa', 'canoe-world'), K('ec', 'canoe-euro'), K('eg', 'canoe-euro')] },
      { id: 'surfing', name: 'Szörf', sport: 'surfing', org: 'WSL', lg: [K('og', 'wsl-ct'), P('WSL Championship Tour', 'wsl-ct')] },
      {
        id: 'swimming', name: 'Úszás', sport: 'swimming', org: 'World Aquatics · European Aquatics',
        lg: [K('og', 'wa-swimming', 'wa-openwater', 'wa-diving', 'wa-artistic'), KS('wc', 'wa-championships'), W('Úszó-világkupa', 'wa-swimming'), W('Nyílt vízi világkupa', 'wa-openwater'), W('Műugró-világkupa', 'wa-diving'), W('Szinkronúszó-világkupa', 'wa-artistic'), K('ec', 'ea-swimming', 'ea-diving', 'ea-artistic', 'ea-openwater'), E('Nyílt vízi Európa-kupa', 'ea-openwater')],
      },
      { id: 'sailing', name: 'Vitorlázás', sport: 'sailing', org: 'SailGP · World Sailing', lg: [KS('og', 'sailing-og'), P('SailGP', 'sailgp')] },
    ],
  },
  {
    g: 'Állóképességi sportok',
    items: [
      { id: 'athletics', name: 'Atlétika', sport: 'athletics', org: 'World Athletics', lg: [K('og', 'athletics-champs'), K('wc', 'athletics-champs'), W('Gyémánt Liga', 'diamond-league'), W('Országúti futás', 'athletics-road'), W('Egyéb versenyek', 'athletics-other'), K('ec', 'athletics-champs')] },
      {
        id: 'cycling', name: 'Kerékpár', sport: 'cycling', org: 'UCI',
        lg: [{ label: 'Tour de Hongrie', series: ['uci-road'], sec: 'hun', re: /Tour de Hongrie/i, tvRe: /Tour de Hongrie/i }, K('og', 'uci-road', 'uci-cx', 'uci-track', 'uci-mtb', 'uci-bmx', 'uci-gravel'), K('wc', 'uci-road', 'uci-cx', 'uci-track', 'uci-mtb', 'uci-bmx', 'uci-gravel'), { ...W('Nagy körversenyek (Tour, Giro, Vuelta)', 'uci-road'), re: GRAND_TOUR, tvRe: GRAND_TOUR }, { ...W('Monumentumok', 'uci-road'), re: MONUMENT, tvRe: MONUMENT }, W('Többi World Tour verseny', 'uci-road'), { ...W('Ciklokrossz', 'uci-cx'), tvRe: /Ciklokrossz|Cyclo-?cross|Terepkerékpár|Superprestige|X2O|Exact Cross/i }, { ...W('Pálya', 'uci-track'), tvRe: /Pályakerékpár|Track Cycling|Track Champions League/i }, { ...W('Hegyikerékpár', 'uci-mtb'), tvRe: /Hegyi-?kerékpár|Terepkerékpár|Mountain ?bike|\bMTB\b/i }, { ...W('BMX', 'uci-bmx'), tvRe: /\bBMX\b/i }, { ...W('Gravel', 'uci-gravel'), tvRe: /Gravel/i }],
      },
      { id: 'pentathlon', name: 'Öttusa', sport: 'pentathlon', org: 'UIPM', lg: [K('og', 'uipm'), K('wc', 'uipm'), W('Világkupa', 'uipm'), K('ec', 'uipm')] },
      { id: 'triathlon', name: 'Triatlon', sport: 'triathlon', org: 'World Triathlon · PTO', lg: [K('og', 'tri-champs'), K('wc', 'tri-champs'), W('T50 vb-sorozat', 'tri-wtcs'), W('T100 (hosszú táv)', 'tri-t100'), W('Világkupa, Európa-kupa', 'tri-wc'), K('ec', 'tri-champs'), K('eg', 'tri-champs')] },
    ],
  },
  {
    g: 'Küzdősportok',
    items: [
      { id: 'wrestling', name: 'Birkózás', sport: 'combat', org: 'UWW', only: ['uww'], lg: [K('og', 'uww'), K('wc', 'uww'), W('Ranglistaversenyek', 'uww'), K('ec', 'uww')] },
      { id: 'judo', name: 'Cselgáncs', sport: 'combat', org: 'IJF', only: ['ijf'], lg: [K('og', 'ijf'), K('wc', 'ijf'), W('World Judo Tour', 'ijf'), K('ec', 'ijf')] },
      { id: 'combat', name: 'MMA és ökölvívás', sport: 'combat', org: 'UFC · World Boxing', only: ['ufc', 'boxing-champs', 'combat-tv'], lg: [KS('og', 'boxing-champs'), P('UFC', 'ufc')] },
      { id: 'taekwondo', name: 'Taekwondo', sport: 'taekwondo', org: 'World Taekwondo', lg: [K('og', 'tkd-champs'), K('wc', 'tkd-champs'), W('Grand Prix, Grand Slam', 'tkd-gp'), K('ec', 'tkd-champs')] },
      { id: 'fencing', name: 'Vívás', sport: 'fencing', org: 'FIE', lg: [K('og', 'fie'), K('wc', 'fie'), W('Világkupa, Grand Prix', 'fie'), K('ec', 'fie')] },
    ],
  },
  {
    g: 'További sportágak',
    items: [
      { id: 'darts', name: 'Darts', sport: 'darts', org: 'PDC', lg: [K('wc', 'pdc'), K('ec', 'pdc'), P('Premier League, tévés főversenyek', 'pdc')] },
      { id: 'golf', name: 'Golf', sport: 'golf', org: 'PGA Tour · DP World Tour · LPGA', lg: [KS('og', 'golf-og'), { ...W('Ryder Cup', 'pga'), re: /Ryder Cup/i, tvRe: /Ryder/i }, P('PGA Tour', 'pga'), P('DP World Tour', 'dpwt'), P('LPGA (női)', 'lpga')] },
      { id: 'archery', name: 'Íjászat', sport: 'archery', org: 'World Archery', lg: [K('og', 'archery-champs'), K('wc', 'archery-champs'), W('Világkupa', 'archery-wc'), K('ec', 'archery-champs')] },
      { id: 'equestrian', name: 'Lovassport', sport: 'equestrian', org: 'FEI', lg: [K('og', 'fei-champs'), K('wc', 'fei-champs'), W('Világkupa-döntők', 'fei-wc'), K('ec', 'fei-champs')] },
      { id: 'horseracing', name: 'Lóverseny', sport: 'horseracing', org: 'TV-műsor', lg: [] },
      { id: 'snooker', name: 'Snooker', sport: 'snooker', org: 'WST', lg: [K('wc', 'wst'), P('Masters, ranglistaversenyek', 'wst')] },
      { id: 'shooting', name: 'Sportlövészet', sport: 'shooting', org: 'ISSF', lg: [K('og', 'issf-champs'), K('wc', 'issf-champs'), W('Világkupa, Grand Prix', 'issf-wc')] },
      { id: 'climbing', name: 'Sportmászás', sport: 'climbing', org: 'World Climbing', lg: [K('og', 'climbing-champs'), K('wc', 'climbing-champs'), W('Világkupa', 'climbing-wc'), K('ec', 'climbing-champs')] },
      { id: 'weightlifting', name: 'Súlyemelés', sport: 'weightlifting', org: 'IWF', lg: [K('og', 'iwf-champs'), K('wc', 'iwf-champs'), W('Olimpiai kvalifikáció', 'iwf-qual'), K('ec', 'iwf-champs'), K('eg', 'iwf-champs')] },
      {
        id: 'gymnastics', name: 'Torna', sport: 'gymnastics', org: 'FIG',
        lg: [K('og', 'fig-artistic', 'fig-rhythmic', 'fig-trampoline', 'fig-other'), K('wc', 'fig-artistic', 'fig-rhythmic', 'fig-trampoline', 'fig-other'), W('Szertorna-világkupa', 'fig-artistic'), W('Ritmikus gimnasztika-világkupa', 'fig-rhythmic'), W('Gumiasztal-világkupa', 'fig-trampoline'), W('Akrobatikus torna, aerobik, parkour', 'fig-other'), K('ec', 'fig-artistic', 'fig-rhythmic', 'fig-trampoline', 'fig-other')],
      },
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
export const BY_ID = new Map(ITEMS.map((i) => [i.id, i]));

export interface FollowState {
  /** null: még nem választott (első indulás). */
  items: string[] | null;
  /** Tételenként a kiválasztott versenyek címkéi; ha hiányzik, mind. */
  leagues: Record<string, string[]>;
  /** 12-13 Laachi: tételek, ahol az „Egyéb TV-közvetítések” ki van kapcsolva (alapból be, így a régi követés nem változik). */
  tvOff?: string[];
  /** 12-19 Laachi: kedvenc csapatok; meccseik mindig látszanak (a versenyszűrés felett). */
  teams?: FavTeam[];
  /** Tételek, ahol „Csak a kedvenc csapatom” be van kapcsolva (csak ha a sportágban van kedvenc). */
  favOnly?: string[];
}

/**
 * Az „Egyéb TV-közvetítések” sor: a sportág TV-műsorból jövő, egyik fenti versenyhez sem köthető közvetítései.
 * Csak ott van, ahol a versenylista látszik (legalább két verseny) és a tételhez tartozik TV-sorozat.
 */
export const TV_LABEL = 'Egyéb TV-közvetítések';
export function tvSeriesOf(it: FollowItem): string[] {
  if (it.lg.length < 2) return [];
  const mapped = new Set(it.lg.flatMap((l) => l.series));
  return SERIES.filter((s) => s.sport === it.sport && s.tvOnly && !mapped.has(s.id) && (!it.only || it.only.includes(s.id))).map((s) => s.id);
}
/** Rövid magyarázat a sor alatt: nagyjából mit kapcsol ki (a 12-13-i TV-műsor alapján). */
const TV_EXAMPLES: Record<string, string> = {
  soccer: 'pl. török kupa, portugál ligakupa, szaúdi szuperkupa, felkészülési meccsek',
  handball: 'pl. női német bajnokság, felkészülési tornák',
  hockey: 'pl. felkészülési tornák, külföldi bajnokságok',
  cycling: 'pl. kisebb országúti versenyek',
  combat: 'pl. ONE Championship-gálák',
  autosport: 'pl. hegyi versenyek, magyar bajnokságok',
  motorbike: 'pl. salakmotor, enduro, magyar bajnokságok',
};
export function tvNote(it: FollowItem): string {
  const ex = TV_EXAMPLES[it.id];
  return `Magyar TV-közvetítések, amelyek nem tartoznak a fenti versenyekhez${ex ? `, ${ex}` : ''}.`;
}

/**
 * Melyik versenysorhoz tartozik az esemény a tételen belül: előbb a nagy torna sora (champKind), aztán a sorozat
 * típus nélküli sora, végül a sorozat első sora. -1: a tétel egyik sorához sem (TV-sorozat → „Egyéb TV-közvetítések”).
 * A TV-műsorból jövő vb/Eb/olimpia-adás is a torna sorához kerül, ha a tételnek van ilyen sora.
 */
export function rowOf(it: FollowItem, e: Pick<SportEvent, 'series' | 'name'>): number {
  const k = champKind(e.name);
  const tv = TV_SERIES.has(e.series);
  if (k) {
    const i = it.lg.findIndex((l) => l.kind === k && (l.series.includes(e.series) || tv));
    if (i >= 0) return i;
  }
  const named = it.lg.findIndex((l) => !l.kind && l.re && l.series.includes(e.series) && l.re.test(e.name ?? ''));
  if (named >= 0) return named;
  const own = it.lg.findIndex((l) => !l.kind && !l.re && l.series.includes(e.series));
  if (own >= 0) return own;
  return it.lg.findIndex((l) => l.series.includes(e.series));
}

/** Az esemény látszik-e a követés alapján. */
export function makeVisible(f0: FollowState): (e: SportEvent) => boolean {
  const f = upgradeLabels(f0);
  type Rule = { it: FollowItem; only: Set<string> | null; tv: RegExp | null; on: Set<number> | null; tvOn: boolean };
  const allowed = new Map<SportId, Rule[]>();
  for (const id of f.items ?? []) {
    const it = BY_ID.get(id);
    if (!it) continue;
    const chosen = f.leagues[id];
    const tvOn = !f.tvOff?.includes(id);
    // 12-13 Laachi: a versenyek üresre is kapcsolhatók, és az „Egyéb TV-közvetítések” is kikapcsolható
    let on: Set<number> | null = null;
    if (it.lg.length > 1 && (chosen || !tvOn)) {
      on = new Set(it.lg.map((l, i) => (!chosen || chosen.includes(l.label) ? i : -1)).filter((i) => i >= 0));
      if (!on.size && !tvOn) continue;
    }
    const arr = allowed.get(it.sport) ?? [];
    arr.push({ it, only: it.only ? new Set(it.only) : null, tv: it.tv ?? null, on, tvOn });
    allowed.set(it.sport, arr);
  }
  const fav = favTeamMatcher(f.teams);
  const favSports = new Set((f.teams ?? []).map((t) => t.sport));
  const favOnly = new Set((f.favOnly ?? []).filter((id) => favSports.has(BY_ID.get(id)?.sport as SportId)));
  return (e) => {
    if (fav(e)) return true;
    const rules = allowed.get(e.sport);
    if (!rules) return false;
    return rules.some((r) => {
      if (r.only && !r.only.has(e.series)) return false;
      if (favOnly.has(r.it.id)) return false;
      if (r.tv && e.name && TV_SERIES.has(e.series) && !r.tv.test(e.name)) return false;
      if (!r.on) return true;
      const i = rowOf(r.it, e);
      if (i >= 0) return r.on.has(i);
      if (!TV_SERIES.has(e.series)) return false;
      // A címéből szakágra köthető TV-adás a szakág sorával jár (pl. ciklokrossz), a többi az „Egyéb TV-közvetítések” sorral.
      const disc = r.it.lg.map((l, j) => (l.tvRe?.test(e.name ?? '') ? j : -1)).filter((j) => j >= 0);
      if (disc.length) return disc.some((j) => r.on!.has(j));
      return r.tvOn;
    });
  };
}

/**
 * 12-14: a Követés versenysorai új nevet kaptak (pl. „Vb, Eb, olimpia” → Olimpia, Világbajnokság, Európa-bajnokság).
 * A régi címkék sorozatai alapján minden új sor bekapcsol, amely a régi választás valamelyik sorozatát fedi,
 * így egy korábban követett esemény sem tűnik el. Ismeretlen címke elhagyva. Kliens és worker is használja.
 */
const OLD_LABELS: Record<string, Record<string, string[]>> = {
  // 12-19: a WEC sor neve Le Mans-szal bővült
  autosport: { 'Hosszútávú-vb (WEC)': ['wec'] },
  // 12-19 Laachi: az Országúti sor szétvált (nagy körversenyek, monumentumok, többi, Tour de Hongrie); „=” előtag: sor neve, nem sorozat
  cycling: { 'Országúti': ['=Nagy körversenyek (Tour, Giro, Vuelta)', '=Monumentumok', '=Többi World Tour verseny', '=Tour de Hongrie'] },
  americanfootball: { 'Olimpia (flag football)': ['af-og'] },
  baseball: { 'Olimpia (baseball, softball)': ['baseball-og'] },
  fieldhockey: { 'Eb, Pánamerikai Játékok': ['fih-champs'] },
  handball: {
    'Vb, Eb, olimpia': ['hb-champs'], 'EHF (Eb, vb, BL)': ['ehf'], 'EHF Bajnokok Ligája, Európa-liga': ['ehf'],
    // 12-14 Laachi: a bajnokság és a kupa külön sorban; a régi közös sor mindkettőt bekapcsolja
    'Férfi NB I, Magyar Kupa': ['hun-hb-men'], 'Női NB I, Magyar Kupa': ['hun-hb-women'], 'Német bajnokság, DHB-Kupa': ['hbl'],
  },
  basketball: { 'Vb, Eb, olimpia': ['bb-champs'] },
  // 12-19 Laachi: a ligák külön sorban; a régi közös sor mindegyiket bekapcsolja
  cricket: { 'Válogatottak és ICC-világesemények': ['cricket-intl'], 'Ligák (IPL, Big Bash, The Hundred…)': ['cricket-league'] },
  soccer: { 'U21-es Eb': ['euro-u21'], 'Női Eb': ['euro-women'] },
  volleyball: { 'Vb, olimpia': ['fivb-champs'], 'Eb, Európa-liga': ['cev-nt'], 'Férfi Extraliga, Magyar Kupa': ['hun-vb-men'], 'CEV Kupa, Challenge Kupa': ['cev-cups'], 'Női Extraliga, Magyar Kupa': ['hun-vb-women'] },
  waterpolo: { 'World Aquatics (vb, világkupa)': ['wa-waterpolo'], Eb: ['ea-wp-champs'], 'Euro Kupa, Conference és Challenger Kupa': ['ea-wp-cups'] },
  tabletennis: { 'Vb és világkupa': ['tt-world'], 'Eb és Európa Játékok': ['tt-euro'] },
  squash: { 'Vb, World Tour Finals': ['psa-champs'], 'PSA World Tour': ['psa-tour'] },
  badminton: { 'Vb, Sudirman-kupa, World Tour Finals': ['bwf-champs'], 'BWF World Tour': ['bwf-tour'] },
  biathlon: { 'Világbajnokság': ['ibu-ch'] },
  bob: { 'Világkupa, vb, Eb': ['ibsf'] },
  speedskating: { 'Rövidpálya': ['isu-st'], 'Hosszúpálya': ['isu-ss'] },
  ski: { 'Alpesi sí': ['fis-al'], 'Sífutás': ['fis-cc'], 'Síugrás': ['fis-jp'], 'Északi összetett': ['fis-nk'], 'Freestyle sí': ['fis-fs'], 'Snowboard': ['fis-sb'] },
  rowing: { 'Vb, Eb, világkupa': ['rowing-intl'] },
  canoe: { 'Vb és világkupa': ['canoe-world'], 'Eb és Európa Játékok': ['canoe-euro'] },
  swimming: {
    'Vizes vb': ['wa-championships'], 'Medencés úszás': ['wa-swimming'], 'Nyílt vízi úszás': ['wa-openwater'], 'Műugrás': ['wa-diving'], 'Szinkronúszás': ['wa-artistic'],
    'Úszó-Eb': ['ea-swimming'], 'Műugró-Eb': ['ea-diving'], 'Szinkronúszó-Eb': ['ea-artistic'], 'Nyílt vízi Eb, Európa-kupa': ['ea-openwater'],
  },
  sailing: { Olimpia: ['sailing-og'] },
  athletics: { 'Világ- és Európa-bajnokság, olimpia': ['athletics-champs'] },
  triathlon: { 'Vb, Eb, olimpia': ['tri-champs'] },
  combat: { 'Ökölvívás: olimpia': ['boxing-champs'] },
  taekwondo: { 'Vb, Eb': ['tkd-champs'] },
  archery: { 'Vb, Eb, olimpia': ['archery-champs'] },
  equestrian: { 'Vb, Eb': ['fei-champs'] },
  shooting: { Vb: ['issf-champs'] },
  climbing: { 'Vb, Eb, olimpia': ['climbing-champs'] },
  weightlifting: { 'Vb, Eb, Európa Játékok': ['iwf-champs'] },
  gymnastics: { Szertorna: ['fig-artistic'], 'Ritmikus gimnasztika': ['fig-rhythmic'], Gumiasztal: ['fig-trampoline'] },
};
export function upgradeLabels(f: FollowState): FollowState {
  let leagues: Record<string, string[]> | null = null;
  for (const [id, chosen] of Object.entries(f.leagues)) {
    const it = BY_ID.get(id);
    if (!it) continue;
    const labels = new Set(it.lg.map((l) => l.label));
    if (chosen.every((l) => labels.has(l))) continue;
    const old = OLD_LABELS[id] ?? {};
    // a régi (megszűnt) sorok sorozatai és a megmaradt sorokéi; „=” előtag: új sor neve. A nagy torna sora (Olimpia, Vb)
    // sok szakágat fog, ezért egy megmaradt szakági sor sorozata nem kapcsolja be (pl. Pálya → Olimpia).
    const refs = chosen.filter((l) => old[l]).flatMap((l) => old[l]!);
    const oldSeries = new Set(refs.filter((r) => !r.startsWith('=')));
    const kept = chosen.filter((l) => labels.has(l) && !old[l]);
    const keptSeries = new Set(kept.flatMap((l) => it.lg.find((x) => x.label === l && !x.kind)?.series ?? []));
    const keep = new Set([...kept, ...refs.filter((r) => r.startsWith('=')).map((r) => r.slice(1))]);
    (leagues ??= { ...f.leagues })[id] = it.lg
      .filter((l) => keep.has(l.label) || l.series.some((s) => oldSeries.has(s) || (!l.kind && keptSeries.has(s))))
      .map((l) => l.label);
  }
  return leagues ? { ...f, leagues } : f;
}

const TV_SERIES = new Set(SERIES.filter((s) => s.tvOnly).map((s) => s.id));

/** Kívülről (push, naptár) érkező követés megtisztítása: csak ismert tételek, korlátozott méret. */
export function cleanFollow(f: unknown): FollowState {
  const v = (f ?? {}) as Partial<FollowState>;
  const items = Array.isArray(v.items) ? v.items.filter((x): x is string => typeof x === 'string' && BY_ID.has(x)) : [];
  const leagues: Record<string, string[]> = {};
  for (const [k, l] of Object.entries(v.leagues ?? {})) if (BY_ID.has(k) && Array.isArray(l)) leagues[k] = l.filter((x): x is string => typeof x === 'string').slice(0, 40);
  const tvOff = Array.isArray(v.tvOff) ? v.tvOff.filter((x): x is string => typeof x === 'string' && BY_ID.has(x)) : [];
  const teams = cleanTeams(v.teams);
  const favOnly = Array.isArray(v.favOnly) ? v.favOnly.filter((x): x is string => typeof x === 'string' && BY_ID.has(x)) : [];
  return { items, leagues, ...(tvOff.length ? { tvOff } : {}), ...(teams.length ? { teams } : {}), ...(favOnly.length ? { favOnly } : {}) };
}

/** A csillagozott események azonosítói; az ismeretlen vagy hibás érték kiesik. */
export function cleanFavs(v: unknown): string[] {
  return Array.isArray(v) ? [...new Set(v.filter((x): x is string => typeof x === 'string' && x.length > 0 && x.length <= 200))].slice(0, 500) : [];
}
