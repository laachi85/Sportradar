/** Élő próbafutás: minden adapter valódi lekéréssel, összesítés a konzolra. */
import { runPipeline } from '../shared/pipeline';
import { writeFileSync } from 'node:fs';

const ctx = {
  now: new Date(),
  async fetchText(url: string, init?: { method?: string; body?: string; headers?: Record<string, string> }) {
    const r = await fetch(url, { method: init?.method ?? 'GET', body: init?.body, headers: { 'user-agent': 'SportRadar/0.1 (personal calendar)', ...(init?.headers ?? {}) } });
    if (!r.ok) throw new Error(`HTTP ${r.status}: ${url}`);
    return r.text();
  },
};

const res = await runPipeline(ctx);
for (const r of res.runs) console.log(r.key.padEnd(14), r.run.ok ? 'OK ' : 'HIBA', String(r.events.length).padStart(4), r.run.error ?? '');
console.log('események:', res.events.length, 'közvetítések:', res.broadcasts.length);
writeFileSync(process.argv[2] ?? '/tmp/live.json', JSON.stringify({ generatedAt: ctx.now.toISOString(), events: res.events, broadcasts: res.broadcasts, sources: res.runs.map((r) => r.run) }, null, 1));
