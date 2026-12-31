import { SERIES, SERIES_STREAM, sportById } from '../../shared/catalog';
import type { SportEvent, SportId } from '../../shared/types';
import { TZ } from '../../shared/time';
import { countryFromHu, flagUrl, placeInfo } from './flags';

/** Kártyaszín sportáganként (12-14): mind a 45 más, a legközelebbi pár is látható különbség (OKLab ≥ 7), fehér szöveg ≥ 4,5:1. Motorsport grafit; piros árnyalat nincs, az az élő jelzésé. tests/card-art.test.ts őrzi. */
export const FILL: Record<SportId, string> = {
  motorsport: '#3F3F46', tennis: '#5D7102', athletics: '#9F4305', swimming: '#4D70C3', waterpolo: '#2A3BD9',
  winter: '#086D50', biathlon: '#730234', figureskating: '#B52E71', speedskating: '#0D6275', soccer: '#016D02',
  handball: '#A56301', basketball: '#7F3401', volleyball: '#2926A6', hockey: '#495B96', americanfootball: '#501C26', rugby: '#003C00',
  baseball: '#604D3C', golf: '#025401', cycling: '#7D7648', combat: '#2A2B2E', darts: '#8C1886', snooker: '#025447', pentathlon: '#02496B', fencing: '#6B7296', gymnastics: '#772DBA', climbing: '#7B5AB8', surfing: '#03759F', canoe: '#0C5CC0', tabletennis: '#2069EF', rowing: '#014999', archery: '#505804', shooting: '#656563', weightlifting: '#3E287A', triathlon: '#003256', equestrian: '#7C5A16', sailing: '#05237C', badminton: '#0C8700', squash: '#702863', taekwondo: '#A246A9', padel: '#427F7D', cricket: '#3B4316', fieldhockey: '#0B8658', horseracing: '#5B2F02', othersport: '#4C4373',
  multisport: '#4E42B0',
};

const SHORT: Record<string, string> = {
  'fis-al': 'Alpesi sí Vk', 'fis-cc': 'Sífutás Vk', 'fis-jp': 'Síugrás Vk', 'fis-nk': 'Északi összetett Vk', 'fis-fs': 'Freestyle sí Vk', 'fis-sb': 'Snowboard Vk',
  f1: 'Formula–1', 'ibu-wc': 'Biatlon Vk', 'ibu-ch': 'Biatlon-vb', 'isu-fs': 'Műkorcsolya', 'isu-st': 'Rövidpálya',
  'isu-ss': 'Gyorskorcsolya', 'wa-waterpolo': 'Vízilabda', 'wa-swimming': 'Úszás', 'wa-openwater': 'Nyílt vízi úszás', 'wa-diving': 'Műugrás', 'wa-artistic': 'Szinkronúszás', 'wa-championships': 'Vizes vb', ijf: 'IJF', uipm: 'UIPM', fie: 'FIE', 'uci-road': 'Országúti', 'uci-cx': 'Ciklokrossz', 'uci-track': 'Pálya', 'uci-mtb': 'Hegyi', 'uci-bmx': 'BMX', 'uci-gravel': 'Gravel', indycar: 'IndyCar', nascar: 'NASCAR', 'six-nations': 'Hat Nemzet', 'rugby-wc': 'Rögbi-vb', 'rugby-prem': 'Premiership', top14: 'Top 14', urc: 'URC', 'rugby-cc': 'Bajnokok Kupája', 'rugby-chc': 'Challenge Kupa',
  'athletics-champs': 'Atlétikai vb/Eb', 'athletics-road': 'Országúti futás', 'athletics-other': 'Atlétika', ehf: 'EHF',
  'winter-tv': 'Szánkó, bob, szkeleton',
  friendly: 'Barátságos meccs', wwc: 'Női foci-vb', 'leagues-cup': 'Leagues Cup', 'aut-bl': 'Osztrák Bundesliga', brasileirao: 'Brasileirão', 'liga-mx': 'Liga MX',
  ncaab: 'NCAA-torna', ncaaf: 'NCAA rájátszás', 'tennis-teams': 'Tenisz csapatverseny', 'iihf-u20': 'U20-as hoki-vb', 'iihf-women': 'Női hoki-vb', 'hockey-nt': 'Válogatott hokitornák',
};

/** A sorozat rövid neve a kártyákon. TV-műsorból jövő sorozatnál a sportág neve (forrás nem kerül a felületre). */
export function seriesLabel(e: Pick<SportEvent, 'series' | 'sport'>): string {
  const short = SHORT[e.series];
  if (short) return short;
  const s = SERIES.find((x) => x.id === e.series);
  if (!s || s.tvOnly) return sportById(e.sport).name;
  // A zárójeles kiegészítés („(vb, Eb)”) a Követés listának szól, fejlécbe nem való.
  return s.name.replace(/\s*\([^)]*\)\s*$/, '');
}

