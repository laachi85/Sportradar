import { eaLive, hunbasketScore, lsmStageLive, lsStageLive, pdcFsLive, waLive, liveRequest, liveUpstream, pdcLive, wpLive, wstLive, type LiveReq } from '../shared/liveproxy';
import { isLogoUrl, isUnreliableTeamLogo } from '../shared/catalog';
import type { ApiEventsResponse, Broadcast, LiveInfo, SourceId, SourceRun, SportEvent, SportId, TeamLogo } from '../shared/types';
import { isTv2PlayChannel } from '../shared/adapters/tv2play';
import { runSports } from '../shared/sourceSports';
import { ADAPTER_GROUPS, EXTRA_SOCCER_GROUPS, LS_GROUPS, refreshGroup, runAdapters, runPipeline, type RefreshGroup, type RunResult } from '../shared/pipeline';
import { buildIcs } from '../shared/ical';
import { reconcile, type StoredEvent } from '../shared/reconcile';
import { addDays, budapestDate } from '../shared/time';
import { fetchTeamLogos, logosFromEvents } from '../shared/teamlogos';
import { hideTvCoveredFisRaces } from '../shared/fiscover';
import { cleanFavs, cleanFollow, makeVisible } from '../shared/follow';

import { rowToEvent, publicEvent, type EventRow, type BroadcastRow } from './rows';
import { apiPush, runNotify } from './push';
import { apiCalGet, apiPair, CAL_TOKEN, extraTeams, readDevice, saveFavs } from './tv';
import { teamFavIds, tvCards } from '../src/lib/cards';
import { buildView } from '../src/lib/view';
export interface Env {
  DB: D1Database;
  ASSETS: Fetcher;
  /** Kézi frissítéshez (POST /api/refresh). Titokként tárold: `wrangler secret put ADMIN_TOKEN`. */
  ADMIN_TOKEN?: string;
  /** World Triathlon API (developers.triathlon.org), ingyenes kulcs: Cloudflare-ben Secretként. */
  TRIATHLON_API_KEY?: string;
  /** API-Sports (kézi, röpi), ingyenes csomag: Cloudflare-ben Secretként. */
  APISPORTS_KEY?: string;
  /** football-data.org kulcs a bajnoki foci fordulóihoz (ingyenes csomag); nélküle a forduló kimarad. */
  FOOTBALL_DATA_KEY?: string;
  /** Web Push VAPID kulcspár JWK-ként (d, x, y): `wrangler secret put VAPID_PRIVATE_JWK`. Nélküle nincs értesítés. */
  VAPID_PRIVATE_JWK?: string;
  /** Önmagára mutató service binding (wrangler.jsonc services): a szétosztott frissítés gyerekhívásai. Nélküle minden helyben fut. */
  SELF?: Fetcher;
}

/** A gyerekhívás címe: csak a service bindingon át érhető el (kívülről a workers.dev host nem lehet „internal”). */
// Az /api/ alatt kell lennie: a statikus fájlok rétege (assets, run_worker_first: /api/*) minden mást elkap (12-20: 405).
const CHILD_URL = 'https://internal/api/__run';

function remoteRunner(env: Env, now: Date): ((keys: string[]) => Promise<RunResult[]>) | undefined {
  const self = env.SELF;
  if (!self) return undefined;
  return async (keys) => {
    const r = await self.fetch(CHILD_URL, { method: 'POST', body: JSON.stringify({ keys, now: now.toISOString() }), headers: { 'content-type': 'application/json' } });
    if (!r.ok) throw new Error(`HTTP ${r.status} ${(await r.text().catch(() => '')).slice(0, 160)}`);
    return ((await r.json()) as { runs: RunResult[] }).runs;
  };
}

const UA = 'SportiCal/0.1 (personal sports calendar)';

function makeCtx(now: Date, env?: Pick<Env, 'TRIATHLON_API_KEY' | 'APISPORTS_KEY' | 'FOOTBALL_DATA_KEY'>) {
  return {
    now,
    secrets: { triathlonApiKey: env?.TRIATHLON_API_KEY, apiSportsKey: env?.APISPORTS_KEY, footballDataKey: env?.FOOTBALL_DATA_KEY },
    async fetchText(url: string, init?: { method?: string; body?: string; headers?: Record<string, string> }): Promise<string> {
      const r = await fetch(url, {
        method: init?.method ?? 'GET',
        body: init?.body,
        headers: { 'user-agent': UA, ...(init?.headers ?? {}) },
        signal: AbortSignal.timeout(20_000),
      });
      if (!r.ok) {
        const snippet = (await r.text().catch(() => '')).replace(/\s+/g, ' ').slice(0, 160);
        throw new Error(`HTTP ${r.status}: ${new URL(url).host} ${snippet}`);
      }
      return r.text();
    },
    async fetchBytes(url: string): Promise<ArrayBuffer> {
      const r = await fetch(url, { headers: { 'user-agent': UA }, signal: AbortSignal.timeout(20_000) });
      if (!r.ok) throw new Error(`HTTP ${r.status}: ${new URL(url).host}`);
      return r.arrayBuffer();
    },
  };
}

