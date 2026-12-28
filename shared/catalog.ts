import type { Broadcast, SourceId, SportId } from './types';
import { LS_LEAGUES } from './lsLeagues';

/**
 * Sportágak és versenysorozatok törzsadata. Új sportág vagy sorozat = új sor itt
 * és (ha kell) új adapter. A színek mindkét témában legalább 3:1 kontrasztúak a kártya hátteréhez.
 */
export interface SportDef {
  id: SportId;
  name: string;
  /** Rövid név a chipekhez. */
  short: string;
  color: { light: string; dark: string };
  order: number;
}

export interface SeriesDef {
  id: string;
  sport: SportId;
  name: string;
  /** Kiemelt sorozat: minden eseménye kiemelt (pl. Grand Slam). */
  featured: boolean;
  sources: SourceId[];
  /** Ha a forrás csak a TV-műsor, ezt a felületen jelezzük. */
  tvOnly?: boolean;
}

export const SPORTS: SportDef[] = [
  { id: 'motorsport', name: 'Motorsport', short: 'Motor', color: { light: '#c8102e', dark: '#ff5a6e' }, order: 1 },
  { id: 'tennis', name: 'Tenisz', short: 'Tenisz', color: { light: '#3d7a00', dark: '#9be15d' }, order: 2 },
  { id: 'athletics', name: 'Atlétika', short: 'Atlétika', color: { light: '#b45309', dark: '#fbbf24' }, order: 3 },
  { id: 'swimming', name: 'Úszás', short: 'Úszás', color: { light: '#0369a1', dark: '#38bdf8' }, order: 4 },
  { id: 'waterpolo', name: 'Vízilabda', short: 'Vízilabda', color: { light: '#1d4ed8', dark: '#818cf8' }, order: 5 },
  { id: 'winter', name: 'Téli sportok', short: 'Téli', color: { light: '#0f766e', dark: '#5eead4' }, order: 6 },
  { id: 'biathlon', name: 'Biatlon', short: 'Biatlon', color: { light: '#6d28d9', dark: '#c4b5fd' }, order: 7 },
  { id: 'figureskating', name: 'Műkorcsolya', short: 'Műkorcsolya', color: { light: '#be185d', dark: '#f9a8d4' }, order: 8 },
  { id: 'speedskating', name: 'Gyorskorcsolya és rövidpálya', short: 'Rövidpálya', color: { light: '#0e7490', dark: '#67e8f9' }, order: 9 },
  { id: 'soccer', name: 'Labdarúgás', short: 'Foci', color: { light: '#15803d', dark: '#4ade80' }, order: 10 },
  { id: 'handball', name: 'Kézilabda', short: 'Kézi', color: { light: '#b45309', dark: '#fcd34d' }, order: 11 },
  { id: 'basketball', name: 'Kosárlabda', short: 'Kosár', color: { light: '#9a3412', dark: '#fdba74' }, order: 12 },
  { id: 'volleyball', name: 'Röplabda', short: 'Röpi', color: { light: '#1e40af', dark: '#93c5fd' }, order: 13 },
  { id: 'hockey', name: 'Jégkorong', short: 'Hoki', color: { light: '#334155', dark: '#cbd5e1' }, order: 14 },
  { id: 'americanfootball', name: 'Amerikai foci', short: 'NFL', color: { light: '#7c2d12', dark: '#fca5a5' }, order: 15 },
  { id: 'rugby', name: 'Rögbi', short: 'Rögbi', color: { light: '#3f6212', dark: '#bef264' }, order: 15.5 },
  { id: 'baseball', name: 'Baseball', short: 'Baseball', color: { light: '#57534e', dark: '#d6d3d1' }, order: 16 },
  { id: 'golf', name: 'Golf', short: 'Golf', color: { light: '#166534', dark: '#86efac' }, order: 17 },
  { id: 'cycling', name: 'Kerékpár', short: 'Bringa', color: { light: '#a16207', dark: '#fde047' }, order: 18 },
  { id: 'combat', name: 'Küzdősport', short: 'Küzdő', color: { light: '#27272a', dark: '#d4d4d8' }, order: 19 },
  { id: 'darts', name: 'Darts', short: 'Darts', color: { light: '#9f1239', dark: '#fda4af' }, order: 20 },
  { id: 'snooker', name: 'Snooker', short: 'Snooker', color: { light: '#065f46', dark: '#6ee7b7' }, order: 21 },
  { id: 'fencing', name: 'Vívás', short: 'Vívás', color: { light: '#475569', dark: '#cbd5e1' }, order: 23 },
  { id: 'gymnastics', name: 'Torna', short: 'Torna', color: { light: '#7e22ce', dark: '#d8b4fe' }, order: 24 },
  { id: 'climbing', name: 'Sportmászás', short: 'Mászás', color: { light: '#9a3412', dark: '#fdba74' }, order: 25 },
  { id: 'surfing', name: 'Szörf', short: 'Szörf', color: { light: '#0e7490', dark: '#67e8f9' }, order: 26 },
  { id: 'canoe', name: 'Kajak-kenu', short: 'Kajak-kenu', color: { light: '#1d4ed8', dark: '#93c5fd' }, order: 27 },
  { id: 'tabletennis', name: 'Asztalitenisz', short: 'Asztalitenisz', color: { light: '#b91c1c', dark: '#fca5a5' }, order: 28 },
  { id: 'rowing', name: 'Evezés', short: 'Evezés', color: { light: '#0f766e', dark: '#5eead4' }, order: 29 },
  { id: 'archery', name: 'Íjászat', short: 'Íjászat', color: { light: '#a16207', dark: '#fde047' }, order: 30 },
  { id: 'shooting', name: 'Sportlövészet', short: 'Lövészet', color: { light: '#57534e', dark: '#d6d3d1' }, order: 31 },
  { id: 'weightlifting', name: 'Súlyemelés', short: 'Súlyemelés', color: { light: '#7c2d12', dark: '#fdba74' }, order: 32 },
  { id: 'triathlon', name: 'Triatlon', short: 'Triatlon', color: { light: '#0369a1', dark: '#7dd3fc' }, order: 33 },
  { id: 'equestrian', name: 'Lovassport', short: 'Lovas', color: { light: '#78350f', dark: '#fcd34d' }, order: 34 },
  { id: 'sailing', name: 'Vitorlázás', short: 'Vitorla', color: { light: '#1e40af', dark: '#93c5fd' }, order: 35 },
  { id: 'badminton', name: 'Tollaslabda', short: 'Tollas', color: { light: '#4d7c0f', dark: '#bef264' }, order: 36 },
  { id: 'squash', name: 'Squash', short: 'Squash', color: { light: '#9d174d', dark: '#f9a8d4' }, order: 37 },
  { id: 'taekwondo', name: 'Taekwondo', short: 'Taekwondo', color: { light: '#b91c1c', dark: '#fca5a5' }, order: 38 },
  { id: 'padel', name: 'Padel', short: 'Padel', color: { light: '#0f766e', dark: '#5eead4' }, order: 39 },
  { id: 'cricket', name: 'Krikett', short: 'Krikett', color: { light: '#3f6212', dark: '#d9f99d' }, order: 40 },
  { id: 'fieldhockey', name: 'Gyephoki', short: 'Gyephoki', color: { light: '#166534', dark: '#86efac' }, order: 41 },
  { id: 'horseracing', name: 'Lóverseny', short: 'Lóverseny', color: { light: '#713f12', dark: '#fde68a' }, order: 42 },
  { id: 'othersport', name: 'Egyéb sportok', short: 'Egyéb', color: { light: '#475569', dark: '#cbd5e1' }, order: 99 },
  // 12-13: olimpia és Európa Játékok mint egész (a sportágankénti olimpiai torna a sportágnál van).
  { id: 'multisport', name: 'Olimpia, Európa Játékok', short: 'Olimpia', color: { light: '#1d4ed8', dark: '#93c5fd' }, order: 0 },
  { id: 'pentathlon', name: 'Öttusa', short: 'Öttusa', color: { light: '#155e75', dark: '#67e8f9' }, order: 22 },
];

