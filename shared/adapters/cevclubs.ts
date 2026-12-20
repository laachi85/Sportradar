import { huStage, withStage } from '../stage';
import type { SportEvent } from '../types';
import { type Adapter, type FetchContext, SourceFormatError, timedEvent } from './common';
import { CEV_TEAM_COUNTRY, CEV_TEAM_LOGO } from './cevTeams';

/**
 * 12-17 Laachi „Igen, klubhonlapos logókkal”: a CEV klubkupák (BL, CEV Kupa, Challenge Kupa; férfi és női) meccsenként,
 * a CEV saját versenyoldaláról (www-old.cev.eu, ugyanaz a DataProject-rendszer, mint a magyar röpi lapja).
 * Egy CompetitionView.aspx?ID=… lap a verseny aktuális szakaszának minden meccsét adja (csoportonként vagy körönként):
 * helyi idő („06/01/2027 19:00”, a csarnok helyi ideje), csarnok, hazai és vendég csapat, nyert szettek.
 * Futásonként 6 lekérés (lapja kb. 0,9 MB). Új idényben új ID-ket ad a CEV: ezt itt kell átírni
 * (a 2027-es lapok 1947–1952; a címüket a lap CompetLogo-képének title attribútuma adja).
 * A CEV saját klubképe csak 32 px-es, ezért nem használjuk: a logó a klub honlapjáról jön (cevTeams.ts).
 */
export const CEV_COMPETITIONS: { id: number; comp: string; series: 'cev-cl' | 'cev-cups' }[] = [
  { id: 1947, comp: 'Bajnokok Ligája', series: 'cev-cl' },
  { id: 1948, comp: 'Női Bajnokok Ligája', series: 'cev-cl' },
  { id: 1949, comp: 'CEV Kupa', series: 'cev-cups' },
  { id: 1950, comp: 'Női CEV Kupa', series: 'cev-cups' },
  { id: 1951, comp: 'Challenge Kupa', series: 'cev-cups' },
  { id: 1952, comp: 'Női Challenge Kupa', series: 'cev-cups' },
];
const BASE = 'https://www-old.cev.eu/Competition-Area/';

/** Az ország helyi ideje (a CEV a csarnok helyi idejét írja). */
const TZ: Record<string, string> = {
  POR: 'Europe/Lisbon', GBR: 'Europe/London', ENG: 'Europe/London', SCO: 'Europe/London', IRL: 'Europe/Dublin', ISL: 'Atlantic/Reykjavik',
  GRE: 'Europe/Athens', CYP: 'Asia/Nicosia', BUL: 'Europe/Sofia', ROU: 'Europe/Bucharest', FIN: 'Europe/Helsinki', EST: 'Europe/Tallinn',
  LAT: 'Europe/Riga', LTU: 'Europe/Vilnius', UKR: 'Europe/Kyiv', MDA: 'Europe/Chisinau', ISR: 'Asia/Jerusalem', TUR: 'Europe/Istanbul',
  AZE: 'Asia/Baku', GEO: 'Asia/Tbilisi', ARM: 'Asia/Yerevan', BLR: 'Europe/Minsk', RUS: 'Europe/Moscow',
};
const tzOf = (country: string | null) => (country && TZ[country]) || 'Europe/Paris';

function offsetMinutes(tz: string, at: Date): number {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' })
      .formatToParts(at)
      .map((x) => [x.type, x.value]),
  );
  const asUtc = Date.UTC(Number(p.year), Number(p.month) - 1, Number(p.day), Number(p.hour) % 24, Number(p.minute), Number(p.second));
  return Math.round((asUtc - Math.floor(at.getTime() / 1000) * 1000) / 60000);
}

