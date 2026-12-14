// 12-14 K&H Liga név: naptárkártya és részletlap, 390/320, sötét és világos (wrangler dev, élő adat).
import { chromium } from 'playwright';
const out = process.argv[2];
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' });
const errs = [];
for (const theme of ['dark', 'light']) for (const w of [390, 320]) {
  const ctx = await b.newContext({ viewport: { width: w, height: 844 }, deviceScaleFactor: 2, colorScheme: theme, serviceWorkers: 'block' });
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errs.push(e.message));
  await p.goto('http://localhost:8787/#/naptar');
  await p.evaluate((t) => { localStorage.clear(); localStorage.setItem('sr.follow.v2', JSON.stringify({ items: ['handball'], leagues: {} })); localStorage.setItem('sr.settings.v1', JSON.stringify({ theme: t })); }, theme);
  await p.reload(); await p.waitForSelector('h1'); await p.waitForTimeout(800);
  await p.getByRole('button', { name: /\b21\b/ }).first().click(); await p.waitForTimeout(600);
  if (await p.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)) errs.push(`${w}: túlcsordulás`);
  const sub = p.getByText(/K&H Női Liga · 10\. forduló/).first();
  await sub.scrollIntoViewIfNeeded(); await p.evaluate(() => window.scrollBy(0, -160)); await p.waitForTimeout(300);
  await p.screenshot({ path: `${out}/naptar-${w}-${theme}.png` });
  await sub.click(); await p.waitForTimeout(600);
  await p.screenshot({ path: `${out}/lap-${w}-${theme}.png` });
  await ctx.close();
}
await b.close();
console.log(errs.length ? errs.join('\n') : 'nincs hiba');
