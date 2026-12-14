// Képek a csapatos kártyákhoz (jelméret, alsó sáv magassága, nagy kártya idejének helye).
// Előfeltétel: helyi D1 a /tmp/art/seed-mx.sql meccseivel, `wrangler dev --port 8787`.
import { chromium } from 'playwright';
import { mkdirSync, readFileSync } from 'node:fs';
const out = process.argv[2] ?? '/tmp/mx-shots';
const FOLLOW = JSON.parse(readFileSync(process.argv[3] ?? '/tmp/art/follow.json', 'utf8'));
mkdirSync(out, { recursive: true });
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' });
const report = [];
for (const theme of ['light', 'dark']) for (const w of [320, 390]) {
  const ctx = await b.newContext({ viewport: { width: w, height: 844 }, deviceScaleFactor: 2, colorScheme: theme, serviceWorkers: 'block' });
  const p = await ctx.newPage();
  await p.goto('http://localhost:8787/#/ma');
  await p.evaluate((f) => { localStorage.clear(); localStorage.setItem('sr.follow.v2', JSON.stringify(f)); }, FOLLOW);
  await p.reload(); await p.waitForSelector('.a-hero'); await p.waitForTimeout(800);
  // Minden nagy kártya egymás alatt, hogy összevethető legyen az idő helye.
  await p.evaluate(() => {
    const rail = document.querySelector('.a-hero')?.parentElement;
    if (!rail) return;
    rail.style.flexDirection = 'column';
  });
  await p.waitForTimeout(300);
  const tops = await p.evaluate(() => [...document.querySelectorAll('.a-hero')].map((h) => {
    const t = h.querySelector('.a-hero-t'); return Math.round(t.getBoundingClientRect().top - h.getBoundingClientRect().top);
  }));
  report.push(`${theme}/${w} nagy kártya: idő a kártya tetejétől ${tops.join(', ')} px`);
  const n = await p.locator('.a-hero').count();
  for (let i = 0; i < n; i++) await p.locator('.a-hero').nth(i).screenshot({ path: `${out}/hero-${w}-${theme}-${i + 1}.png` });
  await p.goto('http://localhost:8787/#/naptar'); await p.waitForSelector('.a-day');
  await p.locator('.a-day.on + .a-day + .a-day').click(); await p.waitForTimeout(900);
  await p.evaluate(() => { for (const it of document.querySelectorAll('.b-item')) if (!it.querySelector('.teams')) it.remove(); });
  await p.waitForTimeout(300);
  const bars = await p.evaluate(() => [...document.querySelectorAll('.b-blk-bar')].map((x) => Math.round(x.getBoundingClientRect().height)));
  const marks = await p.evaluate(() => [...document.querySelectorAll('.b-blk .crest img')].map((x) => { const r = x.getBoundingClientRect(); return `${Math.round(r.width)}×${Math.round(r.height)}`; }));
  report.push(`${theme}/${w} Naptár: sávmagasság ${bars.join(', ')} px; jel-képek ${marks.join(' ')}`);
  await p.screenshot({ path: `${out}/naptar-${w}-${theme}.png`, fullPage: true });
  await ctx.close();
}
await b.close();
console.log(report.join('\n'));
