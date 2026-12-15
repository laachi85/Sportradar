// Eurosport-adás részletlapja: HBO Max streamsor (12-15). Élő adattal (wrangler dev), 320/390, világos/sötét.
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
const out = process.argv[2] ?? '/tmp/hbomax-shots';
mkdirSync(out, { recursive: true });
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' });
const errs = [];
for (const theme of ['light', 'dark']) for (const w of [320, 390]) {
  const ctx = await b.newContext({ viewport: { width: w, height: 844 }, deviceScaleFactor: 2, colorScheme: theme, serviceWorkers: 'block' });
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errs.push(e.message));
  await p.goto('http://localhost:8787/#/');
  await p.evaluate(() => { localStorage.clear(); localStorage.setItem('sr.follow.v2', JSON.stringify({ items: ['snooker'], leagues: {} })); });
  await p.reload(); await p.waitForSelector('h1'); await p.waitForTimeout(1200);
  const t = p.getByText(/Scottish Open|Skót Open/).first();
  if (!(await t.count())) { errs.push('nincs snooker'); await ctx.close(); continue; }
  await t.scrollIntoViewIfNeeded(); await t.click(); await p.waitForTimeout(900);
  const row = p.locator('.sh-w', { hasText: 'HBO Max' }).first();
  if (await row.count()) { await row.scrollIntoViewIfNeeded(); await p.waitForTimeout(300); } else errs.push(`${theme}/${w}: nincs HBO Max sor`);
  await p.screenshot({ path: `${out}/eurosport-${w}-${theme}.png` });
  await ctx.close();
}
await b.close();
console.log(errs.join('\n') || 'nincs hiba');
