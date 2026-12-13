/**
 * 07:54 Laachi (általános szabály): ha a forrás nem ad országot, a helyszínből (város, csarnok) ismerjük fel.
 * Kulcs: ékezet nélküli, kisbetűs név; érték: ISO-kód (zászlófájl). Csak biztos egyezés: inkább semmi, mint rossz zászló.
 * Új forrásnál a tests/client.test.ts „minden élő helyszínnek van országa” tesztje jelzi a hiányzót.
 */
const PLACES: Record<string, string> = {
  // Téli sport (IBSF, FIL, FIS, IBU, ISU)
  pyeongchang: 'kr', 'park city': 'us', lillehammer: 'no', altenberg: 'de', whistler: 'ca', innsbruck: 'at', igls: 'at', 'cortina d ampezzo': 'it',
  winterberg: 'de', 'st moritz': 'ch', 'st moritz celerina': 'ch', 'saint moritz': 'ch', celerina: 'ch', 'lake placid': 'us', konigssee: 'de', koenigssee: 'de',
  yanqing: 'cn', sigulda: 'lv', oberhof: 'de', 'la plagne': 'fr', 'lake louise': 'ca', 'beaver creek': 'us', 'val d isere': 'fr', 'val gardena': 'it',
  'alta badia': 'it', 'madonna di campiglio': 'it', kitzbuhel: 'at', wengen: 'ch', adelboden: 'ch', schladming: 'at', solden: 'at', levi: 'fi',
  killington: 'us', semmering: 'at', courchevel: 'fr', 'kranjska gora': 'si', 'garmisch partenkirchen': 'de', davos: 'ch', ruka: 'fi', trondheim: 'no',
  lahti: 'fi', holmenkollen: 'no', falun: 'se', planica: 'si', engelberg: 'ch', 'titisee neustadt': 'de', oberstdorf: 'de', bischofshofen: 'at',
  ramsau: 'at', 'val di fiemme': 'it', tesero: 'it', hochfilzen: 'at', ostersund: 'se', anterselva: 'it', antholz: 'it', 'nove mesto': 'cz',
  kontiolahti: 'fi', ruhpolding: 'de', 'le grand bornand': 'fr', sapporo: 'jp', calgary: 'ca', heerenveen: 'nl', inzell: 'de', livigno: 'it',
  bormio: 'it', predazzo: 'it', 'copper mountain': 'us', carezza: 'it', laax: 'ch', 'mammoth mountain': 'us', zakopane: 'pl', wisla: 'pl', 'st anton': 'at',
  dusanbe: 'tj', dushanbe: 'tj',
  // Terepfutás (UCI CX vk, X2O, Superprestige; a TV-cím csak a várost adja)
  glasgow: 'gb-sct', hofstade: 'be', loenhout: 'be', 'heusden zolder': 'be', gavere: 'be', namur: 'be', koksijde: 'be', zonhoven: 'be', dendermonde: 'be', diegem: 'be', baal: 'be', hulst: 'nl', hoogerheide: 'nl', benidorm: 'es',
  // Nagyvárosok (ESPN, WTA, Euroliga)
  paris: 'fr', villeurbanne: 'fr', lyon: 'fr', london: 'gb-eng', manchester: 'gb-eng', 'new york': 'us', brooklyn: 'us', 'los angeles': 'us', inglewood: 'us',
  'san francisco': 'us', sacramento: 'us', portland: 'us', phoenix: 'us', 'salt lake city': 'us', denver: 'us', dallas: 'us', houston: 'us', 'san antonio': 'us',
  'oklahoma city': 'us', memphis: 'us', 'new orleans': 'us', minneapolis: 'us', milwaukee: 'us', chicago: 'us', detroit: 'us', cleveland: 'us', indianapolis: 'us',
  atlanta: 'us', charlotte: 'us', orlando: 'us', miami: 'us', washington: 'us', philadelphia: 'us', boston: 'us', toronto: 'ca', quito: 'ec',
  sofia: 'bg', belgrade: 'rs', athens: 'gr', piraeus: 'gr', istanbul: 'tr', kaunas: 'lt', munich: 'de', madrid: 'es', barcelona: 'es', valencia: 'es',
  vitoria: 'es', milan: 'it', bologna: 'it', dubai: 'ae', limassol: 'cy', 'hong kong': 'hk', kowloon: 'hk',
  // Euroliga-csarnokok (a forrás csak a csarnok nevét adja)
  'accor arena': 'fr', 'adidas arena': 'fr', astroballe: 'fr', 'ldlc arena': 'fr', 'belgrade arena': 'rs', 'bmw park': 'de', 'sap garden': 'de',
  'buesa arena': 'es', 'movistar arena': 'es', 'palau blaugrana': 'es', 'roig arena': 'es', 'coca cola arena': 'ae', 'peace and friendship stadium': 'gr',
  'sunel arena': 'gr', 'telekom center athens': 'gr', 'spyros kyprianou athletic center': 'cy', 'turkcell basketball development center': 'tr',
  'ulker sports and event hall': 'tr', 'unipol forum': 'it', 'unipol hall': 'it', 'zalgirio arena': 'lt',
};

