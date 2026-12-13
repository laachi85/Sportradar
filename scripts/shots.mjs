// Képernyőképek a felülvizsgálathoz: 320 és 390 px, világos és sötét téma, minden fő nézet.
// Ellenőrzi: vízszintes túlcsordulás, 44 px alatti érintési cél, konzolhiba.
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
const out = process.argv[2] ?? '/tmp/shots';
const base = process.argv[3] ?? 'http://localhost:8787';
mkdirSync(out, { recursive: true });
const b = await chromium.launch({ executablePath: process.env.CHROME ?? '/opt/pw-browsers/chromium' });
const FOLLOW = { items: ['soccer', 'handball', 'basketball', 'tennis', 'f1', 'swimming', 'waterpolo', 'winter', 'biathlon', 'figureskating', 'speedskating', 'athletics'], leagues: {} };
const shots = [['onboard'], ['ma'], ['ma', 'sheet'], ['naptar'], ['koves'], ['beallitasok']];
const errors = [];
for (const theme of ['light', 'dark']) {
  for (const w of [320, 390]) {
    const ctx = await b.newContext({ viewport: { width: w, height: 844 }, deviceScaleFactor: 2, colorScheme: theme, serviceWorkers: 'block' });
    const p = await ctx.newPage();
    p.on('console', (m) => { if (m.type() === 'error') errors.push(`${theme}/${w}: ${m.text()}`); });
    p.on('pageerror', (e) => errors.push(`${theme}/${w}: ${e.message}`));
    for (const [tab, extra] of shots) {
      await p.goto(`${base}/#/${tab === 'onboard' ? 'ma' : tab}`);
      await p.evaluate((f) => { localStorage.clear(); if (f) localStorage.setItem('sr.follow.v2', JSON.stringify(f)); }, tab === 'onboard' ? null : FOLLOW);
      await p.reload();
      await p.waitForSelector('h1');
      await p.waitForTimeout(500);
      if (extra === 'sheet') { await p.locator('.a-hero, .a-row').first().click(); await p.waitForTimeout(400); }
      const r = await p.evaluate(() => {
        const small = [...document.querySelectorAll('button, a, input')].filter((el) => {
          const b = el.getBoundingClientRect();
          return b.width > 0 && b.height > 0 && (b.height < 44 || b.width < 44) && getComputedStyle(el).visibility !== 'hidden';
        }).map((el) => `${el.tagName}.${el.className} ${Math.round(el.getBoundingClientRect().width)}x${Math.round(el.getBoundingClientRect().height)}`);
        return { overflow: document.documentElement.scrollWidth > window.innerWidth, small: small.slice(0, 5) };
      });
      if (r.overflow) errors.push(`${theme}/${w}/${tab}${extra ?? ''}: vízszintes túlcsordulás`);
      if (r.small.length) errors.push(`${theme}/${w}/${tab}${extra ?? ''}: kicsi cél ${r.small.join(', ')}`);
      await p.screenshot({ path: `${out}/${tab}${extra ? '-' + extra : ''}-${w}-${theme}.png`, fullPage: !extra });
    }
    await ctx.close();
  }
}
await b.close();
console.log(errors.length ? errors.join('\n') : 'nincs hiba');
