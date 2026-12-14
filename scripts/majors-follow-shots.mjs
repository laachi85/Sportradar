// 12-14 Követés: egységes Olimpia / Világbajnokság / Európa-bajnokság sorok, szakaszok. vite preview: 4173.
import { chromium } from 'playwright';
const out = process.argv[2] ?? '/tmp/mf';
const base = process.argv[3] ?? 'http://localhost:4173';
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' });
const errors = [];
for (const theme of ['dark', 'light']) for (const w of [320, 390]) {
  for (const [id, name, maxH] of [['handball', 'Kézilabda', 0], ['fencing', 'Vívás', 0], ['soccer', 'Labdarúgás', 1100], ['multisport', 'Olimpia, Európa Játékok', 0], ['ski', 'Sí és snowboard', 0]]) {
    const ctx = await b.newContext({ viewport: { width: w, height: 844 }, deviceScaleFactor: 2, colorScheme: theme, serviceWorkers: 'block' });
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errors.push(`${theme}/${w}: ${e.message}`));
    await p.goto(`${base}/#/koves`);
    await p.evaluate(([t, id]) => { localStorage.clear(); localStorage.setItem('sr.follow.v2', JSON.stringify({ items: [id], leagues: id === 'handball' ? { handball: ['Férfi NB I, Magyar Kupa', 'Vb, Eb, olimpia'] } : {} })); localStorage.setItem('sr.settings.v1', JSON.stringify({ theme: t })); }, [theme, id]);
    await p.reload(); await p.waitForSelector('.f2-g'); await p.addStyleTag({ content: '.tabbar,nav[aria-label="Fő navigáció"]{display:none!important}' }); await p.waitForTimeout(300);
    const card = p.locator('.f2-it', { has: p.locator('b', { hasText: new RegExp(`^${name}$`) }) });
    const more = card.locator('.f2-more');
    if (await more.count()) await more.click();
    await card.scrollIntoViewIfNeeded(); await p.waitForTimeout(200);
    const r = await p.evaluate(() => ({ ov: document.documentElement.scrollWidth > innerWidth, small: [...document.querySelectorAll('.f2-all,.f2-l,.f2-more')].filter((e) => e.getBoundingClientRect().height < 44).length }));
    if (r.ov || r.small) errors.push(`${theme}/${w}/${id}: ${JSON.stringify(r)}`);
    const cb = await card.boundingBox(); const sy = await p.evaluate(() => scrollY);
    const h = Math.min(cb.height + 16, maxH || 99999);
    await p.screenshot({ path: `${out}/${id}-${w}-${theme}.png`, clip: { x: 0, y: cb.y + sy - 8, width: w, height: h }, fullPage: true });
    await ctx.close();
  }
}
await b.close();
console.log(errors.length ? errors.join('\n') : 'nincs hiba');