export const SERIES: SeriesDef[] = [
  { id: 'f1', sport: 'motorsport', name: 'Formula–1', featured: true, sources: ['espn-f1', 'jolpica'] },
  { id: 'motogp', sport: 'motorsport', name: 'MotoGP', featured: false, sources: ['motogp'] },
  { id: 'f2', sport: 'motorsport', name: 'Formula 2', featured: false, sources: ['f2f3'] },
  { id: 'f3', sport: 'motorsport', name: 'Formula 3', featured: false, sources: ['f2f3'] },
  { id: 'wrc', sport: 'motorsport', name: 'Rali-világbajnokság (WRC)', featured: true, sources: ['wrc'] },
  { id: 'worldsbk', sport: 'motorsport', name: 'Superbike-világbajnokság', featured: false, sources: ['worldsbk'] },
  { id: 'formulae', sport: 'motorsport', name: 'Formula E', featured: false, sources: ['formulae'] },
  { id: 'wec', sport: 'motorsport', name: 'Hosszútávú-világbajnokság (WEC)', featured: false, sources: ['fiawec'] },
  { id: 'indycar', sport: 'motorsport', name: 'IndyCar', featured: false, sources: ['espn'] },
  { id: 'nascar', sport: 'motorsport', name: 'NASCAR Cup Series', featured: false, sources: ['espn'] },
  // 12-19 Laachi: túraautó, GT, kamion, Dakar és terepralli (shared/adapters/touring.ts, rallyraid.ts, kézi 2027-es táblák).
  { id: 'dtm', sport: 'motorsport', name: 'DTM', featured: false, sources: ['touring'] },
  { id: 'tcr-world', sport: 'motorsport', name: 'FIA TCR World Tour', featured: false, sources: ['touring'] },
  { id: 'tcr-europe', sport: 'motorsport', name: 'TCR Europe', featured: false, sources: ['touring'] },
  { id: 'btcc', sport: 'motorsport', name: 'Brit túraautó-bajnokság (BTCC)', featured: false, sources: ['touring'] },
  { id: 'gtwc', sport: 'motorsport', name: 'GT World Challenge Europe', featured: false, sources: ['touring'] },
  { id: 'imsa', sport: 'motorsport', name: 'IMSA SportsCar Championship', featured: false, sources: ['touring'] },
  { id: 'n24', sport: 'motorsport', name: 'Nürburgringi 24 órás', featured: false, sources: ['touring'] },
  { id: 'etrc', sport: 'motorsport', name: 'Kamion-Európa-bajnokság (ETRC)', featured: false, sources: ['touring'] },
  { id: 'dakar', sport: 'motorsport', name: 'Dakar-rali', featured: true, sources: ['rallyraid'] },
  { id: 'mxgp', sport: 'motorsport', name: 'Motokrossz-világbajnokság (MXGP)', featured: false, sources: ['mx'] },
  { id: 'supercross', sport: 'motorsport', name: 'AMA Supercross', featured: false, sources: ['mx'] },
  { id: 'w2rc', sport: 'motorsport', name: 'Terepralli-világbajnokság (W2RC)', featured: false, sources: ['rallyraid'] },
  { id: 'grand-slam', sport: 'tennis', name: 'Grand Slam', featured: true, sources: ['espn-atp', 'espn-wta'] },
  { id: 'atp', sport: 'tennis', name: 'ATP', featured: false, sources: ['espn-atp'] },
  { id: 'wta', sport: 'tennis', name: 'WTA', featured: false, sources: ['espn-wta'] },
  // 12-19 Laachi „Mind jöhet”: további foci-, hoki- és kosárligák a livescore.com-ról (shared/adapters/livescoreLeagues.ts).
  // Egy sorozatot több lekérő is adhat (jégkorong BL: alapszakasz + kieséses szakasz), a katalógusban egyszer áll.
  ...LS_LEAGUES.filter((l, i) => LS_LEAGUES.findIndex((x) => x.series === l.series) === i).map((l) => ({ id: l.series, sport: l.sport, name: l.name, featured: false, sources: ['livescore' as SourceId] })),
  // 12-19 Laachi: az ATP Challenger tornák (az ESPN nem adja) a livescore.com-ról.
  { id: 'atp-challenger', sport: 'tennis', name: 'ATP Challenger', featured: false, sources: ['livescore'] },
  { id: 'tennis-teams', sport: 'tennis', name: 'Tenisz csapatversenyek (United Cup, Davis Kupa, BJK Kupa)', featured: true, sources: ['livescore'] },
  { id: 'athletics-champs', sport: 'athletics', name: 'Világ- és Európa-bajnokság, olimpia', featured: true, sources: ['worldathletics'] },
  { id: 'diamond-league', sport: 'athletics', name: 'Gyémánt Liga', featured: false, sources: ['worldathletics'] },
  { id: 'athletics-road', sport: 'athletics', name: 'Nagy maratonok, országúti futás', featured: false, sources: ['worldathletics'] },
  { id: 'athletics-other', sport: 'athletics', name: 'Egyéb kiemelt atlétikai versenyek', featured: false, sources: ['worldathletics'] },
  { id: 'athletics-tv', sport: 'athletics', name: 'Atlétika (TV-műsorból)', featured: false, sources: ['porthu'], tvOnly: true },
  { id: 'wa-swimming', sport: 'swimming', name: 'Úszóversenyek (World Aquatics)', featured: false, sources: ['worldaquatics'] },
  { id: 'wa-openwater', sport: 'swimming', name: 'Nyílt vízi úszás (World Aquatics)', featured: false, sources: ['worldaquatics'] },
  { id: 'wa-diving', sport: 'swimming', name: 'Műugrás és szupertoronyugrás (World Aquatics)', featured: false, sources: ['worldaquatics'] },
  { id: 'wa-artistic', sport: 'swimming', name: 'Szinkronúszás (World Aquatics)', featured: false, sources: ['worldaquatics'] },
  { id: 'wa-championships', sport: 'swimming', name: 'Vizes világbajnokság', featured: true, sources: ['worldaquatics'] },
  { id: 'ea-swimming', sport: 'swimming', name: 'Úszó-Eb', featured: true, sources: ['europeanaquatics'] },
  { id: 'ea-diving', sport: 'swimming', name: 'Műugró-Eb', featured: true, sources: ['europeanaquatics'] },
  { id: 'ea-artistic', sport: 'swimming', name: 'Szinkronúszó-Eb', featured: true, sources: ['europeanaquatics'] },
  { id: 'ea-openwater', sport: 'swimming', name: 'Nyílt vízi Eb, Európa-kupa', featured: true, sources: ['europeanaquatics'] },
  { id: 'hun-wp-men', sport: 'waterpolo', name: 'Férfi vízilabda OB I', featured: true, sources: ['mvlsz'] },
  { id: 'hun-wp-women', sport: 'waterpolo', name: 'Női vízilabda OB I', featured: true, sources: ['mvlsz'] },
  { id: 'hun-wp-cup-men', sport: 'waterpolo', name: 'Férfi vízilabda Magyar Kupa', featured: false, sources: ['mvlsz'] },
  { id: 'hun-wp-cup-women', sport: 'waterpolo', name: 'Női vízilabda Magyar Kupa', featured: false, sources: ['mvlsz'] },
  { id: 'wa-waterpolo', sport: 'waterpolo', name: 'Vízilabda (World Aquatics)', featured: false, sources: ['worldaquatics'] },
  // 12-13: European Aquatics (volt LEN) — klubtornák meccsenként és a saját Eb-k.
  { id: 'ea-wp-cl', sport: 'waterpolo', name: 'Vízilabda BL', featured: true, sources: ['europeanaquatics'] },
  { id: 'ea-wp-cups', sport: 'waterpolo', name: 'Vízilabda európai kupák', featured: false, sources: ['europeanaquatics'] },
  { id: 'ea-wp-champs', sport: 'waterpolo', name: 'Vízilabda-Eb', featured: true, sources: ['europeanaquatics'] },
  { id: 'ea-wp-youth', sport: 'waterpolo', name: 'Korosztályos vízilabda-Eb', featured: false, sources: ['europeanaquatics'] },
  { id: 'waterpolo-tv', sport: 'waterpolo', name: 'Vízilabda (TV-műsorból)', featured: false, sources: ['porthu'], tvOnly: true },
  { id: 'fis-al', sport: 'winter', name: 'Alpesi sí Világkupa', featured: false, sources: ['fis'] },
  { id: 'fis-cc', sport: 'winter', name: 'Sífutás Világkupa', featured: false, sources: ['fis'] },
  { id: 'fis-jp', sport: 'winter', name: 'Síugrás Világkupa', featured: false, sources: ['fis'] },
  { id: 'fis-nk', sport: 'winter', name: 'Északi összetett Világkupa', featured: false, sources: ['fis'] },
  { id: 'fis-fs', sport: 'winter', name: 'Freestyle sí Világkupa', featured: false, sources: ['fis'] },
  { id: 'fis-sb', sport: 'winter', name: 'Snowboard Világkupa', featured: false, sources: ['fis'] },
  { id: 'ibu-wc', sport: 'biathlon', name: 'Biatlon Világkupa', featured: false, sources: ['ibu'] },
  { id: 'ibu-ch', sport: 'biathlon', name: 'Biatlon-világbajnokság', featured: true, sources: ['ibu'] },
  { id: 'biathlon-tv', sport: 'biathlon', name: 'Biatlon (TV-műsorból)', featured: false, sources: ['porthu'], tvOnly: true },
  { id: 'isu-fs', sport: 'figureskating', name: 'Műkorcsolya (ISU)', featured: false, sources: ['isu'] },
  { id: 'figureskating-tv', sport: 'figureskating', name: 'Műkorcsolya (TV-műsorból)', featured: false, sources: ['porthu'], tvOnly: true },
  { id: 'isu-st', sport: 'speedskating', name: 'Rövidpályás gyorskorcsolya (ISU)', featured: false, sources: ['isu'] },
  { id: 'isu-ss', sport: 'speedskating', name: 'Gyorskorcsolya (ISU)', featured: false, sources: ['isu'] },
  { id: 'speedskating-tv', sport: 'speedskating', name: 'Gyorskorcsolya (TV-műsorból)', featured: false, sources: ['porthu'], tvOnly: true },
  { id: 'hun-nb1', sport: 'soccer', name: 'NB I', featured: true, sources: ['mlsz'] },
  // 12-13: további hazai bajnokságok az MLSZ adatbankból (Laachi: „sokan a magyart is követik”).
  { id: 'hun-nb2', sport: 'soccer', name: 'NB II', featured: false, sources: ['mlsz'] },
  { id: 'hun-cup', sport: 'soccer', name: 'MOL Magyar Kupa', featured: true, sources: ['mlsz'] },
  { id: 'hun-soccer-women', sport: 'soccer', name: 'Női NB I', featured: false, sources: ['mlsz'] },
  { id: 'hun-futsal-men', sport: 'soccer', name: 'Férfi futsal NB I', featured: false, sources: ['mlsz'] },
  { id: 'hun-futsal-women', sport: 'soccer', name: 'Női futsal NB I', featured: false, sources: ['mlsz'] },
  { id: 'ucl', sport: 'soccer', name: 'Bajnokok Ligája', featured: true, sources: ['espn'] },
  { id: 'uel', sport: 'soccer', name: 'Európa-liga', featured: false, sources: ['espn'] },
  { id: 'uecl', sport: 'soccer', name: 'Konferencialiga', featured: false, sources: ['espn'] },
  { id: 'unl', sport: 'soccer', name: 'Nemzetek Ligája', featured: true, sources: ['espn'] },
  { id: 'wc', sport: 'soccer', name: 'Világbajnokság', featured: true, sources: ['espn'] },
  // 12-13 Laachi: válogatott Eb-k selejtezőkkel (UEFA match API, 3 / 13 / 18). A tétel üres időszakban is követhető.
  { id: 'euro', sport: 'soccer', name: 'Európa-bajnokság (selejtezőkkel)', featured: true, sources: ['uefa'] },
  { id: 'euro-u21', sport: 'soccer', name: 'U21-es Európa-bajnokság (selejtezőkkel)', featured: false, sources: ['uefa'] },
  { id: 'euro-women', sport: 'soccer', name: 'Női Európa-bajnokság (selejtezőkkel)', featured: false, sources: ['uefa'] },
  { id: 'epl', sport: 'soccer', name: 'Premier League', featured: false, sources: ['espn'] },
  { id: 'laliga', sport: 'soccer', name: 'La Liga', featured: false, sources: ['espn'] },
  { id: 'bundesliga', sport: 'soccer', name: 'Bundesliga', featured: false, sources: ['espn'] },
  { id: 'seriea', sport: 'soccer', name: 'Serie A', featured: false, sources: ['espn'] },
  { id: 'ligue1', sport: 'soccer', name: 'Ligue 1', featured: false, sources: ['espn'] },
  // 12-13 Laachi: a TV-ben látható további foci saját menetrenddel (ESPN, külön F csoport).
  { id: 'laliga2', sport: 'soccer', name: 'Spanyol másodosztály (LaLiga 2)', featured: false, sources: ['espn'] },
  { id: 'bundesliga2', sport: 'soccer', name: 'Bundesliga 2', featured: false, sources: ['espn'] },
  { id: 'dfb-pokal', sport: 'soccer', name: 'Német Kupa (DFB-Pokal)', featured: false, sources: ['espn'] },
  { id: 'championship', sport: 'soccer', name: 'Angol másodosztály (Championship)', featured: false, sources: ['espn'] },
  { id: 'fa-cup', sport: 'soccer', name: 'FA-kupa', featured: false, sources: ['espn'] },
  { id: 'efl-cup', sport: 'soccer', name: 'Angol Ligakupa', featured: false, sources: ['espn'] },
  { id: 'copa-del-rey', sport: 'soccer', name: 'Spanyol Kupa (Copa del Rey)', featured: false, sources: ['espn'] },
  { id: 'supercopa', sport: 'soccer', name: 'Spanyol Szuperkupa', featured: false, sources: ['espn'] },
  { id: 'coppa-italia', sport: 'soccer', name: 'Olasz Kupa (Coppa Italia)', featured: false, sources: ['espn'] },
  { id: 'supercoppa', sport: 'soccer', name: 'Olasz Szuperkupa', featured: false, sources: ['espn'] },
  { id: 'liga-portugal', sport: 'soccer', name: 'Portugál bajnokság (Liga Portugal)', featured: false, sources: ['espn'] },
  { id: 'taca-portugal', sport: 'soccer', name: 'Portugál Kupa', featured: false, sources: ['espn'] },
  { id: 'super-lig', sport: 'soccer', name: 'Török bajnokság (Süper Lig)', featured: false, sources: ['espn'] },
  { id: 'scottish-prem', sport: 'soccer', name: 'Skót bajnokság', featured: false, sources: ['espn'] },
  { id: 'saudi-pro', sport: 'soccer', name: 'Szaúdi bajnokság (Roshn Saudi League)', featured: false, sources: ['espn'] },
  { id: 'community-shield', sport: 'soccer', name: 'Angol Szuperkupa (Community Shield)', featured: false, sources: ['espn'] },
  { id: 'dfl-supercup', sport: 'soccer', name: 'Német Szuperkupa', featured: false, sources: ['espn'] },
  { id: 'coupe-de-france', sport: 'soccer', name: 'Francia Kupa (Coupe de France)', featured: false, sources: ['espn'] },
  { id: 'trophee-champions', sport: 'soccer', name: 'Francia Szuperkupa', featured: false, sources: ['espn'] },
  { id: 'scottish-cup', sport: 'soccer', name: 'Skót Kupa', featured: false, sources: ['espn'] },
  { id: 'scottish-league-cup', sport: 'soccer', name: 'Skót Ligakupa', featured: false, sources: ['espn'] },
  { id: 'kings-cup', sport: 'soccer', name: 'Szaúdi Király-kupa', featured: false, sources: ['espn'] },
  { id: 'friendly', sport: 'soccer', name: 'Válogatott barátságos meccsek', featured: false, sources: ['espn'] },
  { id: 'wwc', sport: 'soccer', name: 'Női labdarúgó-világbajnokság', featured: true, sources: ['espn'] },
  { id: 'asian-cup', sport: 'soccer', name: 'Ázsia-kupa', featured: false, sources: ['espn'] },
  { id: 'afcon', sport: 'soccer', name: 'Afrika-kupa', featured: false, sources: ['espn'] },
  { id: 'copa-america', sport: 'soccer', name: 'Copa América', featured: false, sources: ['espn'] },
  { id: 'gold-cup', sport: 'soccer', name: 'CONCACAF Gold Cup', featured: false, sources: ['espn'] },
  { id: 'concacaf-nl', sport: 'soccer', name: 'CONCACAF Nemzetek Ligája', featured: false, sources: ['espn'] },
  { id: 'concacaf-cc', sport: 'soccer', name: 'CONCACAF Bajnokok Kupája', featured: false, sources: ['espn'] },
  { id: 'leagues-cup', sport: 'soccer', name: 'Leagues Cup (MLS–Liga MX)', featured: false, sources: ['espn'] },
  { id: 'libertadores', sport: 'soccer', name: 'Copa Libertadores', featured: false, sources: ['espn'] },
  { id: 'aut-bl', sport: 'soccer', name: 'Osztrák bajnokság (Bundesliga)', featured: false, sources: ['espn'] },
  { id: 'brasileirao', sport: 'soccer', name: 'Brazil bajnokság (Série A)', featured: false, sources: ['espn'] },
  { id: 'liga-mx', sport: 'soccer', name: 'Mexikói bajnokság (Liga MX)', featured: false, sources: ['espn'] },
  { id: 'uwcl', sport: 'soccer', name: 'Női Bajnokok Ligája', featured: false, sources: ['uefa'] },
  { id: 'futsal-cl', sport: 'soccer', name: 'Futsal Bajnokok Ligája', featured: false, sources: ['uefa'] },
  { id: 'soccer-tv', sport: 'soccer', name: 'Labdarúgás (TV-műsorból)', featured: false, sources: ['porthu'], tvOnly: true },
  { id: 'ehf', sport: 'handball', name: 'EHF (Eb, vb, BL)', featured: true, sources: ['ehf'] },
  // 12-13 Laachi: német kézi (Bundesliga, DHB-Kupa): API-Sports ma–holnap + a TV-műsor adásai (porthu tvSeries).
  { id: 'hbl', sport: 'handball', name: 'Német bajnokság (Bundesliga), DHB-Kupa', featured: false, sources: ['apisports', 'porthu'] },
  { id: 'hun-hb-men', sport: 'handball', name: 'Férfi kézilabda K&H Liga (NB I), Magyar Kupa', featured: true, sources: ['mksz', 'apisports'] },
  { id: 'hun-hb-women', sport: 'handball', name: 'Női kézilabda K&H Liga (NB I), Magyar Kupa', featured: true, sources: ['mksz', 'apisports'] },
  { id: 'handball-tv', sport: 'handball', name: 'Kézilabda (TV-műsorból)', featured: false, sources: ['porthu'], tvOnly: true },
  { id: 'hun-bb-men', sport: 'basketball', name: 'Férfi kosárlabda NB I A', featured: true, sources: ['mkosz'] },
  { id: 'hun-bb-women', sport: 'basketball', name: 'Női kosárlabda NB I A', featured: true, sources: ['mkosz'] },
  { id: 'euroleague', sport: 'basketball', name: 'Euroliga', featured: false, sources: ['euroleague'] },
  { id: 'eurocup', sport: 'basketball', name: 'EuroCup', featured: false, sources: ['euroleague'] },
  { id: 'six-nations', sport: 'rugby', name: 'Hat Nemzet', featured: true, sources: ['espn'] },
  { id: 'rugby-wc', sport: 'rugby', name: 'Rögbi-világbajnokság', featured: true, sources: ['espn'] },
  { id: 'rugby-prem', sport: 'rugby', name: 'Premiership Rugby', featured: false, sources: ['espn'] },
  { id: 'top14', sport: 'rugby', name: 'Top 14', featured: false, sources: ['espn'] },
  { id: 'urc', sport: 'rugby', name: 'United Rugby Championship', featured: false, sources: ['espn'] },
  { id: 'rugby-cc', sport: 'rugby', name: 'Rögbi Bajnokok Kupája', featured: false, sources: ['espn'] },
  { id: 'rugby-chc', sport: 'rugby', name: 'Rögbi Challenge Kupa', featured: false, sources: ['espn'] },
  { id: 'rugby-champ', sport: 'rugby', name: 'Rugby Championship', featured: false, sources: ['espn'] },
  { id: 'super-rugby', sport: 'rugby', name: 'Super Rugby Pacific', featured: false, sources: ['espn'] },
  { id: 'rugby-tests', sport: 'rugby', name: 'Válogatott tesztmeccsek', featured: false, sources: ['espn'] },
  { id: 'nba', sport: 'basketball', name: 'NBA', featured: false, sources: ['espn'] },
  { id: 'wnba', sport: 'basketball', name: 'WNBA', featured: false, sources: ['espn'] },
  { id: 'ncaab', sport: 'basketball', name: 'Egyetemi kosárlabda: NCAA-torna (March Madness)', featured: false, sources: ['espn'] },
  { id: 'basketball-tv', sport: 'basketball', name: 'Kosárlabda (TV-műsorból)', featured: false, sources: ['porthu'], tvOnly: true },
  { id: 'cev-cl', sport: 'volleyball', name: 'Röplabda Bajnokok Ligája', featured: false, sources: ['cevclubs', 'cev', 'apisports'] },
  { id: 'hun-vb-men', sport: 'volleyball', name: 'Férfi röplabda Extraliga, Magyar Kupa', featured: false, sources: ['dataproject', 'apisports'] },
  { id: 'hun-vb-women', sport: 'volleyball', name: 'Női röplabda Extraliga, Magyar Kupa', featured: false, sources: ['dataproject', 'apisports'] },
  { id: 'cev-cups', sport: 'volleyball', name: 'CEV Kupa, Challenge Kupa', featured: false, sources: ['cevclubs', 'cev'] },
  { id: 'cev-nt', sport: 'volleyball', name: 'Röplabda Eb, Európa-liga', featured: true, sources: ['cev'] },
  { id: 'cev-beach', sport: 'volleyball', name: 'Strandröplabda (CEV)', featured: false, sources: ['cev'] },
  { id: 'volleyball-tv', sport: 'volleyball', name: 'Röplabda (TV-műsorból)', featured: false, sources: ['porthu'], tvOnly: true },
  { id: 'hun-hockey', sport: 'hockey', name: 'Erste Liga', featured: true, sources: ['mjsz'] },
  { id: 'hun-hockey-cup', sport: 'hockey', name: 'Jégkorong Magyar Kupa', featured: false, sources: ['mjsz'] },
  { id: 'spengler', sport: 'hockey', name: 'Spengler-kupa', featured: true, sources: ['spengler'] },
  { id: 'iihf-u20', sport: 'hockey', name: 'U20-as jégkorong-világbajnokság', featured: true, sources: ['iihf'] },
  { id: 'iihf-women', sport: 'hockey', name: 'Női jégkorong-világbajnokság', featured: true, sources: ['majors'] },
  { id: 'hockey-nt', sport: 'hockey', name: 'Válogatott hokitornák', featured: true, sources: ['livescore'] },
  { id: 'nhl', sport: 'hockey', name: 'NHL', featured: false, sources: ['espn'] },
  { id: 'hockey-tv', sport: 'hockey', name: 'Jégkorong (TV-műsorból)', featured: false, sources: ['porthu'], tvOnly: true },
  { id: 'nfl', sport: 'americanfootball', name: 'NFL', featured: false, sources: ['espn'] },
  { id: 'ncaaf', sport: 'americanfootball', name: 'Egyetemi amerikai foci: rájátszás (CFP)', featured: false, sources: ['espn'] },
  { id: 'americanfootball-tv', sport: 'americanfootball', name: 'Amerikai foci (TV-műsorból)', featured: false, sources: ['porthu'], tvOnly: true },
  { id: 'mlb', sport: 'baseball', name: 'MLB', featured: false, sources: ['espn'] },
  { id: 'pga', sport: 'golf', name: 'PGA Tour', featured: false, sources: ['espn'] },
  { id: 'dpwt', sport: 'golf', name: 'DP World Tour', featured: false, sources: ['espn'] },
  { id: 'lpga', sport: 'golf', name: 'LPGA Tour', featured: false, sources: ['espn'] },
  { id: 'golf-tv', sport: 'golf', name: 'Golf (TV-műsorból)', featured: false, sources: ['porthu'], tvOnly: true },
  { id: 'cycling-tv', sport: 'cycling', name: 'Kerékpár (TV-műsorból)', featured: false, sources: ['porthu'], tvOnly: true },
  { id: 'uci-road', sport: 'cycling', name: 'Országúti kerékpár (UCI World Tour, vb)', featured: false, sources: ['uci'] },
  { id: 'uci-cx', sport: 'cycling', name: 'Ciklokrossz (UCI)', featured: false, sources: ['uci'] },
  { id: 'uci-track', sport: 'cycling', name: 'Pályakerékpár (UCI)', featured: false, sources: ['uci'] },
  { id: 'uci-mtb', sport: 'cycling', name: 'Hegyikerékpár (UCI)', featured: false, sources: ['uci'] },
  { id: 'uci-bmx', sport: 'cycling', name: 'BMX (UCI)', featured: false, sources: ['uci'] },
  { id: 'uci-gravel', sport: 'cycling', name: 'Gravel (UCI)', featured: false, sources: ['uci'] },
  { id: 'fie', sport: 'fencing', name: 'Vívás (FIE világkupa, Grand Prix, Eb, vb)', featured: false, sources: ['fie'] },
  { id: 'fig-artistic', sport: 'gymnastics', name: 'Szertorna (FIG vk, vb, Eb)', featured: false, sources: ['fig'] },
  { id: 'fig-rhythmic', sport: 'gymnastics', name: 'Ritmikus gimnasztika (FIG)', featured: false, sources: ['fig'] },
  { id: 'fig-trampoline', sport: 'gymnastics', name: 'Gumiasztal (FIG)', featured: false, sources: ['fig'] },
  { id: 'fig-other', sport: 'gymnastics', name: 'Akrobatikus torna, aerobik, parkour (FIG)', featured: false, sources: ['fig'] },
  { id: 'climbing-wc', sport: 'climbing', name: 'Sportmászó világkupa', featured: false, sources: ['worldclimbing'] },
  { id: 'climbing-champs', sport: 'climbing', name: 'Sportmászó vb, Eb, olimpia', featured: true, sources: ['worldclimbing'] },
  { id: 'uipm', sport: 'pentathlon', name: 'Öttusa (UIPM világkupa, vb, Eb)', featured: false, sources: ['uipm'] },
  { id: 'ijf', sport: 'combat', name: 'Cselgáncs (IJF World Judo Tour, vb, Eb)', featured: false, sources: ['ijf'] },
  { id: 'uww', sport: 'combat', name: 'Birkózás (UWW Ranking Series, vb, Eb)', featured: false, sources: ['uww'] },
  { id: 'ufc', sport: 'combat', name: 'UFC', featured: false, sources: ['espn'] },
  { id: 'combat-tv', sport: 'combat', name: 'Küzdősport (TV-műsorból)', featured: false, sources: ['porthu'], tvOnly: true },
  { id: 'pdc', sport: 'darts', name: 'PDC (vb, Premier League, tévés főversenyek)', featured: false, sources: ['pdc'] },
  { id: 'darts-tv', sport: 'darts', name: 'Darts (TV-műsorból)', featured: false, sources: ['porthu'], tvOnly: true },
  { id: 'rugby-tv', sport: 'rugby', name: 'Rögbi (TV-műsorból)', featured: false, sources: ['porthu'], tvOnly: true },
  { id: 'fencing-tv', sport: 'fencing', name: 'Vívás (TV-műsorból)', featured: false, sources: ['porthu'], tvOnly: true },
  { id: 'pentathlon-tv', sport: 'pentathlon', name: 'Öttusa (TV-műsorból)', featured: false, sources: ['porthu'], tvOnly: true },
  { id: 'canoe-world', sport: 'canoe', name: 'Kajak-kenu vb és világkupa', featured: true, sources: ['mkksz'] },
  { id: 'canoe-euro', sport: 'canoe', name: 'Kajak-kenu Eb és Európa Játékok', featured: true, sources: ['mkksz'] },
  { id: 'canoe-ob', sport: 'canoe', name: 'Kajak-kenu felnőtt magyar bajnokság', featured: false, sources: ['mkksz'] },
  { id: 'canoe-tv', sport: 'canoe', name: 'Kajak-kenu (TV-műsorból)', featured: false, sources: ['porthu'], tvOnly: true },
  { id: 'tt-world', sport: 'tabletennis', name: 'Asztalitenisz vb és világkupa', featured: true, sources: ['moatsz'] },
  { id: 'tt-euro', sport: 'tabletennis', name: 'Asztalitenisz Eb és Európa Játékok', featured: true, sources: ['moatsz'] },
  { id: 'tt-wtt', sport: 'tabletennis', name: 'WTT-versenyek (Champions, Contender, Smash)', featured: false, sources: ['moatsz'] },
  { id: 'tt-hun', sport: 'tabletennis', name: 'Asztalitenisz OB és TOP 10', featured: false, sources: ['moatsz'] },
  { id: 'tabletennis-tv', sport: 'tabletennis', name: 'Asztalitenisz (TV-műsorból)', featured: false, sources: ['porthu'], tvOnly: true },
  { id: 'rowing-intl', sport: 'rowing', name: 'Evezés vb, Eb, világkupa', featured: true, sources: ['mesz'] },
  { id: 'rowing-hun', sport: 'rowing', name: 'Evezés országos bajnokságok', featured: false, sources: ['mesz'] },
  { id: 'archery-champs', sport: 'archery', name: 'Íjász vb, Eb, olimpia', featured: true, sources: ['worldarchery'] },
  { id: 'issf-champs', sport: 'shooting', name: 'Sportlövő-vb', featured: true, sources: ['issf'] },
  { id: 'iwf-champs', sport: 'weightlifting', name: 'Súlyemelő vb, Eb, Európa Játékok', featured: true, sources: ['iwf'] },
  { id: 'tri-champs', sport: 'triathlon', name: 'Triatlon vb, Eb, olimpia', featured: true, sources: ['triathlon'] },
  { id: 'tri-wtcs', sport: 'triathlon', name: 'Triatlon T50 vb-sorozat (volt WTCS)', featured: true, sources: ['triathlon'] },
  { id: 'tri-t100', sport: 'triathlon', name: 'T100 triatlon-vb (hosszú táv)', featured: false, sources: ['triathlon'] },
  { id: 'tri-wc', sport: 'triathlon', name: 'Triatlon-világkupa, hazai Európa-kupa', featured: false, sources: ['triathlon'] },
  { id: 'fei-champs', sport: 'equestrian', name: 'Lovas vb, Eb', featured: true, sources: ['fei'] },
  { id: 'fei-wc', sport: 'equestrian', name: 'Lovas világkupa-döntők', featured: true, sources: ['fei'] },
  { id: 'sailgp', sport: 'sailing', name: 'SailGP', featured: true, sources: ['sailgp'] },
  { id: 'bwf-champs', sport: 'badminton', name: 'Tollaslabda vb, Sudirman-kupa, World Tour Finals', featured: true, sources: ['bwf'] },
  { id: 'bwf-tour', sport: 'badminton', name: 'BWF World Tour (Super 300–1000)', featured: false, sources: ['bwf'] },
  { id: 'bwf-hun', sport: 'badminton', name: 'Magyar rendezésű nemzetközi tollaslabda', featured: true, sources: ['bwf'] },
  { id: 'psa-champs', sport: 'squash', name: 'Squash vb, PSA World Tour Finals', featured: true, sources: ['psa'] },
  { id: 'cricket-intl', sport: 'cricket', name: 'Krikett: válogatottak (teszt, egynapos, T20) és ICC-világesemények', featured: false, sources: ['espn'] },
  { id: 'cricket-league', sport: 'cricket', name: 'Krikett: IPL, Big Bash, The Hundred, SA20, PSL', featured: false, sources: ['espn'] },
  { id: 'psa-tour', sport: 'squash', name: 'PSA World Tour (Diamond, Platinum, Gold)', featured: false, sources: ['psa'] },
  { id: 'tkd-champs', sport: 'taekwondo', name: 'Taekwondo vb, Eb', featured: true, sources: ['wt'] },
  { id: 'tkd-gp', sport: 'taekwondo', name: 'Taekwondo Grand Prix, Grand Slam', featured: true, sources: ['wt'] },
  { id: 'iwf-qual', sport: 'weightlifting', name: 'Súlyemelő olimpiai kvalifikációs versenyek', featured: false, sources: ['iwf'] },
  { id: 'issf-wc', sport: 'shooting', name: 'Sportlövő-világkupa, Grand Prix', featured: false, sources: ['issf'] },
  { id: 'archery-wc', sport: 'archery', name: 'Íjász-világkupa', featured: false, sources: ['worldarchery'] },
  { id: 'rowing-tv', sport: 'rowing', name: 'Evezés (TV-műsorból)', featured: false, sources: ['porthu'], tvOnly: true },
  { id: 'wst', sport: 'snooker', name: 'World Snooker Tour (vb, Masters, ranglistaversenyek)', featured: false, sources: ['wst'] },
  { id: 'gymnastics-tv', sport: 'gymnastics', name: 'Torna (TV-műsorból)', featured: false, sources: ['porthu'], tvOnly: true },
  { id: 'climbing-tv', sport: 'climbing', name: 'Sportmászás (TV-műsorból)', featured: false, sources: ['porthu'], tvOnly: true },
  { id: 'surfing-tv', sport: 'surfing', name: 'Szörf (TV-műsorból)', featured: false, sources: ['porthu'], tvOnly: true },
  { id: 'archery-tv', sport: 'archery', name: 'Íjászat (TV-műsorból)', featured: false, sources: ['porthu'], tvOnly: true },
  { id: 'shooting-tv', sport: 'shooting', name: 'Sportlövészet (TV-műsorból)', featured: false, sources: ['porthu'], tvOnly: true },
  { id: 'weightlifting-tv', sport: 'weightlifting', name: 'Súlyemelés (TV-műsorból)', featured: false, sources: ['porthu'], tvOnly: true },
  { id: 'triathlon-tv', sport: 'triathlon', name: 'Triatlon (TV-műsorból)', featured: false, sources: ['porthu'], tvOnly: true },
  { id: 'equestrian-tv', sport: 'equestrian', name: 'Lovassport (TV-műsorból)', featured: false, sources: ['porthu'], tvOnly: true },
  { id: 'sailing-tv', sport: 'sailing', name: 'Vitorlázás (TV-műsorból)', featured: false, sources: ['porthu'], tvOnly: true },
  { id: 'badminton-tv', sport: 'badminton', name: 'Tollaslabda (TV-műsorból)', featured: false, sources: ['porthu'], tvOnly: true },
  { id: 'squash-tv', sport: 'squash', name: 'Squash (TV-műsorból)', featured: false, sources: ['porthu'], tvOnly: true },
  { id: 'taekwondo-tv', sport: 'taekwondo', name: 'Taekwondo (TV-műsorból)', featured: false, sources: ['porthu'], tvOnly: true },
  { id: 'baseball-tv', sport: 'baseball', name: 'Baseball (TV-műsorból)', featured: false, sources: ['porthu'], tvOnly: true },
  { id: 'motorsport-tv', sport: 'motorsport', name: 'Rali, Dakar és egyéb motorsport (TV-műsorból)', featured: false, sources: ['porthu'], tvOnly: true },
  // 12-28: Premier Padel és MAPASZ 2027-es naptára (shared/adapters/padel.ts, kézi tábla).
  { id: 'premier-padel', sport: 'padel', name: 'Premier Padel', featured: true, sources: ['padel'] },
  { id: 'fip-padel', sport: 'padel', name: 'FIP padel-világversenyek', featured: true, sources: ['padel'] },
  { id: 'mapasz', sport: 'padel', name: 'MAPASZ (magyar padel)', featured: false, sources: ['padel'] },
  { id: 'padel-tv', sport: 'padel', name: 'Padel (TV-műsorból)', featured: false, sources: ['porthu'], tvOnly: true },
  { id: 'cricket-tv', sport: 'cricket', name: 'Krikett (TV-műsorból)', featured: false, sources: ['porthu'], tvOnly: true },
  { id: 'fih-pro-league', sport: 'fieldhockey', name: 'FIH Pro League (férfi és női)', featured: false, sources: ['fih'] },
  { id: 'fih-champs', sport: 'fieldhockey', name: 'Gyephoki: Eb, Pánamerikai Játékok', featured: true, sources: ['fih'] },
  { id: 'fih-club', sport: 'fieldhockey', name: 'Euro Hockey League (klubcsapatok)', featured: false, sources: ['fih'] },
  { id: 'fieldhockey-tv', sport: 'fieldhockey', name: 'Gyephoki (TV-műsorból)', featured: false, sources: ['porthu'], tvOnly: true },
  { id: 'horseracing-tv', sport: 'horseracing', name: 'Lóverseny (TV-műsorból)', featured: false, sources: ['porthu'], tvOnly: true },
  { id: 'othersport-tv', sport: 'othersport', name: 'Egyéb sportok (TV-műsorból)', featured: false, sources: ['porthu'], tvOnly: true },
  { id: 'snooker-tv', sport: 'snooker', name: 'Snooker (TV-műsorból)', featured: false, sources: ['porthu'], tvOnly: true },
  { id: 'ibsf', sport: 'winter', name: 'Bob és szkeleton (IBSF világkupa, vb, Eb)', featured: false, sources: ['ibsf'] },
  { id: 'ibsf-ec', sport: 'winter', name: 'Bob és szkeleton (IBSF Európa-kupa)', featured: false, sources: ['ibsf'] },
  { id: 'fil', sport: 'winter', name: 'Szánkó (FIL világkupa, vb)', featured: false, sources: ['fil'] },
  { id: 'curling', sport: 'winter', name: 'Curling (vb, Eb)', featured: false, sources: ['worldcurling'] },
  { id: 'wsl-ct', sport: 'surfing', name: 'Szörf (WSL Championship Tour)', featured: false, sources: ['wsl'] },
  { id: 'winter-tv', sport: 'winter', name: 'Szánkó, bob, szkeleton (TV-műsorból)', featured: false, sources: ['porthu'], tvOnly: true },
  // 12-13 Laachi: „Eb, vb minden sportban … valamint olimpiák”. Kézi tábla: shared/adapters/majors.ts.
  { id: 'og-summer', sport: 'multisport', name: 'Nyári olimpia', featured: true, sources: ['majors'] },
  { id: 'og-winter', sport: 'multisport', name: 'Téli olimpia', featured: true, sources: ['majors'] },
  { id: 'european-games', sport: 'multisport', name: 'Európa Játékok', featured: true, sources: ['majors'] },
  { id: 'hb-champs', sport: 'handball', name: 'Kézilabda vb, Eb, olimpia', featured: true, sources: ['majors'] },
  { id: 'bb-champs', sport: 'basketball', name: 'Kosárlabda vb, Eb, olimpia', featured: true, sources: ['majors'] },
  { id: 'iihf', sport: 'hockey', name: 'Jégkorong-vb (IIHF)', featured: true, sources: ['majors'] },
  { id: 'fivb-champs', sport: 'volleyball', name: 'Röplabda-vb, olimpia', featured: true, sources: ['majors'] },
  { id: 'soccer-og', sport: 'soccer', name: 'Olimpiai labdarúgótorna', featured: true, sources: ['majors'] },
  { id: 'af-og', sport: 'americanfootball', name: 'Olimpia (flag football)', featured: true, sources: ['majors'] },
  { id: 'baseball-og', sport: 'baseball', name: 'Olimpia (baseball, softball)', featured: true, sources: ['majors'] },
  { id: 'golf-og', sport: 'golf', name: 'Olimpiai golftorna', featured: true, sources: ['majors'] },
  { id: 'tennis-og', sport: 'tennis', name: 'Olimpiai tenisztorna', featured: true, sources: ['majors'] },
  { id: 'sailing-og', sport: 'sailing', name: 'Olimpiai vitorlázás', featured: true, sources: ['majors'] },
  { id: 'boxing-champs', sport: 'combat', name: 'Ökölvívás (olimpia)', featured: true, sources: ['majors'] },
];

