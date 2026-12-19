/**
 * 12-13 Laachi: a csapatmeccs kártyáján látszódjon, hol tart a sorozat („12. forduló”, „Csoportkör, B csoport”, „Középdöntő”).
 * A források angolul vagy magyarul, többféle írásmóddal adják: itt egységes magyar formára hozzuk.
 * Ismeretlen angol szöveg nem kerül a felhasználó elé (üres lesz), a magyar marad, nagy kezdőbetűvel.
 */

const ROMAN: Record<string, number> = { I: 1, II: 2, III: 3, IV: 4, V: 5, VI: 6, VII: 7, VIII: 8, IX: 9, X: 10 };
const ORD = '(\\d+)(?:st|nd|rd|th|\\.)?';

/** Angol szakasznév → magyar (a hosszabb, pontosabb előbb). */
const EN: [RegExp, string | ((m: RegExpExecArray) => string)][] = [
  [/^league phase$/i, 'Ligaszakasz'],
  [/^league stage$/i, 'Ligaszakasz'],
  [/^group stage$|^group phase$/i, 'Csoportkör'],
  [/^(?:group|pool) ([A-Z]|\d+)$/i, (m) => `${m[1]!.toUpperCase()} csoport`],
  [/^main round$/i, 'Főkör'],
  [/^(?:emirates )?nba cup$/i, 'NBA-kupa'],
  [/^(?:emirates )?nba cup (?:championship|final)$/i, 'NBA-kupa, döntő'],
  [/^group play$/i, 'Csoportkör'],
  [/^final ?four$/i, 'Négyes döntő'],
  [/^play-?in(?: tournament| showdown)?$/i, 'Play-in'],
  [/^elite round$/i, 'Elitkör'],
  [/^(?:knockout (?:round )?)?play-?offs?$/i, 'Rájátszás'],
  [/^knockout round play-?offs$/i, 'Kieséses rájátszás'],
  [/^post[- ]?season$/i, 'Rájátszás'],
  [/^pre[- ]?season$/i, 'Felkészülési meccs'],
  [/^round of 64$/i, '1/32-es döntő'],
  [/^round of 32$/i, '1/16-os döntő'],
  [/^round of 16$|^eighth[- ]?finals?$/i, 'Nyolcaddöntő'],
  [/^quarter[- ]?finals?$/i, 'Negyeddöntő'],
  [/^semi[- ]?finals?$/i, 'Elődöntő'],
  [/^conference semi[- ]?finals?$/i, 'Főcsoport-elődöntő'],
  [/^conference finals?$|^conference championship$/i, 'Főcsoportdöntő'],
  [/^(?:nba |stanley cup )?finals?$|^grand final$|^championship$/i, 'Döntő'],
  [/^(?:third|3rd)[- ]place(?: (?:match|play-?off|game))?$|^bronze(?: medal)? (?:match|game)$/i, 'Bronzmeccs'],
  [/^wild ?card(?: round)?$/i, 'Wildcard-kör'],
  [/^divisional(?: round)?$/i, 'Divíziós kör'],
  [/^super bowl$/i, 'Super Bowl'],
  [new RegExp(`^(?:round|matchday|md|game ?week|gameweek|journée)\\s*${ORD}$`, 'i'), (m) => `${Number(m[1])}. forduló`],
  [new RegExp(`^${ORD} round$`, 'i'), (m) => `${Number(m[1])}. kör`],
  [new RegExp(`^week\\s*${ORD}$`, 'i'), (m) => `${Number(m[1])}. hét`],
  [new RegExp(`^${ORD} leg$`, 'i'), (m) => (Number(m[1]) === 2 ? 'Visszavágó' : `${Number(m[1])}. mérkőzés`)],
  [new RegExp(`^game ${ORD}$`, 'i'), (m) => `${Number(m[1])}. meccs`],
];

const cap = (s: string) => s.charAt(0).toLocaleUpperCase('hu') + s.slice(1);

/** Egy szakasz-darab magyarul („Round of 16” → „Nyolcaddöntő”, „11. Forduló” → „11. forduló”, „III. forduló” → „3. forduló”). */
function piece(raw: string): string {
  const s = raw.replace(/\s+/g, ' ').trim();
  if (!s) return '';
  for (const [re, hu] of EN) {
    const m = re.exec(s);
    if (m) return typeof hu === 'string' ? hu : hu(m);
  }
  // Magyar (vagy már magyarra fordított) szöveg: római szám → arab, „Forduló” → „forduló”.
  if (/[áéíóöőúüű]|forduló|döntő|csoport|kör(?!\p{L})|szakasz|rájátszás|hét(?!\p{L})/iu.test(s)) {
    const t = s
      .replace(/\b([IVX]+)\.\s*(?=forduló|kör)/gi, (all, r: string) => (ROMAN[r.toUpperCase()] ? `${ROMAN[r.toUpperCase()]}. ` : all))
      .replace(/(?<=\d\.\s*|\p{L}\s)(Forduló|Kör|Csoport|Döntő|Elődöntő|Negyeddöntő|Nyolcaddöntő|Középdöntő|Alapszakasz)(?!\p{L})/gu, (w) => w.toLocaleLowerCase('hu'))
      .replace(/^(\d+)\.\s*(forduló|kör|hét|nap)$/i, '$1. $2');
    return cap(t);
  }
  return '';
}

