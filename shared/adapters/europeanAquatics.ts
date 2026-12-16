import type { SportEvent, SportId } from '../types';
import { type Adapter, type FetchContext, SourceFormatError, dayEvent, timedEvent, titleCase } from './common';
import { withStage } from '../stage';
import { addDays, budapestDate } from '../time';

/**
 * European Aquatics (volt LEN), 12-13 Laachi „Nézzük meg … szedjünk be mindent, úszást is”.
 * Két nyilvános forrás, amelyet az europeanaquatics.org saját oldalai hívnak:
 * 1. Vízilabda-klubtornák (férfi/női BL, Euro Kupa, Conference Kupa, Challenger Kupa) meccsenként, a hivatalos
 *    időmérő (Microplus) menetrendjéből: ea.microplustimingservices.com/api/wp/{kód}/get/schedule. A lekéréshez az oldal
 *    a saját, bárkinek kiadott „site” tokent kéri (/api/wp/site/token, bejelentkezés nélkül), mi is ezt tesszük.
 * 2. Versenynaptár (úszó-, műugró-, szinkronúszó-, nyílt vízi és vízilabda-Eb-k, korosztályos Eb-k):
 *    intranetlen.microplustiming.com/WsEventiAll?AnnoStr={év} (az europeanaquatics.org/calendar oldal forrása).
 * Lekérés: 1 token + 1 menetrend + 2 naptárév = 4.
 */
const BASE = 'https://ea.microplustimingservices.com/api/wp';

/** A klubidény kódja: júliustól a következő év („EACLUB27” = 2026/27). */
export function clubSeasonCode(now: Date): string {
  const y = now.getUTCFullYear() + (now.getUTCMonth() >= 6 ? 1 : 0);
  return `EACLUB${String(y).slice(-2)}`;
}

export interface EaMatch {
  OraCatCode: string;
  OraGaraCode: string;
  OraTurCode: string;
  OraTeamCodeA: string | null;
  OraTeamNameA: string | null;
  OraTeamCodeB: string | null;
  OraTeamNameB: string | null;
  OraStatus: number;
  OraMatchDate: string;
  OraVenue: string | null;
  OraMatchDescrEng: string | null;
  TimeZone: string | null;
  OraTime: string | null;
  OraDescr: string | null;
}

const COMP: Record<string, { hu: string; series: string }> = {
  '1': { hu: 'BL', series: 'ea-wp-cl' },
  '2': { hu: 'Euro Kupa', series: 'ea-wp-cups' },
  '3': { hu: 'Challenger Kupa', series: 'ea-wp-cups' },
  '4': { hu: 'Conference Kupa', series: 'ea-wp-cups' },
  '5': { hu: 'Szuperkupa', series: 'ea-wp-cups' },
};

/** „Group Stage Group D” → „Csoportkör, D csoport”; „Quarter Finals - 1st match” → „Negyeddöntő, 1. mérkőzés”. */
export function eaStage(descr: string | null | undefined): string {
  const d = (descr ?? '').replace(/\s+/g, ' ').trim();
  const PH: [RegExp, string][] = [
    [/^qualification 2\b|^qualification round ii\b/i, 'Selejtező, 2. kör'],
    [/^qualification/i, 'Selejtező'],
    [/^group stage/i, 'Csoportkör'],
    [/^eight[h]? finals?|^round of 16/i, 'Nyolcaddöntő'],
    [/^quarter[- ]?finals?/i, 'Negyeddöntő'],
    [/^semi[- ]?finals?/i, 'Elődöntő'],
    [/^final four/i, 'Final Four'],
    [/^final eight/i, 'Final Eight'],
    [/^gold[- ]medal match|^finals?\b/i, 'Döntő'],
    [/^bronze[- ]medal match/i, 'Bronzmérkőzés'],
    [/^play[- ]?offs?/i, 'Rájátszás'],
  ];
  const ph = PH.find(([re]) => re.test(d))?.[1] ?? '';
  const parts = [ph];
  const g = d.match(/\bGroup ([A-Z]|\d{1,2})\b/);
  if (g && ph !== '') parts.push(`${g[1]!.toUpperCase()} csoport`);
  const leg = d.match(/\b(1st|2nd|first|second) match\b/i);
  if (leg) parts.push(/1st|first/i.test(leg[1]!) ? '1. mérkőzés' : 'visszavágó');
  return parts.filter(Boolean).join(', ');
}

