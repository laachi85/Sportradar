// 12-18: élő eredmények képei valódi ESPN-adattal. Használat: node scripts/live-shots.mjs <kimeneti mappa> [követett sportágak vesszővel]
import { chromium } from 'playwright';
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
const payload = JSON.parse(readFileSync('/tmp/payload.json', 'utf8'));
const [out, follow = 'soccer', scv = 'a'] = process.argv.slice(2);
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' });
for (const w of [320, 390]) for (const theme of ['light', 'dark']) {
  const ctx = await b.newContext({ viewport: { width: w, height: 844 }, deviceScaleFactor: 2, colorScheme: theme, serviceWorkers: 'block' });
  await ctx.route('**/api/events', (r) => r.fulfill({ json: payload }));
  // a felhőkörnyezet böngészője nem éri el közvetlenül az ESPN-t: curl-lel kérjük le, ugyanazt a választ kapja
  // a Worker élő továbbítója: helyben a wrangler dev (8787) adja
  await ctx.route('**/api/live**', (r) => r.fulfill({ body: execFileSync('curl', ['-s', '-m', '30', r.request().url().replace(/^http:\/\/localhost:4173/, 'http://localhost:8787')]), headers: { 'content-type': 'application/json' } }));
  await ctx.route('https://feeds.incrowdsports.com/**', (r) => r.fulfill({ body: execFileSync('curl', ['-s', '-m', '30', r.request().url()], { maxBuffer: 1 << 24 }), headers: { 'content-type': 'application/json', 'access-control-allow-origin': '*' } }));
  await ctx.route('https://site.api.espn.com/**', (r) => r.fulfill({ body: execFileSync('curl', ['-s', '-m', '20', r.request().url()]), headers: { 'content-type': 'application/json', 'access-control-allow-origin': '*' } }));
  const p = await ctx.newPage();
  await p.goto('http://localhost:4173/#/ma');
  await p.evaluate(([ids, t, v]) => { localStorage.clear(); localStorage.setItem('sr.follow.v2', JSON.stringify({ items: ids, leagues: {} })); localStorage.setItem('sr.settings.v1', JSON.stringify({ theme: t })); localStorage.setItem('sr.scv', v); }, [follow.split(','), theme, scv]);
  await p.reload(); await p.waitForTimeout(4000);
  await p.screenshot({ path: `${out}/ma-${w}-${theme}.png`, fullPage: true });
  await p.goto('http://localhost:4173/#/naptar'); await p.waitForTimeout(3000);
  const live = p.locator('.b-item:has(.b-live)').first();
  if (await live.count()) { await live.scrollIntoViewIfNeeded(); await p.evaluate(() => window.scrollBy(0, -140)); }
  await p.screenshot({ path: `${out}/naptar-${w}-${theme}.png` });
  if (await live.count()) { await live.locator('.b-blk').click(); await p.waitForTimeout(800); await p.screenshot({ path: `${out}/lap-${w}-${theme}.png` }); }
  await ctx.close();
}
await b.close();
