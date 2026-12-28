/** Közös adattípusok a Worker és a kliens között. Minden időpont UTC ISO-szövegként utazik. */

export type SportId =
  | 'motorsport'
  | 'tennis'
  | 'athletics'
  | 'swimming'
  | 'waterpolo'
  | 'winter'
  | 'biathlon'
  | 'figureskating'
  | 'speedskating'
  | 'soccer'
  | 'handball'
  | 'basketball'
  | 'volleyball'
  | 'hockey'
  | 'americanfootball'
  | 'rugby'
  | 'baseball'
  | 'golf'
  | 'cycling'
  | 'combat'
  | 'darts'
  | 'snooker'
  | 'pentathlon'
  | 'fencing'
  | 'gymnastics'
  | 'climbing'
  | 'surfing'
  | 'canoe'
  | 'tabletennis'
  | 'rowing'
  | 'archery'
  | 'shooting'
  | 'weightlifting'
  | 'triathlon'
  | 'equestrian'
  | 'sailing'
  | 'badminton'
  | 'squash'
  | 'taekwondo'
  | 'padel'
  | 'cricket'
  | 'fieldhockey'
  | 'horseracing'
  | 'othersport'
  | 'multisport';

export type EventStatus = 'upcoming' | 'live' | 'finished' | 'postponed' | 'cancelled';

export type SourceId =
  | 'espn-f1'
  | 'jolpica'
  | 'motogp'
  | 'espn-atp'
  | 'espn-wta'
  | 'livescore'
  | 'worldaquatics'
  | 'worldathletics'
  | 'ijf'
  | 'uci'
  | 'uipm'
  | 'fie'
  | 'fig'
  | 'worldclimbing'
  | 'cev'
  | 'worldsbk'
  | 'fiawec'
  | 'uefa'
  | 'uww'
  | 'pdc'
  | 'wst'
  | 'formulae'
  | 'ibsf'
  | 'worldcurling'
  | 'fil'
  | 'wsl'
  | 'mkksz'
  | 'moatsz'
  | 'mesz'
  | 'worldarchery'
  | 'issf'
  | 'iwf'
  | 'triathlon'
  | 'fei'
  | 'sailgp'
  | 'bwf'
  | 'psa'
  | 'wt'
  | 'wrc'
  | 'padel'
  | 'touring'
  | 'rallyraid'
  | 'mx'
  | 'spengler'
  | 'iihf'
  | 'fih'
  | 'f2f3'
  | 'apisports'
  | 'dataproject'
  | 'cevclubs'
  | 'fis'
  | 'isu'
  | 'ibu'
  | 'espn'
  | 'mlsz'
  | 'mksz'
  | 'mkosz'
  | 'mjsz'
  | 'mvlsz'
  | 'europeanaquatics'
  | 'ehf'
  | 'euroleague'
  | 'majors'
  | 'porthu';

export interface Participant {
  name: string;
  country?: string;
  /** Hivatalos csapatlogó URL-je (a forrás CDN-jéről), ha a forrás adja. */
  logo?: string;
}

export interface SportEvent {
  /** Stabil azonosító: forrás + forrásbeli azonosító. */
  id: string;
  sport: SportId;
  /** A catalog.ts sorozat-azonosítója, pl. „f1”, „atp”, „fis-al”. */
  series: string;
  name: string;
  /** UTC ISO. Egész napos eseménynél a budapesti nap kezdete. */
  start: string;
  /** UTC ISO, ha ismert. */
  end: string | null;
  /** Egész napos (csak napra pontos) esemény. Ilyenkor a startDate/endDate a mérvadó. */
  allDay: boolean;
  /** Budapesti naptári nap (YYYY-MM-DD), egész napos eseményeknél a forrás szerinti nap. */
  startDate: string;
  endDate: string;
  venue: string | null;
  country: string | null;
  participants: Participant[];
  status: EventStatus;
  featured: boolean;
  source: SourceId;
  sourceUrl: string | null;
  /** Az utolsó sikeres forráslekérés ideje (UTC ISO). */
  fetchedAt: string;
  /** Duplikátumszűrő kulcs: ugyanaz az esemény két forrásból ugyanazt a kulcsot kapja. */
  dedupeKey: string;
  /** Csak a kliensen: élő állás (src/lib/live.ts), a szerver nem írja. */
  live?: LiveInfo;
}

/** 12-18: élő állás a kliensen (ESPN), a D1-be nem kerül. */
export interface LiveInfo {
  state: 'pre' | 'in' | 'post';
  /** A két fél pontszáma a participants sorrendjében (hazai, vendég). */
  score: [string, string] | null;
  /** Rövid magyar állapot: „23'”, „Félidő”, „2. negyed 5:12”, „Vége”. */
  label: string;
  /** Elhalasztott / elmaradt meccs a forrás szerint. */
  off?: 'postponed' | 'cancelled';
}

export type BroadcastKind = 'tv' | 'stream';

export interface Broadcast {
  eventId: string;
  channel: string;
  kind: BroadcastKind;
  /** UTC ISO. */
  start: string;
  end: string | null;
  live: boolean;
  link: string | null;
  /** A TV-műsor címe, ahogy a forrásban szerepel. */
  programTitle: string;
  source: 'porthu';
  checkedAt: string;
}

export interface SourceRun {
  source: SourceId;
  /** Futáskulcs (egy forrásnak több is lehet, pl. fis-al, fis-cc). */
  key?: string;
  /** Az utolsó sikeres futás ideje. */
  lastOkAt?: string | null;
  startedAt: string;
  ok: boolean;
  error: string | null;
  items: number;
  /** 12-20: mely sportág(ak) adatát adja ez a futáskulcs (shared/sourceSports.ts); a TV-műsornál és a kézi vb/Eb-táblánál üres. */
  sports?: SportId[];
}

export interface ApiEventsResponse {
  generatedAt: string;
  events: SportEvent[];
  broadcasts: Broadcast[];
  sources: SourceRun[];
  /** Hivatalos csapatlogók név szerint (a TV-meccsek klubjaihoz). */
  teams?: TeamLogo[];
}

export interface TeamLogo {
  sport: SportId;
  name: string;
  logo: string;
  seenAt: string;
}
