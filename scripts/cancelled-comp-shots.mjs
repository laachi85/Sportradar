// 12-15 Laachi: az elmaradt egész napos verseny (Arosa síkrossz) a Ma és a Naptár zajló versenyei közt, „Elmarad” jellel.
// vite preview :4173, PAYLOAD (élő D1, /api/events), /tmp/ids.json (ITEMS id-k). Kimenet: OUT mappa.
import { chromium } from 'playwright';
import { readFileSync, mkdirSync } from 'node:fs';
const payload = JSON.parse(readFileSync(process.env.PAYLOAD ?? '/tmp/payload.json', 'utf8'));
const out = process.env.OUT ?? '/tmp/sc/'; mkdirSync(out, { recursive: true });
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' });
for (const theme of ['dark', 'light']) for (const w of [320, 390]) {
  const ctx = await b.newContext({ viewport: { width: w, height: 844 }, deviceScaleFactor: 2, colorScheme: theme, serviceWorkers: 'block' });
  await ctx.route('**/api/events', (r) => r.fulfill({ json: payload }));
  const p = await ctx.newPage();
  await p.clock.setFixedTime(new Date('2026-12-15T11:01:00Z'));
  await p.goto('http://localhost:4173/#/ma');
  await p.evaluate((t) => { localStorage.clear(); localStorage.setItem('sr.follow.v2', JSON.stringify({ items: ['ski'], leagues: {} })); localStorage.setItem('sr.settings.v1', JSON.stringify({ theme: t })); }, theme);
  for (const [tab, name] of [['ma', 'ma'], ['naptar', 'naptar']]) {
    await p.goto(`http://localhost:4173/#/${tab}`); await p.reload(); await p.waitForTimeout(1300);
    const c = p.locator('.a-comps').first();
    await c.evaluate((el) => { el.style.flexWrap = 'wrap'; });
    const box = await c.boundingBox();
    await p.screenshot({ path: `${out}${name}-${w}-${theme}.png`, clip: { x: 0, y: Math.max(0, box.y - 70), width: w, height: Math.min(box.height + 90, 840) } });
  }
  await ctx.close();
}
await b.close();
