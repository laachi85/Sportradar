// 12-14 Laachi: a közvetítés kártyája meccskártyaként (az adás épp zajló meccse). vite preview :4173, /api/events élő D1-adattal (/tmp/payload.json).
import { chromium } from 'playwright';
import { readFileSync, mkdirSync } from 'node:fs';
const out = '/mnt/project-files/sportradar/parositasok/'; mkdirSync(out, { recursive: true });
const payload = JSON.parse(readFileSync('/tmp/payload.json', 'utf8'));
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' });
const errs = [];
for (const [tag, at] of [['ma21', '2026-12-14T20:20:00Z'], ['kedd14', '2026-12-15T13:10:00Z'], ['kedd1450', '2026-12-15T13:50:00Z']])
  for (const theme of ['dark', 'light']) for (const w of [320, 390]) {
    const ctx = await b.newContext({ viewport: { width: w, height: 844 }, deviceScaleFactor: 2, colorScheme: theme, serviceWorkers: 'block' });
    await ctx.route('**/api/events', (r) => r.fulfill({ json: payload }));
    const p = await ctx.newPage();
    await p.clock.setFixedTime(new Date(at));
    p.on('pageerror', (e) => errs.push(e.message));
    await p.goto('http://localhost:4173/#/ma');
    await p.evaluate(() => { localStorage.clear(); localStorage.setItem('sr.follow.v2', JSON.stringify({ items: ['darts', 'snooker'], leagues: {} })); });
    await p.reload(); await p.waitForTimeout(1200);
    const info = await p.evaluate(() => [...document.querySelectorAll('.a-hero')].map((h) => `${Math.round(h.getBoundingClientRect().height)}px: ${h.innerText.replace(/\n+/g, ' | ')}`));
    console.log(tag, theme, w, '\n  ' + info.join('\n  '));
    await p.evaluate(() => { const r = document.querySelector('.a-hero')?.parentElement; if (r) { r.style.flexDirection = 'column'; for (const h of r.children) h.style.flexBasis = 'auto'; } });
    await p.waitForTimeout(300);
    const rail = p.locator('.a-hero').first().locator('..');
    await rail.screenshot({ path: `${out}${tag}-kartyak-${w}-${theme}.png` });
    await p.goto('http://localhost:4173/#/naptar'); await p.waitForTimeout(900);
    await p.screenshot({ path: `${out}${tag}-naptar-${w}-${theme}.png`, fullPage: true });
    await ctx.close();
  }
await b.close(); console.log(errs.join('\n') || 'nincs hiba');
