/**
 * Audit (12-14 Laachi: „pont ez a lényeg, hogy szem előtt legyenek a TV-közvetítések”): friss port.hu-műsor + D1-események,
 * minden sportág követve. Kiírja az élő sportadásokat, amelyekhez a kliensben nincs időponttal látható kártya.
 *   npx wrangler d1 execute sportradar --remote --json --command "SELECT * FROM events WHERE end_date >= 'ÉÉÉÉ-HH-NN'" > /tmp/all.json
 *   NODE_USE_ENV_PROXY=1 npx tsx scripts/tv-visible.ts /tmp/all.json
 */
import { readFileSync } from 'node:fs';
import { runPipeline } from '../shared/pipeline';
import { isSubEvent } from '../shared/catalog';
import { ITEMS, makeVisible } from '../shared/follow';
import { rowToEvent, publicEvent, type EventRow } from '../worker/rows';
import { mergeCompetitions } from '../src/lib/merge';

const rows = (JSON.parse(readFileSync(process.argv[2] ?? '/tmp/all.json', 'utf8')) as { results: EventRow[] }[])[0]!.results;
const stored = rows.map(rowToEvent).map(publicEvent);
const ctx = {
  now: new Date(),
  async fetchText(url: string, init?: { method?: string; body?: string; headers?: Record<string, string> }) {
    const r = await fetch(url, { method: init?.method ?? 'GET', body: init?.body, headers: { 'user-agent': 'SportRadar/0.1 (personal calendar)', ...(init?.headers ?? {}) } });
    if (!r.ok) throw new Error(`HTTP ${r.status}: ${url}`);
    return r.text();
  },
};
const res = await runPipeline(ctx, [], stored.filter((e) => e.source !== 'porthu'));
const events = [...stored.filter((e) => e.source !== 'porthu'), ...res.events.filter((e) => e.source === 'porthu')];
const visible = makeVisible({ items: ITEMS.map((i) => i.id), leagues: {} });
const merged = mergeCompetitions(events.filter(visible));
const cards = new Map(merged.events.filter((e) => !e.allDay && (!isSubEvent(e.id) || e.featured)).map((e) => [e.id, e]));
const byId = new Map(events.map((e) => [e.id, e]));
// Élő adások csoportosítva műsoronként (csatorna + kezdés).
const progs = new Map<string, { b: (typeof res.broadcasts)[number]; targets: string[] }>();
for (const b of res.broadcasts) {
  if (!b.live || b.kind !== 'tv') continue;
  const k = `${b.channel}|${b.start}`;
  const p = progs.get(k) ?? { b, targets: [] };
  p.targets.push(b.eventId);
  progs.set(k, p);
}
let miss = 0;
for (const { b, targets } of [...progs.values()].sort((x, y) => x.b.start.localeCompare(y.b.start))) {
  if (targets.some((t) => cards.has(t))) continue;
  miss++;
  const why = targets.map((t) => {
    const e = byId.get(t);
    if (!e) return `${t}: nincs esemény`;
    if (!visible(e)) return `${t}: követéssel nem látszik (${e.sport}/${e.series})`;
    if (e.allDay) return `${t}: csak egész napos (${e.name})`;
    if (isSubEvent(e.id)) return `${t}: rejtett almeccs (${e.name})`;
    return `${t}: ?`;
  });
  console.log(b.start.slice(0, 16), b.channel.padEnd(12), b.programTitle, '\n    ', why.join(' | '));
}
console.log(`\n${miss} / ${progs.size} élő adás látható kártya nélkül`);
