/**
 * Helyi fejlesztéshez: a teljes adatfolyamot Node-ban futtatja (valódi lekérésekkel),
 * és SQL-t ír a helyi D1-be töltéshez. Élesben a Worker Cron végzi ugyanezt.
 */
import { writeFileSync } from 'node:fs';
import { runPipeline } from '../shared/pipeline';

const q = (v: unknown) => (v === null || v === undefined ? 'NULL' : typeof v === 'number' ? String(v) : `'${String(v).replaceAll("'", "''")}'`);
const now = new Date();
const res = await runPipeline({
  now,
  async fetchText(url: string, init?: { method?: string; body?: string; headers?: Record<string, string> }) {
    const r = await fetch(url, { method: init?.method ?? 'GET', body: init?.body, headers: { 'user-agent': 'SportRadar/0.1 (personal sports calendar)', ...(init?.headers ?? {}) } });
    if (!r.ok) throw new Error(`HTTP ${r.status}: ${new URL(url).host}`);
    return r.text();
  },
});
const iso = now.toISOString();
const lines = ['DELETE FROM events;', 'DELETE FROM broadcasts;', 'DELETE FROM source_runs;'];
for (const e of res.events) {
  lines.push(
    `INSERT INTO events VALUES (${[e.id, e.sport, e.series, e.name, e.start, e.end, e.allDay ? 1 : 0, e.startDate, e.endDate, e.venue, e.country, JSON.stringify(e.participants), e.status, e.featured ? 1 : 0, e.source, e.sourceUrl, res.runKeyOf.get(e.id) ?? e.source, e.dedupeKey, e.fetchedAt, iso, iso, 0].map(q).join(', ')});`,
  );
}
for (const b of res.broadcasts) {
  lines.push(`INSERT OR REPLACE INTO broadcasts VALUES (${[b.eventId, b.channel, b.kind, b.start, b.end, b.live ? 1 : 0, b.link, b.programTitle, b.source, b.checkedAt].map(q).join(', ')});`);
}
for (const r of res.runs) {
  lines.push(`INSERT INTO source_runs (run_key, source, started_at, ok, error, items) VALUES (${[r.key, r.run.source, r.run.startedAt, r.run.ok ? 1 : 0, r.run.error, r.run.items].map(q).join(', ')});`);
}
writeFileSync(process.argv[2] ?? '/tmp/seed.sql', lines.join('\n'));
console.log(`${res.events.length} esemény, ${res.broadcasts.length} közvetítés, ${res.runs.filter((r) => r.run.ok).length}/${res.runs.length} forrás OK`);