/** Csoportok, ahol nem kérünk ESPN csapatlistát (0 = A, 3 = D). */
const NO_TEAM_LISTS = new Set<RefreshGroup>([0, 3, 'F', 'L0', 'L1', 'L2']);

/** Ütemezett frissítés: adapterek futtatása, eltérések naplózása, mentés egy kötegben. */
/** 'F' = a külön cronon futó foci-csoport (EXTRA_SOCCER_GROUP); a számok az óránkénti forgás csoportjai. */
export async function refresh(env: Env, now = new Date(), group: RefreshGroup = now.getUTCHours() % ADAPTER_GROUPS.length): Promise<{ runs: SourceRun[]; upserts: number; changes: number }> {
  // F: a két fél váltakozva (UTC óra / 2 páros-páratlan).
  // L0–L2: a livescore-ligák három része (LS_CRON)
  const only = group === 'F' ? EXTRA_SOCCER_GROUPS[Math.floor(now.getUTCHours() / 2) % 2] : typeof group === 'string' ? LS_GROUPS[Number(group.slice(1))] : ADAPTER_GROUPS[group];
  const existingRows = await env.DB.prepare('SELECT * FROM events').all<EventRow>();
  const existing = existingRows.results.map(rowToEvent);
  // 12-13: a most futó forrás korábban tárolt, de most nem visszaadott (a reconcile által még megtartott) eseményei is
  // kontextusba kerülnek, különben a TV-adásuk erre az órára külön „Egyéb TV-közvetítés” lesz (Fradi–Puskás, 20:07 UTC).
  // A friss futás azonos azonosítójú eseményei a pipeline-ban felülírják ezeket.
  const notRun = existing.filter((e) => !only?.includes(e.runKey) || e.status !== 'cancelled').map(publicEvent);
  // A Spíler X műsora (7 alkérés) csak a foci-csoportban fér a keretbe; a többi futás a tárolt sorait nem bántja.
  const result = await runPipeline(makeCtx(now, env), only, notRun, { tv2play: group === 'F', remote: remoteRunner(env, now) });
  const okRunKeys = new Set(result.runs.filter((r) => r.run.ok).map((r) => r.key));
  const kept = result.events.map((event) => ({ event, runKey: result.runKeyOf.get(event.id) ?? event.source }));
  const { upserts, deletes, changes } = reconcile({ now, existing, okRunKeys, kept, rawIds: result.rawIds });

  const stmts: D1PreparedStatement[] = [];
  const up = env.DB.prepare(
    `INSERT INTO events (id, sport, series, name, start, end, all_day, start_date, end_date, venue, country, participants, status, featured, source, source_url, run_key, dedupe_key, fetched_at, first_seen, updated_at, miss_count)
     VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?15, ?16, ?17, ?18, ?19, ?20, ?21, ?22)
     ON CONFLICT(id) DO UPDATE SET sport=excluded.sport, series=excluded.series, name=excluded.name, start=excluded.start, end=excluded.end,
       all_day=excluded.all_day, start_date=excluded.start_date, end_date=excluded.end_date, venue=excluded.venue, country=excluded.country,
       participants=excluded.participants, status=excluded.status, featured=excluded.featured, source=excluded.source, source_url=excluded.source_url,
       run_key=excluded.run_key, dedupe_key=excluded.dedupe_key, fetched_at=excluded.fetched_at, updated_at=excluded.updated_at, miss_count=excluded.miss_count`,
  );
  for (const e of upserts) {
    stmts.push(
      up.bind(e.id, e.sport, e.series, e.name, e.start, e.end, e.allDay ? 1 : 0, e.startDate, e.endDate, e.venue, e.country,
        JSON.stringify(e.participants), e.status, e.featured ? 1 : 0, e.source, e.sourceUrl, e.runKey, e.dedupeKey, e.fetchedAt,
        e.firstSeen, e.updatedAt, e.missCount),
    );
  }
  const del = env.DB.prepare('DELETE FROM events WHERE id = ?1');
  const delB = env.DB.prepare('DELETE FROM broadcasts WHERE event_id = ?1');
  for (const id of deletes) stmts.push(del.bind(id), delB.bind(id));
  const ch = env.DB.prepare('INSERT INTO event_changes (event_id, field, old_value, new_value, at) VALUES (?1, ?2, ?3, ?4, ?5)');
  const nowIso = now.toISOString();
  for (const c of changes) stmts.push(ch.bind(c.eventId, c.field, c.oldValue, c.newValue, nowIso));

  if (result.tvOk) {
    // A TV-műsor ablakán belül a közvetítéseket a mostani állapotra hozzuk, de csak az eltérő sorokat írjuk
    // (12-13: a teljes óránkénti újraírás a D1 napi írási keretének jó részét vitte el).
    const cutoff = new Date(now.getTime() - 6 * 3600_000).toISOString();
    const bKey = (eventId: string, channel: string, start: string) => `${eventId}\u0000${channel}\u0000${start}`;
    const bSig = (kind: string, end: string | null, live: number, link: string | null, title: string, source: string) => JSON.stringify([kind, end, live, link, title, source]);
    const oldB = new Map(
      (await env.DB.prepare('SELECT * FROM broadcasts WHERE start >= ?1').bind(cutoff).all<BroadcastRow>()).results.map((b) => [
        bKey(b.event_id, b.channel, b.start),
        bSig(b.kind, b.end, b.live, b.link, b.program_title, b.source),
      ]),
    );
    const bi = env.DB.prepare(
      `INSERT OR REPLACE INTO broadcasts (event_id, channel, kind, start, end, live, link, program_title, source, checked_at)
       VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10)`,
    );
    const newKeys = new Set<string>();
    for (const b of result.broadcasts) {
      if (Date.parse(b.start) < now.getTime() - 6 * 3600_000) continue;
      const k = bKey(b.eventId, b.channel, b.start);
      if (newKeys.has(k)) continue;
      newKeys.add(k);
      if (oldB.get(k) === bSig(b.kind, b.end, b.live ? 1 : 0, b.link, b.programTitle, b.source)) continue;
      stmts.push(bi.bind(b.eventId, b.channel, b.kind, b.start, b.end, b.live ? 1 : 0, b.link, b.programTitle, b.source, b.checkedAt));
    }
    const delOne = env.DB.prepare('DELETE FROM broadcasts WHERE event_id = ?1 AND channel = ?2 AND start = ?3');
    for (const k of oldB.keys()) {
      if (newKeys.has(k)) continue;
      const [eventId, channel, start] = k.split('\u0000') as [string, string, string];
      if (!result.tv2playOk && isTv2PlayChannel(channel)) continue;
      stmts.push(delOne.bind(eventId, channel, start));
    }
  }
  // Csapatlogó-katalógus: a futás résztvevői + óránként váltva néhány ESPN csapatlista.
  // Az A és (12-13 audit óta) a D csoport a lekérési korlát közelében van (D élőben 50/50 lekérés 18:07 UTC-kor), ezért ott
  // nem kérünk csapatlistát (+4 lekérés); a lista a többi három csoportban így is naponta többször frissül.
  const teams = [...logosFromEvents(result.events, now.toISOString()), ...(NO_TEAM_LISTS.has(group) ? [] : await fetchTeamLogos(makeCtx(now), Math.floor(now.getTime() / 3600_000)))];
  // Csak az új vagy megváltozott logót írjuk, és a látás idejét legfeljebb hetente frissítjük (a törlés 120 nap után jön).
  const oldTl = new Map(
    (await env.DB.prepare('SELECT sport, name, logo, seen_at FROM team_logos').all<{ sport: string; name: string; logo: string; seen_at: string }>()).results.map((t) => [
      `${t.sport}\u0000${t.name}`,
      t,
    ]),
  );
  const weekAgo = new Date(now.getTime() - 7 * 86400_000).toISOString();
  const tl = env.DB.prepare('INSERT OR REPLACE INTO team_logos (sport, name, logo, seen_at) VALUES (?1, ?2, ?3, ?4)');
  const tlDone = new Set<string>();
  for (const t of teams) {
    const k = `${t.sport}\u0000${t.name}`;
    if (tlDone.has(k)) continue;
    tlDone.add(k);
    const o = oldTl.get(k);
    if (o && o.logo === t.logo && o.seen_at >= weekAgo) continue;
    stmts.push(tl.bind(t.sport, t.name, t.logo, t.seenAt));
  }
  // Eddig a pontig minden utasítás a felületen látható adatot változtatja: ehhez kötjük a gyorsítótár verzióját.
  const dataChanged = stmts.length > 0;
  // 12-20: a régi sorok törlése az egész táblát átnézi (nincs indexe), ezért naponta egyszer, a 3 órás (UTC) fő futásban.
  const daily = typeof group === 'number' && now.getUTCHours() === 3;
  if (daily) stmts.push(env.DB.prepare('DELETE FROM team_logos WHERE seen_at < ?1').bind(new Date(now.getTime() - 120 * 86400_000).toISOString()));
  const rr = env.DB.prepare('INSERT INTO source_runs (run_key, source, started_at, ok, error, items) VALUES (?1, ?2, ?3, ?4, ?5, ?6)');
  const rl = env.DB.prepare(
    `INSERT INTO source_latest (run_key, source, started_at, ok, error, items, last_ok_at) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)
     ON CONFLICT(run_key) DO UPDATE SET source=excluded.source, started_at=excluded.started_at, ok=excluded.ok, error=excluded.error,
       items=excluded.items, last_ok_at=COALESCE(excluded.last_ok_at, source_latest.last_ok_at)`,
  );
  for (const r of result.runs) {
    stmts.push(rr.bind(r.key, r.run.source, r.run.startedAt, r.run.ok ? 1 : 0, r.run.error, r.run.items));
    stmts.push(rl.bind(r.key, r.run.source, r.run.startedAt, r.run.ok ? 1 : 0, r.run.error, r.run.items, r.run.ok ? r.run.startedAt : null));
  }
  if (daily) stmts.push(env.DB.prepare('DELETE FROM source_runs WHERE started_at < ?1').bind(new Date(now.getTime() - 14 * 86400_000).toISOString()));
  // Új verzió, ha változott az adat, vagy 2 óránál régebbi (így a Beállítások forrásállapota sem avul el sokáig).
  const ver = await dataVersion(env);
  if (dataChanged || !ver || now.getTime() - Date.parse(ver) > 2 * 3600_000) {
    stmts.push(env.DB.prepare(`INSERT INTO meta (k, v) VALUES ('data_version', ?1) ON CONFLICT(k) DO UPDATE SET v=excluded.v`).bind(now.toISOString()));
  }

  // A D1 egy kötegben legfeljebb néhány ezer utasítást enged; szeleteljük.
  for (let i = 0; i < stmts.length; i += 400) await env.DB.batch(stmts.slice(i, i + 400));
  return { runs: result.runs.map((r) => r.run), upserts: upserts.length, changes: changes.length };
}