/** Hivatalos szervezői logó sorozatonként (public/logos/org). Ahol nincs hivatalos, friss logó, ott nincs logó. */
const o = (f: string, dark = f) => ({ light: `/logos/org/${f}`, dark: `/logos/org/${dark}` });
const FIS = o('fis.svg', 'fis-dark.svg');
const IBU = o('ibu.svg', 'ibu-dark.svg');
export const ORG_LOGO: Record<string, { light: string; dark: string }> = {
  'fis-al': FIS, 'fis-cc': FIS, 'fis-jp': FIS, 'fis-nk': FIS, 'fis-fs': FIS, 'fis-sb': FIS,
  'ibu-wc': IBU, 'ibu-ch': IBU,
  ehf: o('ehf.svg', 'ehf-dark.svg'),
  epl: o('premierleague.svg', 'premierleague-dark.svg'), laliga: o('laliga.svg'), bundesliga: o('bundesliga.svg', 'bundesliga-dark.svg'),
  nba: o('nba.svg'), nhl: o('nhl.png', 'nhl-dark.png'), nfl: o('nfl.svg'), mlb: o('mlb.svg'), pga: o('pgatour.png'), ufc: o('ufc.svg'),
  // 23:22 Laachi: minden várható szervező logója — a szövetség saját oldaláról vagy az ESPN liga-képtárából (a.espncdn.com).
  f1: o('f1.svg'), indycar: o('indycar.png'), wec: o('wec.png', 'wec-dark.png'),
  ucl: o('ucl.svg', 'ucl-dark.svg'), uel: o('uel.svg', 'uel-dark.svg'), uecl: o('uecl.svg', 'uecl-dark.svg'), unl: o('unl.png', 'unl-dark.png'),
  'six-nations': o('six.png', 'six-dark.png'), 'hun-nb1': o('mlsz.svg'), 'hun-nb2': o('mlsz.svg'), 'hun-soccer-women': o('mlsz.svg'), 'hun-futsal-men': o('mlsz.svg'), 'hun-futsal-women': o('mlsz.svg'),
  ...Object.fromEntries(['isu-fs', 'isu-st', 'isu-ss'].map((k) => [k, o('isu.png', 'isu-dark.png')])),
  ...Object.fromEntries(['wa-swimming', 'wa-openwater', 'wa-diving', 'wa-artistic', 'wa-championships', 'wa-waterpolo'].map((k) => [k, o('worldaquatics.svg', 'worldaquatics-dark.svg')])),
  ...Object.fromEntries(['uci-road', 'uci-cx', 'uci-track', 'uci-mtb', 'uci-bmx', 'uci-gravel'].map((k) => [k, o('uci.png')])),
  ...Object.fromEntries(['fig-artistic', 'fig-rhythmic', 'fig-trampoline', 'fig-other'].map((k) => [k, o('fig.png')])),
  ...Object.fromEntries(['climbing-wc', 'climbing-champs'].map((k) => [k, o('worldclimbing.png')])),
  fie: o('fie.svg', 'fie-dark.svg'), uipm: o('uipm.png', 'uipm-dark.png'), uww: o('uww.png'), ibsf: o('ibsf.png', 'ibsf-dark.png'), 'ibsf-ec': o('ibsf.png', 'ibsf-dark.png'),
  // 23:45 Laachi „Oké”: World Athletics (media.aws.iaaf.org), Superbike (static.dorna.com), Formula E (images.ctfassets.net; a széles feliratból csak az „E” jel fér el).
  ...Object.fromEntries(['athletics-champs', 'athletics-road', 'athletics-other'].map((k) => [k, o('worldathletics.svg', 'worldathletics-dark.svg')])),
  worldsbk: o('worldsbk.png', 'worldsbk-dark.png'), curling: o('worldcurling.svg'), uwcl: o('uwcl.svg', 'uwcl-dark.svg'), formulae: o('formulae.png', 'formulae-dark.png'),
  ijf: o('ijf.png'), pdc: o('pdc.svg', 'pdc-dark.svg'), wst: o('wst.png', 'wst-dark.png'), motogp: o('motogp.png', 'motogp-dark.png'), wta: o('wta.png', 'wta-dark.png'), atp: o('atp.png', 'atp-dark.png'), 'atp-challenger': o('atp-challenger.png', 'atp-challenger.png'), euroleague: o('euroleague.svg', 'euroleague-dark.svg'), 'diamond-league': o('diamond.png', 'diamond-dark.png'),
  'tri-champs': o('tri.png', 'tri-dark.png'), 'tri-wtcs': o('tri.png', 'tri-dark.png'), 'tri-wc': o('tri.png', 'tri-dark.png'), 'fei-champs': o('fei.svg', 'fei-dark.svg'), 'fei-wc': o('fei.svg', 'fei-dark.svg'), 'sailgp': o('sailgp.png'), 'bwf-champs': o('bwf.svg'), 'bwf-tour': o('bwf.svg'), 'psa-champs': o('psa.png', 'psa-dark.png'), 'psa-tour': o('psa.png', 'psa-dark.png'), 'tkd-champs': o('wt.svg', 'wt-dark.svg'), 'tkd-gp': o('wt.svg', 'wt-dark.svg'),
  'fil': o('fil.png', 'fil-dark.png'), 'issf-champs': o('issf.svg', 'issf-dark.svg'), 'issf-wc': o('issf.svg', 'issf-dark.svg'), 'iwf-champs': o('iwf.svg'), 'iwf-qual': o('iwf.svg'), 'nascar': o('nascar.svg'), 'rugby-wc': o('rugbywc.svg', 'rugbywc-dark.svg'), // 09:45: a kajakkenusport.hu saját, átlátszó jele (kék / fehér változat), fehér szegély nélkül.
  'canoe-ob': o('mkksz.png', 'mkksz-dark.png'),
  'ligue1': o('ligue1.svg', 'ligue1-dark.svg'), 'seriea': o('seriea.svg'), 'rugby-prem': o('prem.png', 'prem-dark.png'), 'top14': o('top14.png'), 'urc': o('urc.png'), 'rugby-cc': o('epcrcc.png', 'epcrcc-dark.png'), 'rugby-chc': o('epcrchc.png', 'epcrchc-dark.png'), 'cev-cl': o('cev.svg', 'cev-dark.svg'), 'cev-cups': o('cev.svg', 'cev-dark.svg'), 'cev-nt': o('cev.svg', 'cev-dark.svg'), 'cev-beach': o('cev.svg', 'cev-dark.svg'), 'canoe-world': o('icf.png', 'icf-dark.png'), 'canoe-euro': o('icf.png', 'icf-dark.png'), 'tt-world': o('ittf.svg', 'ittf-dark.svg'), 'rowing-intl': o('worldrowing.svg', 'worldrowing-dark.svg'), 'archery-champs': o('worldarchery.svg', 'worldarchery-dark.svg'), 'archery-wc': o('worldarchery.svg', 'worldarchery-dark.svg'), 'wsl-ct': o('wsl.png', 'wsl-dark.png'), 'futsal-cl': o('ufcl.png', 'ufcl-dark.png'),
  // 09:42 Laachi: csak tiszta logó, SVG előnyben (Wikimedia eredeti vektorfájl, a sötét változat színcserével, nem képszerkesztéssel).
  f2: o('f2.svg'), f3: o('f3.svg'), wrc: o('wrc.svg', 'wrc-dark.svg'), 'cricket-intl': o('icc.svg', 'icc-dark.svg'),
  'hun-hb-men': o('mksz.svg', 'mksz-dark.svg'), 'hun-hb-women': o('mksz.svg', 'mksz-dark.svg'),
  // 12-16 Laachi: liga- és kupalogók az ESPN ligaképtárából (a.espncdn.com/i/leaguelogos/soccer/500[-dark]), kivágva, 192 px magas PNG.
  'laliga2': o('laliga2.png', 'laliga2-dark.png'), 'bundesliga2': o('bundesliga2.svg', 'bundesliga2-dark.svg'), 'dfb-pokal': o('dfb-pokal.png', 'dfb-pokal-dark.png'), 'liga-portugal': o('liga-portugal.png', 'liga-portugal-dark.png'), 'super-lig': o('super-lig.png', 'super-lig-dark.png'), 'saudi-pro': o('saudi-pro.png', 'saudi-pro-dark.png'), 'championship': o('championship.png', 'championship-dark.png'), 'scottish-prem': o('scottish-prem.png', 'scottish-prem-dark.png'), 'copa-del-rey': o('copa-del-rey.png', 'copa-del-rey-dark.png'), 'coppa-italia': o('coppa-italia.png'), 'efl-cup': o('efl-cup.png', 'efl-cup-dark.png'), 'fa-cup': o('fa-cup.png', 'fa-cup-dark.png'), 'coupe-de-france': o('coupe-de-france.png', 'coupe-de-france-dark.png'), 'supercopa': o('supercopa.png'),
  // 12-16 Laachi: szervezői logók a Wikimedia eredeti SVG-iből (FIH, EHL, NOB, Európa Játékok, FIVB, szuperkupák, U21 Eb), az European Aquatics a saját oldaláról, az Erste Liga PNG.
  ...Object.fromEntries(['fih-pro-league', 'fih-champs'].map((k) => [k, o('fih.svg', 'fih-dark.svg')])), 'fih-club': o('ehl.svg'),
  ...Object.fromEntries(['og-summer', 'og-winter', 'soccer-og', 'af-og', 'baseball-og', 'golf-og', 'tennis-og', 'sailing-og'].map((k) => [k, o('olympics.svg', 'olympics-dark.svg')])),
  ...Object.fromEntries(['ea-swimming', 'ea-diving', 'ea-artistic', 'ea-openwater', 'ea-wp-cl', 'ea-wp-cups', 'ea-wp-champs', 'ea-wp-youth'].map((k) => [k, o('ea.svg', 'ea-dark.svg')])),
  'european-games': o('eurogames.svg', 'eurogames-dark.svg'), 'fivb-champs': o('fivb.svg', 'fivb-dark.svg'), 'hun-hockey': o('ersteliga.png'),
  'dfl-supercup': o('dfl-supercup.svg', 'dfl-supercup-dark.svg'), 'community-shield': o('community-shield.svg', 'community-shield-dark.svg'), 'supercoppa': o('supercoppa.svg', 'supercoppa-dark.svg'), 'euro-u21': o('euro-u21.svg', 'euro-u21-dark.svg'),
};
/** A logófájlok képaránya (szélesség/magasság, levágott szélekkel) — a méret így betöltés előtt is ismert, nincs ugrás. */
export const ORG_RATIO: Record<string, number> = {'atp-challenger.png': 4.37, 'bundesliga2.svg': 1.0, 'bundesliga2-dark.svg': 1.0, 'fih.svg': 2.03, 'fih-dark.svg': 2.03, 'ehl.svg': 0.86, 'olympics.svg': 2.12, 'olympics-dark.svg': 2.12, 'ea.svg': 2.78, 'ea-dark.svg': 2.78, 'eurogames.svg': 0.92, 'eurogames-dark.svg': 0.92, 'fivb.svg': 2.09, 'fivb-dark.svg': 2.09, 'ersteliga.png': 0.97, 'dfl-supercup.svg': 0.79, 'dfl-supercup-dark.svg': 0.79, 'community-shield.svg': 2.11, 'community-shield-dark.svg': 2.11, 'supercoppa.svg': 0.66, 'supercoppa-dark.svg': 0.66, 'euro-u21.svg': 0.76, 'euro-u21-dark.svg': 0.76, 'laliga2.png': 3.01, 'laliga2-dark.png': 3.01, 'dfb-pokal.png': 0.82, 'dfb-pokal-dark.png': 0.82, 'liga-portugal.png': 0.67, 'liga-portugal-dark.png': 0.67, 'super-lig.png': 1.03, 'super-lig-dark.png': 1.0, 'saudi-pro.png': 1.12, 'saudi-pro-dark.png': 1.12, 'championship.png': 0.84, 'championship-dark.png': 0.84, 'scottish-prem.png': 1.51, 'scottish-prem-dark.png': 1.51, 'copa-del-rey.png': 0.93, 'copa-del-rey-dark.png': 0.93, 'coppa-italia.png': 0.76, 'efl-cup.png': 0.7, 'efl-cup-dark.png': 0.7, 'fa-cup.png': 0.59, 'fa-cup-dark.png': 0.59, 'coupe-de-france.png': 0.9, 'coupe-de-france-dark.png': 0.9, 'supercopa.png': 0.87, 'ehf-dark.svg': 1.51, 'ehf.svg': 1.0, 'f1.svg': 3.94, 'f3.svg': 2.97, 'wrc.svg': 4.84, 'wrc-dark.svg': 4.84, 'icc.svg': 2.61, 'icc-dark.svg': 2.61, 'mksz.svg': 0.98, 'mksz-dark.svg': 0.98, 'fig.png': 1.01, 'fis-dark.svg': 0.9, 'fis.svg': 0.91, 'ibsf.png': 1.82, 'ibsf-dark.png': 1.82, 'ibu-dark.svg': 1.17, 'ibu.svg': 1.0, 'indycar.png': 1.39, 'isu-dark.png': 2.66, 'isu.png': 2.66, 'nhl-dark.png': 0.88, 'nhl.png': 0.88, 'pgatour.png': 0.73, 'six-dark.png': 0.59, 'six.png': 0.59, 'uci.png': 2.73, 'uipm-dark.png': 3.27, 'uipm.png': 3.27, 'unl-dark.png': 0.64, 'unl.png': 0.64, 'uww.png': 1.0, 'wec-dark.png': 4.33, 'wec.png': 4.33, 'worldclimbing.png': 0.98, 'worldsbk.png': 3.79, 'worldsbk-dark.png': 3.79, 'formulae.png': 2.06, 'formulae-dark.png': 2.05, 'ijf.png': 1.0, 'wst.png': 1.05, 'wst-dark.png': 1.05, 'motogp.png': 2.22, 'motogp-dark.png': 2.22, 'wta.png': 2.82, 'wta-dark.png': 2.82, 'atp.png': 3.4, 'atp-dark.png': 3.4, 'diamond.png': 2.96, 'diamond-dark.png': 2.96, 'tri.png': 3.0, 'tri-dark.png': 3.0, 'sailgp.png': 5.32, 'sailgp-dark.png': 5.32, 'psa.png': 3.1, 'psa-dark.png': 3.1, 'fil.png': 1.0, 'fil-dark.png': 1.0, 'mkksz.png': 0.82, 'mkksz-dark.png': 0.82, 'prem.png': 2.84, 'prem-dark.png': 2.84, 'top14.png': 0.66, 'top14-dark.png': 0.66, 'urc.png': 0.96, 'urc-dark.png': 0.96, 'epcrcc.png': 0.84, 'epcrcc-dark.png': 0.84, 'epcrchc.png': 0.81, 'epcrchc-dark.png': 0.81, 'icf.png': 3.8, 'icf-dark.png': 3.8, 'wsl.png': 3.22, 'wsl-dark.png': 3.22, 'ufcl.png': 0.95, 'ufcl-dark.png': 0.95, 'bundesliga.svg': 1.0, 'bundesliga-dark.svg': 1.0, 'bwf.svg': 1.23, 'cev.svg': 0.87, 'cev-dark.svg': 0.87, 'euroleague.svg': 1.0, 'euroleague-dark.svg': 1.0, 'f2.svg': 2.93, 'fei.svg': 3.27, 'fei-dark.svg': 3.27, 'fie.svg': 1.01, 'fie-dark.svg': 1.01, 'issf.svg': 0.81, 'issf-dark.svg': 0.81, 'ittf.svg': 1.08, 'ittf-dark.svg': 1.08, 'iwf.svg': 0.56, 'laliga.svg': 1.08, 'ligue1.svg': 0.57, 'ligue1-dark.svg': 0.57, 'mlb.svg': 1.82, 'mlsz.svg': 1.0, 'nascar.svg': 2.03, 'nba.svg': 0.46, 'nfl.svg': 0.74, 'pdc.svg': 1.59, 'pdc-dark.svg': 1.59, 'premierleague.svg': 0.81, 'premierleague-dark.svg': 0.81, 'rugbywc.svg': 2.81, 'rugbywc-dark.svg': 2.81, 'seriea.svg': 0.6, 'ucl.svg': 1.05, 'ucl-dark.svg': 1.05, 'uecl.svg': 1.01, 'uecl-dark.svg': 1.01, 'uel.svg': 0.7, 'uel-dark.svg': 0.7, 'ufc.svg': 2.81, 'uwcl.svg': 0.97, 'uwcl-dark.svg': 0.97, 'worldaquatics.svg': 1.14, 'worldaquatics-dark.svg': 1.14, 'worldarchery.svg': 3.02, 'worldarchery-dark.svg': 3.02, 'worldathletics.svg': 4.34, 'worldathletics-dark.svg': 4.34, 'worldcurling.svg': 2.42, 'worldrowing.svg': 1.72, 'worldrowing-dark.svg': 1.72, 'wt.svg': 2.22, 'wt-dark.svg': 2.22};
export const orgRatio = (src: string): number => {
  const f = src.split('/').pop() ?? '';
  return ORG_RATIO[f] ?? ORG_RATIO[f.replace('-white.', '.')] ?? 1;
};
/**
 * 10:41 Laachi: színes kártyán a színes logók nem látszanak; a régi, fehér változatok voltak jók.
 * Ezeknek a logóknak külön fehér változata van (`-white`); a többinél a sötét témás változat marad, mert az már fehér vagy jól látszik.
 */
