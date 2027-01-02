// Tévés mód: a kijelölő keret mind a négy oldala ténylegesen látszik-e (nem vágja le és nem takarja el semmi), balra nem lóg-e be
// levágott kártya, és a fülön marad-e a kijelölés, amikor az Android WebView fülváltás után az első elemre viszi.
// Futtatás: npm run build && npm run worker, majd: node scripts/tv-ring.mjs [http://localhost:8787]
// Régebbi helyi adattal: NOW=2026-12-28T12:00:00Z node scripts/tv-ring.mjs
import { chromium } from 'playwright';
import sharp from 'sharp';

const base = process.argv[2] ?? 'http://localhost:8787';
const browser = await chromium.launch({ executablePath: process.env.CHROME ?? '/opt/pw-browsers/chromium' });
let bad = 0;
const ok = (c, m, extra = '') => {
  if (!c) bad++;
  console.log(`${c ? 'ok   ' : 'HIBA '} ${m}${c ? '' : ` ${extra}`}`);
};

async function open(hash, webview = false, shell = false) {
  const ctx = await browser.newContext({ viewport: { width: 960, height: 540 }, serviceWorkers: 'block', reducedMotion: 'reduce' });
  await ctx.addInitScript((wv) => {
    localStorage.setItem('sr.tvAsked', '1');
    localStorage.setItem('sr.follow.v2', JSON.stringify({ items: ['football', 'hockey', 'handball', 'tennis', 'darts', 'basketball', 'skisnow', 'volleyball'], leagues: {} }));
    // WebView.requestFocus() az onPageFinished után: AwContents.focusFirstNode, vagyis a lap első kijelölhető eleme.
    if (wv) window.addEventListener('hashchange', () => setTimeout(() => document.querySelector('main a[href],main button:not(:disabled)')?.focus(), 150));
  }, webview);
  if (shell)
    await ctx.addInitScript(() => {
      window.__watched = [];
      window.SportiCalTv = { setToken() {}, keyboard() {}, version: () => '1.1', canWatch: () => true, watch: (id) => window.__watched.push(id) };
    });
  if (process.env.NOW) await ctx.clock.setFixedTime(new Date(process.env.NOW));
  const p = await ctx.newPage();
  // hash nélkül (null) a telefonos felület
  await p.goto(hash === null ? `${base}/` : `${base}/tv${hash}`);
  await p.waitForSelector('.nav a[aria-current]');
  await p.waitForSelector(hash === null ? 'main button' : '.tr,.tf-s,.set');
  await p.waitForTimeout(500);
  return p;
}
const press = async (p, k, n = 1) => {
  for (let i = 0; i < n; i++) await p.keyboard.press(k);
  await p.waitForTimeout(250);
};

/** A kijelölt elem keretének a képen ténylegesen látszó oldalai; a hiányzókat adja vissza. */
async function ring(p) {
  const f = await p.evaluate(() => {
    const e = document.activeElement.closest('.tf-q') ?? document.activeElement;
    const s = getComputedStyle(e);
    const r = e.getBoundingClientRect();
    const k = e.offsetWidth ? r.width / e.offsetWidth : 1;
    const c = document.createElement('canvas').getContext('2d');
    c.fillStyle = s.outlineColor;
    c.fillRect(0, 0, 1, 1);
    return { name: `${e.className} „${(e.getAttribute('aria-label') ?? e.textContent).trim().slice(0, 30)}”`, d: (parseFloat(s.outlineOffset) + parseFloat(s.outlineWidth) - 0.5) * k, round: parseFloat(s.borderRadius) * 2 >= e.offsetHeight, l: r.left, t: r.top, r: r.right, b: r.bottom, c: [...c.getImageData(0, 0, 1, 1).data].slice(0, 3) };
  });
  const { data, info } = await sharp(await p.screenshot()).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const hit = (x, y) => {
    for (let dx = -1; dx <= 1; dx++)
      for (let dy = -1; dy <= 1; dy++) {
        const X = Math.floor(x) + dx, Y = Math.floor(y) + dy;
        if (X < 0 || Y < 0 || X >= info.width || Y >= info.height) continue;
        const i = (Y * info.width + X) * 3;
        if (f.c.every((v, j) => Math.abs(v - data[i + j]) < 24)) return true;
      }
    return false;
  };
  const at = [0.3, 0.5, 0.7];
  const mid = f.round ? [0.5] : at;
  const sides = {
    bal: mid.map((q) => [f.l - f.d, f.t + (f.b - f.t) * q]),
    jobb: mid.map((q) => [f.r + f.d, f.t + (f.b - f.t) * q]),
    felső: at.map((q) => [f.l + (f.r - f.l) * q, f.t - f.d]),
    alsó: at.map((q) => [f.l + (f.r - f.l) * q, f.b + f.d]),
  };
  const miss = Object.keys(sides).filter((s) => !sides[s].every(([x, y]) => hit(x, y)));
  return miss.length ? [`${f.name}: ${miss.join(', ')}`] : [];
}
/** Balra levágva látszó kártya vagy nap: a bal széle kívül van, de egy csíkja még látszik. */
const sliver = (p) =>
  p.evaluate(() =>
    [...document.querySelectorAll('[data-tv-row]')].flatMap((row) => {
      const port = Math.max(0, row.getBoundingClientRect().left, row.parentElement.matches('.tr:not(.hero)') ? row.parentElement.getBoundingClientRect().left : 0);
      const v = row.getBoundingClientRect();
      if (v.bottom < 0 || v.top > innerHeight) return [];
      return [...row.children].filter((x) => { const r = x.getBoundingClientRect(); return r.left < port && r.right > port + 0.5; }).map((x) => `${x.className} ${Math.round(x.getBoundingClientRect().right - port)} px`);
    }),
  );