/** 12-20: forrásonként az utolsó futás a source_latest táblából (~150 sor; a source_runs átnézése hívásonként ~8e sort olvasott). */
async function latestRuns(env: Env): Promise<SourceRun[]> {
  // 12-20: csak a 3 napon belül futott kulcsok. A megszűnt futáskulcsok (pl. a 12-13 előtti fis-al, fis-cc … szakágankénti FIS-lekérés,
  // azóta egy „fis” kulcs) utolsó, hibás sora különben örökre pirosra festette a forrást a Beállításokban. Minden élő kulcs legfeljebb 5 óránként fut.
  const since = new Date(Date.now() - 3 * 86400_000).toISOString();
  const rows = await env.DB.prepare('SELECT run_key, source, started_at, ok, error, items, last_ok_at FROM source_latest WHERE started_at > ?1').bind(since).all<{
    run_key: string; source: string; started_at: string; ok: number; error: string | null; items: number; last_ok_at: string | null;
  }>();
  // Az utolsó sikeres futás idejét is visszaadjuk, hogy a felület „utolsó frissítés”-t mutathasson hiba esetén is.
  return rows.results.map((r) => ({
    source: r.source as SourceRun['source'],
    key: r.run_key,
    startedAt: r.started_at,
    ok: r.ok === 1,
    error: r.error,
    items: r.items,
    lastOkAt: r.last_ok_at,
    sports: runSports(r.run_key, r.source as SourceId),
  }));
}

