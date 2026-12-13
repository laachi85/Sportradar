// Részletlap fejléc a kártya sorrendjében (nap, idő, cím, leírás); 390 px, sötét, élő adattal (wrangler dev).
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
const out = process.argv[2];
const tag = process.argv[3] || '';
mkdirSync(out, { recursive: true });
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' });
const errs = [];
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, colorScheme: 'dark', serviceWorkers: 'block' });
const p = await ctx.newPage();
p.on('pageerror', (e) => errs.push(e.message));
await p.goto('http://localhost:8787/#/');
await p.evaluate(() => { localStorage.clear(); localStorage.setItem('sr.follow.v2', JSON.stringify({ items: ['winter', 'handball', 'biathlon', 'football'], leagues: {} })); });
await p.reload();
await p.waitForSelector('h1');
await p.waitForTimeout(1200);
const shoot = async (re, name) => {
  const t = p.getByText(re).first();
  if (!(await t.count())) { errs.push('nincs: ' + re); return; }
  await t.scrollIntoViewIfNeeded();
  await t.click();
  await p.waitForTimeout(800);
  await p.screenshot({ path: `${out}/${name}${tag}.png` });
  await p.keyboard.press('Escape');
  await p.waitForTimeout(500);
};
await shoot(/Világkupa nők/, 'lap-futam-390-sotet');
await shoot(/Horvátország/, 'lap-meccs-390-sotet');
await b.close();
console.log(errs.join('\n') || 'nincs hiba');