export const SOURCE_LABEL: Record<SourceId, string> = {
  'espn-f1': 'ESPN',
  jolpica: 'Jolpica F1',
  motogp: 'motogp.com',
  'espn-atp': 'ESPN',
  'espn-wta': 'ESPN',
  livescore: 'LiveScore',
  worldaquatics: 'World Aquatics',
  ijf: 'IJF',
  uci: 'UCI',
  uipm: 'UIPM',
  fie: 'FIE',
  fig: 'FIG (gymnastics.sport)',
  worldclimbing: 'World Climbing',
  cev: 'CEV',
  cevclubs: 'CEV (meccsek)',
  worldsbk: 'WorldSBK',
  fiawec: 'FIA WEC',
  uefa: 'UEFA',
  uww: 'UWW',
  pdc: 'PDC',
  wst: 'WST',
  formulae: 'Formula E',
  ibsf: 'IBSF',
  worldcurling: 'World Curling',
  fil: 'FIL',
  wsl: 'World Surf League',
  mkksz: 'Magyar Kajak-Kenu Szövetség',
  moatsz: 'Magyar Asztalitenisz Szövetség',
  mesz: 'Magyar Evezős Szövetség',
  worldarchery: 'World Archery',
  issf: 'ISSF',
  iwf: 'IWF',
  triathlon: 'World Triathlon',
  fei: 'FEI',
  sailgp: 'SailGP',
  bwf: 'BWF',
  psa: 'PSA',
  wt: 'World Taekwondo',
  wrc: 'WRC',
  padel: 'Premier Padel és MAPASZ (naptár, kézi tábla)',
  touring: 'Túraautó, GT, kamion (naptárközlemények)',
  rallyraid: 'Dakar és W2RC (naptárközlemények)',
  mx: 'MXGP és Supercross (naptárközlemények)',
  spengler: 'Spengler-kupa (spenglercup.ch)',
  iihf: 'U20-as jégkorong-vb (kézi tábla)',
  fih: 'FIH (naptár és Pro League-menetrend)',
  f2f3: 'FIA Formula 2 / 3',
  apisports: 'API-Sports',
  dataproject: 'Magyar Röplabda Szövetség (DataProject)',
  worldathletics: 'World Athletics',
  fis: 'FIS',
  isu: 'ISU',
  ibu: 'IBU (biathlonworld.com)',
  espn: 'ESPN',
  mlsz: 'MLSZ adatbank',
  mksz: 'MKSZ menetrend',
  mkosz: 'MKOSZ menetrend (hunbasket.hu)',
  mjsz: 'Erste Liga (a liga Calovo-naptárai)',
  mvlsz: 'MVLSZ adatbank (waterpolo.hu)',
  europeanaquatics: 'European Aquatics',
  ehf: 'EHF (eurohandball.com)',
  euroleague: 'EuroLeague',
  majors: 'Szövetségi és szervezői közlemények (kézi tábla)',
  porthu: 'port.hu TV-műsor',
};

