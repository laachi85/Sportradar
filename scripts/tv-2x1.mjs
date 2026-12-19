// 12-19 Laachi: minden TV-logóból 1:2 (magasság:szélesség) arányú változat a listasorhoz. A forrás a négyzetes jel és a széles logó közül a 2:1-hez közelebbi; átlátszó szél levágva, 192×96-os vászonra középre. Futtatás: vite preview :4173, előtte /tmp/chk/tvsrc.json (TV_SQ + TV_LOGO kivonat).
import { chromium } from 'playwright';
import { readFileSync, writeFileSync } from 'node:fs';
const src = JSON.parse(readFileSync('/tmp/chk/tvsrc.json', 'utf8'));
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' });
const p = await b.newPage();
await p.goto('http://localhost:4173/');
const res = {};
for (const [ch, themes] of Object.entries(src)) {
  for (const [ti, th] of [[0, 'light'], [1, 'dark']]) {
    const r = await p.evaluate(async (cands) => {
      const load = (u) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = u; });
      const out = [];
      for (const u of cands) {
        const im = await load(u);
        const W = im.naturalWidth || 512, H = im.naturalHeight || 512;
        const sc = Math.max(1, 600 / Math.max(W, H));
        const c = document.createElement('canvas'); c.width = Math.round(W * sc); c.height = Math.round(H * sc);
        const x = c.getContext('2d'); x.drawImage(im, 0, 0, c.width, c.height);
        const d = x.getImageData(0, 0, c.width, c.height).data;
        let x0 = c.width, y0 = c.height, x1 = 0, y1 = 0;
        for (let y = 0; y < c.height; y++) for (let k = 0; k < c.width; k++) if (d[(y * c.width + k) * 4 + 3] > 8) { if (k < x0) x0 = k; if (k > x1) x1 = k; if (y < y0) y0 = y; if (y > y1) y1 = y; }
        const bw = x1 - x0 + 1, bh = y1 - y0 + 1;
        out.push({ u, c, x0, y0, bw, bh, ratio: bw / bh });
      }
      // a 2:1-hez legközelebbi arányú forrás
      out.sort((a, b) => Math.abs(Math.log(a.ratio / 2)) - Math.abs(Math.log(b.ratio / 2)));
      const s = out[0];
      const C = document.createElement('canvas'); C.width = 192; C.height = 96;
      const pad = 4, aw = 192 - 2 * pad, ah = 96 - 2 * pad;
      const k = Math.min(aw / s.bw, ah / s.bh);
      const w = s.bw * k, h = s.bh * k;
      const X = C.getContext('2d'); X.imageSmoothingQuality = 'high';
      X.drawImage(s.c, s.x0, s.y0, s.bw, s.bh, (192 - w) / 2, (96 - h) / 2, w, h);
      return { from: s.u, ratio: +s.ratio.toFixed(2), all: out.map((o) => [o.u, +o.ratio.toFixed(2)]), png: C.toDataURL('image/png') };
    }, themes[ti]);
    const slug = ch.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    writeFileSync(`public/logos/tv-2x1/${slug}-${th}.png`, Buffer.from(r.png.split(',')[1], 'base64'));
    res[ch] = { slug, ...(res[ch] ?? {}), [th]: [r.from, r.ratio] };
  }
}
writeFileSync('/tmp/chk/tv2x1.json', JSON.stringify(res, null, 1));
console.log(Object.entries(res).map(([c, v]) => `${c}: ${v.dark[0].split('/').pop()} (${v.dark[1]})`).join('\n'));
await b.close();
