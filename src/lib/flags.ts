/**
 * Országnév vagy -kód → zászlófájl (public/flags, circle-flags, MIT).
 * A források vegyesen adnak NOB-kódot (GER, SUI), ISO-kódot és angol nevet (Spain, Türkiye).
 * Ha nem ismerjük fel, nincs zászló: inkább semmi, mint rossz zászló.
 */
const IOC: Record<string, string> = {
  AFG: 'af', ALB: 'al', ALG: 'dz', AND: 'ad', ANG: 'ao', ARG: 'ar', ARM: 'am', AUS: 'au', AUT: 'at', AZE: 'az',
  BAH: 'bs', BRN: 'bh', BAN: 'bd', BAR: 'bb', BLR: 'by', BEL: 'be', BIH: 'ba', BOL: 'bo', BOT: 'bw', BRA: 'br',
  BUL: 'bg', BUR: 'bf', CAN: 'ca', CHI: 'cl', CHN: 'cn', COL: 'co', CRC: 'cr', CRO: 'hr', CUB: 'cu', CYP: 'cy',
  CZE: 'cz', DEN: 'dk', DOM: 'do', ECU: 'ec', EGY: 'eg', ESA: 'sv', ESP: 'es', EST: 'ee', ETH: 'et', FIJ: 'fj',
  FIN: 'fi', FRA: 'fr', GBR: 'gb', GEO: 'ge', GER: 'de', GHA: 'gh', GRE: 'gr', GUA: 'gt', HKG: 'hk', HON: 'hn',
  HUN: 'hu', INA: 'id', IND: 'in', IRI: 'ir', IRL: 'ie', IRQ: 'iq', ISL: 'is', ISR: 'il', ITA: 'it', JAM: 'jm',
  JPN: 'jp', JOR: 'jo', KAZ: 'kz', KEN: 'ke', KGZ: 'kg', KOR: 'kr', KOS: 'xk', KSA: 'sa', KUW: 'kw', LAT: 'lv',
  LBN: 'lb', LIE: 'li', LTU: 'lt', LUX: 'lu', MAR: 'ma', MAS: 'my', MDA: 'md', MEX: 'mx', MGL: 'mn', MKD: 'mk',
  MLT: 'mt', MNE: 'me', MON: 'mc', NAM: 'na', NED: 'nl', NGR: 'ng', NOR: 'no', NZL: 'nz', OMA: 'om', PAK: 'pk',
  PAN: 'pa', PAR: 'py', PER: 'pe', PHI: 'ph', POL: 'pl', POR: 'pt', PRK: 'kp', PUR: 'pr', QAT: 'qa', ROU: 'ro',
  RSA: 'za', RUS: 'ru', SEN: 'sn', SGP: 'sg', SLO: 'si', SMR: 'sm', SRB: 'rs', SRI: 'lk', SUI: 'ch', SVK: 'sk',
  SWE: 'se', SYR: 'sy', TAN: 'tz', THA: 'th', TPE: 'tw', TTO: 'tt', TUN: 'tn', TUR: 'tr', UAE: 'ae', UGA: 'ug',
  UKR: 'ua', URU: 'uy', USA: 'us', UZB: 'uz', VEN: 've', VIE: 'vn', ZAM: 'zm', ZIM: 'zw',
};

const NAMES: Record<string, string> = {
  england: 'gb-eng', scotland: 'gb-sct', wales: 'gb-wls', 'northern ireland': 'gb-nir',
  'great britain': 'gb', 'united kingdom': 'gb', uk: 'gb', usa: 'us', 'united states': 'us', 'united states of america': 'us',
  turkey: 'tr', 'türkiye': 'tr', czechia: 'cz', 'czech republic': 'cz', "people's republic of china": 'cn', china: 'cn',
  'south korea': 'kr', 'korea republic': 'kr', 'republic of korea': 'kr', russia: 'ru', 'ivory coast': 'ci',
  "côte d'ivoire": 'ci', netherlands: 'nl', holland: 'nl', iran: 'ir', vietnam: 'vn', taiwan: 'tw', 'chinese taipei': 'tw',
  bosnia: 'ba', 'bosnia and herzegovina': 'ba', 'north macedonia': 'mk', kosovo: 'xk', moldova: 'md',
  'united arab emirates': 'ae', uae: 'ae', 'saudi arabia': 'sa',
};