const WHITE = new Set(['ufc.svg', 'f1.svg', 'euroleague.svg', 'pdc.svg', 'sailgp.png', 'wt.svg', 'worldathletics.svg', 'fig.png', 'f2.svg', 'f3.svg', 'icc.svg', 'prem.png', 'urc.png', 'icf.png', 'worldrowing.svg', 'mksz.svg', 'laliga.svg', 'bwf.svg', 'worldcurling.svg', 'worldaquatics.svg', 'worldarchery.svg', 'fih.svg', 'olympics.svg', 'fivb.svg', 'supercoppa.svg']);
export function cardLogo(l: { light: string; dark: string }): string {
  const f = l.light.split('/').pop() ?? '';
  return WHITE.has(f) ? l.light.replace(/\.(svg|png)$/, '-white.$1') : l.dark;
}

/** TV-műsorból jött eseménynél csak akkor van szervező, ha a cím egyértelművé teszi (PDC a címben; a tévés snooker WST-verseny, kivéve a szenior túrát). */
export function orgSeries(series: string, name = ''): string {
  if (series === 'darts-tv') return /\bPDC\b/.test(name) ? 'pdc' : series;
  if (series === 'snooker-tv') return /senior/i.test(name) ? series : 'wst';
  return series;
}

export function orgLogo(series: string, name = ''): { light: string; dark: string } | null {
  if (series === 'atp-wta') return ORG_LOGO.atp ?? null;
  return ORG_LOGO[orgSeries(series, name)] ?? null;
}

