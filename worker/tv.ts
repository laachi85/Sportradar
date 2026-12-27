import type { TeamLogo } from '../shared/types';
import { cleanFavs, cleanFollow } from '../shared/follow';

/** A készülék követés-tokenje: 22–43 jel base64url (128–256 bit véletlen). */
export const CAL_TOKEN = /^[A-Za-z0-9_-]{22,43}$/;
const PAIR_MS = 10 * 60_000;
/** Egyszerre ennyi nyitott párosítás lehet: elszabadult kliens ne írhassa tele a táblát. */
const PAIR_MAX = 50;

const bad = (error: string, status = 400) => Response.json({ error }, { status });
const noStore = { headers: { 'cache-control': 'no-store' } };

export async function readDevice(db: D1Database, token: string): Promise<{ follow: string; favs: string } | null> {
  if (!CAL_TOKEN.test(token)) return null;
  return db
    .prepare(`SELECT c.follow AS follow, COALESCE(f.favs, '[]') AS favs FROM cal_feeds c LEFT JOIN cal_favs f ON f.token = c.token WHERE c.token = ?1`)
    .bind(token)
    .first<{ follow: string; favs: string }>();
}

/** GET /api/cal?k=<token>: a tokenhez tárolt követés; a telefon és a tévé így látja egymás változtatásait. */
export async function apiCalGet(db: D1Database, url: URL): Promise<Response> {
  const row = await readDevice(db, url.searchParams.get('k') ?? '');
  if (!row) return bad('Ismeretlen azonosító.', 404);
  return Response.json({ follow: cleanFollow(JSON.parse(row.follow)), favs: cleanFavs(JSON.parse(row.favs)) }, noStore);
}

/** A kedvencek csak változáskor íródnak (D1 napi írási keret). */
export async function saveFavs(db: D1Database, token: string, favs: string[]): Promise<void> {
  const json = JSON.stringify(favs);
  await db
    .prepare('INSERT INTO cal_favs (token, favs) VALUES (?1, ?2) ON CONFLICT(token) DO UPDATE SET favs = excluded.favs WHERE favs <> excluded.favs')
    .bind(token, json)
    .run();
}

const hex = (n: number) => [...crypto.getRandomValues(new Uint8Array(n))].map((b) => b.toString(16).padStart(2, '0')).join('');

/**
 * Tévé párosítása. A tévé kódot kér (POST) és a titkos azonosítójával figyel (GET); a telefon a tévén látott kódra
 * a saját követés-tokenjét küldi (PUT). A kód 10 percig él és egyszer használható.
 */
export async function apiPair(req: Request, db: D1Database, now = Date.now()): Promise<Response> {
  const since = now - PAIR_MS;
  if (req.method === 'POST') {
    await db.prepare('DELETE FROM tv_pairs WHERE created_at < ?1').bind(since).run();
    const n = await db.prepare('SELECT COUNT(*) AS n FROM tv_pairs').first<{ n: number }>();
    if ((n?.n ?? 0) >= PAIR_MAX) return bad('Most túl sok párosítás fut. Próbáld újra pár perc múlva.', 429);
    const secret = hex(16);
    for (let i = 0; i < 5; i++) {
      const code = String(crypto.getRandomValues(new Uint32Array(1))[0]! % 1_000_000).padStart(6, '0');
      const r = await db.prepare('INSERT OR IGNORE INTO tv_pairs (code, secret, created_at) VALUES (?1, ?2, ?3)').bind(code, secret, now).run();
      if (r.meta.changes) return Response.json({ code, secret, expiresAt: new Date(now + PAIR_MS).toISOString() }, noStore);
    }
    return bad('Nem sikerült kódot adni. Próbáld újra.', 503);
  }
  if (req.method === 'GET') {
    const secret = req.headers.get('x-pair-secret') ?? '';
    const row = await db.prepare('SELECT token FROM tv_pairs WHERE secret = ?1 AND created_at >= ?2').bind(secret, since).first<{ token: string | null }>();
    if (!row) return bad('A kód lejárt.', 404);
    // Az átvett párosítás a lejáratig megmarad: ha a válasz elvész a hálózaton, a tévé újra lekérheti.
    return Response.json({ token: row.token }, noStore);
  }
  if (req.method === 'PUT') {
    const b = (await req.json().catch(() => null)) as { code?: unknown; token?: unknown } | null;
    if (!b || typeof b.code !== 'string' || !/^\d{6}$/.test(b.code) || typeof b.token !== 'string') return bad('Hatjegyű kódot írj be.');
    if (!(await readDevice(db, b.token))) return bad('A követésed még nem ért fel a szerverre. Próbáld újra.', 409);
    const r = await db.prepare('UPDATE tv_pairs SET token = ?1 WHERE code = ?2 AND created_at >= ?3 AND token IS NULL').bind(b.token, b.code, since).run();
    if (!r.meta.changes) return bad('Ez a kód nem jó vagy lejárt. Nézd meg a tévén a mostani kódot.', 404);
    return Response.json({ ok: true }, noStore);
  }
  return bad('Nem támogatott művelet.', 405);
}

/** A kiegészítő csapatlogók statikus fájlokban vannak (ugyanaz a sorrend, mint a kliensen: src/lib/api.ts useExtraTeams). */
let extra: TeamLogo[] | null = null;
export async function extraTeams(assets: Fetcher): Promise<TeamLogo[]> {
  if (extra) return extra;
  const load = async (f: string) => {
    const r = await assets.fetch(`https://assets.local/data/${f}`);
    return r.ok ? ((await r.json()) as Omit<TeamLogo, 'seenAt'>[]) : [];
  };
  const lists = await Promise.all(['teams-curated.json', 'teams-extra.json', 'teams-apisports.json'].map(load));
  extra = lists.flat().map((t) => ({ ...t, seenAt: '' }));
  return extra;
}