let english: Map<string, string> | null = null;
function englishNames(): Map<string, string> {
  if (english) return english;
  english = new Map();
  try {
    const dn = new Intl.DisplayNames(['en'], { type: 'region' });
    for (let a = 65; a <= 90; a++)
      for (let b = 65; b <= 90; b++) {
        const code = String.fromCharCode(a, b);
        const name = dn.of(code);
        if (name && name !== code) english.set(name.toLowerCase(), code.toLowerCase());
      }
  } catch {
    /* régi böngésző: a fix táblák még működnek */
  }
  return english;
}

const ISO2 = new Set(
  'ad ae af ag al am ao ar at au az ba bb bd be bf bg bh bo br bs bw by ca ch ci cl cn co cr cu cy cz de dk do dz ec ee eg es et fi fj fr gb ge gh gr gt hk hn hr hu id ie il in iq ir is it jm jo jp ke kg kp kr kw kz lb li lk lt lu lv ma mc md me mk mn mt mx my na ng nl no nz om pa pe ph pk pl pr pt py qa ro rs ru sa se sg si sk sm sn sv sy th tn tr tt tw tz ua ug us uy uz ve vn xk za zm zw'.split(' '),
);

/** A zászló fájlneve (pl. „hu”, „gb-eng”), vagy null. */
export function flagCode(country: string | null | undefined): string | null {
  if (!country) return null;
  const c = country.trim();
  if (/^[A-Z]{3}$/.test(c)) return IOC[c] ?? null;
  const low = c.toLowerCase();
  if (/^[a-z]{2}$/.test(low) && ISO2.has(low)) return low;
  return NAMES[low] ?? englishNames().get(low) ?? null;
}

export function flagUrl(country: string | null | undefined): string | null {
  const code = flagCode(country);
  return code ? `/flags/${code}.svg` : null;
}

const SUB: Record<string, string> = { 'gb-eng': 'Anglia', 'gb-sct': 'Skócia', 'gb-wls': 'Wales', 'gb-nir': 'Észak-Írország' };
/** Az ország magyar neve (pl. „Kanada”), ha felismerjük. */
export function countryName(country: string | null | undefined): string | null {
  const code = flagCode(country);
  if (!code) return null;
  if (SUB[code]) return SUB[code];
  try {
    return new Intl.DisplayNames(['hu'], { type: 'region' }).of(code.toUpperCase()) ?? null;
  } catch {
    return null;
  }
}

const PLACEHOLDER = /^(a (determiner|confirmer|definir)|tbc|tbd|none|null)$/i;

/**
 * 21:52 Laachi: ahol a helyszínből kitalálható, ott legyen ország is (zászlóval).
 * A helyszín darabjaiból kiszűri a helykitöltőket („A DETERMINER”, „TBC”), az amerikai államkódot,
 * és ha a forrás nem adott országot, a helyszín utolsó, országnévként felismert darabjából veszi.
 */
export function placeInfo(venue: string | null | undefined, country: string | null | undefined): { parts: string[]; country: string | null } {
  let c = flagCode(country) ? (country as string) : null;
  const parts: string[] = [];
  for (const raw of (venue ?? '').split(',')) {
    let p = raw.trim();
    if (!p || PLACEHOLDER.test(p)) continue;
    if (/^[A-Z]{2}$/.test(p)) continue; // „Chicago, IL”
    if (flagCode(p) && !/^[A-Z]{3}$/.test(p)) {
      c = c ?? p;
      continue;
    }
    // „Glasgow Scotland”: a végén álló országnév
    const m = /^(.+?)\s+([A-Z][\p{L} ]+)$/u.exec(p);
    if (m && flagCode(m[2]!)) {
      c = c ?? m[2]!;
      p = m[1]!;
    }
    if (!parts.some((x) => x.toLowerCase() === p.toLowerCase())) parts.push(p);
  }
  return { parts, country: c };
}

let hungarian: Map<string, string> | null = null;
/** 22:30 Laachi: magyar országnév (pl. „Horvátország”) → zászlókód; csak pontos egyezés, különben null. */
export function countryFromHu(name: string): string | null {
  if (!hungarian) {
    hungarian = new Map(Object.entries(SUB).map(([k, v]) => [v.toLowerCase(), k]));
    try {
      const dn = new Intl.DisplayNames(['hu'], { type: 'region' });
      for (const code of ISO2) {
        const n = dn.of(code.toUpperCase());
        if (n) hungarian.set(n.toLowerCase(), code);
      }
    } catch {
      /* régi böngésző */
    }
  }
  const low = name.trim().toLowerCase();
  return hungarian.get(low) ?? flagCode(name);
}