/** Összecsapás: az idő (állás) a kártya, illetve a fejléc vízszintes közepén és a két jel (jel nélkül a nevek) magasságában; a hibákat adja vissza. */
const centered = (p, sel, [head, time, side]) =>
  p.$$eval(
    sel,
    (x, [head, time, side]) =>
      x.flatMap((c) => {
        const t = c.querySelector(time)?.getBoundingClientRect();
        if (!t) return [];
        const q = (head ? c.querySelector(head) : c).getBoundingClientRect();
        const s = [...c.querySelectorAll(side)].map((e) => e.firstElementChild.getBoundingClientRect());
        const off = [t.left + t.right - q.left - q.right, ...s.map((r) => r.top + r.bottom - t.top - t.bottom), s[0].left + s[0].right + s[1].left + s[1].right - 2 * (q.left + q.right)].map((v) => v / 2);
        return off.some((v) => Math.abs(v) > 1) ? [`${c.textContent.slice(0, 40)} ${off.map((v) => v.toFixed(1))}`] : [];
      }),
    [head, time, side],
  );
async function walk(p, keys) {
  const miss = [], cut = [];
  for (const k of keys) {
    await press(p, k);
    miss.push(...(await ring(p)));
    cut.push(...(await sliver(p)));
  }
  return { miss: [...new Set(miss)], cut: [...new Set(cut)] };
}
const R = 'ArrowRight', L = 'ArrowLeft', D = 'ArrowDown', U = 'ArrowUp';
const side = [R, R, R, R, L, L, L, L];
const report = (name, w) => {
  ok(!w.miss.length, `${name}: a keret mind a négy oldala látszik`, w.miss.join(' | '));
  ok(!w.cut.length, `${name}: balra nincs levágott elem`, w.cut.join(' | '));
};

