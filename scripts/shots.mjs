// Képernyőképek a felülvizsgálathoz: 320 és 390 px, világos és sötét téma.
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
const out = process.argv[2] ?? '/tmp/shots';
const base = process.argv[3] ?? 'http://localhost:8787';
mkdirSync(out, { recursive: true });
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
const shots = [
  ['attekintes', null], ['naptar', null], ['naptar', 'week'], ['naptar', 'month'], ['sportagak', null], ['kedvencek', null], ['beallitasok', null], ['attekintes', 'sheet'],
];
const errors = [];
for (const theme of ['light', 'dark']) {
  for (const w of [320, 390]) {
    const ctx = await b.newContext({ viewport: { width: w, height: 844 }, deviceScaleFactor: 2, colorScheme: theme, serviceWorkers: 'block' });
    const p = await ctx.newPage();
    p.on('console', (m) => { if (m.type() === 'error') errors.push(`${theme}/${w}: ${m.text()}`); });
    p.on('pageerror', (e) => errors.push(`${theme}/${w}: ${e.message}`));
    for (const [tab, extra] of shots) {
      await p.goto(`${base}/#/${tab}`);
      await p.waitForSelector('.view h1');
      await p.waitForTimeout(300);
      if (extra === 'week' || extra === 'month') {
        await p.getByRole('tab', { name: extra === 'week' ? 'Hét' : 'Hónap' }).click();
        await p.waitForTimeout(200);
      }
      if (extra === 'sheet') {
        await p.locator('.card__main').first().click();
        await p.waitForTimeout(400);
      }
      const overflow = await p.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
      if (overflow) errors.push(`${theme}/${w}/${tab}/${extra}: vízszintes túlcsordulás`);
      await p.screenshot({ path: `${out}/${theme}-${w}-${tab}${extra ? '-' + extra : ''}.png`, fullPage: extra !== 'sheet' });
      if (extra === 'week' || extra === 'month') await p.getByRole('tab', { name: 'Lista' }).click();
    }
    await ctx.close();
  }
}
await b.close();
console.log(errors.length ? errors.join('\n') : 'nincs konzolhiba, nincs túlcsordulás');
