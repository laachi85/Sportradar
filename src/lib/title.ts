import { SERIES, sportById } from '../../shared/catalog';
import type { SportEvent } from '../../shared/types';
import { seriesLabel } from './ui';

/**
 * 21:24 Laachi: egységes cím, hierarchikus kiegészítő szöveg, nincs duplikáció („Darts · Darts:”),
 * és minden kártyán ott a sportág („NBA · Kosárlabda”).
 *
 * Kártya: fejléc = sorozat · sportág, cím = egy fő név (verseny vagy „A – B”), alcím = forduló, nap, szakasz.
 */

/** A sportág szava a fejlécben, ha a sorozat neve maga nem mondja meg. */
const SPORT_WORD: Record<string, string> = { ijf: 'Cselgáncs', ufc: 'MMA' };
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

export function titleParts(e: Pick<SportEvent, 'name' | 'series' | 'sport' | 'venue' | 'participants'>): TitleParts {
  const s = SERIES.find((x) => x.id === e.series);
  const tv = !!s?.tvOnly;
  const sportName = sportById(e.sport).name;
  let league = tv ? '' : seriesLabel(e);
  let sport = SPORT_WORD[e.series] ?? sportName;
  let name = e.name.trim();
  const place = e.venue ? (e.venue.split(',')[0] ?? '').trim() : '';

  // „Előtag: maradék” — TV-műsornál a szakág (Darts, Ciklokrossz), máshol a sorozat vagy a helyszín ismétlése.
  const m = /^([^:–\d]{2,32}):\s+(.+)$/.exec(name);
  if (m) {
    const [, pre, rest] = m as unknown as [string, string, string];
    const fp = fold(pre);
    if (tv) {
      sport = cap(pre.replace(/\s+(férfi|női)$/i, ''));
      name = rest;
    } else if (place && fold(place) === fp) {
      // FIS: „Alta Badia: férfi műlesiklás” → cím a szám, a helyszín a pin sorban
      name = cap(rest);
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
  title = cap(title.replace(/\s+mérkőzés$/i, ''));
  sub = cap(sub);

  // A fejléc két tagja ne mondja ugyanazt („Alpesi sí Vk · Téli sportok” helyett csak „Alpesi sí Vk”).
  if (NAMES_SPORT.test(e.series) || fold(league) === fold(sport)) sport = league ? '' : sport;
  if (!league && !sport) sport = sportName;
  if (fold(sub) === fold(league) || fold(sub) === fold(sport)) sub = '';
  return { league, sport, title, sub };
}

/** Egy sorban: „NBA · Kosárlabda”. */
export const kicker = (t: TitleParts) => [t.league, t.sport].filter(Boolean).join(' · ');
