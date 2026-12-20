/** Lekérésszám adapterenként (a szétosztott frissítés csomagolásához). Használat: NODE_USE_ENV_PROXY=1 tsx scripts/per-adapter-requests.ts [kulcs…] */
import { ADAPTERS } from '../shared/pipeline';

const keys = process.argv.slice(2);
const sel = keys.length ? ADAPTERS.filter((a) => keys.includes(a.key)) : ADAPTERS;
const out: Record<string, number> = {};
await Promise.all(sel.map(async (a) => {
  let n = 0;
  const ctx = {
    now: new Date(),
    secrets: { triathlonApiKey: process.env.TRIATHLON_API_KEY, apiSportsKey: process.env.APISPORTS_KEY, footballDataKey: process.env.FOOTBALL_DATA_KEY },
    async fetchText(url: string, init?: { method?: string; body?: string; headers?: Record<string, string> }) {
      n++;
      const r = await fetch(url, { method: init?.method ?? 'GET', body: init?.body, headers: { 'user-agent': 'SportiCal/0.1 (personal sports calendar)', ...(init?.headers ?? {}) }, signal: AbortSignal.timeout(30_000) });
      if (!r.ok) throw new Error(`HTTP ${r.status}: ${url}`);
      return r.text();
    },
    async fetchBytes(url: string) { n++; const r = await fetch(url); if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.arrayBuffer(); },
  };
  let err = '';
  try { await a.adapter.run(ctx as never); } catch (e) { err = ' HIBA ' + String((e as Error).message).slice(0, 60); }
  out[a.key] = n;
  console.log(a.key.padEnd(28), String(n).padStart(3), err);
}));