/** Az utolsó adatváltozás ideje (meta.data_version); hiányzó tábla vagy sor esetén null. */
async function dataVersion(env: Env): Promise<string | null> {
  try {
    return (await env.DB.prepare(`SELECT v FROM meta WHERE k = 'data_version'`).first<{ v: string }>())?.v ?? null;
  } catch {
    return null;
  }
}

/**
 * 12-20: az /api/events és a naptárfeed válasza a Cache API-ban, az adatverzióhoz kötve. Változatlan adatnál a megnyitás
 * egyetlen D1-sort olvas (a verziót) a korábbi ~26e helyett; a cron csak tényleges változáskor léptet verziót.
 */
async function cachedByVersion(env: Env, key: string, clientCacheControl: string, build: () => Promise<Response>): Promise<Response> {
  const ver = await dataVersion(env);
  if (!ver) return build();
  const cache = (caches as unknown as { default: Cache }).default;
  const ck = new Request(`https://d1.cache/${key}/${encodeURIComponent(ver)}`);
  const hit = await cache.match(ck);
  const res = hit ?? (await build());
  if (!hit && res.ok) {
    const stored = new Response(res.clone().body, res);
    stored.headers.set('cache-control', 'public, max-age=86400');
    await cache.put(ck, stored);
  }
  const out = new Response(res.body, res);
  out.headers.set('cache-control', clientCacheControl);
  return out;
}