export function sportById(id: SportId): SportDef {
  const s = SPORTS.find((x) => x.id === id);
  if (!s) throw new Error(`Ismeretlen sportág: ${id}`);
  return s;
}

export function seriesById(id: string): SeriesDef | undefined {
  return SERIES.find((x) => x.id === id);
}

export interface StreamOpt {
  name: string;
  note: string;
  url: string | null;
  /** 12-14 Laachi: a szolgáltató jele a streamsor elején (világos/sötét téma). */
  logo?: { light: string; dark: string };
}

/**
 * Jogdíj alapján ismert stream (nincs meccsenkénti műsor). Laachi 2026-12-12: RTL+ Prémium a BL-, EL- és KL-meccseknél.
 * BL 2026/27: 203 meccsből 192 élő az RTL+ Prémiumon; EL és KL élőben csak ott.
 */
// 12-14: az RTL+ jele Laachi SVG-jéből (public/logos/stream/rtlplus-*.svg).
const RTLPLUS_LOGO = { light: '/logos/stream/rtlplus-light.svg', dark: '/logos/stream/rtlplus-dark.svg' };
export const SERIES_STREAM: Record<string, StreamOpt> = {
  ucl: { name: 'RTL+ Prémium', note: 'előfizetéssel, a legtöbb meccs', url: null, logo: RTLPLUS_LOGO },
  uel: { name: 'RTL+ Prémium', note: 'előfizetéssel', url: null, logo: RTLPLUS_LOGO },
  uecl: { name: 'RTL+ Prémium', note: 'előfizetéssel', url: null, logo: RTLPLUS_LOGO },
  // 12-13 Laachi küldte: a Magyar Röplabda Szövetség saját TV-je élőben és visszanézhetően, ingyenes regisztrációval.
  // Nem minden meccs (12-13 mérés: a női Extraliga kb. 13/15, a férfi kb. 5/9 meccse), előre csak a következő 5 adás látszik.
  'hun-vb-men': { name: 'hunvolley.tv', note: 'ingyenes regisztrációval, sok meccs', url: 'https://hunvolley.tv/' },
  'hun-vb-women': { name: 'hunvolley.tv', note: 'ingyenes regisztrációval, a legtöbb meccs', url: 'https://hunvolley.tv/' },
};


