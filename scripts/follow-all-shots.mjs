// Követés: összes ki/be csoport- és versenyszinten. vite preview: 4173. Állapotok: a (minden verseny be), b (Mind ki után), c (vb + Eb).
import { chromium } from 'playwright';
const out = process.argv[2] ?? '/tmp/fa';
const base = process.argv[3] ?? 'http://localhost:4173';
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' });
const errors = [];
for (const theme of ['dark', 'light']) for (const w of [320, 390]) {
  const ctx = await b.newContext({ viewport: { width: w, height: 844 }, deviceScaleFactor: 2, colorScheme: theme, serviceWorkers: 'block' });
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errors.push(`${theme}/${w}: ${e.message}`));
  await p.goto(`${base}/#/koves`);
  await p.evaluate((t) => { localStorage.clear(); localStorage.setItem('sr.follow.v2', JSON.stringify({ items: ['soccer', 'tennis'], leagues: {} })); localStorage.setItem('sr.settings.v1', JSON.stringify({ theme: t })); }, theme);
  await p.reload(); await p.waitForSelector('.f2-g'); await p.addStyleTag({ content: '.tabbar,nav[aria-label="Fő navigáció"]{display:none!important}' }); await p.waitForTimeout(400);
  const card = p.locator('.f2-it', { has: p.locator('b', { hasText: /^Labdarúgás$/ }) });
  await card.locator('.f2-more').click();
  const sec = p.locator('.f2-g', { has: card });
  const shot = async (name, full) => {
    await p.waitForTimeout(200);
    const r = await p.evaluate(() => ({ ov: document.documentElement.scrollWidth > innerWidth, small: [...document.querySelectorAll('.f2-clear,.f2-l,.f2-more')].filter((e) => e.getBoundingClientRect().height < 44).length }));
    if (r.ov || r.small) errors.push(`${theme}/${w}/${name}: ${JSON.stringify(r)}`);
    const sb = name.startsWith('g') ? await sec.boundingBox() : await card.boundingBox(); const cb = await card.boundingBox();
    const top = sb.y + (await p.evaluate(() => scrollY)) - 8;
    const h = name.startsWith('g') ? 300 : full ? cb.y + cb.height - sb.y + 16 : 560;
    await p.screenshot({ path: `${out}/${name}-${w}-${theme}.png`, clip: { x: 0, y: top, width: w, height: h }, fullPage: true });
  };
  await sec.scrollIntoViewIfNeeded();
  await shot('g-csoport', false);
  await shot('a-mind-be', false);
  await card.locator('.f2-lgh .f2-clear').click();
  await shot('b-mind-ki', false);
  for (const t of ['Világbajnokság', 'Európa-bajnokság']) await card.locator('.f2-l', { hasText: new RegExp(`^${t}$`) }).click();
  if (w === 390) await shot('c-vb-eb', true);
  await card.locator('.f2-more').click();
  await shot('d-becsukva', false);
  await ctx.close();
}
await b.close();
console.log(errors.length ? errors.join('\n') : 'nincs hiba');
