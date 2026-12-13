// Beállítások saját fülön, a fő „Mind ki” a Követés fejlécében. vite preview: 4173.
import { chromium } from 'playwright';
const out = process.argv[2] ?? '/tmp/st';
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' });
const errors = [];
for (const theme of ['dark', 'light']) for (const w of [320, 390]) {
  const ctx = await b.newContext({ viewport: { width: w, height: 760 }, deviceScaleFactor: 2, colorScheme: theme, serviceWorkers: 'block' });
  await ctx.route('**/api/events', (r) => r.fulfill({ json: { generatedAt: new Date().toISOString(), events: [], broadcasts: [], sources: [] } }));
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errors.push(`${theme}/${w}: ${e.message}`));
  await p.goto('http://localhost:4173/#/koves');
  await p.evaluate(() => { localStorage.clear(); localStorage.setItem('sr.follow.v2', JSON.stringify({ items: ['soccer', 'tennis'], leagues: {} })); });
  for (const [name, hash] of [['koves', 'koves'], ['beallitasok', 'beallitasok'], ['ma', 'ma']]) {
    await p.goto(`http://localhost:4173/#/${hash}`); await p.reload(); await p.waitForTimeout(700);
    const r = await p.evaluate(() => { const n = document.querySelector('nav.nav').getBoundingClientRect(); return { ov: document.documentElement.scrollWidth > innerWidth, navL: Math.round(n.left), navR: Math.round(innerWidth - n.right), small: [...document.querySelectorAll('.nav a,.f2-clear')].filter((e) => e.getBoundingClientRect().height < 44).length }; });
    if (r.ov || r.small || r.navL < 8 || r.navR < 8) errors.push(`${theme}/${w}/${name}: ${JSON.stringify(r)}`);
    await p.screenshot({ path: `${out}/${name}-${w}-${theme}.png` });
  }
  await ctx.close();
}
await b.close();
console.log(errors.length ? errors.join('\n') : 'nincs hiba');