export const TV_LOGO: Record<string, string> = {
  'M4 Sport': 'm4-sport', 'M4 Sport+': 'm4-sport-plus', Sport1: 'sport1', Sport2: 'sport2', 'Eurosport 1': 'eurosport-1',
  'Eurosport 2': 'eurosport-2', Arena4: 'arena4', Match4: 'match4', 'Spíler1 TV': 'spiler-1', 'Spíler2 TV': 'spiler-2',
};
export const TV_SQUARE = new Set(['m4-sport', 'm4-sport-plus']);
/**
 * Négyzetbe illő csatornajel. Ahol a hivatalos logó eleve négyzetes, azt használjuk; ahol széles,
 * a hivatalos logó elemeiből (első betű vagy jel + szám) raktuk össze, Laachi kérésére (2026-12-12).
 * Az RTL-csatornák hivatalos logója marad (nincs külön jelük).
 */
const SQ: Record<string, { light: string; dark: string }> = {};
const sq = (ch: string, light: string, dark = light) => (SQ[ch] = { light: `/logos/tv-sq/${light}`, dark: `/logos/tv-sq/${dark}` });
// 22:10 Laachi: rövid jel minden csatornának — az M4 Sport hivatalos logójának köre, az M4 Sport+-nál a hivatalos piros „+” jellel.
sq('M4 Sport', 'm4-sport-light.png', 'm4-sport-dark.png');
sq('M4 Sport+', 'm4-sport-plus-light.png', 'm4-sport-plus-dark.png');
sq('Eurosport 1', 'eurosport-1-light.svg', 'eurosport-1-dark.svg');
sq('Eurosport 2', 'eurosport-2-light.svg', 'eurosport-2-dark.svg');
sq('Spíler1 TV', 'spiler-1-light.svg', 'spiler-1-dark.svg');
sq('Spíler2 TV', 'spiler-2-light.svg', 'spiler-2-dark.svg');
// 12-14: a Spíler X1…X8 (TV2 Play) csatornák egy közös jelet kapnak.
for (let n = 1; n <= 8; n++) sq(`Spíler X${n}`, 'spiler-x-light.svg', 'spiler-x-dark.svg');
sq('Sport1', 'sport1-light.svg', 'sport1-dark.svg');
sq('Sport2', 'sport2-light.svg', 'sport2-dark.svg');
// 12-14 Laachi: a 2026. szeptember 5-i Network4-arculatváltás új logói (hu.wikipedia: Arena4 2026.svg, Match4 2026.svg); jel = a logó „4”-ese.
sq('Arena4', 'arena4.svg');
sq('Match4', 'match4.svg');
sq('M2 / Petőfi TV', 'm2-light.png', 'm2-dark.png');
sq('Duna', 'duna-light.svg', 'duna-dark.svg');
sq('Duna World', 'dunaworld-light.svg', 'dunaworld-dark.svg');
sq('M5', 'm5-light.svg', 'm5-dark.svg');
// Világos háttéren a logó fehér felirata a hivatalos sötét változat szerint sötét.
sq('RTL Kettő', 'rtl-ketto-light.png', 'rtl-ketto-dark.png');
sq('RTL Három', 'rtl-harom-light.png', 'rtl-harom-dark.png');
sq('9.Tv', '9tv-light.png', '9tv-dark.png');
for (const [ch, f] of [['M1', 'm1.png'], ['TV2', 'tv2.png'], ['RTL', 'rtl.png']] as const) sq(ch, f);
// 12-19 Laachi: a Max4 és a TV4 is a 2026-os Network4-arculat jelét kapja (mint az Arena4/Match4): „4” + a felirat kezdőbetűje (Commons: Max4 2026.svg, TV4 2026.svg).
sq('Max4', 'max4.svg');
sq('TV4', 'tv4.svg');