/** Teniszmeccs (torna alá tartozó esemény): az azonosítója „<torna>:m:<meccs>”. */
export const isSubEvent = (id: string): boolean => id.includes(':m:');
export const parentIdOf = (id: string): string | null => (isSubEvent(id) ? id.slice(0, id.indexOf(':m:')) : null);

/** Csapatlogók forrásai: csak a ligák saját képtáraiból töltünk (a Worker ezeken keresztül gyorsítótáraz). */
export const LOGO_HOSTS = ['a.espncdn.com', 'lsm-static-prod.livescore.com', 'adatbank.mlsz.hu', 'media-cdn.incrowdsports.com', 'media-cdn.cortextech.io', 'img.uefa.com', 'hunbasketimg.webpont.com', 'images.dataproject.com', 'media.api-sports.io',
  // 08:44 Laachi „Mindkettő”: a sportsdataverse logógyűjtemény archív másolatai (csak ahol a hivatalos host nem engedett)
  'sdv.nyc3.cdn.digitaloceanspaces.com',
  // 12-16 Laachi „Mind”: vízilabda (European Aquatics időmérője) és kézi (MKSZ) klublogók a szövetségek képtáraiból.
  // Az MVLSZ (ivr.waterpolo.hu) logói 150 px-es, többnyire nem átlátszó bélyegképek, ezért azokat nem használjuk.
  'ea.microplustimingservices.com', 'cdn.mksz.hu'];
