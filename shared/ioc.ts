/** NOB-kód → ISO 3166-1 alpha-2 (kisbetűs), a zászlókhoz és a magyar országnevekhez. */
export const IOC: Record<string, string> = {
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

/** NOB-kód → magyar országnév (pl. „NED” → „Hollandia”), ha ismert. */
export function huCountryFromIoc(code: string): string | null {
  const iso = IOC[code.toUpperCase()];
  if (!iso) return null;
  try {
    return new Intl.DisplayNames(['hu'], { type: 'region' }).of(iso.toUpperCase()) ?? null;
  } catch {
    return null;
  }
}
