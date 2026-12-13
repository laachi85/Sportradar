import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
const out = process.argv[2];
mkdirSync(out, { recursive: true });
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' });
const FOLLOW = { items: ['soccer', 'handball', 'basketball', 'volleyball', 'hockey', 'waterpolo', 'americanfootball'], leagues: {} };
const errs = [];
for (const w of [390, 320]) {
  const ctx = await b.newContext({ viewport: { width: w, height: 844 }, deviceScaleFactor: 2, colorScheme: 'dark', serviceWorkers: 'block' });
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errs.push(e.message));
  await p.goto('http://localhost:8787/#/naptar');
  await p.evaluate((f) => { localStorage.clear(); localStorage.setItem('sr.follow.v2', JSON.stringify(f)); }, FOLLOW);
  await p.reload();
  await p.waitForSelector('h1');
  await p.waitForTimeout(800);
  const ov = await p.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
  if (ov) errs.push(`${w}: túlcsordulás`);
  // a hétvégi nap, sok csapatmeccssel: görgess az első „forduló” alcímig
  for (const [name, re] of [['nbi', /^17\. forduló$/], ['eb', /Középdöntő/], ['kezi', /NB I · 12\. forduló/]]) {
    const sub = p.getByText(re).first();
    await sub.scrollIntoViewIfNeeded();
    await p.evaluate(() => window.scrollBy(0, -160));
    await p.waitForTimeout(300);
    await p.screenshot({ path: `${out}/naptar-${name}-${w}-sotet.png` });
    if (name !== 'nbi') {
      await sub.click();
      await p.waitForTimeout(600);
      await p.screenshot({ path: `${out}/lap-${name}-${w}-sotet.png` });
      await p.keyboard.press('Escape');
      await p.waitForTimeout(500);
    }
  }
  await ctx.close();
}
await b.close();
console.log(errs.join('\n') || 'nincs hiba');