export const TV_SQ = SQ;

// 12-19 Laachi: minden csatornalogó 1:2 arányú változata (public/logos/tv-2x1, scripts/tv-2x1.mjs) a listasor időpontja fölé.
const TV_2X1: Record<string, string> = {"M4 Sport": "m4-sport", "M4 Sport+": "m4-sport", "Eurosport 1": "eurosport-1", "Eurosport 2": "eurosport-2", "Spíler1 TV": "spiler1-tv", "Spíler2 TV": "spiler2-tv", "Spíler X1": "spiler-x1", "Spíler X2": "spiler-x2", "Spíler X3": "spiler-x3", "Spíler X4": "spiler-x4", "Spíler X5": "spiler-x5", "Spíler X6": "spiler-x6", "Spíler X7": "spiler-x7", "Spíler X8": "spiler-x8", "Sport1": "sport1", "Sport2": "sport2", "Arena4": "arena4", "Match4": "match4", "M2 / Petőfi TV": "m2-petofi-tv", "Duna": "duna", "Duna World": "duna-world", "M5": "m5", "RTL Kettő": "rtl-ketto", "RTL Három": "rtl-harom", "9.Tv": "9-tv", "M1": "m1", "TV2": "tv2", "Max4": "max4", "TV4": "tv4", "RTL": "rtl"};
export function tv2x1(channel: string, onDark: boolean): string | null {
  const s = TV_2X1[channel];
  return s ? `/logos/tv-2x1/${s}-${onDark ? 'dark' : 'light'}.png` : null;
}
export function tvSquare(channel: string, onDark: boolean): string | null {
  const s = SQ[channel];
  if (s) return onDark ? s.dark : s.light;
  const k = TV_LOGO[channel];
  if (!k) return null;
  if (TV_SQUARE.has(k)) return `/logos/tv/tv-${k}-${onDark ? 'dark' : 'light'}.png`;
  return null;
}