const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

/** A helyszín országa (ISO-kód) a város vagy a csarnok nevéből; a végéről indul („Ball Arena, Denver” → Denver). */
export function countryOfPlace(venue: string | null | undefined): string | null {
  if (!venue) return null;
  const parts = venue.split(/,| - |\(|\)/).map(norm).filter(Boolean).reverse();
  for (const p of parts) {
    if (PLACES[p]) return PLACES[p];
    // „Arena 8888 Sofia”, „Telekom Center Athens”: a végén álló városnév
    const w = p.split(' ');
    for (let i = 1; i < w.length; i++) {
      const tail = w.slice(i).join(' ');
      if (PLACES[tail]) return PLACES[tail];
    }
  }
  return null;
}

/**
 * 12-13 Laachi: a TV-műsor címében álló város („Alpesi sí: Világkupa Val d'Isere férfiak – Műlesiklás”) a kártya helyszínsávjába
 * való, nem a címbe. A port.hu ezt nem adja külön mezőben, ezért a cím szerkezetéből vesszük ki: versenytípus után álló
 * nagybetűs szavak, amelyeket a nem („férfiak”, „nők”, „vegyes”) vagy a „ – ” követ; illetve a „Férfi verseny - Glasgow” vége.
 * A név az adatbázisban változatlan marad (a TV-összevonás a városra is támaszkodik), csak a kártya címe és a helyszín változik.
 */
const KIND = String.raw`(?:Világkupa|World Masters|Grand Slam|X2O|Superprestige|Exact Cross)`;
const WORD = String.raw`\p{Lu}[\p{L}'’.-]*`;
const PLACE_RE = String.raw`${WORD}(?:\s+(?:${WORD}|d['’]\p{Lu}[\p{L}-]*|di|de|del|da|la|le|am|an|im))*`;
/** Ezek nem helynevek, ha a versenytípus után állnak. */
const NOT_PLACE = /^(Döntő|Szuperdöntő|Final|Finals|Gála|Selejtező|Csapat|Egyéni|Páros|Sprint|Futam)$/i;
const AFTER_KIND = new RegExp(String.raw`(?<![\p{L}])(${KIND})\s+(${PLACE_RE})(?=\s+(?:férfiak|férfi|nők|női|vegyes)(?![\p{L}])|\s+[–-]\s|$)`, 'u');
const TRAILING = new RegExp(String.raw`^(.+?(?:verseny|futam))\s+-\s+(${PLACE_RE})$`, 'iu');

export function tvTitlePlace(name: string): { place: string; name: string } | null {
  const m = AFTER_KIND.exec(name);
  if (m && !NOT_PLACE.test(m[2]!.split(/\s+/)[0]!)) {
    const rest = (name.slice(0, m.index) + m[1] + name.slice(m.index + m[0].length)).replace(/\s{2,}/g, ' ').trim();
    return { place: m[2]!, name: rest };
  }
  const t = TRAILING.exec(name);
  if (t && !NOT_PLACE.test(t[2]!)) return { place: t[2]!, name: t[1]!.trim() };
  return null;
}
