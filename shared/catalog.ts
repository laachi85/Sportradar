import type { SourceId, SportId } from './types';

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
];

export const SERIES: SeriesDef[] = [
  { id: 'f1', sport: 'motorsport', name: 'Formula–1', featured: true, sources: ['espn-f1', 'jolpica'] },
  { id: 'motogp', sport: 'motorsport', name: 'MotoGP', featured: false, sources: ['motogp'] },
  { id: 'grand-slam', sport: 'tennis', name: 'Grand Slam', featured: true, sources: ['espn-atp', 'espn-wta'] },
  { id: 'atp', sport: 'tennis', name: 'ATP', featured: false, sources: ['espn-atp'] },
  { id: 'wta', sport: 'tennis', name: 'WTA', featured: false, sources: ['espn-wta'] },
  { id: 'athletics-champs', sport: 'athletics', name: 'Világ- és Európa-bajnokság, olimpia', featured: true, sources: ['worldathletics'] },
  { id: 'diamond-league', sport: 'athletics', name: 'Gyémánt Liga', featured: false, sources: ['worldathletics'] },
  { id: 'athletics-road', sport: 'athletics', name: 'Nagy maratonok, országúti futás', featured: false, sources: ['worldathletics'] },
  { id: 'athletics-other', sport: 'athletics', name: 'Egyéb kiemelt atlétikai versenyek', featured: false, sources: ['worldathletics'] },
  { id: 'athletics-tv', sport: 'athletics', name: 'Atlétika (TV-műsorból)', featured: false, sources: ['porthu'], tvOnly: true },
  { id: 'wa-swimming', sport: 'swimming', name: 'Úszóversenyek (World Aquatics)', featured: false, sources: ['worldaquatics'] },
  { id: 'wa-championships', sport: 'swimming', name: 'Vizes világbajnokság', featured: true, sources: ['worldaquatics'] },
  { id: 'wa-waterpolo', sport: 'waterpolo', name: 'Vízilabda (World Aquatics)', featured: false, sources: ['worldaquatics'] },
  { id: 'waterpolo-tv', sport: 'waterpolo', name: 'Vízilabda (TV-műsorból)', featured: false, sources: ['porthu'], tvOnly: true },
  { id: 'fis-al', sport: 'winter', name: 'Alpesi sí Világkupa', featured: false, sources: ['fis'] },
  { id: 'fis-cc', sport: 'winter', name: 'Sífutás Világkupa', featured: false, sources: ['fis'] },
  { id: 'fis-jp', sport: 'winter', name: 'Síugrás Világkupa', featured: false, sources: ['fis'] },
  { id: 'fis-nk', sport: 'winter', name: 'Északi összetett Világkupa', featured: false, sources: ['fis'] },
  { id: 'ibu-wc', sport: 'biathlon', name: 'Biatlon Világkupa', featured: false, sources: ['ibu'] },
  { id: 'ibu-ch', sport: 'biathlon', name: 'Biatlon-világbajnokság', featured: true, sources: ['ibu'] },
  { id: 'biathlon-tv', sport: 'biathlon', name: 'Biatlon (TV-műsorból)', featured: false, sources: ['porthu'], tvOnly: true },
  { id: 'isu-fs', sport: 'figureskating', name: 'Műkorcsolya (ISU)', featured: false, sources: ['isu'] },
  { id: 'figureskating-tv', sport: 'figureskating', name: 'Műkorcsolya (TV-műsorból)', featured: false, sources: ['porthu'], tvOnly: true },
  { id: 'isu-st', sport: 'speedskating', name: 'Rövidpályás gyorskorcsolya (ISU)', featured: false, sources: ['isu'] },
  { id: 'isu-ss', sport: 'speedskating', name: 'Gyorskorcsolya (ISU)', featured: false, sources: ['isu'] },
  { id: 'speedskating-tv', sport: 'speedskating', name: 'Gyorskorcsolya (TV-műsorból)', featured: false, sources: ['porthu'], tvOnly: true },
];

export const SOURCE_LABEL: Record<SourceId, string> = {
  'espn-f1': 'ESPN',
  jolpica: 'Jolpica F1',
  motogp: 'motogp.com',
  'espn-atp': 'ESPN',
  'espn-wta': 'ESPN',
  worldaquatics: 'World Aquatics',
  worldathletics: 'World Athletics',
  fis: 'FIS',
  isu: 'ISU',
  ibu: 'IBU (biathlonworld.com)',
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
