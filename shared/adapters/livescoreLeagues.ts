import type { EventStatus, LiveInfo, SportEvent, SportId } from '../types';
import { type Adapter, type FetchContext, SourceFormatError, fetchJson, timedEvent } from './common';
import { huStage, withStage } from '../stage';
import { lsTime } from './livescore';
import { LS_LEAGUES, type LsLeague } from '../lsLeagues';
export { LS_LEAGUES, type LsLeague };

/**
 * 12-19 Laachi („Mind jöhet”): a livescore.com-on elérhető, nálunk eddig hiányzó foci-, hoki- és kosárligák.
 * Ligánként: az ország „kategória”-listája (/category/{sport}/{Ccd}/0, ~50 kB, a futáson belül közös) → a liga mostani
 * szakasza(i) → szakaszonként a teljes idény (/stage/{sport}/{Ccd}/{Scd}/0) csapatlogóval és fordulóval.
 * Az idényváltásnál az új szakasz új azonosítót (Sid) és sokszor új Scd-t kap, ezért nem rögzítjük a Scd-t:
 * a fő szakasz a névre illeszkedő legnagyobb Sid (csoportos ligánál az azzal együtt létrehozottak is), a később
 * induló rájátszás/alsóház a fő szakasznál nagyobb Sid-ű, a mintára illeszkedő szakasz.
 */
const BASE = 'https://prod-public-api.livescore.com/v1/api/app';
/** Az időablak: 3 nappal ezelőttől 45 napra előre. */
export const PAST_MS = 3 * 86400_000;
export const AHEAD_MS = 45 * 86400_000;
export const LS_IMG = 'https://lsm-static-prod.livescore.com/medium/';

interface LsTeam {
  Nm?: string;
  Img?: string;
  CoNm?: string;
}
export interface LsTeamEvent {
  Eid: string;
  T1?: LsTeam[];
  T2?: LsTeam[];
  Eps?: string;
  /** 0 nem kezdődött, 1 zajlik, 2 vége, 3 elmaradt, 4 elhalasztva */
  Epr?: number;
  ErnInf?: string;
  Esd?: number;
  Tr1?: string;
  Tr2?: string;
}
interface LsStageRef {
  Sid: string;
  Snm: string;
  Scd: string;
  Ccd?: string;
}
interface LsStage extends LsStageRef {
  Events?: LsTeamEvent[];
}

/** A kategórialistából a liga mostani szakaszai (lásd a fájl elején). */
export function pickStages(l: Pick<LsLeague, 'main' | 'phase'>, stages: LsStageRef[]): LsStageRef[] {
  const mains = stages.filter((s) => l.main.test(s.Snm) && /^\d+$/.test(s.Sid));
  if (!mains.length) return [];
  const top = Math.max(...mains.map((s) => Number(s.Sid)));
  // a csoportos fő szakaszok (ABA A/B csoport) egyszerre jönnek létre: egymás melletti azonosítóval
  const pick = mains.filter((s) => Number(s.Sid) >= top - 20);
  const phases = l.phase ? stages.filter((s) => l.phase!.test(s.Snm) && Number(s.Sid) > top) : [];
  return [...pick, ...phases];
}

/**
 * A livescore az ékezetes betűket átírja (Brynäs → Brynaes, Köln → Koeln); a kártyán a klub saját írásmódja kell.
 * Csak ismert nevek: az általános ae→ä csere más nevet rontana el.
 */
const NAME_FIX: Record<string, string> = {
  Aessaet: 'Ässät', Kaerpaet: 'Kärpät', Bjoerkloeven: 'Björklöven', Brynaes: 'Brynäs', Djurgaarden: 'Djurgården', Faerjestad: 'Färjestad',
  'Froelunda HC': 'Frölunda HC', Linkoeping: 'Linköping', Luleaa: 'Luleå', Malmoe: 'Malmö', 'Oerebro HK': 'Örebro HK', Roegle: 'Rögle',
  Skellefteaa: 'Skellefteå', Timraa: 'Timrå', Vaexjoe: 'Växjö', 'EHC RB Muenchen': 'EHC Red Bull München', 'Eisbaeren Berlin': 'Eisbären Berlin',
  'Koelner Haie': 'Kölner Haie', 'Loewen Frankfurt': 'Löwen Frankfurt', 'Nuernberg Ice Tigers': 'Nürnberg Ice Tigers',
  'Preussen Muenster': 'Preußen Münster', '1. FC Saarbrucken': '1. FC Saarbrücken', 'Fortuna Cologne': 'Fortuna Köln',
  'Wuerzburg Baskets': 'Würzburg Baskets', 'Basketball Loewen Braunschweig': 'Basketball Löwen Braunschweig',
  'EC Die Adler Kitzbuehel': 'EC Die Adler Kitzbühel', 'Raal La Louviere': 'RAAL La Louvière', 'Sparta Prague': 'Sparta Praha',
};
const sideName = (t: LsTeam[] | undefined) => (t ?? []).map((x) => NAME_FIX[x.Nm ?? ''] ?? x.Nm ?? '').join(' / ').trim();
const logoOf = (t: LsTeam[] | undefined) => {
  const i = t?.[0]?.Img;
  return i && /^[a-z0-9_/-]+\.(png|jpg|svg)$/i.test(i) ? `${LS_IMG}${i}` : undefined;
};

