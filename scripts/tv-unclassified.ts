/** Audit: élő, nem ismétlés port.hu-adások, amelyekből se sportág, se TV-esemény nem lesz (magazin, összefoglaló, vagy hiányzó felismerés).
 *   NODE_USE_ENV_PROXY=1 npx tsx scripts/tv-unclassified.ts */
import { fetchTvPrograms, classifyProgram, catchAllSport } from '../shared/adapters/porthu';
const ctx = { now: new Date(), async fetchText(u: string) { const r = await fetch(u, { headers: { 'user-agent': 'SportRadar/0.1' } }); return r.text(); } };
const ps = await fetchTvPrograms(ctx as never);
const SPORT = /Sport|Eurosport|Arena4|Match4|Spíler|Max4/i;
const seen = new Set<string>();
for (const p of ps) {
  if (!p.live || p.repeat) continue;
  if (classifyProgram(p.title) ?? catchAllSport(p)) continue;
  const k = p.channel + '|' + p.title; if (seen.has(k)) continue; seen.add(k);
  console.log(SPORT.test(p.channel) ? 'SPORTCS' : 'egyéb  ', p.start.slice(0, 16), p.channel.padEnd(14), p.title, '|', p.episode ?? '');
}
