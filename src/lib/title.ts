import { SERIES, sportById } from '../../shared/catalog';
import type { Broadcast, SportEvent } from '../../shared/types';
import { HAS_STAGE } from '../../shared/stage';
import { seriesLabel } from './ui';
import { flagCode, placeInfo } from './flags';
import { tvTitlePlace } from '../../shared/places';

/**
 * 21:24 Laachi: egységes cím, hierarchikus kiegészítő szöveg, nincs duplikáció („Darts · Darts:”),
 * és minden kártyán ott a sportág („NBA · Kosárlabda”).
 *
 * Kártya: fejléc = sorozat · sportág, cím = egy fő név (verseny vagy „A – B”), alcím = forduló, nap, szakasz.
 */

/** A sportág szava a fejlécben, ha a sorozat neve maga nem mondja meg. */
const SPORT_WORD: Record<string, string> = { ijf: 'Cselgáncs', ufc: 'MMA' };

/** 21:52 Laachi: egységes nevezéktan — a fejléc mindig „Szervező · Szakág”, a cím a verseny típusa. */
const KICK: Record<string, [string, string]> = {
  'fis-al': ['FIS', 'Alpesi sí'], 'fis-cc': ['FIS', 'Sífutás'], 'fis-jp': ['FIS', 'Síugrás'], 'fis-nk': ['FIS', 'Északi összetett'],
  'fis-fs': ['FIS', 'Freestyle sí'], 'fis-sb': ['FIS', 'Snowboard'], 'ibu-wc': ['IBU', 'Biatlon'], 'ibu-ch': ['IBU', 'Biatlon'],
  'isu-fs': ['ISU', 'Műkorcsolya'], 'isu-ss': ['ISU', 'Gyorskorcsolya'], 'isu-st': ['ISU', 'Rövidpálya'],
  'wa-swimming': ['World Aquatics', 'Úszás'], 'wa-openwater': ['World Aquatics', 'Nyíltvízi úszás'], 'wa-diving': ['World Aquatics', 'Műugrás'],
  'wa-artistic': ['World Aquatics', 'Szinkronúszás'], 'wa-waterpolo': ['World Aquatics', 'Vízilabda'], 'wa-championships': ['World Aquatics', 'Vizes sportok'],
  'uci-road': ['UCI', 'Országúti kerékpár'], 'uci-cx': ['UCI', 'Ciklokrossz'], 'uci-track': ['UCI', 'Pályakerékpár'], 'uci-mtb': ['UCI', 'Hegyikerékpár'],
  'uci-bmx': ['UCI', 'BMX'], 'uci-gravel': ['UCI', 'Gravel'], 'athletics-champs': ['World Athletics', 'Atlétika'], 'athletics-other': ['World Athletics', 'Atlétika'],
  'athletics-road': ['World Athletics', 'Országúti futás'], 'diamond-league': ['Gyémánt Liga', 'Atlétika'],
  // 00:13 Laachi: a követési lista hosszú neve („PDC (vb, Premier League, tévés…)”) nem fejléc — rövid szervező + szakág.
  pdc: ['PDC', 'Darts'], wst: ['WST', 'Snooker'], ehf: ['EHF', 'Kézilabda'], fie: ['FIE', 'Vívás'], uipm: ['UIPM', 'Öttusa'],
  ijf: ['IJF', 'Cselgáncs'], uww: ['UWW', 'Birkózás'], ibsf: ['IBSF', 'Bob, szkeleton'], 'ibsf-ec': ['IBSF', 'Bob, szkeleton'], fil: ['FIL', 'Szánkó'], curling: ['World Curling', 'Curling'],
  'wsl-ct': ['WSL', 'Szörf'], wec: ['FIA WEC', 'Hosszútávú autóverseny'], worldsbk: ['WorldSBK', 'Superbike'],
  'hun-wp-men': ['MVLSZ', 'Vízilabda'], 'hun-wp-women': ['MVLSZ', 'Vízilabda'], 'hun-wp-cup-men': ['MVLSZ', 'Vízilabda'], 'hun-wp-cup-women': ['MVLSZ', 'Vízilabda'], 'hun-hockey': ['MJSZ', 'Jégkorong'], 'hun-hockey-cup': ['MJSZ', 'Jégkorong'], 'hun-bb-men': ['MKOSZ', 'Kosárlabda'], 'hun-bb-women': ['MKOSZ', 'Kosárlabda'], 'hun-nb2': ['MLSZ', 'Labdarúgás'], 'hun-soccer-women': ['MLSZ', 'Labdarúgás'], 'hun-futsal-men': ['MLSZ', 'Futsal'], 'hun-futsal-women': ['MLSZ', 'Futsal'],
  'hun-hb-men': ['MKSZ', 'Kézilabda'], 'hun-hb-women': ['MKSZ', 'Kézilabda'], 'hun-vb-men': ['MRSZ', 'Röplabda'], 'hun-vb-women': ['MRSZ', 'Röplabda'],
  'cev-cl': ['CEV', 'Röplabda'], 'cev-cups': ['CEV', 'Röplabda'], 'cev-nt': ['CEV', 'Röplabda'], 'cev-beach': ['CEV', 'Strandröplabda'],
  'fig-artistic': ['FIG', 'Szertorna'], 'fig-rhythmic': ['FIG', 'Ritmikus gimnasztika'], 'fig-trampoline': ['FIG', 'Gumiasztal'], 'fig-other': ['FIG', 'Torna'],
  'climbing-wc': ['World Climbing', 'Sportmászás'], 'climbing-champs': ['World Climbing', 'Sportmászás'],
  'canoe-world': ['Paddle Worldwide', 'Kajak-kenu'], 'canoe-euro': ['Paddle Europe', 'Kajak-kenu'], 'canoe-ob': ['MKKSZ', 'Kajak-kenu'],
  'tt-world': ['ITTF', 'Asztalitenisz'], 'tt-euro': ['ETTU', 'Asztalitenisz'], 'tt-wtt': ['WTT', 'Asztalitenisz'], 'tt-hun': ['MOATSZ', 'Asztalitenisz'],
  'rowing-intl': ['World Rowing', 'Evezés'], 'rowing-hun': ['MESZ', 'Evezés'],
  'archery-champs': ['World Archery', 'Íjászat'], 'archery-wc': ['World Archery', 'Íjászat'],
  'issf-champs': ['ISSF', 'Sportlövészet'], 'issf-wc': ['ISSF', 'Sportlövészet'],
  'iwf-champs': ['IWF', 'Súlyemelés'], 'iwf-qual': ['IWF', 'Súlyemelés'],
  'tri-champs': ['World Triathlon', 'Triatlon'], 'tri-wtcs': ['World Triathlon', 'Triatlon'], 'tri-wc': ['World Triathlon', 'Triatlon'], 'tri-t100': ['T100', 'Triatlon'], 'fei-champs': ['FEI', 'Lovassport'], 'fei-wc': ['FEI', 'Lovassport'], sailgp: ['SailGP', 'Vitorlázás'], 'bwf-champs': ['BWF', 'Tollaslabda'], 'bwf-tour': ['BWF World Tour', 'Tollaslabda'], 'bwf-hun': ['BWF', 'Tollaslabda'], 'psa-champs': ['PSA', 'Squash'], 'psa-tour': ['PSA World Tour', 'Squash'], 'cricket-intl': ['ICC', 'Krikett'], 'cricket-league': ['', 'Krikett'], 'tkd-champs': ['World Taekwondo', 'Taekwondo'], 'tkd-gp': ['World Taekwondo', 'Taekwondo'], wrc: ['WRC', 'Rali'], 'fih-pro-league': ['FIH Pro League', 'Gyephoki'], 'fih-champs': ['', 'Gyephoki'], 'fih-club': ['EuroHockey', 'Gyephoki'], f2: ['FIA', 'Motorsport'], f3: ['FIA', 'Motorsport'],
};
/** Ha a névből csak a helyszín marad (FIS: „Adelboden”), ez a cím. */
const DEFAULT_TYPE: Record<string, string> = {
  'fis-al': 'Világkupa', 'fis-cc': 'Világkupa', 'fis-jp': 'Világkupa', 'fis-nk': 'Világkupa', 'fis-fs': 'Világkupa', 'fis-sb': 'Világkupa',
  'ibu-wc': 'Világkupa', 'ibu-ch': 'Világbajnokság', 'isu-ss': 'Világkupa', 'isu-st': 'World Tour', 'isu-fs': 'Grand Prix',
};

