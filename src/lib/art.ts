import type { SportId } from '../../shared/types';

/** Sportági háttérgrafika: a sportág pályájának vonalrajza. Díszítés, a felolvasó nem látja. */
const L = 'stroke="currentColor" fill="none" stroke-width="1.4"';
const rep = (n: number, f: (i: number) => string) => Array.from({ length: n }, (_, i) => f(i)).join('');
/** Szabályos sokszög csúcsai (pl. öttusa ötszöge, taekwondo nyolcszöge). */
const poly = (cx: number, cy: number, r: number, n: number, rot = -90) =>
  Array.from({ length: n }, (_, i) => {
    const a = ((rot + (i * 360) / n) * Math.PI) / 180;
    return `${(cx + r * Math.cos(a)).toFixed(1)},${(cy + r * Math.sin(a)).toFixed(1)}`;
  }).join(' ');
/** Céltábla-gyűrűk egy pont körül. */
const rings = (cx: number, cy: number, n: number, r0: number, dr: number) => rep(n, (i) => `<circle cx="${cx}" cy="${cy}" r="${r0 + i * dr}" ${L}/>`);

const ART: Partial<Record<SportId, string>> = {
  tennis: `<rect x="20" y="15" width="160" height="90" ${L}/><path d="M100 15v90M20 32h160M20 88h160M55 32v56M145 32v56M55 60h90" ${L}/>`,
  swimming: rep(6, (i) => `<path d="M0 ${12 + i * 20}h200" ${L} stroke-dasharray="${i % 2 ? '2 6' : '14 6'}"/>`),
  waterpolo: `<rect x="10" y="10" width="180" height="100" ${L}/><path d="M100 10v100M40 10v100M160 10v100" ${L} stroke-dasharray="4 5"/><circle cx="100" cy="60" r="10" ${L}/>`,
  // 12-14 Laachi „Oké”: a régi ferde-vonalas minta helyett felülnézeti lejtő, óriás-műlesikló kapukkal és kanyargó sínyommal.
  winter: (() => {
    const y = (x: number) => 30 + 0.3 * x;
    const g = [26, 70, 114, 158].map((x, i) => [x, y(x) + (i % 2 ? 14 : -14)] as const);
    const pts = [[0, y(0)] as const, ...g, [200, y(200) + 14] as const];
    // Catmull–Rom görbe a kapukon át: egyenletes kanyarok, nincs túllendülés.
    const track = (dy: number) => `M${pts[0]![0]} ${pts[0]![1] + dy}` + pts.slice(1).map((p, i) => {
      const a = pts[Math.max(0, i - 1)]!, b = pts[i]!, c = pts[Math.min(pts.length - 1, i + 2)]!;
      return ` C${(b[0] + (p[0] - a[0]) / 6).toFixed(1)} ${(b[1] + (p[1] - a[1]) / 6 + dy).toFixed(1)} ${(p[0] - (c[0] - b[0]) / 6).toFixed(1)} ${(p[1] - (c[1] - b[1]) / 6 + dy).toFixed(1)} ${p[0]} ${(p[1] + dy).toFixed(1)}`;
    }).join('');
    return `<path d="M0 ${y(0) - 26}L200 ${y(200) - 26}M0 ${y(0) + 26}L200 ${y(200) + 26}" ${L}/>` +
      `<path d="${track(-2)}" ${L}/><path d="${track(2)}" ${L}/>` +
      g.map(([x, yy]) => `<path d="M${x - 8} ${yy + 4}v-17M${x + 8} ${yy + 4}v-17" ${L} stroke-width="2"/><rect x="${x - 8}" y="${yy - 13}" width="16" height="9" ${L}/>`).join('');
  })(),
  biathlon: rep(4, (i) => `<circle cx="150" cy="60" r="${10 + i * 12}" ${L}/>`) + rep(5, (i) => `<circle cx="${20 + i * 18}" cy="100" r="5" ${L}/>`),
  figureskating: `<rect x="15" y="15" width="170" height="90" rx="40" ${L}/><path d="M100 15v90" ${L}/><circle cx="100" cy="60" r="16" ${L}/><path d="M30 85c40-60 90 20 140-40" ${L} stroke-width="2.4"/>`,
  speedskating: `<rect x="10" y="20" width="180" height="80" rx="40" ${L}/><rect x="30" y="35" width="140" height="50" rx="25" ${L}/><path d="M60 20v15M140 85v15" ${L}/>`,
  athletics: rep(5, (i) => `<rect x="${10 + i * 8}" y="${10 + i * 8}" width="${180 - i * 16}" height="${100 - i * 16}" rx="${50 - i * 8}" ${L}/>`),
  motorsport: rep(10, (i) => `<rect x="${i * 20}" y="${i % 2 ? 0 : 10}" width="10" height="10" fill="currentColor"/><rect x="${i * 20 + 10}" y="${i % 2 ? 10 : 0}" width="10" height="10" fill="currentColor"/>`) + `<path d="M0 70c60-40 120 40 200-10" ${L} stroke-width="3"/>`,
  soccer: `<rect x="10" y="10" width="180" height="100" ${L}/><path d="M100 10v100" ${L}/><circle cx="100" cy="60" r="18" ${L}/><rect x="10" y="35" width="26" height="50" ${L}/><rect x="164" y="35" width="26" height="50" ${L}/>`,
  handball: `<rect x="10" y="10" width="180" height="100" ${L}/><path d="M100 10v100M10 25a35 35 0 0 1 0 70M190 25a35 35 0 0 0 0 70" ${L}/><path d="M10 15a45 45 0 0 1 0 90M190 15a45 45 0 0 0 0 90" ${L} stroke-dasharray="4 5"/>`,
  basketball: `<rect x="10" y="10" width="180" height="100" ${L}/><path d="M100 10v100M10 20a42 42 0 0 1 0 80M190 20a42 42 0 0 0 0 80" ${L}/><circle cx="100" cy="60" r="14" ${L}/><rect x="10" y="45" width="34" height="30" ${L}/><rect x="156" y="45" width="34" height="30" ${L}/>`,
  volleyball: `<rect x="20" y="15" width="160" height="90" ${L}/><path d="M100 15v90" ${L} stroke-width="3"/><path d="M70 15v90M130 15v90" ${L}/>`,
  hockey: `<rect x="10" y="10" width="180" height="100" rx="30" ${L}/><path d="M100 10v100M70 10v100M130 10v100" ${L}/><circle cx="100" cy="60" r="14" ${L}/><circle cx="40" cy="35" r="10" ${L}/><circle cx="40" cy="85" r="10" ${L}/><circle cx="160" cy="35" r="10" ${L}/><circle cx="160" cy="85" r="10" ${L}/>`,
  americanfootball: `<rect x="10" y="15" width="180" height="90" ${L}/>` + rep(9, (i) => `<path d="M${28 + i * 18} 15v90" ${L}/>`),
  rugby: `<rect x="10" y="15" width="180" height="90" ${L}/><path d="M28 15v90M172 15v90M100 15v90M64 15v90M136 15v90" ${L} stroke-dasharray="4 5"/>`,
  baseball: `<path d="M100 110 30 40a99 99 0 0 1 140 0Z" ${L}/><path d="M100 95l-25-25 25-25 25 25Z" ${L}/>`,
  golf: rep(5, (i) => `<ellipse cx="130" cy="60" rx="${14 + i * 16}" ry="${9 + i * 10}" ${L}/>`) + `<path d="M130 60V22l16 7-16 7" ${L}/>`,
  cycling: rep(5, (i) => `<path d="M-10 ${100 - i * 10}C60 ${40 - i * 10} 140 ${40 - i * 10} 210 ${100 - i * 10}" ${L}/>`),
  combat: `<path d="M70 10h60l40 25v50l-40 25H70L30 85V35Z" ${L}/><path d="M80 25h40l28 17v36l-28 17H80L52 78V42Z" ${L} stroke-dasharray="4 5"/>`,
  darts: rep(5, (i) => `<circle cx="150" cy="60" r="${8 + i * 12}" ${L}/>`) + rep(10, (i) => `<path d="M150 60L${150 + 60 * Math.cos((i * Math.PI) / 5)} ${60 + 60 * Math.sin((i * Math.PI) / 5)}" ${L}/>`),
  snooker: `<rect x="15" y="15" width="170" height="90" rx="6" ${L}/><path d="M55 15v90" ${L}/><path d="M55 45a15 15 0 0 0 0 30" ${L}/>` + rep(5, (i) => rep(i + 1, (j) => `<circle cx="${130 + i * 8}" cy="${60 - i * 4.5 + j * 9}" r="4" ${L}/>`)),
  // 12-14 Laachi: minden sportágnak saját rajz — a pálya, az eszköz vagy a versenytér felülnézetben, ugyanazzal a vonallal.
  pentathlon: rep(4, (i) => `<polygon points="${poly(148, 62, 12 + i * 14, 5)}" ${L}/>`) + rep(3, (i) => `<path d="M0 ${30 + i * 30}h70" ${L} stroke-dasharray="${i % 2 ? '2 6' : '14 6'}"/>`),
  fencing: rep(3, (i) => `<rect x="5" y="${6 + i * 38}" width="190" height="28" ${L}/><path d="M100 ${6 + i * 38}v28M80 ${6 + i * 38}v28M120 ${6 + i * 38}v28" ${L}/><path d="M28 ${6 + i * 38}v28M172 ${6 + i * 38}v28" ${L} stroke-dasharray="3 4"/>`),
  gymnastics: `<rect x="44" y="4" width="112" height="112" ${L}/><rect x="52" y="12" width="96" height="96" ${L} stroke-dasharray="4 5"/><path d="M60 100 140 20M60 20l80 80" ${L} stroke-width="2.4" stroke-dasharray="10 6"/>`,
  climbing: rep(5, (i) => `<path d="M${10 + i * 45} 0l${i % 2 ? 8 : -8} 120" ${L}/>`) + `<path d="M0 40h200M0 82h200" ${L}/>` +
    ([[30, 100], [52, 72], [40, 50], [70, 30], [96, 58], [120, 90], [128, 40], [150, 66], [170, 24], [178, 96], [24, 18], [104, 12]] as [number, number][]).map(([x, y], i) => `<path d="M${x} ${y}l${5 + (i % 3)} -4 4 6 -3 5 -7 -1Z" ${L}/>`).join('') +
    `<path d="M30 100 52 72 40 50 70 30 96 58" ${L} stroke-dasharray="2 4"/>`,
  surfing: `<path d="M0 92c60 0 100-18 128-48 18-20 52-22 60 4 4 14-8 24-18 16" ${L} stroke-width="2.4"/>` + rep(4, (i) => `<path d="M${-10 + (i % 2) * 20} ${102 + i * 6}q15-6 30 0t30 0 30 0 30 0 30 0 30 0 30 0" ${L}/>`) + rep(3, (i) => `<path d="M${10 + i * 30} ${20 + i * 12}q12-5 24 0t24 0" ${L}/>`),
  canoe: rep(5, (i) => rep(11, (j) => `<circle cx="${8 + j * 18}" cy="${12 + i * 24}" r="2.4" ${L}/>`)) + `<path d="M172 0v120" ${L} stroke-width="3"/>`,
  tabletennis: `<rect x="25" y="20" width="150" height="80" rx="2" ${L}/><path d="M25 60h150" ${L}/><path d="M100 12v96" ${L} stroke-width="3"/><circle cx="140" cy="38" r="4" ${L}/>`,
  rowing: rep(5, (i) => `<path d="M0 ${12 + i * 24}h200" ${L} stroke-dasharray="${i === 0 || i === 4 ? '0' : '2 5'}"/>`) +
    `<path d="M40 60q60-5 120 0-60 5-120 0Z" ${L}/>` + rep(4, (i) => `<path d="M${72 + i * 18} 60l-8-20M${72 + i * 18} 60l-8 20" ${L}/><path d="M${62 + i * 18} 36l2-6 4 2-2 6ZM${62 + i * 18} 84l2 6 4-2-2-6Z" ${L}/>`),
  archery: rings(150, 60, 5, 8, 10) + rep(3, (i) => `<path d="M${20 + i * 6} ${24 + i * 36}L${146 - i * 4} ${54 + i * 6}" ${L}/><path d="M${20 + i * 6} ${24 + i * 36}l-6-4M${20 + i * 6} ${24 + i * 36}l-6 4M${28 + i * 6} ${26 + i * 36}l-6-4M${28 + i * 6} ${26 + i * 36}l-6 4" ${L}/>`),
  shooting: rep(4, (i) => `<rect x="${10 + i * 48}" y="14" width="40" height="52" ${L}/>` + rings(30 + i * 48, 40, 3, 5, 6) + `<circle cx="${30 + i * 48}" cy="40" r="2" fill="currentColor"/>`) + `<path d="M0 100h200" ${L} stroke-width="2.4"/>` + rep(5, (i) => `<path d="M${6 + i * 48} 100v16" ${L}/>`),
  weightlifting: `<rect x="34" y="6" width="132" height="108" ${L}/><path d="M66 6v108M134 6v108" ${L}/><path d="M42 60h116" ${L} stroke-width="3"/><rect x="50" y="36" width="7" height="48" rx="2" ${L}/><rect x="59" y="42" width="5" height="36" rx="1.5" ${L}/><rect x="143" y="36" width="7" height="48" rx="2" ${L}/><rect x="136" y="42" width="5" height="36" rx="1.5" ${L}/>`,
  triathlon: rep(4, (i) => `<path d="M0 ${24 + i * 16}q8-6 16 0t16 0 16 0 16 0" ${L}/>`) + `<path d="M64 120C80 70 110 40 150 0M86 120C102 76 128 50 170 0" ${L}/><path d="M75 120C91 73 119 45 160 0" ${L} stroke-dasharray="6 6"/>` + rep(3, (i) => `<path d="M${200 - 30 - i * 10} 120a${30 + i * 10} ${30 + i * 10} 0 0 1 ${30 + i * 10}-${30 + i * 10}" ${L}/>`),
  equestrian: `<rect x="8" y="8" width="184" height="104" rx="4" ${L}/><path d="M40 92C40 40 80 30 100 50s70 50 74-10S120 16 60 22" ${L} stroke-dasharray="3 5"/>` +
    ([[60, 22, 0], [100, 50, 45], [174, 40, 90], [40, 70, 90], [130, 88, 0]] as [number, number, number][]).map(([x, y, r]) => `<g transform="rotate(${r} ${x} ${y})"><path d="M${x - 14} ${y - 4}h28M${x - 14} ${y + 4}h28" ${L}/><path d="M${x - 14} ${y - 7}v14M${x + 14} ${y - 7}v14" ${L} stroke-width="2.4"/></g>`).join(''),
  sailing: `<path d="M40 98 100 20l60 78Z" ${L} stroke-dasharray="3 5"/>` + ([[40, 98], [100, 20], [160, 98]] as [number, number][]).map(([x, y]) => `<circle cx="${x}" cy="${y}" r="5" ${L}/>`).join('') +
    `<path d="M124 32v38h20Z" ${L}/><path d="M121 34v36h-14Z" ${L}/><path d="M104 74h44l-6 7h-32Z" ${L}/>` + rep(3, (i) => `<path d="M${10 + i * 60} ${110 - (i % 2) * 6}q10-5 20 0t20 0" ${L}/>`),
  badminton: `<rect x="15" y="15" width="170" height="90" ${L}/><path d="M15 22h170M15 98h170M76 15v90M124 15v90M25 15v90M175 15v90M15 60h61M124 60h61" ${L}/><path d="M100 9v102" ${L} stroke-width="3"/>`,
  squash: `<rect x="20" y="10" width="160" height="100" ${L}/><path d="M20 10v100" ${L} stroke-width="4"/><path d="M110 10v100M110 60h70" ${L}/><rect x="110" y="10" width="26" height="25" ${L}/><rect x="110" y="85" width="26" height="25" ${L}/>`,
  taekwondo: `<rect x="44" y="4" width="112" height="112" ${L}/><polygon points="${poly(100, 60, 48, 8, 22.5)}" ${L}/><polygon points="${poly(100, 60, 40, 8, 22.5)}" ${L} stroke-dasharray="4 5"/><path d="M86 54v12M114 54v12" ${L} stroke-width="2.4"/>`,
  padel: `<rect x="15" y="15" width="170" height="90" ${L}/><path d="M41 15v90M159 15v90M41 60h118" ${L}/><path d="M100 9v102" ${L} stroke-width="3"/><path d="M15 15v90M185 15v90M15 11h40M145 11h40M15 109h40M145 109h40" ${L} stroke-width="3"/>`,
  cricket: `<ellipse cx="100" cy="60" rx="94" ry="56" ${L}/><ellipse cx="100" cy="60" rx="56" ry="36" ${L} stroke-dasharray="4 5"/><rect x="94" y="38" width="12" height="44" ${L}/><path d="M88 44h24M88 76h24" ${L}/>`,
  fieldhockey: `<rect x="10" y="10" width="180" height="100" ${L}/><path d="M100 10v100" ${L}/><path d="M55 10v100M145 10v100" ${L} stroke-dasharray="4 5"/><path d="M10 28a26 26 0 0 1 26 26v12a26 26 0 0 1-26 26M190 28a26 26 0 0 0-26 26v12a26 26 0 0 0 26 26" ${L}/><path d="M10 20a34 34 0 0 1 34 34v12a34 34 0 0 1-34 34M190 20a34 34 0 0 0-34 34v12a34 34 0 0 0 34 34" ${L} stroke-dasharray="3 5"/>`,
  horseracing: `<rect x="6" y="6" width="188" height="108" rx="54" ${L}/><rect x="24" y="24" width="152" height="72" rx="36" ${L}/><rect x="32" y="32" width="136" height="56" rx="28" ${L} stroke-dasharray="3 5"/>` + rep(5, (i) => `<path d="M${60 + i * 20} 6v18" ${L}/>`) + `<path d="M150 96v18" ${L} stroke-width="3.5"/>`,
  othersport: `<circle cx="140" cy="66" r="44" ${L}/><circle cx="140" cy="66" r="36" ${L}/>` + rep(12, (i) => { const a = (i * Math.PI) / 6; return `<path d="M${(140 + 36 * Math.cos(a)).toFixed(1)} ${(66 + 36 * Math.sin(a)).toFixed(1)}L${(140 + 30 * Math.cos(a)).toFixed(1)} ${(66 + 30 * Math.sin(a)).toFixed(1)}" ${L}/>`; }) + `<path d="M140 66V40M140 66l14 10" ${L} stroke-width="2.4"/><path d="M134 22h12M140 22v-4M128 14h24" ${L}/><path d="M172 30l8-8" ${L}/>`,
  multisport: `<path d="M20 116V70h44v46M64 116V48h52v68M116 116V82h44v34M0 116h200" ${L}/><path d="M86 68l4-4v18" ${L} stroke-width="2.4"/><circle cx="90" cy="26" r="12" ${L}/><circle cx="90" cy="26" r="7" ${L} stroke-dasharray="2 3"/><path d="M82 4l8 13 8-13" ${L}/>`,
};

export function artSvg(sport: SportId): string {
  return `<svg class="art" viewBox="0 0 200 120" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${ART[sport] ?? ''}</svg>`;
}
