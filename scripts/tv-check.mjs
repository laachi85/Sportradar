// Tévés mód végigjárása távirányítóval (nyilak, OK, Vissza), képernyőkép nélkül, méréssel.
// Futtatás: npm run build && npm run worker, majd: node scripts/tv-check.mjs [http://localhost:8787]
import { chromium } from 'playwright';

const base = process.argv[2] ?? 'http://localhost:8787';
const follow = { items: ['football', 'hockey', 'handball', 'tennis', 'darts', 'basketball', 'skisnow', 'volleyball'], leagues: {} };
const browser = await chromium.launch({ executablePath: process.env.CHROME ?? '/opt/pw-browsers/chromium' });
let bad = 0;
const ok = (c, m, extra = '') => {
  if (!c) bad++;
  console.log(`${c ? 'ok   ' : 'HIBA '} ${m}${c ? '' : ` ${extra}`}`);
};
const cur = (p) =>
  p.evaluate(() => {
    const e = document.activeElement;
    const r = e.getBoundingClientRect();
    const o = getComputedStyle(e);
    return { tag: e.tagName, cls: String(e.className), text: (e.getAttribute('aria-label') ?? e.textContent ?? '').trim().slice(0, 60), x: r.left, y: r.top, r: r.right, b: r.bottom, ring: parseFloat(o.outlineWidth) >= 3 || !!e.closest('.f2-q') };
  });
const press = async (p, k, n = 1) => {
  for (let i = 0; i < n; i++) {
    await p.keyboard.press(k);
    await p.waitForTimeout(40);
  }
  await p.waitForTimeout(220);
};
const inside = (c) => c.x >= 8 && c.r <= 952 && c.y >= 8 && c.b <= 532;