/** Angol versenytípus → magyar (a hosszabb előbb). A tulajdonnevek (Tour de France, Golden Gala) maradnak. */
const TYPES: [RegExp, string][] = [
  [/\bWorld Athletics Road Running Championships\b/i, 'országúti futó-világbajnokság'],
  [/\bWorld Athletics Championships\b/i, 'atlétikai világbajnokság'],
  [/\b(?:SPAR )?European Cross Country Championships\b/i, 'mezeifutó-Európa-bajnokság'],
  [/\bSouth American Cross Country Championships\b/i, 'dél-amerikai mezeifutó-bajnokság'],
  [/\bAsian Athletics Championships\b/i, 'atlétikai Ázsia-bajnokság'],
  [/\bHigh Diving World Cup\b/i, 'szupertoronyugró-világkupa'],
  [/\bYouth Artistic Swimming Championships\b/i, 'ifjúsági szinkronúszó-világbajnokság'],
  [/\bArtistic Swimming World Cup\b/i, 'szinkronúszó-világkupa'],
  [/\bOpen Water Swimming World Cup\b/i, 'nyíltvízi úszó-világkupa'],
  [/\bJunior Swimming Championships\b/i, 'junior úszó-világbajnokság'],
  [/\bSwimming Championships \(25m\)/i, 'rövidpályás úszó-világbajnokság'],
  [/\bSwimming World Cup\b/i, 'úszó-világkupa'],
  [/\bDiving World Cup\b/i, 'műugró-világkupa'],
  [/\bWater Polo World Cup\b/i, 'vízilabda-világkupa'],
  [/^Championships\b/i, 'vizes világbajnokság'],
  [/\bU20 Water Polo Championships\b/i, 'U20-as vízilabda-világbajnokság'],
  [/\bCyclo-cross World Championships\b/i, 'ciklokrossz-világbajnokság'],
  [/\bCyclo-cross World Cup\b/i, 'ciklokrossz-világkupa'],
  [/\bBMX Racing World Cup\b/i, 'BMX-világkupa'],
  [/\bMountain Bike World Cup\b/i, 'hegyikerékpáros világkupa'],
  [/\bTrack World Cup\b/i, 'pályakerékpáros világkupa'],
];
const SUBS: Record<string, string> = { road: 'Országúti', track: 'Pálya', gravel: 'Gravel', 'bmx racing': 'BMX', 'mountain bike': 'Hegyikerékpár' };
/** A fejlécben már ott álló sportág szava a név elején („Biatlon Világkupa”, „Öttusa-világbajnokság”). */
const LEAD = /^(Biatlon|Gyorskorcsolya|Rövidpálya|Műkorcsolya|Cselgáncs|Öttusa|Olimpia, öttusa)(?:[-\s:]+|$)/i;

