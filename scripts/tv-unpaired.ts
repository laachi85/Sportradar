/**
 * Élő próba: D1-események (wrangler d1 execute … --json kimenete) + friss port.hu-műsor (és a megadott források friss futása).
 * Kiírja, mely TV-események maradnak külön („Egyéb TV-közvetítések” vagy hivatalos sorozat), és a párosított adásokat.
 *   npx tsx scripts/tv-unpaired.ts /tmp/all.json mlsz,ehf
 */
import { readFileSync } from 'node:fs';
import { runPipeline } from '../shared/pipeline';
import { rowToEvent, publicEvent, type EventRow } from '../worker/rows';

const rows = (JSON.parse(readFileSync(process.argv[2] ?? '/tmp/all.json', 'utf8')) as { results: EventRow[] }[])[0]!.results;
const only = (process.argv[3] ?? '').split(',').filter(Boolean);
const stored = rows.map(rowToEvent);
const ctxEvents = stored.filter((e) => !only.includes(e.runKey) || e.status !== 'cancelled').map(publicEvent);
const ctx = {
  now: new Date(),
  async fetchText(url: string, init?: { method?: string; body?: string; headers?: Record<string, string> }) {
    const r = await fetch(url, { method: init?.method ?? 'GET', body: init?.body, headers: { 'user-agent': 'SportRadar/0.1 (personal calendar)', ...(init?.headers ?? {}) } });
    if (!r.ok) throw new Error(`HTTP ${r.status}: ${url}`);
    return r.text();
  },
};
const res = await runPipeline(ctx, only, ctxEvents);
for (const r of res.runs) if (!r.run.ok) console.log('HIBA', r.key, r.run.error);
const all = new Map([...ctxEvents, ...res.events].map((e) => [e.id, e]));
for (const e of res.events.filter((x) => x.source === 'porthu' && (process.argv.includes('--w') || x.sport !== 'winter')).sort((a, b) => a.start.localeCompare(b.start)))
  console.log('TV ', e.start.slice(0, 16), e.series.padEnd(16), e.name);
if (process.argv.includes('--b'))
  for (const b of res.broadcasts) {
    const e = all.get(b.eventId);
    if (e && e.source !== 'porthu' && (process.argv.includes('--w') || e.sport !== 'winter')) console.log('ADÁS', b.start.slice(0, 16), b.channel.padEnd(10), b.programTitle, '→', e.name, e.start.slice(0, 16));
  }