const jobs = {
  async fulek() {
    const p = await open('#/ma', true);
    const got = [];
    for (const k of [R, R, R, L, L, L, R]) {
      await press(p, k);
      await p.waitForTimeout(450);
      got.push(await p.evaluate(() => `${document.activeElement.textContent.trim()}|${document.activeElement.matches('.nav a')}`));
    }
    ok(got.join() === ['Naptár', 'Követés', 'Beállítások', 'Követés', 'Naptár', 'Ma', 'Naptár'].map((x) => `${x}|true`).join(), 'fülváltás után a kijelölés a fülön marad (WebView)', got.join(' '));
    await press(p, R);
    await press(p, D);
    await p.waitForTimeout(400);
    ok(await p.evaluate(() => document.activeElement.matches('.tf-g')), 'gyorsan lefelé lépve a tartalomban marad');
  },
  async ma() {
    const p = await open('#/ma');
    const off = await centered(p, '.tc.big', ['', '.tc-vt', '.tc-vs']);
    ok(!off.length, 'Ma: az összecsapás kártyáján az idő középen', off.join(' | '));
    report('Ma', await walk(p, [D, ...side, D, ...side, D, ...side]));
  },
  async naptar() {
    report('Naptár, napok', await walk(await open('#/naptar'), [D, ...Array(14).fill(R), ...Array(16).fill(L)]));
  },
  async napvaltas() {
    const p = await open('#/naptar', true);
    const day = () => p.evaluate(() => [document.querySelector('.a-day.on').getAttribute('aria-label'), document.activeElement.getAttribute('aria-label')]);
    await press(p, D);
    const [from] = await day();
    await p.evaluate(() => { window.__n = 0; new MutationObserver((m) => m.forEach((x) => x.target.matches('.a-day.on') && window.__n++)).observe(document.querySelector('.a-days'), { subtree: true, attributeFilter: ['class'] }); });
    // a lapon belül küldve, hogy terhelt gépen se nyúljon meg két lépés közti idő
    await p.evaluate(() => { for (let i = 0; i < 5; i++) document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true })); });
    await p.waitForTimeout(400);
    let [on, at] = await day();
    ok(on === at && on !== from, 'napra ráállva a nap kiválasztódik, a kijelölés a napon marad', `${on} / ${at}`);
    ok((await p.evaluate(() => window.__n)) === 1, 'gyors végigléptetésnél csak az utolsó nap töltődik be');
    await p.keyboard.press(R);
    const [, next] = await day();
    await press(p, D);
    [on, at] = await day();
    ok(on === next && (await p.evaluate(() => !document.activeElement.matches('.a-day') && !!document.activeElement.closest('main'))), 'napról azonnal lefelé lépve az új nap tartalmába jut', `${on} / ${next} / ${at}`);
  },
  async naptarkartyak() {
    report('Naptár, kártyák', await walk(await open('#/naptar'), [D, D, R, R, D, L, L, D, R, U]));
  },
  async koves() {
    const p = await open('#/koves');
    report('Követés', await walk(p, [D, R, R, R, R, L, L, D, R, R, L, D, D, D, L, L, D, D, D, R, R, R, D]));
  },
  async versenyek() {
    const p = await open('#/koves');
    await press(p, D);
    await press(p, R);
    await p.evaluate(() => document.querySelector('.tf-m').click());
    await p.waitForSelector('.tf-d[open]');
    report('Versenyek', await walk(p, [D, U, R, R, D, L, D, D, R, D]));
  },
  async reszletlap() {
    const p = await open('#/ma');
    await press(p, D);
    const kinds = {};
    for (let i = 0; i < 14 && Object.keys(kinds).length < 6; i++) {
      await press(p, 'Enter');
      if (await p.evaluate(() => !!document.querySelector('.sheet[open] .sheet-in'))) {
        const k = await p.evaluate(() => {
          const q = (s) => document.querySelector(`.sheet[open] ${s}`);
          return [q('.sh-duel') ? 'páros' : 'egyéni', q('.sh-m') ? 'meccsekkel' : '', q('.fv-team') ? 'csapatokkal' : ''].join(' ').trim();
        });
        if (!kinds[k]) {
          kinds[k] = 1;
          report(`Részletlap (${k})`, await walk(p, [D, D, L, R, D, D, U, U, U]));
          const o = await p.evaluate(() => {
            const r = (s) => document.querySelector(`.sheet[open] ${s}`)?.getBoundingClientRect();
            const h = document.querySelector('.sheet[open] .sh-head');
            const last = [...h.children].filter((x) => !x.matches('.art-w,.vh,.vh-f')).pop().getBoundingClientRect();
            return { fej: h.scrollHeight - h.clientHeight, alja: last.bottom - r('.sh-btn').top, lista: r('.sh-body').height, szel: Math.max(...[...document.querySelectorAll('.sheet[open] .sh-body *')].map((x) => x.getBoundingClientRect().right)) };
          });
          ok(o.fej <= 1 && o.alja <= -8 && o.lista === 484 && o.szel <= 889, `Részletlap (${k}): az adatok elférnek, a lista az ablakkal egyforma magas`, JSON.stringify(o));
          const h = await p.$$eval('.sheet[open] .sh-body h3', (x) => x.map((e) => e.textContent));
          ok(h.at(-1) === 'Hol nézhető?', `Részletlap (${k}): a „Hol nézhető?” az utolsó`, h.join(', '));
          const off = await centered(p, '.sheet[open]', ['.sh-head', '.sh-mid b', '.sh-team']);
          ok(!off.length, `Részletlap (${k}): az idő középen`, off.join(' | '));
          await press(p, L);
          ok(await p.evaluate(() => document.activeElement.matches('.sh-btn')), `Részletlap (${k}): balra a csillag gomb`);
        }
        await press(p, 'Escape');
      }
      await press(p, i % 3 === 2 ? D : R);
    }
  },
  async vissza() {
    for (const tv of [true, false]) {
      const p = await open(tv ? '#/naptar' : null);
      const n = tv ? 'tévé' : 'telefon';
      const state = () => p.evaluate(() => ({ open: !!document.querySelector('.sheet[open]'), title: document.querySelector('.sheet[open] h2')?.textContent, top: Math.round(document.querySelector('.sheet[open] .sh-body')?.scrollTop ?? -1), at: document.activeElement.dataset?.ev, ring: document.activeElement.className }));
      // torna lapja, amelyiknek van meccslistája
      const n0 = await p.evaluate(async () => {
        for (const c of [...document.querySelectorAll('main .tc,main .a-comp,main [class*=a-row],main .a-card')]) {
          c.click();
          await new Promise((r) => setTimeout(r, 120));
          const m = document.querySelectorAll('.sheet[open] .sh-m').length;
          if (m > 1) return m;
          document.querySelector('.sheet[open]')?.close();
          await new Promise((r) => setTimeout(r, 60));
        }
        return 0;
      });
      if (!n0) { ok(false, `Vissza (${n}): van torna meccslistával`); continue; }
      const a = await state();
      await p.evaluate(() => { const m = [...document.querySelectorAll('.sheet[open] .sh-m')].at(-1); m.scrollIntoView({ block: 'nearest' }); m.focus({ preventScroll: true }); });
      const b = await state();
      await press(p, 'Enter');
      const c = await state();
      ok(c.open && c.title !== a.title && c.top === 0 && (!tv || /sh-|fv-/.test(c.ring)), `Vissza (${n}): a meccs lapja megnyílik, az elejéről`, JSON.stringify(c));
      await press(p, 'Escape');
      const d = await state();
      ok(d.open && d.title === a.title && d.at === b.at && d.top === b.top, `Vissza (${n}): a torna lapjára, ugyanarra a meccsre visz`, JSON.stringify([b, d]));
      await press(p, 'Escape');
      ok(!(await state()).open, `Vissza (${n}): másodszorra bezárul`);
    }
  },
  async csatorna() {
    // A „Hol nézhető?” sora: új APK + új Otthon mellett OK-ra megnyitja a csatornát, nélkülük ugyanaz a sor, mint eddig.
    for (const shell of [true, false]) {
      const p = await open('#/naptar', false, shell);
      const n = shell ? 'új APK' : 'régi APK';
      const seen = await p.evaluate(async () => {
        for (const day of [...document.querySelectorAll('.a-day')].slice(0, 4)) {
          day.click();
          await new Promise((r) => setTimeout(r, 250));
          for (const c of document.querySelectorAll('main .tc,main .a-comp,main [class*=a-row],main .a-card')) {
            c.click();
            await new Promise((r) => setTimeout(r, 120));
            if ([...document.querySelectorAll('.sheet[open] .sh-w-m')].some((x) => /M4 Sport|Eurosport|Sport[12]|Arena4|Match4|Duna/.test(x.textContent))) return true;
            document.querySelector('.sheet[open]')?.close();
            await new Promise((r) => setTimeout(r, 60));
          }
        }
        return false;
      });
      if (!seen) { ok(false, `Csatorna (${n}): van esemény bekötött csatornával`); continue; }
      const rows = await p.$$eval('.sheet[open] button.sh-w', (x) => x.length);
      if (!shell) { ok(rows === 0, `Csatorna (${n}): a sor nem választható ki`, String(rows)); continue; }
      for (let i = 0; i < 12 && !(await p.evaluate(() => document.activeElement.matches('button.sh-w'))); i++) await press(p, i ? D : R);
      ok(await p.evaluate(() => document.activeElement.matches('button.sh-w')), `Csatorna (${n}): a nyilakkal elérhető`);
      const miss = await ring(p);
      ok(!miss.length, `Csatorna (${n}): a keret négy oldala látszik`, JSON.stringify(miss));
      const box = await p.evaluate(() => {
        const e = document.activeElement, w = e.parentElement.getBoundingClientRect(), r = e.getBoundingClientRect();
        return { full: Math.round(w.width - r.width), over: Math.max(...[...e.querySelectorAll('*')].map((x) => x.getBoundingClientRect().right)) - r.right, label: e.querySelector('.sh-w-open')?.textContent.trim() };
      });
      ok(box.full <= 2 && box.over <= 0 && box.label === 'Csatorna megnyitása', `Csatorna (${n}): teljes szélességű sor, semmi nem lóg ki`, JSON.stringify(box));
      await press(p, 'Enter');
      const sent = await p.evaluate(() => window.__watched);
      ok(sent.length === 1 && /^[a-z0-9]+$/.test(sent[0]), `Csatorna (${n}): OK-ra egyszer kéri a csatornát (${sent})`, JSON.stringify(sent));
      ok(await p.evaluate(() => document.activeElement.matches('.sheet[open] button.sh-w')), `Csatorna (${n}): a lap nyitva, a kijelölés a soron marad`);
    }
  },
  async beallitasok() {
    report('Beállítások', await walk(await open('#/beallitasok'), [D, R, D, D, L, D, D, D]));
  },
};
try {
  const all = await Promise.allSettled(Object.values(jobs).map((j) => j()));
  all.forEach((r, i) => r.status === 'rejected' && ok(false, Object.keys(jobs)[i], String(r.reason).slice(0, 300)));
} finally {
  await browser.close();
}
console.log(bad ? `${bad} hiba` : 'minden rendben');
process.exit(bad ? 1 : 0);