/** Többnapos/egész napos verseny nevének egységesítése: { title, sub }; a helyszín a helyszínsorba kerül. */
function compName(e: Pick<SportEvent, 'name' | 'series' | 'venue' | 'country'>): { title: string; sub: string } {
  const pi = placeInfo(e.venue, e.country);
  const places = [...pi.parts, pi.country ?? ''].filter(Boolean).map(fold);
  const isPlace = (x: string) => !!x.trim() && (places.includes(fold(x.trim())) || !!flagCode(x.trim()));
  let n = e.name.replace(/^World Aquatics\s+/i, '').replace(/[’]/g, "'").replace(/,\s*[A-Z]{2}$/, '').trim();
  const subs: string[] = [];
  let g = '';
  n = n.replace(/\s+-\s+Hosted by .*$/i, '').replace(/^Championships\s+-\s+[^–]+?(?=\s+–|$)/, 'Championships');
  n = n.replace(/\s+20\d\d(?:\/\d\d)?\b/g, '');
  n = n.replace(/^(?:[IVXLC]+|\d+(?:st|nd|rd|th|\.|\.º|°)?)\s+(?=\p{Lu})/u, '');
  // „ · Orléans”, „: Hochfilzen”, „ - Budapest”: ha hely, kimarad
  let m = /^(.+?)\s*(?:·|:|\s-\s)\s*([^·:]+)$/.exec(n);
  if (m && isPlace(m[2]!)) n = m[1]!;
  m = /^(.+?),\s*Division (\d+)$/i.exec(n);
  if (m) { n = m[1]!; subs.push(`${m[2]}. divízió`); }
  m = /^(.+?)\s+-\s+(Super Final|Final)$/i.exec(n);
  if (m) { n = m[1]!; subs.push(/super/i.test(m[2]!) ? 'Szuperdöntő' : 'Döntő'); }
  m = /^(.+?)\s+(?:-\s+Round\s+|#)(\d+)(?:,\s*(.+))?$/i.exec(n);
  if (m) { n = m[1]!; subs.unshift(`${m[2]}. forduló`); }
  m = /^(.+?)\s+(\d+)\.:?$/.exec(n) ?? /^(.+?)\s+(\d+)\.$/.exec(n);
  if (m) { n = m[1]!; subs.unshift(`${m[2]}. forduló`); }
  m = /^Kerékpáros vb\s+–\s+(.+)$/.exec(n);
  if (m) {
    n = 'Kerékpáros vb';
    const [a, ...rest] = m[1]!.split(' - ');
    subs.push([SUBS[fold(a!)] ?? a!, ...rest].join(' · '));
  }
  m = /^(.+?),\s*(férfi|női)$/i.exec(n);
  if (m) { n = m[1]!; g = cap(m[2]!.toLowerCase()); }
  m = /^(.+?)\s*\(női\)$/i.exec(n);
  if (m) { n = m[1]!; g = 'Női'; }
  m = /^(Men's|Women's)\s+(.+)$/i.exec(n);
  if (m) { g = /^women/i.test(m[1]!) ? 'Női' : 'Férfi'; n = m[2]!; }
  let typed = /világkupa|grand prix/i.test(n);
  for (const [re, hu] of TYPES)
    if (re.test(n)) {
      n = n.replace(re, hu).trim();
      typed = true;
      break;
    }
  if (typed) {
    // „Atlétikai világbajnokság Beijing” → a hely a helyszínsorba; „… – DHI” → alcím
    const tail = /^(.+?)\s+(\p{Lu}[\p{L}-]*(?:\s\p{Lu}[\p{L}-]*)?)$/u.exec(n);
    if (tail && isPlace(tail[2]!)) n = tail[1]!;
    const d = /^(.+?)\s+[–-]\s+(.+)$/.exec(n);
    if (d) {
      n = d[1]!;
      subs.push(d[2]!);
    }
  } else if (g) {
    // tulajdonnév („Ronde van Vlaanderen (női)”): a név marad, a nem az alcímbe
    subs.push(g);
    g = '';
  }
  n = n.replace(LEAD, (_all, w: string) => (/olimpia/i.test(w) ? 'Olimpia ' : '')).trim();
  // „Paris Grand Slam”, „Hungary Grand Slam”: a hely a helyszínsorban
  m = /^(\p{Lu}[\p{L}-]+(?:\s\p{Lu}[\p{L}-]+)?)\s+(Grand Slam|Grand Prix)$/u.exec(n);
  if (m && isPlace(m[1]!)) n = m[2]!;
  if (!n || (isPlace(n) && !/\btour\b/i.test(n))) n = DEFAULT_TYPE[e.series] ?? n;
  if (g && !/^.[\p{Lu}\d]/u.test(n)) n = n.charAt(0).toLocaleLowerCase('hu') + n.slice(1);
  const title = cap([g, n].filter(Boolean).join(' ').replace(/\s+/g, ' ').trim());
  return { title, sub: subs.join(' · ') };
}
/** Ezeknek a sorozatoknak a rövid neve már maga a sportág (Alpesi sí Vk, Formula–1, Úszás…). */
const NAMES_SPORT = /^(fis-|ibu-|isu-|wa-|athletics-|winter-tv$|f1$|motogp$|indycar$|nascar$|uci-cx$|uci-bmx$|uci-gravel$)/;

const cap = (s: string) => s.charAt(0).toLocaleUpperCase('hu') + s.slice(1);
const fold = (s: string) => s.toLocaleLowerCase('hu').normalize('NFD').replace(/\p{M}/gu, '');

export interface TitleParts {
  /** Fejléc első tagja (szervező/sorozat), üres, ha nincs ilyen. */
  league: string;
  /** Fejléc második tagja: sportág vagy szakág. */
  sport: string;
  title: string;
  sub: string;
  /** 22:30 Laachi: ha a cím két fél összecsapása (A – B, A vs B), a két fél neve. */
  sides?: [string, string];
}

const STAGE = /\s+(nyolcaddöntő|negyeddöntő|elődöntő|középdöntő|bronzmérkőzés|döntő|csoportmérkőzés)$/i;

/** „A - B, 12. forduló mérkőzés” → { match: „A – B”, stage: „12. forduló” }; nem párosítás → null. */
function matchup(s: string): { match: string; stage: string } | null {
  let t = s.replace(/\s+mérkőzés$/i, '').trim();
  let stage = '';
  const pre = /^([^:]{2,30}):\s+(.+)$/.exec(t);
  if (pre && / - /.test(pre[2]!)) {
    stage = pre[1]!;
    t = pre[2]!;
  }
  const post = /,\s*([^,]*\d+\.\s*(forduló|nap|kör|játéknap))$/i.exec(t);
  if (post) {
    stage = [stage, post[1]].filter(Boolean).join(' · ');
    t = t.slice(0, post.index);
  }
  const st = STAGE.exec(t);
  if (st) {
    stage = [stage, cap(st[1]!)].filter(Boolean).join(' · ');
    t = t.slice(0, st.index);
  }
  const sides = t.split(' - ');
  if (sides.length !== 2 || sides.some((x) => !x.trim())) return null;
  // „Női verseny - Glasgow” nem párosítás
  if (sides.some((x) => /^(férfi|női|vegyes)\b|verseny/i.test(x.trim()))) return null;
  return { match: sides.map((x) => x.trim()).join(' – '), stage };
}

export function titleParts(e: Pick<SportEvent, 'name' | 'series' | 'sport' | 'venue' | 'participants'> & Partial<Pick<SportEvent, 'country' | 'allDay' | 'startDate' | 'endDate' | 'source'>>): TitleParts {
  // 12-13 Laachi: a TV-cím városa („Világkupa Davos férfiak”) a helyszínsávban áll, a címből kimarad.
  const tvp = e.source === 'porthu' ? tvTitlePlace(e.name) : null;
  if (tvp) e = { ...e, name: tvp.name };
  const s = SERIES.find((x) => x.id === e.series);
  const tv = !!s?.tvOnly;
  const sportName = sportById(e.sport).name;
  const kk = KICK[e.series];
  let league = tv ? '' : kk ? kk[0] : seriesLabel(e);
  let sport = kk ? kk[1] : (SPORT_WORD[e.series] ?? sportName);
  // Verseny (egész napos / többnapos, nem párosítás): egységes név
  if (!tv && e.participants.length !== 2 && (e.allDay || (e.startDate && e.endDate && e.startDate !== e.endDate) || DEFAULT_TYPE[e.series])) {
    // FIS-futam: „Alta Badia: férfi műlesiklás”; ISU: „Stavanger: Női 500 m” (23:09 Laachi: a város helyszín, nem cím)
    const pre0 = /^([^:–\d]{2,32}):\s+/.exec(e.name)?.[1];
    const vPlace = (e.venue?.split(',')[0] ?? '').trim();
    // 12-13 16:28 Laachi: a napra pontos FIS-futam („Titisee-Neustadt: női egyéni verseny”, „Crans Montana, vb: …”) is futam,
    // a város a helyszínsorban áll, nem a címben.
    const prePlace = pre0 && vPlace && fold(pre0.replace(/,\s*vb$/i, '')) === fold(vPlace);
    const isRace = !!prePlace || (!e.allDay && /:\s+\p{Ll}/u.test(e.name));
    if (!isRace) {
      // „Snooker: Scottish Open” a „WST · Snooker” fejléc alatt: a szakág nem ismétlődik a címben
      const nm = pre0 && (fold(pre0) === fold(sport) || fold(pre0) === fold(sportName)) ? e.name.replace(/^[^:]+:\s+/, '') : e.name;
      const c = compName({ name: nm, series: e.series, venue: e.venue, country: e.country ?? null });
      return { league, sport, title: c.title, sub: c.sub };
    }
  }
  let name = e.name.trim();
  let worldChamps = false;
  // Teniszmeccs: „Torna · kör: A – B” → cím a párosítás, alcím a torna és a kör.
  if (!tv && e.participants.length === 2) {
    const st = /^(.+?):\s+(\S.* – .+)$/.exec(name);
    if (st) return { league, sport, title: st[2]!.trim(), sub: cap(st[1]!.trim()) };
  }
  const place = e.venue ? (e.venue.split(',')[0] ?? '').trim() : '';

  // „Előtag: maradék” — TV-műsornál a szakág (Darts, Ciklokrossz), máshol a sorozat vagy a helyszín ismétlése.
  const m = /^([^:–\d]{2,32}):\s+(.+)$/.exec(name);
  if (m) {
    const [, pre, rest] = m as unknown as [string, string, string];
    const fp = fold(pre);
    if (tv) {
      sport = cap(pre.replace(/\s+(férfi|női)$/i, ''));
      name = rest;
    } else if (place && fold(pre.replace(/,\s*vb$/i, '')) === fold(place)) {
      // FIS: „Alta Badia: férfi műlesiklás” → cím a szám, a helyszín a pin sorban; „Crans Montana, vb: …” → alcím a vb
      name = cap(rest);
      if (/,\s*vb$/i.test(pre)) worldChamps = true;
    } else if (fold(pre) === fold(KICK[e.series]?.[1] ?? '') || fold(pre) === fold(sportName)) {
      // „Snooker: Scottish Open” a „WST · Snooker” fejléc alatt
      name = rest;
    } else if (fold(league).split(' ')[0] && fp.startsWith(fold(league).split(' ')[0]!)) {
      // „Biatlon Világkupa: Hochfilzen” a „Biatlon Vk” fejléc alatt
      name = rest;
    }
  }
  // „Vízilabda Bajnokok Ligája”, „Műkorcsolya és Jégtánc Grand Prix”: a sportág szava a fejlécben már ott van
  if (tv) {
    const sw = new RegExp(`^${sportName}(?:,|\\s+és\\s+\\S+)?\\s+`, 'i');
    if (sw.test(name)) name = name.replace(sw, '');
  }

  let title = name;
  let sub = '';
  const two = e.participants.length === 2;
  if (!two || tv) {
    const i = name.indexOf(' – ');
    if (i > 0) {
      const head = name.slice(0, i).trim();
      const tail = name.slice(i + 3).trim();
      const mu = matchup(tail);
      if (mu) {
        title = mu.match;
        sub = [head, mu.stage].filter(Boolean).join(' · ');
      } else {
        title = head;
        sub = tail;
      }
    } else if (tv) {
      const parts = name.split(' - ');
      if (parts.length >= 3) {
        const mu = matchup(parts.slice(1).join(' - '));
        if (mu) {
          title = mu.match;
          sub = [parts[0]!.trim(), mu.stage].filter(Boolean).join(' · ');
        }
      } else {
        const mu = matchup(name);
        if (mu) {
          title = mu.match;
          sub = mu.stage;
        }
      }
    }
  }
  if (!two) {
    const vs = /^(?:(.+?):\s+)?(.+?)\s+vs\.?\s+(.+)$/i.exec(name);
    if (vs) {
      title = `${vs[2]!.trim()} – ${vs[3]!.trim()}`;
      sub = vs[1] ? vs[1].trim() : sub;
    }
  }
  // 23:17 Laachi: a város helyszín, nem cím — ha a TV-műsor a versenyhez kapcsolódott (van helyszíne), a város kikerül a címből.
  if (tv && e.venue && !title.includes(' – ')) {
    for (const pl of placeInfo(e.venue, e.country ?? null).parts) {
      const re = new RegExp(`(?:\\s*[-–,]\\s*)?(?<![\\p{L}])${pl.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\p{L}])(?:\\s*[-–,]\\s*)?`, 'giu');
      const strip = (x: string) => x.replace(re, ' ').replace(/\s{2,}/g, ' ').trim();
      const t2 = strip(title);
      if (t2.length >= 3) title = t2;
      sub = strip(sub);
    }
  }
  if (worldChamps) sub = [sub, 'Világbajnokság'].filter(Boolean).join(' · ');
  title = cap(title.replace(/\s+mérkőzés$/i, ''));
  sub = cap(sub);
  const sd = title.split(' – ');
  const sides: [string, string] | undefined = !two && sd.length === 2 && sd.every((x) => x.trim()) ? [sd[0]!.trim(), sd[1]!.trim()] : undefined;

  // A fejléc két tagja ne mondja ugyanazt („Alpesi sí Vk · Téli sportok” helyett csak „Alpesi sí Vk”).
  if (!kk && (NAMES_SPORT.test(e.series) || fold(league) === fold(sport))) sport = league ? '' : sport;
  if (!league && !sport) sport = sportName;
  if (fold(sub) === fold(league) || fold(sub) === fold(sport)) sub = '';
  return sides ? { league, sport, title, sub, sides } : { league, sport, title, sub };
}

/** Egy sorban: „NBA · Kosárlabda”. */
export const kicker = (t: TitleParts) => [t.league, t.sport].filter(Boolean).join(' · ');

/** A TV-műsor címéből a szakasz: „K&H Liga, férfiak – Dabas - NEKA, 12. forduló” → „12. forduló”. */
export function tvStage(programTitle: string): string {
  const t = programTitle.replace(/^[^:–]{2,32}:\s+(?=.* – )/, '');
  const i = t.indexOf(' – ');
  return (i > 0 ? matchup(t.slice(i + 3)) : matchup(t))?.stage ?? '';
}

/**
 * 12-13 Laachi: hol tart a sorozat. Ha a hivatalos forrás nem adja a szakaszt (EHF), de a meccs közvetítésének címe igen
 * („… Németország - Franciaország középdöntő mérkőzés”), a kártya alcíme abból kapja.
 */
export function addTvStages(events: SportEvent[], broadcasts: Broadcast[]): SportEvent[] {
  const byEvent = new Map<string, string>();
  for (const b of broadcasts) if (!byEvent.has(b.eventId)) {
    const st = tvStage(b.programTitle);
    if (st) byEvent.set(b.eventId, st);
  }
  if (!byEvent.size) return events;
  return events.map((e) => {
    const st = byEvent.get(e.id);
    if (!st || e.source === 'porthu' || e.participants.length !== 2 || HAS_STAGE.test(titleParts(e).sub)) return e;
    const m = /^(.+?):\s+(\S.* – .+)$/.exec(e.name);
    return { ...e, name: m ? `${m[1]} · ${st}: ${m[2]}` : `${st}: ${e.name}` };
  });
}