/**
 * A forrás szakasz-szövegei egy sorban: „Round of 16 - 1st Leg” → „Nyolcaddöntő, 1. mérkőzés”.
 * Az alapszakaszt nem írjuk ki (szinte minden meccsen ott lenne, nem mond újat), csak a fordulót.
 */
export function huStage(...raw: (string | number | null | undefined)[]): string {
  const out: string[] = [];
  for (const r of raw) {
    if (r === null || r === undefined || r === '') continue;
    if (typeof r === 'number') {
      if (r > 0) out.push(`${r}. forduló`);
      continue;
    }
    for (const part of r.split(/\s+[-–]\s+|,\s*/)) {
      if (/^(regular season|alapszakasz|group regular season)$/i.test(part.trim())) continue;
      const p = piece(part);
      if (p && !out.some((x) => x.toLocaleLowerCase('hu') === p.toLocaleLowerCase('hu'))) out.push(p);
    }
  }
  // Csak az első darab kezdődik nagybetűvel: „Csoportkör, B csoport”, „Nyolcaddöntő, visszavágó”.
  return out.map((x, i) => (i === 0 || /^\d|^[A-Z] csoport$/.test(x) ? x : x.charAt(0).toLocaleLowerCase('hu') + x.slice(1))).join(', ');
}

/** Az esemény neve a szakasszal: „NB I: A – B” → „NB I · 12. forduló: A – B”; „A – B” → „12. forduló: A – B”. */
export function withStage(comp: string | null | undefined, stage: string, match: string): string {
  const head = [comp?.trim(), stage.trim()].filter(Boolean).join(' · ');
  return head ? `${head}: ${match}` : match;
}

/** Van-e már szakasz a szövegben (forduló, kör, döntő, csoport…). */
export const HAS_STAGE = /forduló|döntő|(?<!\p{L})kör(?!\p{L})|csoport|szakasz|rájátszás|(?<!\p{L})hét(?!\p{L})|mérkőzés|meccs(?!\p{L})|visszavágó|bronz|prológ/iu;

/** Egy külső forrás meccse a szakasszal, az ESPN-meccsek kiegészítéséhez (UEFA, football-data.org). */
export interface StageRow {
  start: string;
  home: string;
  away: string;
  stage: string;
}

const STOP = new Set(['fc', 'cf', 'sc', 'ac', 'as', 'afc', 'club', 'de', 'la', 'the', 'and', 'calcio', 'football', 'futbol', 'real', 'united', 'city']);
const toks = (s: string) =>
  new Set(
    s
      .toLowerCase()
      .normalize('NFD')
      .replace(/\p{M}/gu, '')
      .replace(/ø/g, 'o')
      .split(/[^a-z0-9]+/)
      .filter((w) => w.length >= 3 && !STOP.has(w)),
  );
/** Közös előtag hossza („toulousain”/„toulouse” → 7, „rochelais”/„rochelle” → 6). */
const common = (a: string, b: string) => {
  let i = 0;
  while (i < a.length && i < b.length && a[i] === b[i]) i++;
  return i;
};
const near = (a: string, b: string) => {
  const ta = toks(a);
  for (const w of toks(b)) if (ta.has(w) || [...ta].some((x) => x.startsWith(w) || w.startsWith(x) || common(x, w) >= 6)) return true;
  return false;
};

/**
 * A meccs szakasza a külső listából: azonos kezdés (±90 perc) és legalább az egyik csapat neve egyezik;
 * ha ugyanakkor több meccs is kezdődik, mindkét csapat neve kell; áttett meccsnél a páros egy héten belül. Nincs találat → üres.
 */
export function findStage(rows: StageRow[], start: string, home: string, away: string): string {
  const t = Date.parse(start);
  const same = rows.filter((r) => Math.abs(Date.parse(r.start) - t) <= 90 * 60_000);
  const both = same.filter((r) => near(r.home, home) && near(r.away, away));
  if (both.length === 1) return both[0]!.stage;
  const one = same.filter((r) => near(r.home, home) || near(r.away, away));
  if (one.length === 1) return one[0]!.stage;
  // A két forrás időpontja eltérhet (áttett kezdés): ugyanaz a hazai–vendég páros egy héten belül egyértelmű.
  const moved = rows.filter((r) => Math.abs(Date.parse(r.start) - t) <= 7 * 86400_000 && near(r.home, home) && near(r.away, away));
  return moved.length === 1 ? moved[0]!.stage : '';
}