/** Az események egy dátumablakban, kezdés szerint. NOT INDEXED: az ablak szinte az egész tábla, a dátumindexen át kétszer annyi sort olvasna. */
async function eventsInWindow(env: Env, from: string, to: string): Promise<EventRow[]> {
  const ev = await env.DB.prepare('SELECT * FROM events NOT INDEXED WHERE end_date >= ?1 AND start_date <= ?2').bind(from, to).all<EventRow>();
  return ev.results.sort((a, b) => (a.start < b.start ? -1 : a.start > b.start ? 1 : 0));
}

async function apiEvents(env: Env, url: URL): Promise<Response> {
  const today = budapestDate(new Date());
  const from = url.searchParams.get('from') ?? addDays(today, -14);
  const to = url.searchParams.get('to') ?? addDays(today, 400);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(from) || !/^\d{4}-\d{2}-\d{2}$/.test(to)) {
    return Response.json({ error: 'A from és to paraméter formátuma YYYY-MM-DD.' }, { status: 400 });
  }
  return cachedByVersion(env, `events/${from}/${to}`, 'public, max-age=120', () => buildEvents(env, from, to));
}

async function loadEvents(env: Env, from: string, to: string): Promise<{ events: SportEvent[]; broadcasts: Broadcast[]; teams: TeamLogo[] }> {
  const ev = await eventsInWindow(env, from, to);
  const ids = new Set(ev.map((r) => r.id));
  // A közvetítés-tábla kicsi (~400 sor): egészében olvasva olcsóbb, mint az eseményekkel összekapcsolva.
  const bc = (await env.DB.prepare('SELECT * FROM broadcasts').all<BroadcastRow>()).results
    .filter((b) => ids.has(b.event_id))
    .sort((a, b) => (a.start < b.start ? -1 : a.start > b.start ? 1 : 0));
  return {
    // A TV-vel lefedett FIS-futamot a kliens vonja össze (mergeCompetitions), így a TV-adás megkapja a helyszínt és az országot.
    events: ev.map((r) => publicEvent(rowToEvent(r))),
    broadcasts: bc.map(
      (b): Broadcast => ({
        eventId: b.event_id,
        channel: b.channel,
        kind: b.kind as Broadcast['kind'],
        start: b.start,
        end: b.end,
        live: b.live === 1,
        link: b.link,
        programTitle: b.program_title,
        source: 'porthu',
        checkedAt: b.checked_at,
      }),
    ),
    teams: (await env.DB.prepare('SELECT sport, name, logo, seen_at FROM team_logos').all<{ sport: string; name: string; logo: string; seen_at: string }>()).results
      .filter((t) => !isUnreliableTeamLogo(t.logo))
      .map((t): TeamLogo => ({ sport: t.sport as TeamLogo['sport'], name: t.name, logo: t.logo, seenAt: t.seen_at })),
  };
}

async function buildEvents(env: Env, from: string, to: string): Promise<Response> {
  const body: ApiEventsResponse = { generatedAt: new Date().toISOString(), ...(await loadEvents(env, from, to)), sources: await latestRuns(env) };
  return Response.json(body, { headers: { 'cache-control': 'public, max-age=120' } });
}

/** PUT /api/cal { token, follow }: a naptár követése a készülék Követése szerint (csak változáskor ír). */
async function apiCalPut(req: Request, env: Env): Promise<Response> {
  const b = (await req.json().catch(() => null)) as { token?: unknown; follow?: unknown; favs?: unknown } | null;
  if (!b || typeof b.token !== 'string' || !CAL_TOKEN.test(b.token)) return Response.json({ error: 'Hibás azonosító.' }, { status: 400 });
  const follow = JSON.stringify(cleanFollow(b.follow));
  const old = await env.DB.prepare('SELECT follow FROM cal_feeds WHERE token = ?1').bind(b.token).first<{ follow: string }>();
  if (old?.follow !== follow) {
    const now = new Date().toISOString();
    await env.DB.prepare(
      `INSERT INTO cal_feeds (token, follow, created_at, updated_at) VALUES (?1, ?2, ?3, ?3)
       ON CONFLICT(token) DO UPDATE SET follow=excluded.follow, updated_at=excluded.updated_at`,
    ).bind(b.token, follow, now).run();
  }
  if (b.favs !== undefined) await saveFavs(env.DB, b.token, cleanFavs(b.favs));
  return Response.json({ ok: true });
}

