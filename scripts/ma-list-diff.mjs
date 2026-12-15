// 12-15: a Ma oldal és a Naptár mai eseményeinek összevetése adott időpontokra. vite preview :4173, /tmp/payload.json (élő D1), /tmp/ids.json (ITEMS id-k).
import { chromium } from 'playwright';
import { readFileSync } from 'node:fs';
const payload = JSON.parse(readFileSync('/tmp/payload.json', 'utf8'));
const ids = JSON.parse(readFileSync('/tmp/ids.json', 'utf8'));
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' });
for (const at of process.argv.slice(2)) {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  await ctx.route('**/api/events', (r) => r.fulfill({ json: payload }));
  const p = await ctx.newPage();
  await p.clock.setFixedTime(new Date(at));
  await p.goto('http://localhost:4173/#/ma');
  await p.evaluate((ids) => { localStorage.clear(); localStorage.setItem('sr.follow.v2', JSON.stringify({ items: ids, leagues: {} })); }, ids);
  await p.reload(); await p.waitForTimeout(1500);
  const past = p.locator('.a-past'); if (await past.count()) await past.click();
  const ma = await p.evaluate(() => [...document.querySelectorAll('.a-hero, section .a-list .a-row')].filter(x=>!x.closest('.a-next')).map((h) => h.innerText.replace(/\n+/g, ' | ')));
  await p.goto('http://localhost:4173/#/naptar'); await p.waitForTimeout(1200);
  const bp = p.locator('.b-past'); if (await bp.count()) await bp.click();
  await p.waitForTimeout(300);
  const nap = await p.evaluate(() => [...document.querySelectorAll('.b-item')].map((h) => h.innerText.replace(/\n+/g, ' | ')));
  console.log(at, 'Ma:', ma.length, 'Naptár:', nap.length);
  console.log('--- MA'); ma.forEach((x) => console.log('  ' + x.slice(0, 140)));
  console.log('--- NAPTÁR'); nap.forEach((x) => console.log('  ' + x.slice(0, 140)));
  await ctx.close();
}
await b.close();
