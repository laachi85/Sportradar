// 12-16 Laachi: élesítés után az érintett forrás azonnali frissítése.
// Használat: node scripts/refresh.mjs <forráskulcs | csoport 0..4 | F>   (pl. europeanaquatics)
// Az admin-kulcs a környezet CLOUDFLARE_API_TOKEN-jéből származik (sha256), így külön titkot nem tárolunk;
// a Workeren ugyanez van ADMIN_TOKEN-ként (`node scripts/refresh.mjs --print-token | npx wrangler secret put ADMIN_TOKEN`).
import { createHash } from 'node:crypto';
const cf = process.env.CLOUDFLARE_API_TOKEN;
if (!cf) { console.error('Nincs CLOUDFLARE_API_TOKEN.'); process.exit(1); }
const token = createHash('sha256').update(`sportradar-admin:${cf}`).digest('hex');
const arg = process.argv[2];
if (arg === '--print-token') { process.stdout.write(token); process.exit(0); }
const q = arg === undefined ? '' : /^(\d|F)$/.test(arg) ? `?group=${arg}` : `?source=${encodeURIComponent(arg)}`;
const base = process.env.SPORTRADAR_URL ?? 'https://sportradar.simon-laci85.workers.dev';
const r = await fetch(`${base}/api/refresh${q}`, { method: 'POST', headers: { authorization: `Bearer ${token}` } });
const j = await r.json();
if (!r.ok) { console.error(r.status, j); process.exit(1); }
for (const run of j.runs ?? []) console.log(run.source.padEnd(18), run.ok ? 'OK  ' : 'HIBA', String(run.items).padStart(4), run.error ?? '');
console.log('mentve:', j.upserts, 'változás:', j.changes);
