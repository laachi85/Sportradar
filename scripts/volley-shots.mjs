// 12-14: röpi duplikátum és logók javítása. Naptár, 12-15 (holnap), csak röplabda követve.
// Előfeltétel: helyi D1 élő adattal, `wrangler dev --port 8787`.
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
const out = process.argv[2] ?? '/tmp/volley-shots';
mkdirSync(out, { recursive: true });
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' });
const errors = [];
for (const theme of ['light', 'dark']) for (const w of [320, 390]) {
  const ctx = await b.newContext({ viewport: { width: w, height: 844 }, deviceScaleFactor: 2, colorScheme: theme, serviceWorkers: 'block' });
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errors.push(`${theme}/${w}: ${e.message}`));
  await p.goto('http://localhost:8787/#/naptar');
  await p.evaluate(() => { localStorage.clear(); localStorage.setItem('sr.follow.v2', JSON.stringify({ items: ['volleyball'], leagues: {} })); });
  await p.reload(); await p.waitForSelector('.a-day');
  await p.locator('.a-day.on + .a-day').click(); await p.waitForTimeout(900);
  if (await p.evaluate(() => document.documentElement.scrollWidth > innerWidth)) errors.push(`${theme}/${w}: túlcsordulás`);
  const n = await p.evaluate(() => [...document.querySelectorAll('body *')].filter((x) => /Levallois/.test(x.textContent ?? '') && x.children.length === 0).length);
  if (n !== 1) errors.push(`${theme}/${w}: Levallois ${n}×`);
  await p.screenshot({ path: `${out}/naptar-${w}-${theme}.png`, fullPage: true });
  await ctx.close();
}
await b.close();
console.log(errors.length ? errors.join('\n') : 'nincs hiba');
