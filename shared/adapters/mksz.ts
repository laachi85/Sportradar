import { huStage, withStage } from '../stage';
import type { EventStatus, SportEvent } from '../types';
import { type Adapter, type FetchContext, SourceFormatError, dayEvent, fetchJson, timedEvent } from './common';
import { addDays, budapestDate, budapestLocalToUtc } from '../time';

/**
 * Magyar kézi NB I (férfi K&H Liga, női K&H Liga) és Magyar Kupa a Magyar Kézilabda Szövetség saját menetrendjéből.
 * Ugyanezt a végpontot hívja az mksz.hu oldal (public.mksz.hu/public/api/v1/versenyek/program).
 * Élő próba 2026-12-13: kulcs nélkül 200, egy kérés az egész idényt adja (NB I 208 meccs május végéig),
 * percre pontos kezdéssel, csarnokkal és fordulóval. A „merkozesDatum” budapesti helyi idő, zóna nélkül.
 * Laachi 11:22-kor jóváhagyta a forrást és a public.mksz.hu hostot.
 */
const API = 'https://public.mksz.hu/public/api/v1/versenyek/program';

interface MkszMatch {
  merkozesId: number;
  foversenyNev?: string;
  alversenyNev?: string;
  nem?: string;
  korosztalyNev?: string;
  globalisVersenyKod?: string;
  letesitmenyNev?: string | null;
  letesitmenyCim?: string | null;
  hazaiCsapatRovidNev?: string | null;
  hazaiCsapatNev?: string | null;
  vendegCsapatRovidNev?: string | null;
  vendegCsapatNev?: string | null;
  hazaiLogoUrl?: string | null;
  vendegLogoUrl?: string | null;
  hazaiCsapatGol?: number | null;
  vendegCsapatGol?: number | null;
  merkozesDatum?: string | null;
  merkozesStatusz?: string | null;
  fordulo?: number | null;
}

/**
 * 12-16 Laachi „Mind”: a klub logója a szövetség képtárából (cdn.mksz.hu), de csak PNG: a JPG-k fehér hátterűek,
 * a kártyán fehér négyzetként látszanának. 12-16: 41 PNG-ből 37 átlátszó, a 4 fehér hátterűt kihagyjuk.
 */
const MKSZ_OPAQUE = new Set(['1287139', '1736510', '1623048', '2294402']); // 12-16: fehér hátterű PNG-k (Békéscsaba, Hajdúnánás, Füzesabony, ENUSE)
export const mkszLogo = (u: string | null | undefined): string | null => {
  const m = u && /^https:\/\/cdn\.mksz\.hu\/mksz-public\/\d{4}\/\d{2}\/\d{2}\/(\d+)-[^?#/]+\.png$/i.exec(u);
  return m && !MKSZ_OPAQUE.has(m[1]!) ? u! : null;
};
const mkszSide = (name: string, u: string | null | undefined) => {
  const logo = mkszLogo(u);
  return logo ? { name, logo } : { name };
};

/** A szövetség rövid neveiben vegyes az írásmód: a cégformát levágjuk, a nagybetűs és elírt neveket egységesítjük. */
const FIX: Record<string, string> = {
  'One VESZPRÈM HC': 'One Veszprém HC',
  'VASAS SC': 'Vasas SC',
  'HE-DO B Braun Gyöngyös': 'HE-DO B. Braun Gyöngyös',
  'Békéscsabai Előre Női Kézilabda': 'Békéscsabai Előre',
  'Hajdúnánás KN': 'Hajdúnánás',
  Kisvárda: 'Kisvárda Master Good SE',
};
export function mkszTeam(short?: string | null, full?: string | null): string {
  const raw = (short?.trim() || full?.trim() || '').replace(/\s+/g, ' ');
  const base = raw.replace(/[\s,]+(kft|nonprofit kft|zrt)\.?$/i, '').trim();
  return FIX[base] ?? base;
}

export function mkszStatus(s?: string | null): EventStatus | null {
  if (!s) return null;
  if (/HALASZT/i.test(s)) return 'postponed';
  if (/ELMARAD|TOROL|TÖRÖL/i.test(s)) return 'cancelled';
  return null;
}

/** „NB I Női” → „K&H Női Liga” (névadó nélkül „Női NB I”), „Magyar Kupa Férfi” → „Magyar Kupa”, a többi verseny nem kell. */
export function mkszComp(m: MkszMatch): { comp: string; series: string } | null {
  if (m.korosztalyNev && m.korosztalyNev !== 'Felnőtt') return null;
  const women = m.nem === 'N';
  const series = women ? 'hun-hb-women' : 'hun-hb-men';
  if (m.globalisVersenyKod === 'NBI' && /^NB I\b(?!I)/.test(m.foversenyNev ?? '')) {
    // 12-14 Laachi: a liga névadós neve („K&H Női Liga”), ahogy az MKSZ az alversenyben adja; névadó nélkül „NB I”.
    const lg = /^(.+?\s(?:Férfi|Női)\sLiga)\b/.exec(m.alversenyNev?.trim() ?? '')?.[1];
    return { comp: lg ?? (women ? 'Női NB I' : 'NB I'), series };
  }
  if (m.globalisVersenyKod === 'MAGYAR_KUPA') return { comp: women ? 'Női Magyar Kupa' : 'Magyar Kupa', series };
  return null;
}

/** Bajnokságban a forduló („12. forduló”), kupában az alverseny vége („Magyar Kupa Férfi negyeddöntő” → „Negyeddöntő”). */
export function mkszStage(m: MkszMatch): string {
  if (m.globalisVersenyKod === 'MAGYAR_KUPA') return huStage((m.alversenyNev ?? '').replace(/^Magyar Kupa\s*(?:Férfi|Női)?\s*/i, ''));
  return huStage(m.fordulo ?? null);
}

const venueOf = (m: MkszMatch) => {
  const hall = m.letesitmenyNev?.trim();
  const city = m.letesitmenyCim?.trim();
  if (!hall) return city || null;
  return city && !hall.includes(city) ? `${hall}, ${city}` : hall;
};

export const mksz: Adapter = {
  source: 'mksz',
  label: 'Kézi NB I, Magyar Kupa (MKSZ menetrend)',
  async run(ctx: FetchContext): Promise<SportEvent[]> {
    const fetchedAt = ctx.now.toISOString();
    const today = budapestDate(ctx.now);
    const from = budapestLocalToUtc(addDays(today, -2));
    const to = budapestLocalToUtc(addDays(today, 91));
    const q = [
      `merkozesDatum.greaterThanOrEqual=${encodeURIComponent(from)}`,
      `merkozesDatum.lessThanOrEqual=${encodeURIComponent(to)}`,
      'globalisVersenyKod.in=NBI',
      'globalisVersenyKod.in=MAGYAR_KUPA',
      'page=0',
      'paged=true',
      'size=1000',
    ].join('&');
    const r = await fetchJson<MkszMatch[]>(ctx, `${API}?${q}`);
    if (!Array.isArray(r)) throw new SourceFormatError('mksz', 'nem lista');
    const out: SportEvent[] = [];
    for (const m of r) {
      const k = mkszComp(m);
      const home = mkszTeam(m.hazaiCsapatRovidNev, m.hazaiCsapatNev);
      const away = mkszTeam(m.vendegCsapatRovidNev, m.vendegCsapatNev);
      const dt = /^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})/.exec(m.merkozesDatum ?? '');
      if (!k || !home || !away || !dt || !m.merkozesId) continue;
      const base = {
        id: `mksz:${m.merkozesId}`,
        sport: 'handball' as const,
        series: k.series,
        name: withStage(k.comp, mkszStage(m), `${home} – ${away}`),
        venue: venueOf(m),
        country: 'HUN',
        participants: [mkszSide(home, m.hazaiLogoUrl), mkszSide(away, m.vendegLogoUrl)],
        status: mkszStatus(m.merkozesStatusz),
        featured: true,
        source: 'mksz' as const,
        sourceUrl: `https://mksz.hu/jegyzokonyv/${m.merkozesId}`,
        fetchedAt,
      };
      // 00:00 = a nap ismert, a kezdés még nincs kiírva: időpontot nem találunk ki.
      out.push(
        dt[2] === '00:00'
          ? dayEvent({ ...base, startDate: dt[1]!, endDate: dt[1]! }, ctx.now)
          : timedEvent({ ...base, start: budapestLocalToUtc(dt[1]!, dt[2]!), end: null, assumeMinutes: 100 }, ctx.now),
      );
    }
    return out;
  },
};