/** „16/12 - 20:30” vagy „OraTime”, a helyszín időzónájával („+01:00:00.00”) → UTC ISO; idő nélkül null. */
export function eaStart(m: Pick<EaMatch, 'OraMatchDate' | 'OraTime' | 'OraDescr' | 'TimeZone'>): { date: string; start: string | null } | null {
  const dm = m.OraMatchDate?.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (!dm) return null;
  const date = `${dm[3]}-${dm[2]}-${dm[1]}`;
  const time = m.OraTime?.match(/^\d{1,2}:\d{2}$/)?.[0] ?? m.OraDescr?.match(/ - (\d{1,2}:\d{2})$/)?.[1] ?? null;
  if (!time) return { date, start: null };
  const tz = m.TimeZone?.match(/^([+-])(\d{2}):(\d{2})/);
  const off = tz ? `${tz[1]}${tz[2]}:${tz[3]}` : '+01:00';
  const iso = new Date(`${date}T${time.padStart(5, '0')}:00${off}`);
  return Number.isNaN(iso.getTime()) ? null : { date, start: iso.toISOString() };
}

/** Klubnév-rövidítések, amelyek nagybetűsek maradnak (a forrás mindent nagybetűvel ad: „FTC TELEKOM WATERPOLO”). */
const ACR = new Set(['cn', 'an', 'vk', 'ac', 'ftc', 'csa', 'csm', 'sc', 'sg', 'cnab', 'osc', 'bvsc', 'uvse', 'pvk', 'jug', 'rn', 'sis', 'asd', 'ssv', 'sv', 'ck', 'ok', 'pk', 'hk', 'nk', 'vpk', 'sk', 'cc', 'cf', 'cd', 'ce', 'cs', 'fc', 'kvk', 'zvk', 'hvk', 'apk', 'ns', 'nc', 'ao', 'gs', 'ssd', 'wpc', 'gss', 'szve', 'spd', 'havk', 'ofpf', 'uc', 'nac', 'anc', 'gzc', 'sfp', 'abc', 'asc', 'zv', 'csk', 'vvk']);
export const eaTeam = (s: string) =>
  titleCase(s)
    .split(' ')
    .map((w) => (ACR.has(w.toLowerCase()) ? w.toUpperCase() : w.replace(/-(\p{L})/gu, (_, c: string) => `-${c.toUpperCase()}`)))
    .join(' ');

/**
 * 12-16 Laachi „Mind”: a klubok hivatalos logója az időmérő (Microplus) képtárából, ugyanonnan, ahonnan a European Aquatics
 * saját menetrend-widgetje rajzolja: assets/img/flags_club/{ASM|ASF}/{csapatkód}.png (53×53 PNG, átlátszó).
 */
const withLogo = (name: string, logo: string | undefined) => (logo ? { name, logo } : { name });

/** 12-16: a 131 klubból egyetlen fehér hátterű kép (Rapallo női csapata) – inkább semmi, mint fehér négyzet. */
const EA_OPAQUE = new Set(['ASF/RAP']);
/**
 * 12-16 Laachi: az 53 px-es képek rossz minőségűek. Ahol a klub saját honlapján (vagy a Wikipédián) van nagyobb, átlátszó
 * hivatalos logó, azt tároljuk (public/logos/teams/wp, csapatkód szerint; a női és férfi csapat ugyanazt a címert viseli).
 */
