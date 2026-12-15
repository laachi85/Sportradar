// 12-15: a Ma oldal egész oldalas képe adott időpontban, minden sportág követve. Használat: node scripts/ma-list-shots.mjs <ISO idő> <kimenet.png> [szélesség] [téma]
import { chromium } from 'playwright';
import { readFileSync } from 'node:fs';
const payload = JSON.parse(readFileSync('/tmp/payload.json', 'utf8'));
const ids = JSON.parse(readFileSync('/tmp/ids.json', 'utf8'));
const [at, out, w = '390', theme = 'dark'] = process.argv.slice(2);
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' });
const ctx = await b.newContext({ viewport: { width: +w, height: 844 }, deviceScaleFactor: 2, colorScheme: theme, serviceWorkers: 'block' });
await ctx.route('**/api/events', (r) => r.fulfill({ json: payload }));
const p = await ctx.newPage();
await p.clock.setFixedTime(new Date(at));
await p.goto('http://localhost:4173/#/ma');
await p.evaluate(([ids, t]) => { localStorage.clear(); localStorage.setItem('sr.follow.v2', JSON.stringify({ items: ids, leagues: {} })); localStorage.setItem('sr.settings.v1', JSON.stringify({ theme: t })); }, [ids, theme]);
await p.reload(); await p.waitForTimeout(1500);
await p.screenshot({ path: out, fullPage: true });
await b.close();