/** Állapot és felirat a livescore meccsállapotából (Epr + Eps), sportáganként. */
export function lsTeamLive(sport: SportId, e: LsTeamEvent): LiveInfo | null {
  const p = e.Eps ?? '';
  const score: [string, string] | null = e.Tr1 != null && e.Tr2 != null ? [String(e.Tr1), String(e.Tr2)] : null;
  if (e.Epr === 3 || /^(Canc|Aband)/i.test(p)) return { state: 'post', score: null, label: '', off: 'cancelled' };
  if (e.Epr === 4 || /^Postp/i.test(p)) return { state: 'post', score: null, label: '', off: 'postponed' };
  if (e.Epr === 2 || p === 'FT' || p === 'AET' || p === 'AP') {
    const label = p === 'AP' ? (sport === 'soccer' ? 'Vége (11-esek)' : 'Vége (büntetők)') : p === 'AET' || p === 'OT' ? 'Vége (hosszabbítás)' : 'Vége';
    return { state: 'post', score, label };
  }
  if (e.Epr !== 1 && (!p || p === 'NS')) return null;
  if (e.Epr === 0) return null;
  let label = 'Élő';
  const min = /^(\d+)(\+\d+)?'?$/.exec(p);
  if (min) label = `${min[1]}'${min[2] ? `${min[2]}'` : ''}`;
  else if (p === 'HT') label = 'Félidő';
  else if (/^P(\d)$/.test(p)) label = `${p.slice(1)}. harmad`;
  else if (/^Q(\d)$/.test(p)) label = `${p.slice(1)}. negyed`;
  else if (p === 'OT' || p === 'ET') label = 'Hosszabbítás';
  else if (/^Pen/i.test(p)) label = sport === 'soccer' ? 'Tizenegyesek' : 'Büntetők';
  else if (/^(BT|Break|Int)/i.test(p)) label = 'Szünet';
  return { state: 'in', score, label };
}

function statusOf(sport: SportId, e: LsTeamEvent): EventStatus | null {
  const l = lsTeamLive(sport, e);
  if (!l) return null;
  if (l.off) return l.off;
  return l.state === 'in' ? 'live' : 'finished';
}

/**
 * A forduló száma. Néhány meccsnél a forrás „Regular Season”-t ír szám helyett (3. Liga, 12-19): ott a legközelebbi,
 * legfeljebb 2 napra lévő számozott meccs fordulója.
 */
function roundOf(e: LsTeamEvent, known: { t: number; r: number }[]): number | null {
  if (e.ErnInf && /^\d{1,2}$/.test(e.ErnInf)) return Number(e.ErnInf);
  const t = Date.parse(lsTime(e.Esd) ?? '');
  let best: { d: number; r: number } | null = null;
  for (const k of known) {
    const d = Math.abs(k.t - t);
    if (d <= 2 * 86400_000 && (!best || d < best.d)) best = { d, r: k.r };
  }
  return best?.r ?? null;
}

/** Esemény-azonosító: lsm:{sport}:{Ccd}:{Scd}:{Eid}; az élő állás a szakaszt kéri le, ezért van benne. */
export const lsmId = (sport: SportId, ccd: string, scd: string, eid: string) => `lsm:${sport}:${ccd}:${scd}:${eid}`;

/** A szakasz neve a fő névhez képest („SHL: Play-off” → „Rájátszás”); a fő szakaszban a forduló. */
function phaseStage(l: LsLeague, st: LsStageRef): string {
  if (l.main.test(st.Snm)) {
    const g = /(?:^|: )Group ([A-Z])$/.exec(st.Snm);
    return g ? `${g[1]} csoport` : '';
  }
  const tail = st.Snm.split(': ').slice(1).join(': ');
  return huStage(tail) || '';
}