/**
 * GET /api/tv/today?k=<token>: a mai (még hátralévő és élő) események kártyái a készülék követése szerint, a launchernek.
 * Csak a mai napot olvassa, és 5 percig a Cache API-ban marad; az élő állapotot a tévé a kezdésből és a végből számolja.
 */
async function apiTvToday(env: Env, url: URL): Promise<Response> {
  const dev = await readDevice(env.DB, url.searchParams.get('k') ?? '');
  if (!dev) return Response.json({ error: 'Ismeretlen azonosító.' }, { status: 404 });
  const now = new Date();
  const key = new TextEncoder().encode(`${dev.follow}|${dev.favs}|${url.host}`);
  const digest = [...new Uint8Array(await crypto.subtle.digest('SHA-256', key))].map((x) => x.toString(16).padStart(2, '0')).join('');
  return cachedByVersion(env, `tv/${Math.floor(now.getTime() / 300_000)}/${digest}`, 'private, max-age=60', async () => {
    const today = budapestDate(now);
    // A tegnap este kezdődött, még élő események miatt a tegnapi nap is kell.
    const [{ events, broadcasts, teams }, extra] = await Promise.all([loadEvents(env, addDays(today, -1), today), extraTeams(env.ASSETS)]);
    const follow = cleanFollow(JSON.parse(dev.follow));
    const favs = new Set([...cleanFavs(JSON.parse(dev.favs)), ...teamFavIds(events, follow, now)]);
    const view = buildView({ events, broadcasts, teams: [...teams, ...extra] }, makeVisible(follow), favs, now);
    return Response.json({ generatedAt: now.toISOString(), day: today, cards: tvCards(view, favs, now, url.origin) });
  });
}

/**
 * Feliratkozható naptár. 12-19: /api/feed.ics?k=<token> a készülék tárolt követése szerint, pontosan az app szabályával
 * (makeVisible: versenysorok, vb/Eb/olimpia, kupák, Egyéb TV-közvetítések); a Követés változását magától átveszi.
 * A régi /api/feed.ics?sports=…&series=… cím továbbra is működik (sorozat szintű szűrés).
 */
