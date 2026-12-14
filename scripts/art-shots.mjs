// Képek a sportági kártyarajzokhoz és színekhez: Ma (kiemelt kártyák), részletlap, Naptár (holnap, mind a 45 sportág).
// Előfeltétel: helyi D1 minta-eseményekkel (sportáganként egy), `wrangler dev --port 8787`.
import { chromium } from 'playwright';
import { mkdirSync, readFileSync } from 'node:fs';
const out = process.argv[2] ?? '/tmp/art-shots';
const FOLLOW = JSON.parse(readFileSync(process.argv[3] ?? '/tmp/art/follow.json', 'utf8'));
mkdirSync(out, { recursive: true });
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' });
const errors = [];
for (const theme of ['light', 'dark']) for (const w of [320, 390]) {
  const ctx = await b.newContext({ viewport: { width: w, height: 844 }, deviceScaleFactor: 2, colorScheme: theme, serviceWorkers: 'block' });
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errors.push(`${theme}/${w}: ${e.message}`));
  await p.goto('http://localhost:8787/#/ma');
  await p.evaluate((f) => { localStorage.clear(); localStorage.setItem('sr.follow.v2', JSON.stringify(f)); }, FOLLOW);
  await p.reload(); await p.waitForSelector('.a-hero'); await p.waitForTimeout(600);
  await p.screenshot({ path: `${out}/ma-${w}-${theme}.png` });
  await p.locator('.a-hero').first().click(); await p.waitForTimeout(500);
  await p.screenshot({ path: `${out}/lap-${w}-${theme}.png` });
  await p.keyboard.press('Escape'); await p.waitForTimeout(300);
  await p.goto('http://localhost:8787/#/naptar'); await p.waitForSelector('.a-day');
  await p.locator('.a-day.on + .a-day').click(); await p.waitForTimeout(700);
  if (await p.evaluate(() => document.documentElement.scrollWidth > innerWidth)) errors.push(`${theme}/${w}: túlcsordulás`);
  await p.screenshot({ path: `${out}/naptar-${w}-${theme}.png`, fullPage: true });
  await ctx.close();
}
await b.close();
console.log(errors.length ? errors.join('\n') : 'nincs hiba');
