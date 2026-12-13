import type { Env } from './index';
import { rowToBroadcast, rowToEvent, publicEvent, type BroadcastRow, type EventRow } from './rows';
import { cleanPrefs, planPushes, type PushPayload } from '../shared/notify';
import { isPushEndpoint, sendPush, vapidPublicKey } from '../shared/webpush';
import { ITEMS, type FollowState } from '../shared/follow';
import { addDays, budapestDate } from '../shared/time';

/** A push-szolgáltatások kapcsolattartási címe (RFC 8292 „sub”): az app címe, nem személyes adat. */
const SUBJECT = 'https://sportradar.simon-laci85.workers.dev';
/** Egy futás legfeljebb ennyi értesítést küld (a Cloudflare 50 kérés/futás keretén belül); a maradék a következő futásban megy. */
const MAX_SENDS = 40;
const MAX_FAVS = 300;

interface SubRow {
  endpoint: string;
  p256dh: string;
  auth: string;
  prefs: string;
  follow: string;
  favs: string;
  created_at: string;
  updated_at: string;
}

function jwk(env: Env): JsonWebKey | null {
  if (!env.VAPID_PRIVATE_JWK) return null;
  try {
    return JSON.parse(env.VAPID_PRIVATE_JWK) as JsonWebKey;
  } catch {
    return null;
  }
}

function cleanFollow(f: unknown): FollowState {
  const v = (f ?? {}) as Partial<FollowState>;
  const ids = new Set(ITEMS.map((i) => i.id));
  const items = Array.isArray(v.items) ? v.items.filter((x): x is string => typeof x === 'string' && ids.has(x)) : [];
  const leagues: Record<string, string[]> = {};
  for (const [k, l] of Object.entries(v.leagues ?? {})) if (ids.has(k) && Array.isArray(l)) leagues[k] = l.filter((x): x is string => typeof x === 'string').slice(0, 40);
  const tvOff = Array.isArray(v.tvOff) ? v.tvOff.filter((x): x is string => typeof x === 'string' && ids.has(x)) : [];
  return { items, leagues, ...(tvOff.length ? { tvOff } : {}) };
}

const bad = (msg: string, status = 400) => Response.json({ error: msg }, { status });

/** /api/push/* végpontok. */
export async function apiPush(req: Request, env: Env, url: URL): Promise<Response | null> {
  if (url.pathname === '/api/push/key' && req.method === 'GET') {
    const k = jwk(env);
    return k ? Response.json({ key: vapidPublicKey(k) }) : bad('Az értesítések még nincsenek beállítva.', 503);
  }
  if (url.pathname === '/api/push' && req.method === 'PUT') {
    const b = (await req.json().catch(() => null)) as { subscription?: { endpoint?: string; keys?: { p256dh?: string; auth?: string } }; prefs?: unknown; follow?: unknown; favs?: unknown } | null;
    const s = b?.subscription;
    if (!s?.endpoint || !isPushEndpoint(s.endpoint) || !s.keys?.p256dh || !s.keys.auth) return bad('Hibás feliratkozás.');
    if (s.endpoint.length > 1000 || s.keys.p256dh.length > 200 || s.keys.auth.length > 100) return bad('Hibás feliratkozás.');
    const prefs = JSON.stringify(cleanPrefs(b!.prefs as never));
    const follow = JSON.stringify(cleanFollow(b!.follow));
    const favs = JSON.stringify(Array.isArray(b!.favs) ? [...new Set(b!.favs.filter((x): x is string => typeof x === 'string' && x.length < 200))].slice(-MAX_FAVS) : []);
    const now = new Date().toISOString();
    const old = await env.DB.prepare('SELECT * FROM push_subs WHERE endpoint = ?1').bind(s.endpoint).first<SubRow>();
    // Csak változáskor írunk (D1 napi írási keret).
    if (!old || old.p256dh !== s.keys.p256dh || old.auth !== s.keys.auth || old.prefs !== prefs || old.follow !== follow || old.favs !== favs) {
      await env.DB.prepare(
        `INSERT INTO push_subs (endpoint, p256dh, auth, prefs, follow, favs, created_at, updated_at) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?7)
         ON CONFLICT(endpoint) DO UPDATE SET p256dh=excluded.p256dh, auth=excluded.auth, prefs=excluded.prefs, follow=excluded.follow, favs=excluded.favs, updated_at=excluded.updated_at`,
      ).bind(s.endpoint, s.keys.p256dh, s.keys.auth, prefs, follow, favs, now).run();
    }
    return Response.json({ ok: true });
  }
  if (url.pathname === '/api/push' && req.method === 'DELETE') {
    const b = (await req.json().catch(() => null)) as { endpoint?: string } | null;
    if (!b?.endpoint) return bad('Hiányzik a végpont.');
    await env.DB.batch([env.DB.prepare('DELETE FROM push_subs WHERE endpoint = ?1').bind(b.endpoint), env.DB.prepare('DELETE FROM push_sent WHERE endpoint = ?1').bind(b.endpoint)]);
    return Response.json({ ok: true });
  }
  if (url.pathname === '/api/push/test' && req.method === 'POST') {
    const k = jwk(env);
    if (!k) return bad('Az értesítések még nincsenek beállítva.', 503);
    const b = (await req.json().catch(() => null)) as { endpoint?: string } | null;
    const sub = b?.endpoint ? await env.DB.prepare('SELECT * FROM push_subs WHERE endpoint = ?1').bind(b.endpoint).first<SubRow>() : null;
    if (!sub) return bad('Ez a telefon nincs feliratkozva.', 404);
    const payload: PushPayload = { title: 'SportRadar', body: 'Így fognak kinézni az értesítések.', url: '/#/beallitasok', tag: 'test' };
    const r = await sendPush({ endpoint: sub.endpoint, p256dh: sub.p256dh, auth: sub.auth }, payload, k, { subject: SUBJECT, ttl: 300, urgency: 'high' });
    if (r.gone) await env.DB.prepare('DELETE FROM push_subs WHERE endpoint = ?1').bind(sub.endpoint).run();
    return r.status < 300 ? Response.json({ ok: true }) : bad(`A push-szolgáltatás nem fogadta (${r.status}).`, 502);
  }
  return null;
}