/* ---------- Összevonás az API-Sports meccseivel ---------- */

const STOP = new Set(['kc', 'kse', 'se', 'sc', 'hc', 'kft', 'nkk', 'vse', 'ksk', 'kk', 'tc', 'ht', 'otp', 'bank', 'mol', 'one', 'audi', 'the', 'női', 'noi']);
function teamTokens(s: string): Set<string> {
  return new Set(
    s
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter((w) => w.length >= 3 && !STOP.has(w))
      .map((w) => (w.endsWith('i') && w.length > 5 ? w.slice(0, -1) : w)),
  );
}
const overlap = (a: string, b: string) => {
  const x = teamTokens(a);
  for (const w of teamTokens(b)) if (x.has(w)) return true;
  return false;
};
const sideNames = (e: SportEvent) => e.participants.map((p) => p.name);

/**
 * Ugyanaz a meccs az MKSZ-ből és az API-Sportsból is jöhet (az utóbbi csak ±1 napot ad).
 * Az MKSZ-é marad; az API-Sports meccse kiesik, ha ugyanabban a sorozatban, egy napon belül
 * a hazai vagy a vendég csapat neve egyezik. Az API-Sports élő állapota (élő, vége) átkerül az MKSZ-meccsre.
 */
export function mergeMkszApiSports(events: SportEvent[]): SportEvent[] {
  const mk = events.filter((e) => e.source === 'mksz');
  if (!mk.length) return events;
  const drop = new Set<string>();
  const status = new Map<string, SportEvent['status']>();
  for (const a of events) {
    if (a.source !== 'apisports' || a.sport !== 'handball') continue;
    const [ah, aa] = sideNames(a);
    if (!ah || !aa) continue;
    const hit = mk.find((m) => {
      if (m.series !== a.series || Math.abs(Date.parse(m.start) - Date.parse(a.start)) > 26 * 3600_000) return false;
      const [mh, ma] = sideNames(m);
      return !!mh && !!ma && (overlap(mh, ah) || overlap(ma, aa));
    });
    if (!hit) continue;
    drop.add(a.id);
    if (a.status === 'live' || a.status === 'finished') status.set(hit.id, a.status);
  }
  return events.filter((e) => !drop.has(e.id)).map((e) => (status.has(e.id) && e.status !== 'postponed' && e.status !== 'cancelled' ? { ...e, status: status.get(e.id)! } : e));
}
