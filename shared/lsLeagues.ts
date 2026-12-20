import type { SportId } from './types';

/** 12-19 Laachi „Mind jöhet”: a livescore.com további ligái (a lekérő: adapters/livescoreLeagues.ts). Csak adat, hogy a katalógus is használhassa. */
export interface LsLeague {
  key: string;
  sport: SportId;
  series: string;
  /** A Követésben és a kártyán álló név. */
  name: string;
  ccd: string;
  main: RegExp;
  phase?: RegExp;
  minutes: number;
  /**
   * 12-20: csak a kategórialap (1 lekérés), szakaszlapok nélkül. A kategórialap szakaszonként a közeli meccseket adja
   * (a következő forduló), így a sok csoportos európai kupáknál (FIBA BL: 8 csoport = 8 lap) nem lépjük túl a keretet.
   */
  catOnly?: boolean;
}

const L = (sport: SportId, series: string, name: string, ccd: string, main: RegExp, phase?: RegExp): LsLeague => ({
  key: `ls-${series}`,
  sport,
  series,
  name,
  ccd,
  main,
  phase,
  minutes: sport === 'soccer' ? 115 : sport === 'hockey' ? 150 : 130,
});

export const LS_LEAGUES: LsLeague[] = [
  L('soccer', 'eredivisie', 'Holland bajnokság (Eredivisie)', 'holland', /^Eredivisie$/, /^Eredivisie: /),
  L('soccer', 'belgian-pro', 'Belga bajnokság (Pro League)', 'belgium', /^Belgian Pro League$/, /^Belgian Pro League(?: Playoff)?: /),
  L('soccer', 'swiss-super', 'Svájci bajnokság (Super League)', 'switzerland', /^Super League$/, /^Super League: /),
  L('soccer', 'greek-super', 'Görög bajnokság (Super League)', 'greece', /^Super League$/, /^Super League: /),
  L('soccer', 'hnl', 'Horvát bajnokság (HNL)', 'croatia', /^HNL$/),
  L('soccer', 'ro-liga1', 'Román bajnokság (Liga 1)', 'romania', /^Liga 1$/, /^Liga 1: /),
  L('soccer', 'serieb', 'Olasz másodosztály (Serie B)', 'italy', /^Serie B$/, /^Serie B: /),
  L('soccer', 'de-3liga', 'Német harmadosztály (3. Liga)', 'germany', /^3\. Liga$/),
  L('soccer', 'league-one', 'Angol harmadosztály (League One)', 'england', /^League 1$/, /^League 1: /),
  L('soccer', 'league-two', 'Angol negyedosztály (League Two)', 'england', /^League 2$/, /^League 2: /),
  L('soccer', 'mls', 'MLS (amerikai bajnokság)', 'usa', /^MLS$/, /^MLS: Play-off/),
  L('soccer', 'frauen-bl', 'Német női bajnokság', 'germany', /^Frauen-Bundesliga$/),
  L('soccer', 'wsl', 'Angol női bajnokság (WSL)', 'england', /^FA Women['’]s Super League$/),
  L('hockey', 'icehl', 'ICE Hockey League (osztrák)', 'austria', /^ICE Hockey League$/, /^ICE Hockey League: /),
  L('hockey', 'shl', 'Svéd bajnokság (SHL)', 'sweden', /^SHL$/, /^SHL: Play-off$/),
  L('hockey', 'liiga', 'Finn bajnokság (Liiga)', 'finland', /^Liiga$/, /^Liiga: /),
  L('hockey', 'del', 'Német bajnokság (DEL)', 'germany', /^DEL$/, /^DEL: /),
  L('hockey', 'cz-extraliga', 'Cseh bajnokság (Extraliga)', 'czech-republic', /^Extraliga$/, /^Extraliga: Play-off$/),
  L('hockey', 'sk-extraliga', 'Szlovák bajnokság (Extraliga)', 'slovakia', /^Extraliga$/, /^Extraliga: Play-off$/),
  L('hockey', 'ch-nl', 'Svájci bajnokság (National League)', 'switzerland', /^National League$/, /^National League: /),
  L('hockey', 'alps', 'Alps Hockey League', 'international', /^Alps Hockey League$/, /^Alps Hockey League: /),
  L('hockey', 'ahl', 'AHL (amerikai)', 'usa', /^AHL$/, /^AHL: /),
  L('basketball', 'acb', 'Spanyol bajnokság (ACB)', 'spain', /^Liga ACB$/, /^Liga ACB: /),
  L('basketball', 'lega-a', 'Olasz bajnokság (Lega A)', 'italy', /^Lega Basket Serie A$/, /^Lega Basket Serie A: /),
  L('basketball', 'bbl', 'Német bajnokság (BBL)', 'germany', /^BBL$/, /^BBL: /),
  L('basketball', 'pro-a', 'Francia bajnokság (Pro A)', 'france', /^LNB Pro A$/, /^LNB Pro A: /),
  L('basketball', 'gr-basket', 'Görög bajnokság', 'greece', /^Basket League$/, /^Basket League: /),
  L('basketball', 'bsl', 'Török bajnokság (BSL)', 'turkey', /^BSL$/, /^BSL: /),
  L('basketball', 'lkl', 'Litván bajnokság (LKL)', 'lithuania', /^LKL$/, /^LKL: /),
  L('basketball', 'aba', 'ABA Liga (adriai)', 'adriatic', /^ABA League: Group [A-Z]$/, /^ABA League: (?!Group|Qualification)/),
  L('basketball', 'bnxt', 'BNXT Liga (belga–holland)', 'bnxt-league', /^BNXT League$/, /^BNXT League: /),
  // 12-20 Laachi („Mehet minden”): európai kupák. A jégkorong BL alapszakasza a „champions-league”, a kieséses szakasza
  // az „international” kategóriában áll (élő próba 12-20), ezért két lekérő ugyanarra a sorozatra.
  { ...L('hockey', 'chl', 'Bajnokok Ligája (CHL)', 'champions-league', /^Champions League: Regular Season$/), key: 'ls-chl-rs', catOnly: true },
  { ...L('hockey', 'chl', 'Bajnokok Ligája (CHL)', 'international', /^Champions League: Final Stage$/), catOnly: true },
  { ...L('basketball', 'bcl', 'FIBA Bajnokok Ligája', 'champions-league', /^Group [A-L]$/, /^(Play-?offs?|Quarter|Semi|Final)/i), catOnly: true },
];
/** 12-20: az új európai kupák az L1 részbe (az L0 és L2 az általános versenyekkel ≈ 40–42 lekérés). */
export const LS_L1 = new Set(['ls-chl-rs', 'ls-chl', 'ls-bcl']);