/** 5 percenként: a feliratkozók értesítéseinek kiszámítása és küldése. */
export async function runNotify(env: Env, now = new Date()): Promise<{ subs: number; sent: number; failed: number; baseline: number }> {
  const k = jwk(env);
  const subs = (await env.DB.prepare('SELECT * FROM push_subs').all<SubRow>()).results;
  const stat = { subs: subs.length, sent: 0, failed: 0, baseline: 0 };
  if (!k || !subs.length) return stat;
  const nowIso = now.toISOString();
  const today = budapestDate(now);

  const allFavs = [...new Set(subs.flatMap((s) => JSON.parse(s.favs) as string[]))];
  const favRows = allFavs.length
    ? (await env.DB.prepare(`SELECT * FROM events WHERE id IN (SELECT value FROM json_each(?1)) AND end_date >= ?2`).bind(JSON.stringify(allFavs), addDays(today, -1)).all<EventRow>()).results
    : [];
  const favEvents = favRows.map((r) => publicEvent(rowToEvent(r)));
  // Az összefoglaló csak 8 és 9 óra között kell; máskor nem olvassuk a nap összes eseményét.
  const needDay = subs.some((s) => cleanPrefs(JSON.parse(s.prefs)).digest) && Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Budapest', hour: '2-digit', hourCycle: 'h23' }).format(now)) === 8;
  const todayEvents = needDay
    ? (await env.DB.prepare('SELECT * FROM events WHERE start_date <= ?1 AND end_date >= ?1').bind(today).all<EventRow>()).results.map((r) => publicEvent(rowToEvent(r)))
    : [];
  const ids = [...new Set([...favEvents, ...todayEvents].map((e) => e.id))];
  const broadcasts = ids.length
    ? (await env.DB.prepare('SELECT * FROM broadcasts WHERE event_id IN (SELECT value FROM json_each(?1))').bind(JSON.stringify(ids)).all<BroadcastRow>()).results.map(rowToBroadcast)
    : [];
  const sentRows = (await env.DB.prepare('SELECT endpoint, key FROM push_sent').all<{ endpoint: string; key: string }>()).results;
  const knownBy = new Map<string, Set<string>>();
  for (const r of sentRows) (knownBy.get(r.endpoint) ?? knownBy.set(r.endpoint, new Set()).get(r.endpoint)!).add(r.key);

  const ins = env.DB.prepare('INSERT OR IGNORE INTO push_sent (endpoint, key, at) VALUES (?1, ?2, ?3)');
  const writes: D1PreparedStatement[] = [];
  let budget = MAX_SENDS;
  for (const s of subs) {
    const favs = JSON.parse(s.favs) as string[];
    const favSet = new Set(favs);
    const plan = planPushes({
      now,
      prefs: cleanPrefs(JSON.parse(s.prefs)),
      follow: cleanFollow(JSON.parse(s.follow)),
      favs,
      favEvents: favEvents.filter((e) => favSet.has(e.id)),
      todayEvents,
      broadcasts,
      known: knownBy.get(s.endpoint) ?? new Set(),
    });
    for (const key of plan.baseline) writes.push(ins.bind(s.endpoint, key, nowIso));
    stat.baseline += plan.baseline.length;
    for (const p of plan.send) {
      if (budget-- <= 0) break;
      try {
        const r = await sendPush({ endpoint: s.endpoint, p256dh: s.p256dh, auth: s.auth }, p.payload, k, { subject: SUBJECT, ttl: p.ttl, urgency: p.urgency, topic: p.payload.tag });
        if (r.gone) {
          writes.push(env.DB.prepare('DELETE FROM push_subs WHERE endpoint = ?1').bind(s.endpoint), env.DB.prepare('DELETE FROM push_sent WHERE endpoint = ?1').bind(s.endpoint));
          stat.failed++;
          break;
        }
        if (r.status >= 300) {
          stat.failed++;
          continue;
        }
        stat.sent++;
        for (const key of [p.key, ...(p.alsoKeys ?? [])]) writes.push(ins.bind(s.endpoint, key, nowIso));
      } catch {
        stat.failed++;
      }
    }
  }
  // Napi takarítás 3 óra körül: 30 napnál régebbi kulcsok.
  if (now.getUTCHours() === 2 && now.getUTCMinutes() < 5) writes.push(env.DB.prepare('DELETE FROM push_sent WHERE at < ?1').bind(new Date(now.getTime() - 30 * 86400_000).toISOString()));
  for (let i = 0; i < writes.length; i += 400) await env.DB.batch(writes.slice(i, i + 400));
  return stat;
}
