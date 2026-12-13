/** Lekérésszám csoportonként (Cloudflare ingyenes csomag: 50 külső lekérés / futás). Használat: tsx scripts/count-requests.ts 3 */
import { ADAPTER_GROUPS, runPipeline, NO_TV_GROUPS } from '../shared/pipeline';

const g = Number(process.argv[2] ?? 3);
const calls: string[] = [];
const ctx = {
  now: new Date(),
  async fetchText(url: string, init?: { method?: string; body?: string; headers?: Record<string, string> }) {
    calls.push(url);
    const r = await fetch(url, { method: init?.method ?? 'GET', body: init?.body, headers: { 'user-agent': 'SportRadar/0.1 (personal calendar)', ...(init?.headers ?? {}) } });
    if (!r.ok) throw new Error(`HTTP ${r.status}: ${url}`);
    return r.text();
  },
  async fetchBytes(url: string) {
    calls.push(url);
    const r = await fetch(url);
    if (!r.ok) throw new Error(`HTTP ${r.status}: ${url}`);
    return r.arrayBuffer();
  },
};
const res = await runPipeline(ctx, ADAPTER_GROUPS[g], [], { tv: !NO_TV_GROUPS.has(g) });
const by = new Map<string, number>();
for (const u of calls) by.set(new URL(u).host, (by.get(new URL(u).host) ?? 0) + 1);
for (const r of res.runs) if (!r.run.ok) console.log('HIBA', r.key, r.run.error?.slice(0, 100));
console.log([...by].sort((a, b) => b[1] - a[1]).map(([h, n]) => `${h} ${n}`).join('\n'));
console.log('csoport', g, 'összes lekérés:', calls.length, '| ibsf események:', res.events.filter((e) => e.source === 'ibsf').length);
