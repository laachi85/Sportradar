// Követés fő kapcsoló (12-14): a) részleges → Mind be, b) Mind be után → Mind ki + Visszavonás, c) Mind ki után. vite preview :4173
import { chromium } from 'playwright';
const out = process.argv[2] ?? '/tmp/gf';
const base = process.argv[3] ?? 'http://localhost:4173';
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' });
const errors = [];
for (const theme of ['dark', 'light']) for (const w of [320, 390]) {
  const ctx = await b.newContext({ viewport: { width: w, height: 844 }, deviceScaleFactor: 2, colorScheme: theme, serviceWorkers: 'block' });
  await ctx.route('**/api/events', (r) => r.fulfill({ json: { generatedAt: new Date().toISOString(), events: [], broadcasts: [], sources: [] } }));
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errors.push(`${theme}/${w}: ${e.message}`));
  await p.goto(`${base}/#/koves`);
  await p.evaluate((t) => { localStorage.clear(); localStorage.setItem('sr.follow.v2', JSON.stringify({ items: ['soccer', 'tennis'], leagues: { soccer: ['Világbajnokság'] }, tvOff: ['soccer'] })); localStorage.setItem('sr.settings.v1', JSON.stringify({ theme: t })); }, theme);
  await p.reload(); await p.waitForSelector('.f2-g'); await p.addStyleTag({ content: '.tabbar,nav[aria-label="Fő navigáció"]{display:none!important}' }); await p.waitForTimeout(400);
  const shot = async (name) => {
    await p.waitForTimeout(250);
    const r = await p.evaluate(() => ({ ov: document.documentElement.scrollWidth > innerWidth, small: [...document.querySelectorAll('.f2-clear,.f2-all')].filter((e) => e.getBoundingClientRect().height < 44).length }));
    if (r.ov || r.small) errors.push(`${theme}/${w}/${name}: ${JSON.stringify(r)}`);
    await p.screenshot({ path: `${out}/${name}-${w}-${theme}.png`, clip: { x: 0, y: 0, width: w, height: 620 } });
  };
  await shot('a-reszleges');
  await p.locator('.f2-top .f2-clear:not(.f2-undo)').click();
  await shot('b-mind-be-utan');
  await p.locator('.f2-top .f2-clear:not(.f2-undo)').click();
  await shot('c-mind-ki-utan');
  await ctx.close();
}
await b.close();
console.log(errors.length ? errors.join('\n') : 'nincs hiba');