/**
 * 12-16 Laachi: a magyar röpiklubok logói rossz minőségűek. A DataProject képcíme a méretet hordozza
 * (/TeamLogo/{max}/{px}/…: a versenyoldal 40 px-eset kér); ugyanaz az átlátszó PNG 200 px-ben a /500/200/ úton jön.
 */
export const upsizeLogo = (u: string): string => u.replace(/^(https:\/\/images\.dataproject\.com\/[a-z]+\/TeamLogo\/)\d+\/\d+\//, '$1500/200/');

export const isLogoUrl = (u: string): boolean => {
  try {
    const x = new URL(u);
    return x.protocol === 'https:' && LOGO_HOSTS.includes(x.hostname);
  } catch {
    return false;
  }
};

/**
 * 12-14 Laachi: a röpikártyákon fehér hátterű és „image not available” csapatlogó, és ugyanannak a klubnak kétféle logója
 * jelent meg. Mind az API-Sports röpis képtárából jött (media.api-sports.io/volley): hiányzó logónál a fényképezőgépes
 * helyőrzőt adja, több klubnál fehér négyzetes hátteret, és a „Vasas” alatt az anyaegyesület jelét, nem a röpicsapatét.
 * Ezeket nem használjuk; a magyar klubok jele a szövetség (DataProject) katalógusából jön, név szerint.
 */
export const isUnreliableTeamLogo = (u: string): boolean => u.startsWith('https://media.api-sports.io/volley/');

/**
 * 22:16 Laachi: a Duna World sportközvetítéskor M4 Sport+-ként sugároz, a port.hu ilyenkor mindkét csatornán listázza ugyanazt.
 * Ha ugyanaz az adás (esemény, kezdés ±10 perc) az M4 Sport+-on is szerepel, a Duna World sor kimarad; ha csak a Duna Worldön van, marad.
 */
export function dropSimulcasts(list: Broadcast[]): Broadcast[] {
  const m4 = list.filter((b) => b.channel === 'M4 Sport+');
  return list.filter(
    (b) => b.channel !== 'Duna World' || !m4.some((x) => x.eventId === b.eventId && Math.abs(Date.parse(x.start) - Date.parse(b.start)) <= 10 * 60_000),
  );
}
