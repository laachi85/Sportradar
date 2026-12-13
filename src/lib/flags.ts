/**
 * Országnév vagy -kód → zászlófájl (public/flags, circle-flags, MIT).
 * A források vegyesen adnak NOB-kódot (GER, SUI), ISO-kódot és angol nevet (Spain, Türkiye).
 * Ha nem ismerjük fel, nincs zászló: inkább semmi, mint rossz zászló.
 */
import { IOC } from '../../shared/ioc';
import { countryOfPlace } from '../../shared/places';

const NAMES: Record<string, string> = {
  england: 'gb-eng', scotland: 'gb-sct', wales: 'gb-wls', 'northern ireland': 'gb-nir',
  'great britain': 'gb', 'united kingdom': 'gb', uk: 'gb', usa: 'us', 'united states': 'us', 'united states of america': 'us',
  turkey: 'tr', 'türkiye': 'tr', czechia: 'cz', 'czech republic': 'cz', "people's republic of china": 'cn', china: 'cn',
  'south korea': 'kr', 'korea republic': 'kr', 'republic of korea': 'kr', russia: 'ru', 'ivory coast': 'ci',
  "côte d'ivoire": 'ci', netherlands: 'nl', holland: 'nl', iran: 'ir', vietnam: 'vn', taiwan: 'tw', 'chinese taipei': 'tw',
  bosnia: 'ba', 'bosnia and herzegovina': 'ba', 'north macedonia': 'mk', kosovo: 'xk', moldova: 'md',
  'republic of ireland': 'ie', 'ir iran': 'ir', 'curacao': 'cw', 'curaçao': 'cw', 'cape verde': 'cv', 'cabo verde': 'cv', 'dr congo': 'cd', 'congo dr': 'cd',
  'united arab emirates': 'ae', uae: 'ae', 'saudi arabia': 'sa', 'hong kong': 'hk', 'hong kong, china': 'hk',
};
/** Brit nemzetek NOB-on kívüli háromjegyű kódja (UEFA: ENG, SCO…). */
const UK3: Record<string, string> = { ENG: 'gb-eng', SCO: 'gb-sct', WAL: 'gb-wls', NIR: 'gb-nir' };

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
  'ad ae af ag al am ao ar at au az ba bb bd be bf bg bh bo br bs bw by ca ch ci cl cn co cr cu cy cz de dk do dz ec ee eg es et fi fj fr gb ge gh gr gt hk hn hr hu id ie il in iq ir is it jm jo jp ke kg kp kr kw kz lb li lk lt lu lv ma mc md me mk mn mt mx my na ng nl no nz om pa pe ph pk pl pr pt py qa ro rs ru sa se sg si sk sm sn sv sy th tj tn tr tt tw tz ua ug us uy uz ve vn xk za zm zw'.split(' '),
);

/** A zászló fájlneve (pl. „hu”, „gb-eng”), vagy null. */
export function flagCode(country: string | null | undefined): string | null {
  if (!country) return null;
  const c = country.trim();
  if (/^[A-Z]{3}$/.test(c)) return IOC[c] ?? UK3[c] ?? null;
  const low = c.toLowerCase();
  if (/^[a-z]{2}$/.test(low) && ISO2.has(low)) return low;
  if (/^gb-(eng|sct|wls|nir)$/.test(low)) return low;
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
  // 07:54 Laachi: általános szabály — ha a forrás nem adott országot, a városból vagy a csarnokból ismerjük fel.
  return { parts, country: c ?? countryOfPlace(venue) };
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

/**
 * 12-13 Laachi: a válogatottak neve magyarul („Hungary” → „Magyarország”). Csak a pontosan felismert angol
 * országnevet fordítjuk; a kódot („HUN”), a klubnevet és minden mást változatlanul hagyunk.
 */
/** A sportsajtó rövidebb, megszokott alakja. */
const HU_SPORT: Record<string, string> = { us: 'USA', fo: 'Feröer' };

export function huNationName(name: string): string | null {
  const low = name.trim().toLowerCase();
  const code = NAMES[low] ?? (/^[a-z]{2,3}$/.test(low) ? undefined : englishNames().get(low));
  if (!code) return null;
  if (SUB[code]) return SUB[code];
  if (HU_SPORT[code]) return HU_SPORT[code];
  try {
    const hu = new Intl.DisplayNames(['hu'], { type: 'region' }).of(code.toUpperCase());
    return hu && hu !== code.toUpperCase() ? hu : null;
  } catch {
    return null;
  }
}