export const EA_LOCAL_LOGO: Record<string, string> = { APO: 'apo.png', BAR: 'bar.png', BCN: 'bcn.png', BRE: 'bre.png', BUD: 'bud.png', BVSC: 'bvsc.svg', CNC: 'cnc.png', DIB: 'dib.png', ETH: 'eth.svg', FTC: 'ftc.png', GAL: 'gal.svg', HON: 'hon.png', JHN: 'jhn.png', JSP: 'jsp.png', JUG: 'jug.png', KIN: 'kin.png', MAR: 'mar.svg', MAT: 'mat.png', MLA: 'mla.png', NBG: 'nbg.png', OLY: 'oly.png', ORA: 'ora.png', ORI: 'ori.png', PAD: 'pad.png', PAN: 'pan.png', PAO: 'pao.svg', PAR: 'par.png', RAD: 'rad.png', RAP: 'rap.png', REC: 'rec.png', SAB: 'sab.png', SAV: 'sav.png', SBC: 'sbc.png', SIS: 'sis.png', SPA: 'spa.png', STE: 'ste.png', UVS: 'uvs.png', VOU: 'vou.png', VSC: 'vsc.svg', YDR: 'ydr.png' };
export const eaLogo = (season: string, cat: string, code: string | null): string | undefined => {
  if (!code || !/^[A-Z0-9]{2,6}$/.test(code) || !/^AS[MF]$/.test(cat)) return undefined;
  const local = EA_LOCAL_LOGO[code === 'ZUG' ? 'BVSC' : code];
  if (local) return `/logos/teams/wp/${local}`;
  return EA_OPAQUE.has(`${cat}/${code}`) ? undefined : `https://ea.microplustimingservices.com/EAWP${season.replace('EACLUB', 'Clubs20')}/assets/img/flags_club/${cat}/${code}.png`;
};

export function eaMatchEvents(rows: EaMatch[], season: string, now: Date): SportEvent[] {
  const fetchedAt = now.toISOString();
  const from = addDays(budapestDate(now), -3);
  const out: SportEvent[] = [];
  for (const m of rows) {
    const comp = COMP[m.OraGaraCode];
    if (!comp || !m.OraTeamNameA || !m.OraTeamNameB) continue;
    const when = eaStart(m);
    if (!when || when.date < from) continue;
    const g = m.OraCatCode === 'ASF' ? 'Női' : 'Férfi';
    const home = eaTeam(m.OraTeamNameA);
    const away = eaTeam(m.OraTeamNameB);
    const [city, iso] = (m.OraVenue ?? '').split(',').map((s) => s.trim());
    const base = {
      id: `ea:${season}:${m.OraCatCode}:${m.OraGaraCode}:${m.OraTurCode}:${m.OraTeamCodeA}-${m.OraTeamCodeB}`,
      sport: 'waterpolo' as SportId,
      series: comp.series,
      name: withStage(`${g} vízilabda ${comp.hu}`, eaStage(m.OraMatchDescrEng), `${home} – ${away}`),
      venue: city || null,
      country: iso && /^[A-Z]{3}$/.test(iso) ? iso : null,
      participants: [withLogo(home, eaLogo(season, m.OraCatCode, m.OraTeamCodeA)), withLogo(away, eaLogo(season, m.OraCatCode, m.OraTeamCodeB))],
      status: m.OraStatus === 2 ? ('finished' as const) : null,
      featured: /\bFTC\b|\bOSC\b|\bVASAS\b|\bBVSC\b|SZOLNOK|\bUVSE\b|EGER|HUN\b/.test(`${m.OraTeamNameA} ${m.OraTeamNameB} ${m.OraVenue ?? ''}`),
      source: 'europeanaquatics' as const,
      sourceUrl: 'https://europeanaquatics.org/sports/water-polo/club-competitions/schedule/',
      fetchedAt,
    };
    out.push(when.start ? timedEvent({ ...base, start: when.start, end: null, assumeMinutes: 90 }, now) : dayEvent({ ...base, startDate: when.date, endDate: when.date }, now));
  }
  return out;
}

export interface EaCalendarRow {
  ID: number;
  Nome: string;
  StartDate: string;
  EndDate: string;
  Disciplina: string;
  Citta?: string | null;
  ISO?: string | null;
  CodTipoCalendario?: string;
  IDTipoCompetizone?: number;
  AgeGroup?: string | null;
  TBDVanue?: number;
  TBDData?: number;
  TBCData?: number;
}