async function apiFeed(env: Env, url: URL): Promise<Response> {
  const k = url.searchParams.get('k');
  let visible: ((e: SportEvent) => boolean) | undefined;
  let followRaw = '';
  if (k !== null) {
    const row = CAL_TOKEN.test(k) ? await env.DB.prepare('SELECT follow FROM cal_feeds WHERE token = ?1').bind(k).first<{ follow: string }>() : null;
    if (!row) return new Response('Ismeretlen naptár. Add hozzá újra az app Beállítások lapjáról.', { status: 404, headers: { 'content-type': 'text/plain; charset=utf-8' } });
    followRaw = row.follow;
    visible = makeVisible(cleanFollow(JSON.parse(row.follow)));
  }
  const list = (k: string) => (url.searchParams.get(k) ?? '').split(',').map((x) => x.trim()).filter((x) => /^[a-z0-9-]{1,40}$/.test(x)).slice(0, 60);
  const today = budapestDate(new Date());
  // A feed a követéstől is függ: a kulcsba a követés (vagy a régi szűrő) lenyomata kerül, így a Követés változása azonnal látszik.
  const sel = visible ? `k:${followRaw}` : `q:${list('sports').join(',')}|${list('series').join(',')}`;
  const digest = [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${sel}|${url.host}`)))].map((b) => b.toString(16).padStart(2, '0')).join('');
  return cachedByVersion(env, `feed/${today}/${digest}`, 'public, max-age=900', async () => {
    const ev = await eventsInWindow(env, addDays(today, -30), addDays(today, 365));
    const bc = await env.DB.prepare('SELECT b.* FROM broadcasts b').all<BroadcastRow>();
    const ics = buildIcs(
      hideTvCoveredFisRaces(ev.map((r) => publicEvent(rowToEvent(r)))),
      bc.results.map((b) => ({ eventId: b.event_id, channel: b.channel, kind: b.kind as Broadcast['kind'], start: b.start, end: b.end, live: b.live === 1, link: b.link, programTitle: b.program_title, source: 'porthu', checkedAt: b.checked_at })),
      visible ? { visible } : { sports: list('sports'), series: list('series') },
      new Date(),
      url.host,
    );
    return new Response(ics, { headers: { 'content-type': 'text/calendar; charset=utf-8', 'content-disposition': 'inline; filename="sportical.ics"', 'cache-control': 'public, max-age=900' } });
  });
}

/**
 * Csapatlogó a saját címünkről: a böngésző így nem a liga képtárához fordul (adatvédelem, hotlink- és ORB-tiltás),
 * és a Cloudflare egy hétig gyorsítótáraz. Csak a LOGO_HOSTS képtárai engedettek.
 */
async function apiLogo(url: URL): Promise<Response> {
  const u = url.searchParams.get('u') ?? '';
  if (!isLogoUrl(u)) return new Response('Nem engedett kép.', { status: 400 });
  const r = await fetch(u, { cf: { cacheTtl: 604800, cacheEverything: true } });
  const type = r.headers.get('content-type') ?? '';
  if (!r.ok || !/^image\//.test(type)) return new Response('A kép nem érhető el.', { status: 502 });
  return new Response(r.body, { headers: { 'content-type': type, 'cache-control': 'public, max-age=604800, immutable', 'x-content-type-options': 'nosniff' } });
}

async function apiLive(url: URL): Promise<Response> {
  const g = url.searchParams.get('src') === 'hunbasket' ? (url.searchParams.get('g') ?? '') : null;
  if (g !== null) {
    if (!/^x\d{4}\/[a-z0-9]{2,8}\/[a-z0-9]{2,8}_\d{3,9}$/.test(g)) return Response.json({ error: 'Hibás meccs.' }, { status: 400 });
    const r = await fetch(`https://hunbasket.hu/merkozes/${g}`, { cf: { cacheTtl: 20, cacheEverything: true } });
    if (!r.ok) return Response.json({ error: 'A forrás nem érhető el.' }, { status: 502 });
    return Response.json(hunbasketScore(await r.text()), { headers: { 'cache-control': 'public, max-age=15' } });
  }
  const lr = liveRequest(url);
  if (lr) return liveItems(lr);
  const u = liveUpstream(url);
  if (!u) return Response.json({ error: 'Ismeretlen élő forrás.' }, { status: 400 });
  const r = await fetch(u, { headers: { accept: 'application/json' }, cf: { cacheTtl: 20, cacheEverything: true } });
  if (!r.ok) return Response.json({ error: 'A forrás nem érhető el.' }, { status: 502 });
  return new Response(r.body, { headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'public, max-age=15' } });
}

/** 4. kör: a Worker bontja a forrást, és csak a meccsenkénti kivonatot adja; a kész kivonat 20 mp-ig a Cache API-ban közös. */
async function liveItems(lr: LiveReq): Promise<Response> {
  const cache = (caches as unknown as { default: Cache }).default;
  const ck = new Request(`https://live.cache/${lr.key}`);
  const hit = await cache.match(ck);
  if (hit) return hit;
  const get = async (u: string, init?: RequestInit) => {
    const r = await fetch(u, { ...init, headers: { accept: 'application/json', ...(init?.headers ?? {}) } });
    if (!r.ok) throw new Error(`forrás ${r.status}`);
    return (await r.json()) as unknown;
  };
  let items: Record<string, LiveInfo>;
  try {
    if (lr.src === 'pdc') {
      // a menetrend-API csak a végén ír eredményt; az élő állás a PDC Firestore-ból jön, és az az erősebb
      const fs = await get(lr.urls[1]!).catch(() => null);
      items = { ...pdcLive(await get(lr.urls[0]!)), ...(fs ? pdcFsLive(fs as Parameters<typeof pdcFsLive>[0]) : {}) };
    }
    else if (lr.src === 'wa') items = waLive((await get(lr.urls[0]!)) as Parameters<typeof waLive>[0], lr.key.slice(3), Date.now());
    else if (lr.src === 'lsm') items = lsmStageLive((await get(lr.urls[0]!)) as Parameters<typeof lsmStageLive>[0], lr.key.split('/')[1] as SportId);
    else if (lr.src === 'ls') items = lsStageLive((await get(lr.urls[0]!)) as Parameters<typeof lsStageLive>[0]);
    else if (lr.src === 'wst') items = wstLive((await get(lr.urls[0]!)) as Parameters<typeof wstLive>[0]);
    else if (lr.src === 'ea') {
      const tok = ((await get('https://ea.microplustimingservices.com/api/wp/site/token')) as { data?: { token?: string } }).data?.token;
      if (!tok) throw new Error('nincs token');
      items = eaLive((await get(lr.urls[0]!, { headers: { Authorization: `Bearer ${tok}` } })) as Parameters<typeof eaLive>[0]);
    } else {
      // meccsenként; egy hiányzó (404) meccs nem rontja el a többit
      const gs = await Promise.all(lr.urls.map((u) => (get(u) as Promise<Parameters<typeof wpLive>[0][number]>).catch(() => null)));
      if (gs.every((g) => !g)) throw new Error('egyik meccs sem jött');
      items = wpLive(gs.filter((g): g is NonNullable<typeof g> => !!g));
    }
  } catch {
    return Response.json({ error: 'A forrás nem érhető el.' }, { status: 502 });
  }
  const res = Response.json({ items }, { headers: { 'cache-control': 'public, max-age=20' } });
  await cache.put(ck, res.clone());
  return res;
}