export function stageToEvents(l: LsLeague, st: LsStage, ccd: string, ctx: FetchContext): SportEvent[] {
  const fetchedAt = ctx.now.toISOString();
  const evs = st.Events ?? [];
  // forduló: csak ha a forrás valóban számozza (a hokinál mindenhol „1”)
  const rounds = new Set(evs.map((e) => e.ErnInf).filter((x) => x && /^\d{1,2}$/.test(x)));
  const numbered = rounds.size > 1;
  const phase = phaseStage(l, st);
  const known = numbered ? evs.flatMap((e) => (e.ErnInf && /^\d{1,2}$/.test(e.ErnInf) && e.Esd ? [{ t: Date.parse(lsTime(e.Esd) ?? ''), r: Number(e.ErnInf) }] : [])) : [];
  const out: SportEvent[] = [];
  for (const e of evs) {
    const start = lsTime(e.Esd);
    const a = sideName(e.T1);
    const b = sideName(e.T2);
    if (!start || !e.Eid || !a || !b) continue;
    // A teljes idény ~10 ezer meccs lenne: csak a közelmúlt és a következő hetek kellenek (a D1 és a letöltés miatt).
    const t = Date.parse(start);
    if (t < ctx.now.getTime() - PAST_MS || t > ctx.now.getTime() + AHEAD_MS) continue;
    const rn = numbered ? roundOf(e, known) : null;
    const round = rn ? `${rn}. forduló` : '';
    const stage = [phase, round].filter(Boolean).join(', ');
    const la = logoOf(e.T1);
    const lb = logoOf(e.T2);
    out.push(
      timedEvent(
        {
          id: lsmId(l.sport, ccd, st.Scd, e.Eid),
          sport: l.sport,
          series: l.series,
          name: withStage(null, stage, `${a} – ${b}`),
          start,
          end: null,
          venue: null,
          country: e.T1?.[0]?.CoNm ?? null,
          participants: [
            { name: a, ...(la ? { logo: la } : {}) },
            { name: b, ...(lb ? { logo: lb } : {}) },
          ],
          status: statusOf(l.sport, e),
          source: 'livescore',
          sourceUrl: `https://www.livescore.com/en/${l.sport === 'soccer' ? 'football' : l.sport === 'hockey' ? 'hockey' : 'basketball'}/${ccd}/${st.Scd}/`,
          fetchedAt,
          assumeMinutes: l.minutes,
        },
        ctx.now,
      ),
    );
  }
  return out;
}

/** Egy futáson belül az ugyanazon ország kategórialistája egyszer jön le (Anglia: League One, League Two, WSL). */
const catCache = new WeakMap<FetchContext, Map<string, Promise<LsStageRef[]>>>();
function category(ctx: FetchContext, sport: SportId, ccd: string): Promise<LsStageRef[]> {
  let m = catCache.get(ctx);
  if (!m) catCache.set(ctx, (m = new Map()));
  const k = `${sport}/${ccd}`;
  if (!m.has(k))
    m.set(
      k,
      fetchJson<{ Stages?: LsStageRef[] }>(ctx, `${BASE}/category/${sport}/${ccd}/0?MD=1`).then((b) => {
        if (!Array.isArray(b.Stages)) throw new SourceFormatError('livescore', 'nincs Stages');
        return b.Stages;
      }),
    );
  return m.get(k)!;
}

export function makeLsLeague(l: LsLeague): Adapter {
  return {
    source: 'livescore',
    label: `${l.name} (livescore.com)`,
    async run(ctx: FetchContext): Promise<SportEvent[]> {
      const stages = pickStages(l, await category(ctx, l.sport, l.ccd));
      if (!stages.length) throw new SourceFormatError('livescore', `nincs szakasz: ${l.key}`);
      const out: SportEvent[] = [];
      if (l.catOnly) {
        for (const s of stages) if (/^[a-z0-9-]{1,80}$/.test(s.Scd)) out.push(...stageToEvents(l, s as LsStage, l.ccd, ctx));
        return out;
      }
      for (const s of stages) {
        if (!/^[a-z0-9-]{1,80}$/.test(s.Scd)) continue;
        const body = await fetchJson<{ Stages?: LsStage[] }>(ctx, `${BASE}/stage/${l.sport}/${l.ccd}/${s.Scd}/0?MD=1`);
        for (const st of body.Stages ?? []) out.push(...stageToEvents(l, { ...st, Scd: s.Scd, Snm: st.Snm ?? s.Snm }, l.ccd, ctx));
      }
      return out;
    },
  };
}