/** Egy adott időzóna helyi időpontja (nap + óra:perc) UTC ISO-ban; a nyári időszámítást kezeli. */
export function zonedLocalToUtc(date: string, time: string, tz: string): string {
  const [y, m, d] = date.split('-').map(Number) as [number, number, number];
  const [hh, mm] = time.split(':').map(Number) as [number, number];
  const guess = Date.UTC(y, m - 1, d, hh, mm);
  let ts = guess - offsetMinutes(tz, new Date(guess)) * 60000;
  ts = guess - offsetMinutes(tz, new Date(ts)) * 60000;
  return new Date(ts).toISOString();
}

/** „Panathinaikos ATHENS” → „Panathinaikos Athens”: a CEV a várost csupa nagybetűvel írja; a rövid rövidítés (VK, UTE) marad. */
export function cevTeamName(s: string): string {
  return s
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/(?<![\p{L}\d])[\p{Lu}][\p{Lu}'’.-]+(?![\p{L}\d])/gu, (w) =>
      // Rövidítés (VK, UTE, KNRC: magánhangzó nélkül vagy legfeljebb 3 betű) marad; a „LE”, „LA” névelő és a város kisbetűs lesz.
      /^(LE|LA|LES|DE|DI|DEL|DU)$/.test(w) || (w.length > 3 && /[AEIOUYÁÉÍÓÖŐÚÜŰÄËÏÔÕØÅ]/.test(w)) ? w.split('-').map((x) => x.charAt(0) + x.slice(1).toLocaleLowerCase('en')).join('-') : w,
    );
}

/** A csoport- vagy körnév magyarul („Pool B” → „B csoport”, „16th Finals” → „1/16-os döntő”, „Leg 3” → „3. forduló”). */
export function cevStage(group: string | null, leg: string | null): string {
  const g = (group ?? '').trim();
  const l = (leg ?? '').trim();
  const parts: string[] = [];
  if (/^Pool [A-Z]$/i.test(g)) parts.push('Csoportkör', `${g.slice(-1).toUpperCase()} csoport`);
  else if (/^16th Finals?$/i.test(g)) parts.push('1/16-os döntő');
  else if (/^8th Finals?$/i.test(g)) parts.push('Nyolcaddöntő');
  else if (/^4th Finals?$/i.test(g)) parts.push('Negyeddöntő');
  else if (g) parts.push(huStage(g));
  const lm = /^Leg (\d+)$/i.exec(l);
  if (lm) parts.push(`${Number(lm[1])}. forduló`);
  else if (/^Home Matches$/i.test(l)) parts.push('1. mérkőzés');
  else if (/^Away Matches$/i.test(l)) parts.push('visszavágó');
  else if (/^Golden Set$/i.test(l)) parts.push('aranyszett');
  return parts.filter(Boolean).map((x, i) => (i === 0 || /^\d|^[A-Z] csoport$/.test(x) ? x : x.charAt(0).toLocaleLowerCase('hu') + x.slice(1))).join(', ');
}

export interface CevMatch {
  matchId: string | null;
  date: string;
  time: string;
  home: string;
  away: string;
  homeId: string | null;
  awayId: string | null;
  venue: string | null;
  group: string | null;
  leg: string | null;
  setsHome: number;
  setsAway: number;
  code: string | null;
}

const decode = (s: string) =>
  s
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .replace(/\s+/g, ' ')
    .trim();