// 12-14 Laachi: a streamsor elején a szolgáltató jele (Network4: Laachi küldte; TV2 Play: a tv2play.hu saját jele; m4sport.hu: az M4 Sport jele).
const M4_LOGO = { light: '/logos/tv-sq/m4-sport-light.png', dark: '/logos/tv-sq/m4-sport-dark.png' };
const N4_LOGO = { light: '/logos/stream/network4-light.svg', dark: '/logos/stream/network4-dark.svg' };
const TV2PLAY_LOGO = { light: '/logos/stream/tv2play.svg', dark: '/logos/stream/tv2play.svg' };
// 12-15 Laachi: az Eurosport 1 és 2 élőben az HBO Maxon is megy (Sport kiegészítővel, help.hbomax.com/hu „Sport az HBO Maxon”).
const HBOMAX_LOGO = { light: '/logos/stream/hbomax-light.svg', dark: '/logos/stream/hbomax-dark.svg' };
export const STREAM: Record<string, StreamOpt> = {
  'M4 Sport': { name: 'm4sport.hu', note: 'ingyenes', url: 'https://m4sport.hu/', logo: M4_LOGO },
  'M4 Sport+': { name: 'm4sport.hu', note: 'ingyenes', url: 'https://m4sport.hu/', logo: M4_LOGO },
  Arena4: { name: 'Network4', note: 'előfizetéssel', url: null, logo: N4_LOGO },
  Match4: { name: 'Network4', note: 'előfizetéssel', url: null, logo: N4_LOGO },
  // 12-14 Laachi: a Spíler csatornák élőben nézhetők a TV2 Play Prémiumon (2022-03 óta).
  'Spíler1 TV': { name: 'TV2 Play Prémium', note: 'előfizetéssel', url: null, logo: TV2PLAY_LOGO },
  'Spíler2 TV': { name: 'TV2 Play Prémium', note: 'előfizetéssel', url: null, logo: TV2PLAY_LOGO },
  'Eurosport 1': { name: 'HBO Max', note: 'Sport kiegészítővel', url: null, logo: HBOMAX_LOGO },
  'Eurosport 2': { name: 'HBO Max', note: 'Sport kiegészítővel', url: null, logo: HBOMAX_LOGO },
};

/**
 * 12-14 Laachi: a Spíler X nem TV-csatorna, csak a TV2 Play Prémiumon, előfizetéssel nézhető; a részletlapon ezért
 * „Online” adásként jelenik meg, a szolgáltató nevével.
 */
export const STREAM_ONLY: Record<string, string> = Object.fromEntries(
  [1, 2, 3, 4, 5, 6, 7, 8].map((n) => [`Spíler X${n}`, 'TV2 Play Prémium, előfizetéssel']),
);

export type { StreamOpt } from '../../shared/catalog';
import type { StreamOpt } from '../../shared/catalog';

/** Az esemény streamlehetőségei: a csatornák streamje és a sorozat jogdíj szerinti streamje, ismétlés nélkül. */
export function streamsFor(series: string, channels: string[]): StreamOpt[] {
  const all = [...channels.flatMap((c) => (STREAM[c] ? [STREAM[c]!] : [])), ...(SERIES_STREAM[series] ? [SERIES_STREAM[series]!] : [])];
  return [...new Map(all.map((s) => [s.name, s])).values()];
}

