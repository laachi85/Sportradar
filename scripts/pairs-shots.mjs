import { chromium } from 'playwright';
import { readFileSync, mkdirSync } from 'node:fs';
const out = '/mnt/project-files/sportradar/parositasok/'; mkdirSync(out, { recursive: true });
const payload = JSON.parse(readFileSync('/tmp/payload.json', 'utf8'));
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' });
const errs = [];
for (const theme of ['dark', 'light']) for (const w of [320, 390]) {
  const ctx = await b.newContext({ viewport: { width: w, height: 844 }, deviceScaleFactor: 2, colorScheme: theme, serviceWorkers: 'block' });
  await ctx.route('**/api/events', (r) => r.fulfill({ json: payload }));
  const p = await ctx.newPage();
  await p.clock.setFixedTime(new Date('2026-12-14T20:20:00Z'));
  p.on('pageerror', (e) => errs.push(e.message));
  await p.goto(`http://localhost:4173/#/ma`);
  await p.evaluate(() => { localStorage.clear(); localStorage.setItem('sr.follow.v2', JSON.stringify({ items: ['darts', 'snooker'], leagues: {} })); localStorage.setItem('sr.onboarded', '1'); });
  await p.reload(); await p.waitForTimeout(1200);
  const info = await p.evaluate(() => [...document.querySelectorAll('.a-hero')].map((h) => ({ t: h.innerText.replace(/\n+/g, ' | ').slice(0, 200), hgt: Math.round(h.getBoundingClientRect().height) })));
  const bare = await p.evaluate(() => { const h = document.querySelector('.a-hero').cloneNode(true); h.classList.remove('pairs2'); h.querySelector('.bb-pair')?.remove(); h.style.minHeight = '0'; document.querySelector('.a-hero').parentElement.append(h); const r = Math.round(h.getBoundingClientRect().height); h.remove(); return r; });
  console.log(theme, w, info.map((x) => x.hgt).join(","), "alap:", bare);
  await p.locator('.a-hero').first().screenshot({ path: `${out}hero-${w}-${theme}.png` });
  await p.screenshot({ path: `${out}ma-${w}-${theme}.png`, fullPage: true });
  await p.goto('http://localhost:4173/#/naptar'); await p.waitForTimeout(900);
  await p.screenshot({ path: `${out}naptar-${w}-${theme}.png`, fullPage: true });
  await p.goto('http://localhost:4173/#/ma'); await p.waitForTimeout(900);
  await p.locator('.a-hero').first().click(); await p.waitForTimeout(800);
  await p.screenshot({ path: `${out}lap-${w}-${theme}.png` });
  await ctx.close();
}
await b.close(); console.log(errs.join('\n') || 'nincs hiba');