try {
  const ctx = await browser.newContext({ viewport: { width: 960, height: 540 }, serviceWorkers: 'block' });
  const p = await ctx.newPage();
  const errors = [];
  p.on('pageerror', (e) => errors.push(e.message));

  // Első indítás és párosítás: a telefon oldalát itt a szerverhívás játssza el.
  await p.goto(`${base}/tv`);
  await p.waitForFunction(() => /\d{3} \d{3}/.test(document.querySelector('.tv-code-n')?.textContent ?? ''));
  ok((await cur(p)).cls.includes('tv-skip'), 'első indításkor van kijelölt gomb');
  const code = (await p.textContent('.tv-code-n')).replace(/\D/g, '');
  const token = 'T'.repeat(6) + Date.now().toString(36).padEnd(20, 'x');
  await ctx.request.put(`${base}/api/cal`, { data: { token, follow, favs: [] } });
  const r = await ctx.request.put(`${base}/api/tv/pair`, { data: { code, token } });
  ok(r.ok(), 'a kód beváltható');
  await p.waitForSelector('.nav', { timeout: 15000 });
  ok((await p.evaluate(() => localStorage.getItem('sportical-cal-token'))) === token, 'a tévé a telefon azonosítóját használja');
  await p.waitForSelector('.a-hero,.a-over');
  await p.waitForTimeout(500);
  let c = await cur(p);
  ok(c.text === 'Ma', 'párosítás után a Ma fül a kijelölt', JSON.stringify(c));

  // Ma: végig le, minden kijelölés látszik
  const seen = [];
  await press(p, 'ArrowDown');
  c = await cur(p);
  ok(/a-hero|a-over/.test(c.cls), 'le: az első nagy kártya', JSON.stringify(c));
  for (let i = 0; i < 40; i++) {
    c = await cur(p);
    seen.push(c);
    const y = await p.evaluate(() => scrollY);
    await press(p, 'ArrowDown');
    if ((await p.evaluate(() => scrollY)) === y && (await cur(p)).text === c.text) break;
  }
  const out = seen.filter((x) => !inside(x) || !x.ring);
  ok(!out.length, `Ma: ${seen.length} lépés lefelé, a kijelölés végig a képen, kerettel`, JSON.stringify(out.slice(0, 3)));
  console.log('      ', seen.map((x) => x.cls.split(' ')[0]).join(' '));
  const side = [];
  for (let i = 0; i < 6; i++) { await press(p, 'ArrowRight'); side.push(await cur(p)); }
  ok(side.every(inside), 'jobbra a kijelölés a képen marad', JSON.stringify(side.filter((x) => !inside(x)).slice(0, 2)));

  // Részletlap: megnyit, görget, vissza; a kijelölés visszatér
  await press(p, 'Escape');
  ok((await cur(p)).text === 'Ma', 'Vissza a tartalomból: a fül', JSON.stringify(await cur(p)));
  await press(p, 'ArrowDown');
  const from = await cur(p);
  await press(p, 'Enter');
  const box = await p.evaluate(() => {
    const d = document.querySelector('dialog[open]');
    if (!d) return null;
    const q = d.getBoundingClientRect();
    return { l: q.left, t: q.top, r: q.right, b: q.bottom, over: [...d.querySelectorAll('.sh-body *,.sh-head h2,.sh-foot *')].filter((x) => x.scrollWidth > x.clientWidth + 1 && getComputedStyle(x).overflow === 'visible' && x.clientWidth).length };
  });
  ok(box && box.r === 960 && box.b === 540 && box.t === 0 && !box.over, 'részletlap: jobb oldali panel, kilógás nélkül', JSON.stringify(box));
  c = await cur(p);
  ok(c.tag !== 'DIALOG' && inside(c), 'a részletlapon van kijelölt elem', JSON.stringify(c));
  await press(p, 'ArrowDown', 12);
  ok(/sh-btn/.test((await cur(p)).cls), 'le a lap aljáig: a csillag gomb', JSON.stringify(await cur(p)));
  await press(p, 'Enter');
  ok((await p.getAttribute('.sh-btn', 'aria-pressed')) === 'true', 'OK: kedvenc');
  await p.waitForTimeout(1500);
  const srv = await (await ctx.request.get(`${base}/api/cal?k=${token}`)).json();
  ok(srv.favs.length === 1, 'a kedvenc felment a szerverre', JSON.stringify(srv.favs));
  await press(p, 'Escape');
  ok(!(await p.$('dialog[open]')) && (await cur(p)).text === from.text, 'Vissza: a lap bezárul, a kijelölés visszakerül', JSON.stringify(await cur(p)));

  // Fülek
  await press(p, 'Escape');
  await press(p, 'ArrowRight');
  ok(await p.$('.a-day'), 'jobbra: a Naptár fül már vált');
  await press(p, 'ArrowDown');
  ok(/a-day on/.test((await cur(p)).cls), 'Naptár: a mai nap a kijelölt', JSON.stringify(await cur(p)));
  await press(p, 'ArrowRight', 2);
  await press(p, 'Enter');
  const days = [];
  for (let i = 0; i < 12; i++) { await press(p, 'ArrowDown'); days.push(await cur(p)); }
  ok(days.every(inside), 'Naptár: 12 lépés lefelé a képen', JSON.stringify(days.filter((x) => !inside(x)).slice(0, 2)));
  console.log('      ', days.map((x) => x.cls.split(' ')[0]).join(' '));
  await press(p, 'Escape');
  await press(p, 'ArrowRight');
  await press(p, 'ArrowDown', 3);
  const f = [];
  for (let i = 0; i < 15; i++) { await press(p, 'ArrowDown'); f.push(await cur(p)); }
  ok(f.every(inside) && f.some((x) => x.cls.includes('f2-row')), 'Követés: 15 lépés lefelé a képen', JSON.stringify(f.filter((x) => !inside(x)).slice(0, 2)));
  console.log('      ', f.map((x) => x.cls.split(' ')[0]).join(' '));
  await press(p, 'Escape');
  await press(p, 'ArrowRight');
  await press(p, 'ArrowDown');
  ok((await cur(p)).text === 'Másik telefon', 'Beállítások: Telefon rész', JSON.stringify(await cur(p)));

  // Kilépés sorrendje: tartalom → fül → Ma → kilépés
  const b = [];
  for (let i = 0; i < 3; i++) { b.push(await p.evaluate(() => window.__tvBack())); await p.waitForTimeout(200); }
  ok(b.join() === 'true,true,false', 'Vissza sorrendje: fül, Ma, kilépés', b.join());

  // Launcher-kártya hivatkozása
  const cards = (await (await ctx.request.get(`${base}/api/tv/today?k=${token}`)).json()).cards;
  if (cards.length) {
    await p.goto('about:blank');
    await p.goto(`${base}/tv#/event/${encodeURIComponent(cards[0].id)}`);
    await p.waitForSelector('dialog[open]', { timeout: 8000 }).catch(() => {});
    ok(await p.$('dialog[open]'), 'a kártya az esemény lapját nyitja');
    await press(p, 'Escape');
    ok((await cur(p)).tag !== 'BODY', 'bezárás után van kijelölt elem', JSON.stringify(await cur(p)));
  } else console.log('kihagyva: ma nincs több kártya');
  for (const t of ['ma', 'naptar', 'koves', 'beallitasok']) {
    await p.evaluate((x) => (location.hash = `/${x}`), t);
    await p.waitForTimeout(400);
    const w = await p.evaluate(() => document.documentElement.scrollWidth);
    ok(w <= 960, `${t}: nincs vízszintes kilógás`, String(w));
  }
  ok(!errors.length, 'nincs hiba a konzolon', errors.join(' | '));
} finally {
  await browser.close();
}
console.log(bad ? `${bad} hiba` : 'minden rendben');
process.exit(bad ? 1 : 0);