/** A csoport/kör fülek nevei a rejtett mezőből („Pool APool BPool C…”, „16th Finals8th FinalsPlay Off…”). */
function groupNames(html: string): string[] {
  const v = /HF_ChampionshipTextTotal"[^>]*value="([^"]*)"/.exec(html)?.[1] ?? '';
  return [...decode(v).matchAll(/Pool [A-Z]|\d+(?:st|nd|rd|th) Finals?|Play ?Offs?|Quarter ?Finals?|Semi ?Finals?|Final ?Four|Finals?|Golden Set|Round \d+/gi)].map((m) => m[0]);
}

export function parseCevMatches(html: string): CevMatch[] {
  const groups = groupNames(html);
  const cids: string[] = [];
  for (const m of html.matchAll(/Content_Left_(\d+)_userControl_RADLIST/g)) if (!cids.includes(m[1]!)) cids.push(m[1]!);
  const legs = new Map<string, string>();
  for (const m of html.matchAll(/Content_Left_(\d+)_userControl_RADLIST_Legs_ctrl(\d+)_LB_LegName"[^>]*>([\s\S]{0,300}?)<\/span>/g)) legs.set(`${m[1]}:${m[2]}`, decode(m[3]!.replace(/<[^>]*>/g, '')));
  const rows = new Map<string, Record<string, string>>();
  const row = (k: string): Record<string, string> => {
    let r = rows.get(k);
    if (!r) rows.set(k, (r = {}));
    return r;
  };
  // 12-17: az érték belső tagekben is lehet (<b><font>…</font></b>), ezért a záró </span>-ig olvasunk és a tageket eldobjuk.
  const re = /Content_Left_(\d+)_userControl_RADLIST_Legs_ctrl(\d+)_RADLIST_Matches_ctrl(\d+)_(LB_DataOra|LB_Palasport|Label2|Label4|LB_SetCasa|LB_SetOspiti|LB_FederationMatchNumber)"[^>]*>([\s\S]{0,600}?)<\/span>/g;
  for (const m of html.matchAll(re)) {
    const r = row(`${m[1]}:${m[2]}:${m[3]}`);
    const v = decode(m[5]!.replace(/<[^>]*>/g, ''));
    if (v && !r[m[4]!]) r[m[4]!] = v;
  }
  const img = /Content_Left_(\d+)_userControl_RADLIST_Legs_ctrl(\d+)_RADLIST_Matches_ctrl(\d+)_(Image2|Image3)"([^>]*)>/g;
  for (const m of html.matchAll(img)) {
    const r = row(`${m[1]}:${m[2]}:${m[3]}`);
    const id = /Teams_WebLogo_\d+_\d+\.aspx\?ID=(\d+)/.exec(m[5]!)?.[1];
    if (id && !r[m[4]!]) r[m[4]!] = id;
  }
  const ids = new Map<string, string>();
  for (const m of html.matchAll(/Content_Left_(\d+)_userControl_RADLIST_Legs_ctrl(\d+)_RADLIST_Matches_ctrl(\d+)_[\s\S]{0,3000}?MatchPage\.aspx\?mID=(\d+)/g)) {
    const k = `${m[1]}:${m[2]}:${m[3]}`;
    if (!ids.has(k)) ids.set(k, m[4]!);
  }
  const out: CevMatch[] = [];
  for (const [key, r] of rows) {
    const [cid, leg] = key.split(':') as [string, string, string];
    const dt = /^(\d{2})\/(\d{2})\/(\d{4}) (\d{1,2}:\d{2})$/.exec(r.LB_DataOra ?? '');
    if (!dt || !r.Label2 || !r.Label4) continue;
    const gi = cids.indexOf(cid);
    out.push({
      matchId: ids.get(key) ?? null,
      date: `${dt[3]}-${dt[2]}-${dt[1]}`,
      time: dt[4]!.padStart(5, '0'),
      home: r.Label2,
      away: r.Label4,
      homeId: r.Image2 ?? null,
      awayId: r.Image3 ?? null,
      venue: r.LB_Palasport ?? null,
      group: groups.length === cids.length && gi >= 0 ? groups[gi]! : null,
      leg: legs.get(`${cid}:${leg}`) ?? null,
      setsHome: Number(r.LB_SetCasa ?? 0) || 0,
      setsAway: Number(r.LB_SetOspiti ?? 0) || 0,
      code: r.LB_FederationMatchNumber ?? null,
    });
  }
  return out;
}

const side = (name: string, id: string | null) => {
  const logo = id ? CEV_TEAM_LOGO[id] : undefined;
  const n = cevTeamName(name);
  return logo ? { name: n, logo } : { name: n };
};

export function cevClubEvents(c: (typeof CEV_COMPETITIONS)[number], matches: CevMatch[], now: Date): SportEvent[] {
  const fetchedAt = now.toISOString();
  return matches.map((m) => {
    const country = (m.homeId && CEV_TEAM_COUNTRY[m.homeId]) || null;
    const done = m.setsHome >= 3 || m.setsAway >= 3;
    return timedEvent(
      {
        id: `cevclubs:${c.id}:${m.matchId ?? `${m.date}:${m.home}:${m.away}`}`,
        sport: 'volleyball',
        series: c.series,
        name: withStage(c.comp, cevStage(m.group, m.leg), `${cevTeamName(m.home)} – ${cevTeamName(m.away)}`),
        start: zonedLocalToUtc(m.date, m.time, tzOf(country)),
        end: null,
        venue: m.venue ? cevTeamName(m.venue) : null,
        country,
        participants: [side(m.home, m.homeId), side(m.away, m.awayId)],
        ...(done ? { status: 'finished' as const } : {}),
        featured: false,
        source: 'cevclubs',
        sourceUrl: m.matchId ? `${BASE}MatchPage.aspx?mID=${m.matchId}&ID=${c.id}` : `${BASE}CompetitionView.aspx?ID=${c.id}`,
        fetchedAt,
        assumeMinutes: 130,
      },
      now,
    );
  });
}

/** Újrapróbálások száma futásonként az összes versenylapra együtt (503 esetén). */
export const CEV_RETRIES = 8;

export const cevclubs: Adapter = {
  source: 'cevclubs',
  label: 'Röplabda BL, CEV Kupa, Challenge Kupa meccsenként, férfi és női (CEV)',
  async run(ctx: FetchContext): Promise<SportEvent[]> {
    const out: SportEvent[] = [];
    let pages = 0;
    let lastErr: unknown = null;
    // 12-20: a www-old.cev.eu 12-19 óta a kérések kb. felére 503-at ad (gyorsan, ~0,5 mp). Lapról lapra újrapróbáljuk,
    // összesen legfeljebb CEV_RETRIES-szer; a sikertelen verseny kimarad (a tárolt meccsei változatlanok maradnak, a hiány nem „elmarad”).
    const retries = { left: CEV_RETRIES };
    for (const c of CEV_COMPETITIONS) {
      let html: string | null = null;
      for (;;) {
        try {
          html = await ctx.fetchText(`${BASE}CompetitionView.aspx?ID=${c.id}`);
          break;
        } catch (e) {
          lastErr = e;
          if (!/HTTP 50[23]/.test(String(e instanceof Error ? e.message : e)) || retries.left <= 0) break;
          retries.left--;
        }
      }
      if (html === null) continue;
      const matches = parseCevMatches(html);
      if (matches.length) pages++;
      out.push(...cevClubEvents(c, matches, ctx.now));
    }
    if (!pages) {
      if (lastErr) throw lastErr;
      throw new SourceFormatError('cevclubs', 'egyik versenylapon sincs meccs');
    }
    return out;
  },
};

/** Az API-Sports (csak ±1 nap) röpi BL-meccse felesleges, ha a CEV saját lapja ugyanabban a sorozatban ad meccset. */
export function isApiSportsCevDuplicate(e: SportEvent, official: SportEvent[]): boolean {
  return e.source === 'apisports' && e.series === 'cev-cl' && official.some((o) => o.series === 'cev-cl');
}

/** A CEV-naptár szakasz-eseménye (pl. „Final Four”) felesleges, ha a szakasz meccsei már megvannak. */
export function isCevStageCovered(e: SportEvent, official: SportEvent[]): boolean {
  if (e.source !== 'cev' || !e.allDay || (e.series !== 'cev-cl' && e.series !== 'cev-cups')) return false;
  const from = Date.parse(e.start);
  const to = Date.parse(e.end ?? e.start) + 86400_000;
  const women = /női/i.test(e.name);
  return official.some((o) => o.series === e.series && /női/i.test(o.name) === women && Date.parse(o.start) >= from - 86400_000 && Date.parse(o.start) <= to);
}
