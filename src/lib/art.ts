import type { SportId } from '../../shared/types';

/** Sportági háttérgrafika: a sportág pályájának vonalrajza. Díszítés, a felolvasó nem látja. */
const L = 'stroke="currentColor" fill="none" stroke-width="1.4"';
const rep = (n: number, f: (i: number) => string) => Array.from({ length: n }, (_, i) => f(i)).join('');

const ART: Partial<Record<SportId, string>> = {
  tennis: `<rect x="20" y="15" width="160" height="90" ${L}/><path d="M100 15v90M20 32h160M20 88h160M55 32v56M145 32v56M55 60h90" ${L}/>`,
  swimming: rep(6, (i) => `<path d="M0 ${12 + i * 20}h200" ${L} stroke-dasharray="${i % 2 ? '2 6' : '14 6'}"/>`),
  waterpolo: `<rect x="10" y="10" width="180" height="100" ${L}/><path d="M100 10v100M40 10v100M160 10v100" ${L} stroke-dasharray="4 5"/><circle cx="100" cy="60" r="10" ${L}/>`,
  winter: rep(7, (i) => `<path d="M${-40 + i * 40} 0l120 120" ${L}/>`) + `<path d="M60 30l8 -12M120 70l8 -12M90 95l8-12" ${L} stroke-width="3"/>`,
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
};

export function artSvg(sport: SportId): string {
  return `<svg class="art" viewBox="0 0 200 120" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${ART[sport] ?? ''}</svg>`;
}
