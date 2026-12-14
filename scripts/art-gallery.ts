// Saját ellenőrzéshez: minden sportág kártyaszíne és pályarajza egy lapon (nem az app része).
import { writeFileSync } from 'node:fs';
import { artSvg } from '../src/lib/art';
import { FILL } from '../src/lib/ui';
import { SPORTS } from '../shared/catalog';
const op = process.argv[3] ?? '.16';
const cards = SPORTS.map((s) => `<div class="c" style="background:${FILL[s.id]}">${artSvg(s.id)}<b>${s.name}</b><i>${s.id} ${FILL[s.id]}</i></div>`).join('');
writeFileSync(process.argv[2] ?? '/tmp/art/g.html', `<!doctype html><meta charset=utf-8><style>body{margin:8px;font:14px system-ui;display:grid;grid-template-columns:repeat(4,240px);gap:8px;background:#111}.c{position:relative;height:120px;border-radius:14px;overflow:hidden;color:#fff;padding:10px}.art{position:absolute;inset:0;width:100%;height:100%;color:#fff;opacity:${op}}b,i{position:relative;display:block}i{font-size:11px;opacity:.8}</style>${cards}`);