/** Játéksorban, egymás után játszott meccsek: a kezdés az előző meccs hosszától függ. */
const QUEUED = new Set<SportId>(['darts', 'snooker', 'tennis']);
const LATE_MS = 4 * 3600_000;

export type LiveState = 'upcoming' | 'live' | 'finished' | 'postponed' | 'cancelled';

const DEFAULT_MIN: Partial<Record<SportId, number>> = { biathlon: 75, soccer: 115, handball: 100, basketball: 120, americanfootball: 210, rugby: 100, baseball: 190, hockey: 160, golf: 600, darts: 60, snooker: 180 };

/** A meccs várható vége: a forrás vége, különben a sportág szokásos hossza. */
export function expectedEnd(e: SportEvent): number {
  return e.end ? Date.parse(e.end) : Date.parse(e.start) + (DEFAULT_MIN[e.sport] ?? 120) * 60000;
}

const isMatch = (e: SportEvent) => e.participants.length === 2;

const DAY_MS = 86400_000;
const SESSION_MIN = 480;

/**
 * 12-19 Laachi képe: a többnapos krikett-tesztmeccs (5 nap) a kezdéstől a zárónapig végig „Élő” volt, este 21:40-kor is,
 * és a Ma még listában a 3 nappal korábbi kezdés idejével állt. A játék naponta ugyanabban az órában kezdődik
 * (kb. 6 óra játék + ebéd, tea), így a meccs napi szakaszokra bomlik; élő csak a napi szakasz alatt.
 * Visszaadja a szakaszok [kezdés, vég] idejét (ms), vagy null-t, ha az esemény nem ilyen.
 */
export function dailySessions(e: SportEvent): [number, number][] | null {
  if (e.sport !== 'cricket' || e.allDay || !e.end) return null;
  const s = Date.parse(e.start);
  const end = Date.parse(e.end);
  if (end - s < DAY_MS) return null;
  const out: [number, number][] = [];
  for (let t = s; t < end; t += DAY_MS) out.push([t, t + SESSION_MIN * 60000]);
  return out;
}

/** A többnapos meccs aznapi (budapesti naptári nap) szakasza, ha van. */
export function sessionOn(e: SportEvent, day: string): [number, number] | null {
  return dailySessions(e)?.find(([a]) => new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(new Date(a)) === day) ?? null;
}

/** A visszaszámlálás célja: többnapos meccsnél a következő játéknap kezdése, különben a kezdés. */
export function nextStart(e: SportEvent, now: number): string {
  const n = dailySessions(e)?.find(([a]) => a > now);
  return n ? new Date(n[0]).toISOString() : e.start;
}

/** Állapot a mostani idő szerint. Az elhalasztott és elmaradt állapotot a forrás adja. */
export function liveState(e: SportEvent, now: number, today: string): LiveState {
  if (e.status === 'postponed' || e.status === 'cancelled') return e.status;
  // 12-18: az élő forrás (ESPN) állapota erősebb az időből becsültnél.
  if (e.live?.state === 'in') return 'live';
  if (e.live?.state === 'post') return 'finished';
  const ses = dailySessions(e);
  if (ses) {
    if (e.status === 'finished' || now > ses[ses.length - 1]![1]) return 'finished';
    // Két játéknap között (pl. este) a meccs a következő napi kezdésre vár.
    return ses.some(([a, b]) => now >= a && now <= b) ? 'live' : 'upcoming';
  }
  if (e.allDay) {
    if (today < e.startDate) return 'upcoming';
    if (today > e.endDate) return 'finished';
    // 12-13: időpont nélküli, egynapos MECCS (pl. női Eb-selejtező, ahol a UEFA még csak a napot adja) nem „Élő” egész nap,
    // mert nem tudjuk, mikor játsszák; a többnapos versenyek (és az egyéni sportok napjai) maradnak élők.
    return isMatch(e) && e.startDate === e.endDate ? 'upcoming' : 'live';
  }
  if (e.status === 'finished') return 'finished';
  const s = Date.parse(e.start);
  // 12-31: a játéksoros sportoknál a kiírt idő becslés; ha a forrás szerint a csúszó meccs még nem kezdődött el, ne legyen „Lezajlott”.
  if (e.live?.state === 'pre' && QUEUED.has(e.sport) && now <= s + LATE_MS) return 'upcoming';
  const end = expectedEnd(e);
  return now < s ? 'upcoming' : now <= end ? 'live' : 'finished';
}

/**
 * 12-31 Laachi: ami éjfél után is tart, az ne tűnjön el a napváltáskor. A naphoz tartozik, ami aznap kezdődik, a mai naphoz
 * pedig az is, ami korábban kezdődött, de még zajlik (vagy csúszik, és a forrás szerint még el sem kezdődött).
 */
export function onDay(e: SportEvent, day: string, now: number, today: string): boolean {
  if (e.allDay) return e.startDate <= day && (day <= e.endDate || (day === today && e.live?.state === 'in'));
  if (e.startDate === day) return true;
  if (day !== today || e.startDate > day || dailySessions(e)) return false;
  const st = liveState(e, now, today);
  return st === 'live' || st === 'upcoming';
}