/** 12-13 Laachi: minden szakág saját Követés-sort kap (a felnőtt és a korosztályos Eb együtt); a vízilabdánál a korosztályos külön. */
const DISC: Record<string, { sport: SportId; hu: string; series: string }> = {
  SWIMMING: { sport: 'swimming', hu: 'úszó', series: 'ea-swimming' },
  DIVING: { sport: 'swimming', hu: 'műugró', series: 'ea-diving' },
  'ARTISTIC SWIMMING': { sport: 'swimming', hu: 'szinkronúszó', series: 'ea-artistic' },
  'OPEN WATER SWIMMING': { sport: 'swimming', hu: 'nyílt vízi úszó', series: 'ea-openwater' },
  'HIGH DIVING': { sport: 'swimming', hu: 'szupertoronyugró', series: 'ea-diving' },
  'WATER POLO': { sport: 'waterpolo', hu: 'vízilabda', series: 'ea-wp-champs' },
};

/** Magyar toldalék a korosztályhoz: U16-os, U17-es, U18-as, U19-es, U20-as, U23-as. */
const U_SUFFIX: Record<string, string> = { '14': 'es', '15': 'ös', '16': 'os', '17': 'es', '18': 'as', '19': 'es', '20': 'as', '21': 'es', '22': 'es', '23': 'as' };

/** „Junior Diving Championships 2027” → „Junior műugró-Eb”; „European Water Polo Championship U18 Women” → „U18-as női vízilabda-Eb”. */
export function eaChampName(r: Pick<EaCalendarRow, 'Nome' | 'Disciplina'>): string | null {
  const d = DISC[r.Disciplina.toUpperCase()];
  if (!d) return null;
  const n = r.Nome;
  const parts: string[] = [];
  const u = n.match(/\bU(\d{2})\b/);
  if (u) parts.push(`U${u[1]}-${U_SUFFIX[u[1]!] ?? 'as'}`);
  else if (/\bJunior\b/i.test(n)) parts.push('Junior');
  else if (/\bYouth\b/i.test(n)) parts.push('Ifjúsági');
  if (/short course/i.test(n)) parts.push('rövidpályás');
  if (d.sport === 'waterpolo') parts.push(/\bWomen\b/i.test(n) ? 'női' : /\bMen\b/i.test(n) ? 'férfi' : '');
  const qual = /qualification/i.test(n);
  let name = `${parts.filter(Boolean).join(' ')} ${d.hu}-Eb${qual ? '-selejtező' : ''}`.trim();
  name = name.charAt(0).toUpperCase() + name.slice(1);
  const div = n.match(/Division (\d)/i);
  if (div) name += `, ${div[1]}. divízió`;
  if (/elite division/i.test(n)) name += ', elitdivízió';
  return name;
}

const COUNTRY_NAMES = new Set(
  'albania|andorra|armenia|austria|azerbaijan|belarus|belgium|bosnia and herzegovina|bulgaria|croatia|cyprus|czechia|czech republic|denmark|england|estonia|faroe islands|finland|france|georgia|germany|great britain|greece|hungary|iceland|ireland|israel|italy|kosovo|latvia|liechtenstein|lithuania|luxembourg|malta|moldova|monaco|montenegro|netherlands|north macedonia|norway|poland|portugal|romania|san marino|scotland|serbia|slovakia|slovenia|spain|sweden|switzerland|turkey|türkiye|ukraine|wales'.split('|'),
);

