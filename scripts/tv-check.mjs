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
    return { tag: e.tagName, cls: String(e.className), text: (e.getAttribute('aria-label') ?? e.textContent ?? '').trim().slice(0, 60), x: r.left, y: r.top, r: r.right, b: r.bottom, ring: parseFloat(o.outlineWidth) >= 3 || !!e.closest('.tf-q') };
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
  await p.waitForSelector('.tr');
  await p.waitForTimeout(500);
  let c = await cur(p);
  ok(c.text === 'Ma', 'párosítás után a Ma fül a kijelölt', JSON.stringify(c));

  // Ma: végig le, minden kijelölés látszik
  const seen = [];
  await press(p, 'ArrowDown');
  c = await cur(p);
  ok(/^tc/.test(c.cls), 'le: az első kártya', JSON.stringify(c));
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
  // a hosszú nevek is elférnek a kártyán (a túl hosszú egysoros szöveg „…”-ra vált, a kártya nem nő)
  // térközök: a kártya elemei (jel, név, állás, címke, logó) között legalább 8 px, a szélen 16 px, és minden kártya egyforma magas
  const uneven = () =>
    p.$$eval('.tc:not(.tc-more)', (x) =>
      x.flatMap((c) => {
        const b = c.getBoundingClientRect();
        const z = b.width / c.offsetWidth;
        const leaf = [...c.querySelectorAll('.crest,.tc-st,.tc-ch,.fav,.tc-h>b,.tc-h>.i,.tc-s>.ell,.tc-s>b,.tc-f>.i,.tc-f>.ell,.tc-h>.ell,.tc-t,.tc-vn,.tc-vt,.tc-solo>*')]
          .map((k) => ({ k: String(k.className.baseVal ?? k.className) || k.tagName, r: k.getBoundingClientRect(), t: k.textContent }))
          .filter((q) => q.r.width > 0 && (q.t || !/ell/.test(q.k)));
        const out = [];
        if (Math.round(c.offsetHeight) !== (c.classList.contains('big') ? 224 : 168)) out.push('magasság');
        for (const q of leaf) if (q.r.left < b.left + 15.5 * z || q.r.right > b.right - 15.5 * z || q.r.top < b.top + 15 * z || q.r.bottom > b.bottom - 15 * z) out.push(`szél: ${q.k}`);
        for (let i = 0; i < leaf.length; i++)
          for (let j = i + 1; j < leaf.length; j++) {
            const [a, d] = [leaf[i].r, leaf[j].r];
            const h = Math.max(a.left, d.left) - Math.min(a.right, d.right);
            const v = Math.max(a.top, d.top) - Math.min(a.bottom, d.bottom);
            if (h < 7.5 * z && v < 7.5 * z) out.push(`${leaf[i].k} | ${leaf[j].k}: ${h.toFixed(0)}, ${v.toFixed(0)}`);
          }
        return out.length ? [`${c.getAttribute('aria-label')} → ${out.join('; ')}`] : [];
      }),
    );
  const wide = (sel) => p.$$eval(sel, (x) => { const r = x.map((e) => e.getBoundingClientRect()).filter((r) => r.width); return [Math.min(...r.map((q) => q.left)), Math.max(...r.map((q) => q.right))]; });
  let bad1 = await uneven();
  ok(!bad1.length, 'Ma: a kártyákon legalább 8 px minden elem között, 16 px a szélen', JSON.stringify(bad1.slice(0, 3)));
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
  ok(box && box.l === 48 && box.r === 912 && box.t === 28 && box.b === 512 && !box.over, 'részletlap: középen nyíló ablak, kilógás nélkül', JSON.stringify(box));
  c = await cur(p);
  ok(c.tag !== 'DIALOG' && inside(c), 'a részletlapon van kijelölt elem', JSON.stringify(c));
  await press(p, 'ArrowDown', 12);
  ok(inside(await cur(p)), 'le a lista aljáig: a kijelölés látszik', JSON.stringify(await cur(p)));
  await press(p, 'ArrowLeft');
  ok(/sh-btn/.test((await cur(p)).cls), 'balra: a csillag gomb', JSON.stringify(await cur(p)));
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
  await p.waitForTimeout(300);
  ok(await p.$('.a-day'), 'jobbra: a Naptár fül már vált');
  await press(p, 'ArrowDown');
  ok(/a-day on/.test((await cur(p)).cls), 'Naptár: a mai nap a kijelölt', JSON.stringify(await cur(p)));
  await press(p, 'ArrowRight', 2);
  await press(p, 'Enter');
  const cut = await p.$$eval('.tc-s .ell,.tc-f .ell', (x) => [x.length, ...x.filter((e) => e.scrollWidth > e.clientWidth).map((e) => e.textContent)]);
  console.log(`       ${cut.length - 1} / ${cut[0]} felirat rövidül „…”-ra:`, cut.slice(1, 12).join(' | '));
  bad1 = await uneven();
  ok(!bad1.length, 'Naptár: a kártyákon legalább 8 px minden elem között, 16 px a szélen', JSON.stringify(bad1.slice(0, 3)));
  const w1 = await wide('.tg .tc,.tr-r>*');
  ok(Math.round(w1[0]) === 48 && w1[1] >= 912, 'Naptár: a teljes szélességet kitölti', w1.join());
  const days = [];
  for (let i = 0; i < 12; i++) { await press(p, 'ArrowDown'); days.push(await cur(p)); }
  ok(days.every(inside), 'Naptár: 12 lépés lefelé a képen', JSON.stringify(days.filter((x) => !inside(x)).slice(0, 2)));
  console.log('      ', days.map((x) => x.cls.split(' ')[0]).join(' '));
  // Követés: bal oldalt csoportok, jobbra a csoport sportágai, azon belül a versenyek
  const stored = () => p.evaluate(() => JSON.parse(localStorage.getItem('sr.follow.v2')));
  const fit = () =>
    p.evaluate(() => {
      const root = [...document.querySelectorAll('dialog[open]')].pop() ?? document.querySelector('main');
      return [...root.querySelectorAll('.tf-g,.tf-t,.tf-m,.tf-l,.tf-b,.tf-t b,.tf-lt,.tf-h h2,.tf-dt h1')].filter((x) => x.scrollWidth > x.clientWidth + 1 || x.scrollHeight > x.clientHeight + 3).map((x) => x.textContent);
    });
  await press(p, 'Escape');
  await press(p, 'ArrowRight');
  await p.waitForTimeout(300);
  await press(p, 'ArrowDown');
  ok((await cur(p)).text.startsWith('Követett sportok'), 'Követés: a bal lista elejére lép', JSON.stringify(await cur(p)));
  for (let i = 0; i < 11; i++) {
    const bad = await fit();
    c = await cur(p);
    ok(!bad.length && inside(c) && c.ring, `${c.text}: minden kifér`, JSON.stringify([bad, c]));
    await press(p, 'ArrowDown');
  }
  await press(p, 'ArrowUp', 7);
  ok((await cur(p)).text.startsWith('Csapatsportok'), 'fel hétszer: Csapatsportok', JSON.stringify(await cur(p)));
  await press(p, 'ArrowRight');
  ok((await cur(p)).text === 'Amerikai foci', 'jobbra: az első sportág', JSON.stringify(await cur(p)));
  const before = (await stored()).items.length;
  const box0 = await p.evaluate(() => [...document.querySelectorAll('.tf-t,.tf-m,.tf-b')].map((x) => { const r = x.getBoundingClientRect(); return [r.x, r.y, r.width, r.height].join(); }).join('|'));
  await press(p, 'Enter');
  ok((await p.evaluate(() => document.activeElement.getAttribute('aria-pressed'))) === 'true', 'OK: bekapcsol, a kijelölés marad');
  const box1 = await p.evaluate(() => [...document.querySelectorAll('.tf-t,.tf-m,.tf-b')].map((x) => { const r = x.getBoundingClientRect(); return [r.x, r.y, r.width, r.height].join(); }).join('|'));
  ok(box0 === box1, 'kapcsoláskor semmi nem mozdul');
  await p.waitForTimeout(1500);
  ok((await stored()).items.length === before + 1, 'a változás elmentve', JSON.stringify((await stored()).items));
  // versenyek: egy nem követett sportág egyetlen versennyel
  await press(p, 'ArrowRight');
  await press(p, 'ArrowRight');
  ok((await cur(p)).text === 'Baseball', 'jobbra: a következő sportág', JSON.stringify(await cur(p)));
  await press(p, 'ArrowRight');
  await press(p, 'Enter');
  ok((await cur(p)).text.startsWith('Minden verseny'), 'OK a versenyekre: megnyílik', JSON.stringify(await cur(p)));
  await press(p, 'ArrowRight');
  await press(p, 'Enter');
  await p.waitForTimeout(1500);
  let s = await stored();
  ok(s.items.includes('baseball') && s.leagues.baseball?.length === 1, 'egy verseny bekapcsolása csak azt követi', JSON.stringify(s.leagues));
  await press(p, 'Escape');
  ok(/Baseball versenyei/.test((await cur(p)).text), 'Vissza: ugyanoda, ahonnan nyílt', JSON.stringify(await cur(p)));
  // minden sportág versenylistája kifér, minden szakaszban
  const over = [];
  for (const g of await p.$$eval('.tf-w .tf-g', (x) => x.map((_, i) => i).slice(2))) {
    await p.evaluate((i) => document.querySelectorAll('.tf-w .tf-g')[i].focus(), g);
    await p.waitForTimeout(30);
    for (let i = 0; i < (await p.$$('.tf-w .tf-m')).length; i++) {
      await p.evaluate((i) => document.querySelectorAll('.tf-w .tf-m')[i].click(), i);
      await p.waitForSelector('dialog[open]');
      for (let k = 0; k < (await p.$$('dialog .tf-g')).length; k++) {
        await p.evaluate((k) => document.querySelectorAll('dialog .tf-g')[k].focus(), k);
        await p.waitForTimeout(16);
        over.push(...(await fit()));
      }
      await p.evaluate(() => document.querySelector('dialog[open]').close());
      await p.waitForTimeout(30);
    }
  }
  ok(!over.length, 'minden sportág minden versenye kifér', JSON.stringify([...new Set(over)]));
  // Mind be, visszavonás
  await p.evaluate(() => document.querySelector('.tf-w .tf-g').focus());
  await press(p, 'ArrowRight');
  await press(p, 'ArrowUp');
  ok((await cur(p)).text === 'Mind be', 'fel: Mind be', JSON.stringify(await cur(p)));
  await press(p, 'Enter');
  await press(p, 'Enter');
  ok((await p.$$('.tf-s.on')).length === 0, 'Mind be, majd Mind ki: minden kikapcsolva, a sorok maradnak', String((await p.$$('.tf-s')).length));
  await press(p, 'ArrowLeft');
  ok((await cur(p)).text === 'Visszavonás', 'balra: Visszavonás', JSON.stringify(await cur(p)));
  await press(p, 'Enter');
  ok((await cur(p)).text !== '' && (await p.$$('.tf-s:not(.on)')).length === 0, 'Visszavonás: az előző állapot', JSON.stringify(await cur(p)));
  await press(p, 'Escape');
  // keresés
  await p.evaluate(() => document.querySelectorAll('.tf-w .tf-g')[1].focus());
  await press(p, 'ArrowRight');
  await p.keyboard.type('bajnokok');
  await p.waitForTimeout(500);
  ok((await p.$$('.tf-p .tf-l')).length > 1 && !(await fit()).length, 'keresés: versenyek közvetlenül kapcsolhatók', JSON.stringify(await fit()));
  await press(p, 'ArrowDown');
  ok(/tf-l/.test((await cur(p)).cls), 'le a találatra', JSON.stringify(await cur(p)));
  await press(p, 'Escape');
  await press(p, 'ArrowLeft', 4);
  ok(await p.waitForSelector('.tr', { timeout: 3000 }), 'vissza a Ma fülre');
  await press(p, 'ArrowRight', 3);
  await p.waitForTimeout(300);
  await press(p, 'ArrowDown');
  ok((await cur(p)).text === 'Másik telefon', 'Beállítások: Telefon rész', JSON.stringify(await cur(p)));

  const w2 = await wide('.set-s');
  ok(w2[0] === 48 && w2[1] === 912, 'Beállítások: a teljes szélességet kitölti', w2.join());
  await press(p, 'ArrowRight', 2);
  ok(/src-more/.test((await cur(p)).cls), 'Beállítások: jobbra az adatforrások', JSON.stringify(await cur(p)));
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