export function until(iso: string, now: number): string {
  const m = Math.round((Date.parse(iso) - now) / 60000);
  if (m < 1) return 'most';
  if (m < 60) return `${m} perc múlva`;
  const h = Math.floor(m / 60);
  // 00:02: 3 óra fölött a perc nem segít (a nagy idő ott van), és 320 px-en kiszorította a fejlécet.
  if (h < 3) return `${h} óra ${m % 60 ? `${m % 60} perc ` : ''}múlva`;
  if (h < 24) return `${h} óra múlva`;
  return `${Math.round(h / 24)} nap múlva`;
}

/**
 * 13-12 09:26 Laachi: a visszaszámláló tömör, hogy a sportág ikonja a jobb szélen maradhasson.
 * „most”, „15p múlva”, „1ó 20p múlva”, „5ó múlva”, „2 nap múlva”. A teljes szöveg az until()-ból felolvasónak.
 */
export function untilShort(iso: string, now: number): string {
  // 09:33 Laachi: a „múlva” maradjon, hogy egyértelmű legyen: ennyi idő múlva kezdődik.
  const m = Math.round((Date.parse(iso) - now) / 60000);
  if (m < 1) return 'most';
  if (m < 60) return `${m}p múlva`;
  const h = Math.floor(m / 60);
  if (h < 3) return `${h}ó${m % 60 ? ` ${m % 60}p` : ''} múlva`;
  if (h < 24) return `${h}ó múlva`;
  return `${Math.round(h / 24)} nap múlva`;
}

/** A kártyán a név: a sorozat már a fejlécben áll, ezért az előtagot levágjuk. */
export function shortName(e: SportEvent): string {
  return e.name.replace(/^Biatlon: Világkupa /, '').replace(/^Műkorcsolya és Jégtánc /, '');
}

export function place(e: SportEvent): string {
  return placeInfo(e.venue, e.country).parts[0] ?? '';
}

export const hourOf = (iso: string) => Number(new Intl.DateTimeFormat('hu-HU', { timeZone: TZ, hour: '2-digit', hourCycle: 'h23' }).format(new Date(iso)));

/** Az ESPN saját sötét háttérre szánt változata (…/500-dark/…), hogy sötét kártyán is látsszon. */
export const darkLogo = (u: string) => (/teamlogos\/(?!countries)/.test(u) ? u.replace('/500/', '/500-dark/') : u);

type Side = SportEvent['participants'][number];
/**
 * 22:30 Laachi: ha két fél áll szemben (csapat, válogatott, UFC, TV-meccs), csapat-elrendezés: a nevek egymás alatt,
 * jellel, ha mindkettőnek van (logó vagy zászló), különben kép nélkül. 12-13 audit: a logó nélküli klubmeccs
 * (MKSZ, MLSZ NB II, hazai kosár) is ide tartozik, nem egysoros „A – B” cím.
 */
export function matchSides(e: Pick<SportEvent, 'participants'>, sides: string[] | null | undefined): { sides: Side[]; pics: boolean } | null {
  const hasPic = (p: Side) => Boolean(p.logo || flagUrl(p.country ?? null));
  let ps: Side[] | null = null;
  if (e.participants.length === 2 && e.participants.every(hasPic)) ps = e.participants;
  else if (sides && sides.length === 2) ps = sides.map((name) => ({ name, country: countryFromHu(name) ?? undefined }));
  else if (e.participants.length === 2 && e.participants.every((p) => p.name.trim())) ps = e.participants;
  return ps ? { sides: ps, pics: ps.every(hasPic) } : null;
}

/** Egy eseményhez tartozó szervezői logók: az ATP + WTA közös tornánál kettő (12-13 Laachi). */
export function orgLogos(series: string, name = ''): { light: string; dark: string }[] {
  if (series === 'atp-wta') return [ORG_LOGO.atp, ORG_LOGO.wta].filter((l): l is { light: string; dark: string } => Boolean(l));
  const l = orgLogo(series, name);
  return l ? [l] : [];
}

/** Az adás épp zajló meccse (live), különben a következő; null, ha az adás meccsei mind lezajlottak. */
export function currentPair(list: SportEvent[] | undefined, now: number, today: string): { m: SportEvent; live: boolean } | null {
  if (!list?.length) return null;
  const left = list.filter((m) => liveState(m, now, today) !== 'finished');
  // Az élő forrás a biztos: a túlnyúló meccs után kiírt következő attól még nem kezdődött el, hogy eljött az ideje.
  const on = left.filter((m) => m.live?.state === 'in').pop();
  if (on) return { m: on, live: true };
  // a zajlónál újabb kezdés már a következő meccs: az előző befejeződött (a forrás eredményt nem ad azonnal)
  const i = left.findIndex((m, k) => liveState(m, now, today) === 'live' && !(left[k + 1] && Date.parse(left[k + 1]!.start) <= now));
  if (i >= 0) return { m: left[i]!, live: true };
  const next = left.find((m) => liveState(m, now, today) === 'upcoming');
  return next ? { m: next, live: false } : null;
}

/**
 * 12-14 21:54 Laachi: a közvetítés kártyája úgy nézzen ki, mint egy meccskártya. Ha az adásnak van épp zajló (vagy következő)
 * meccse, a kártya azt mutatja (két fél zászlóval, a meccs ideje); a sorozat, a csatorna és a lap az adásé marad.
 */
export function shownAs(e: SportEvent, app: { matches: Map<string, SportEvent[]>; now: Date; today: string }): SportEvent {
  const c = currentPair(app.matches.get(e.id), app.now.getTime(), app.today);
  return c ? { ...e, name: c.m.name, participants: c.m.participants, start: c.m.start, live: c.m.live } : e;
}