/** „00185 ROMA” → „Roma”, „Basel” → „Basel”; üres → null. */
export function eaCity(c: string | null | undefined): string | null {
  const t = (c ?? '').replace(/^\d+\s+/, '').trim();
  // A még ki nem jelölt városú tornáknál a „város” csak az ország neve (Greece, Germany).
  if (!t || /^(TBD|TBA|TBC)$/i.test(t) || COUNTRY_NAMES.has(t.toLowerCase())) return null;
  return /^[A-Z\s'-]+$/.test(t) ? titleCase(t) : t;
}

/** Saját (European Aquatics) bajnokságok; a klubtornák fordulóit a meccsenkénti menetrend adja, a masters nem kell. */
export function eaCalendarEvents(rows: EaCalendarRow[], now: Date): SportEvent[] {
  const fetchedAt = now.toISOString();
  const today = budapestDate(now);
  const out: SportEvent[] = [];
  for (const r of rows) {
    if (r.CodTipoCalendario !== 'LEN' || r.IDTipoCompetizone !== 0) continue;
    if (/Champions League|Euro Cup|Conference Cup|Challenger Cup|Super Cup|Masters/i.test(r.Nome) || /MASTERS/i.test(r.Disciplina)) continue;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(r.StartDate) || !/^\d{4}-\d{2}-\d{2}$/.test(r.EndDate)) continue;
    const end = r.EndDate < r.StartDate ? r.StartDate : r.EndDate;
    if (end < today) continue;
    const leg = r.Nome.match(/Open Water Swimming Cup Leg (\d+)/i);
    // A Kupa-fordulók dátuma még csak helykitöltő (mind ugyanaz a nap): ilyenkor kihagyjuk.
    if (leg && r.TBDData === -1) continue;
    const name = leg ? `Nyílt vízi Európa-kupa, ${leg[1]}. forduló` : eaChampName(r);
    if (!name) continue;
    const d = DISC[r.Disciplina.toUpperCase()]!;
    const youth = /\bU\d{2}\b|Junior|Youth/i.test(r.Nome);
    const series = d.sport === 'waterpolo' && youth ? 'ea-wp-youth' : d.series;
    const venueKnown = eaCity(r.Citta);
    out.push(
      dayEvent(
        {
          id: `ea:cal:${r.ID}`,
          sport: d.sport,
          series,
          name,
          startDate: r.StartDate,
          endDate: end,
          venue: venueKnown,
          country: r.ISO && /^[A-Z]{3}$/.test(r.ISO) ? r.ISO : null,
          featured: !youth && !leg && !/qualification|division/i.test(r.Nome),
          source: 'europeanaquatics',
          sourceUrl: 'https://europeanaquatics.org/calendar/',
          fetchedAt,
        },
        now,
      ),
    );
  }
  return out;
}

async function siteToken(ctx: FetchContext): Promise<string> {
  const r = JSON.parse(await ctx.fetchText(`${BASE}/site/token`)) as { data?: { token?: string } };
  const t = r.data?.token;
  if (!t) throw new SourceFormatError('europeanaquatics', 'nincs site token');
  return t;
}

export const europeanAquatics: Adapter = {
  source: 'europeanaquatics',
  label: 'European Aquatics (vízilabda-klubtornák, Eb-k)',
  async run(ctx: FetchContext): Promise<SportEvent[]> {
    const season = clubSeasonCode(ctx.now);
    const year = ctx.now.getUTCFullYear();
    const out: SportEvent[] = [];
    const errors: string[] = [];
    try {
      const token = await siteToken(ctx);
      const s = JSON.parse(await ctx.fetchText(`${BASE}/${season}/get/schedule/*/*/*/*/*`, { headers: { Authorization: `Bearer ${token}` } })) as { Schedule?: EaMatch[] };
      if (!Array.isArray(s.Schedule)) throw new SourceFormatError('europeanaquatics', 'nincs Schedule');
      out.push(...eaMatchEvents(s.Schedule, season, ctx.now));
    } catch (e) {
      errors.push(`klub: ${e instanceof Error ? e.message : String(e)}`);
    }
    for (const y of [year, year + 1]) {
      try {
        const c = JSON.parse(await ctx.fetchText(`https://intranetlen.microplustiming.com/WsEventiAll?AnnoStr=${y}`)) as { WsEventiAll?: EaCalendarRow[] };
        if (!Array.isArray(c.WsEventiAll)) throw new SourceFormatError('europeanaquatics', 'nincs WsEventiAll');
        out.push(...eaCalendarEvents(c.WsEventiAll, ctx.now));
      } catch (e) {
        errors.push(`naptár ${y}: ${e instanceof Error ? e.message : String(e)}`);
      }
    }
    // Bármelyik rész hibája az egész futást hibássá teszi: így a tárolt események maradnak, és egy kimaradt
    // menetrend nem jelöl elmaradtnak meccseket (a reconcile a sikeres futásból hiányzót két futás után elmaradtnak veszi).
    if (errors.length) throw new Error(errors.join('; '));
    const seen = new Set<string>();
    return out.filter((e) => (seen.has(e.id) ? false : (seen.add(e.id), true)));
  },
};