/** wrangler.jsonc triggers.crons második eleme. */
const NOTIFY_CRON = '*/5 * * * *';
/** 12-13: a TV-ben látható további foci (GROUP_F) kétóránként, a fő frissítéstől fél órával eltolva. */
const EXTRA_SOCCER_CRON = '37 */2 * * *';
/** 12-19: a livescore-ligák (LS_GROUPS) óránként :47-kor, három rész váltakozva. */
const LS_CRON = '47 * * * *';

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const url = new URL(req.url);
    // Szétosztott frissítés gyerekhívása (csak env.SELF-en át jön; saját 50-es lekérés-keret).
    if (url.hostname === 'internal' && url.pathname === '/api/__run' && req.method === 'POST') {
      const body = (await req.json()) as { keys: string[]; now: string };
      return Response.json({ runs: await runAdapters(makeCtx(new Date(body.now), env), body.keys) });
    }
    try {
      if (url.pathname === '/api/events' && req.method === 'GET') return await apiEvents(env, url);
      if (url.pathname === '/api/feed.ics' && req.method === 'GET') return await apiFeed(env, url);
      if (url.pathname === '/api/cal' && req.method === 'GET') return await apiCalGet(env.DB, url);
      if (url.pathname === '/api/tv/pair') return await apiPair(req, env.DB);
      if (url.pathname === '/api/tv/today' && req.method === 'GET') return await apiTvToday(env, url);
      if (url.pathname === '/api/cal' && req.method === 'PUT') return await apiCalPut(req, env);
      if (url.pathname === '/api/logo' && req.method === 'GET') return await apiLogo(url);
      if (url.pathname === '/api/live' && req.method === 'GET') return await apiLive(url);
      if (url.pathname === '/api/status' && req.method === 'GET') return Response.json({ sources: await latestRuns(env) });
      if (url.pathname === '/api/refresh' && req.method === 'POST') {
        const token = req.headers.get('authorization')?.replace(/^Bearer\s+/i, '');
        if (!env.ADMIN_TOKEN || token !== env.ADMIN_TOKEN) return Response.json({ error: 'Nincs jogosultság.' }, { status: 401 });
        // 12-16 Laachi: élesítés után az érintett forrás csoportja azonnal futhat (?source=kulcs vagy ?group=0..4|F), nem kell 5 órát várni.
        const g = refreshGroup(url.searchParams.get('source'), url.searchParams.get('group'));
        if (g === null) return Response.json({ error: 'Ismeretlen forrás vagy csoport.' }, { status: 400 });
        return Response.json(await refresh(env, new Date(), g));
      }
      if (url.pathname.startsWith('/api/push')) {
        const r = await apiPush(req, env, url);
        if (r) return r;
      }
      if (url.pathname.startsWith('/api/')) return Response.json({ error: 'Nincs ilyen végpont.' }, { status: 404 });
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      return Response.json({ error: msg }, { status: 500 });
    }
    return env.ASSETS.fetch(req);
  },

  async scheduled(ctrl: ScheduledController, env: Env, ctx: ExecutionContext): Promise<void> {
    // Az értesítések külön cronon futnak, hogy a frissítés CPU-ideje és lekérés-kerete ne vesszen el miattuk.
    if (ctrl.cron === NOTIFY_CRON) ctx.waitUntil(runNotify(env).then((s) => console.log('notify', JSON.stringify(s))));
    else if (ctrl.cron === EXTRA_SOCCER_CRON) ctx.waitUntil(refresh(env, new Date(), 'F').then(() => undefined));
    else if (ctrl.cron === LS_CRON) ctx.waitUntil(refresh(env, new Date(), `L${new Date().getUTCHours() % 3}` as RefreshGroup).then(() => undefined));
    else ctx.waitUntil(refresh(env).then(() => undefined));
  },
} satisfies ExportedHandler<Env>;
