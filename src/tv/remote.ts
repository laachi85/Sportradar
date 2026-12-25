import { bridge } from './mode';
import { pick, type Box, type Dir } from './spatial';

const KEYS: Record<string, Dir> = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right' };
const FOCUSABLE = 'a[href],button:not(:disabled),input:not(:disabled)';

const visible = (el: HTMLElement) => el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden';
const list = (root: ParentNode) => [...root.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(visible);
const dialog = () => [...document.querySelectorAll<HTMLDialogElement>('dialog[open]')].pop() ?? null;
const main = () => document.querySelector<HTMLElement>('main.app');
const tab = () => document.querySelector<HTMLElement>('.nav a[aria-current="page"]');

const smooth = (): ScrollBehavior => (matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth');

function focus(el: HTMLElement) {
  el.focus({ preventScroll: true });
  // A kijelölt elem mindig látszik; a fejléc és a szegély helyét a scroll-padding tartja (tv.css).
  el.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: smooth() });
}

/** A tartalom első eleme; ha van kiválasztott (nap, sorrend), akkor az. */
function enter() {
  const m = main();
  if (!m) return;
  const all = list(m);
  const el = all.find((x) => x.matches('.a-day[aria-pressed="true"]')) ?? all[0];
  if (el) focus(el);
}

/** Ha a nyíl irányában nincs elem, a lap szövege görög: a részletlapon a nem kijelölhető adatok is elérhetők. */
function scroll(dir: Dir): boolean {
  if (dir === 'left' || dir === 'right') return false;
  const d = dialog();
  const box = d ? d.querySelector<HTMLElement>('.sh-body,.is-body') : document.scrollingElement;
  if (!box) return false;
  const room = dir === 'down' ? box.scrollHeight - box.clientHeight - box.scrollTop : box.scrollTop;
  if (room < 2) return false;
  box.scrollBy({ top: (dir === 'down' ? 1 : -1) * Math.min(room, 160), behavior: smooth() });
  return true;
}

let last: Box | null = null;

export function move(dir: Dir): void {
  const d = dialog();
  const cur = document.activeElement as HTMLElement | null;
  const nav = document.querySelector<HTMLElement>('.nav');
  if (!d && cur && nav?.contains(cur)) {
    if (dir === 'down') return enter();
    if (dir === 'up') return;
    const tabs = list(nav);
    const to = tabs[tabs.indexOf(cur) + (dir === 'right' ? 1 : -1)];
    if (to) focus(to);
    return;
  }
  const root = d ?? main();
  if (!root) return;
  const all = list(root);
  // Ha a kijelölt elem közben eltűnt (véget ért meccs, bezárt lista), a helyéhez legközelebbi jön.
  if (!cur || cur === d || !root.contains(cur) || !visible(cur)) {
    if (!all.length) return void scroll(dir);
    const l = last;
    const near = l && !d ? all.reduce((a, b) => (dist(b, l) < dist(a, l) ? b : a)) : all[0]!;
    return focus(near);
  }
  const from = cur.getBoundingClientRect();
  const rest = all.filter((x) => x !== cur && !x.closest('[data-tv-side]'));
  const to = rest[pick(from, rest.map((x) => x.getBoundingClientRect()), dir)];
  // A lap törzséből a láblécbe csak a törzs végén lépünk, különben a közte lévő szöveg kimaradna.
  const body = d && cur.closest('.sh-body');
  if (to && body && !body.contains(to) && scroll(dir)) return;
  if (to) focus(to);
  else if (dir === 'right') {
    const side = all.find((x) => x.closest('[data-tv-side]'));
    if (side) focus(side);
  } else if (dir === 'left' && cur.closest('[data-tv-side]')) {
    const l = last;
    const near = l && rest.length ? rest.reduce((a, b) => (dist(b, l) < dist(a, l) ? b : a)) : null;
    if (near) focus(near);
    return;
  } else if (!scroll(dir) && dir === 'up' && !d) tab()?.focus({ preventScroll: true });
  if (!cur.closest('[data-tv-side]') && to) last = to.getBoundingClientRect();
}

function dist(el: HTMLElement, l: Box) {
  const r = el.getBoundingClientRect();
  return Math.abs(r.top - l.top) * 2 + Math.abs(r.left - l.left);
}

/** Vissza gomb. Sorrend: nyitott lap bezárása, a fülekre lépés, a Ma fül, végül kilépés (false: a héj zárja az appot). */
export function back(): boolean {
  const d = dialog();
  if (d) {
    d.close();
    return true;
  }
  const t = tab();
  const cur = document.activeElement;
  if (t && !document.querySelector('.nav')?.contains(cur)) {
    window.scrollTo({ top: 0, behavior: smooth() });
    t.focus({ preventScroll: true });
    return true;
  }
  if (t && !t.getAttribute('href')?.endsWith('/ma')) {
    document.querySelector<HTMLElement>('.nav a[href="#/ma"]')?.focus({ preventScroll: true });
    return true;
  }
  return false;
}

/** Lap nyitásakor a böngésző a görgethető törzset jelölné ki; helyette az első látható elem, ha nincs, a lábléc gombja. */
function onFocusIn(e: FocusEvent) {
  const el = e.target as HTMLElement;
  const d = el.closest('dialog');
  if (!d || el.matches(FOCUSABLE)) return;
  const all = list(d);
  const floor = d.querySelector('.sh-foot')?.getBoundingClientRect().top ?? innerHeight;
  const to = all.find((x) => x.closest('.sh-body') && x.getBoundingClientRect().bottom <= floor) ?? all.find((x) => x.closest('.sh-foot')) ?? all[0];
  to?.focus({ preventScroll: true });
}

export function startRemote(): () => void {
  const onKey = (e: KeyboardEvent) => {
    const el = e.target as HTMLElement;
    const input = el instanceof HTMLInputElement ? el : null;
    const dir = KEYS[e.key];
    if (dir) {
      // Szövegmezőben oldalra a kurzor mozog, amíg van hová.
      if (input && (dir === 'left' ? (input.selectionStart ?? 0) > 0 : dir === 'right' && (input.selectionEnd ?? 0) < input.value.length)) return;
      e.preventDefault();
      move(dir);
    } else if (e.key === 'Enter') {
      // Nyomva tartott OK ne nyomja meg többször ugyanazt.
      if (e.repeat) e.preventDefault();
      else if (input) bridge()?.keyboard();
    } else if (e.key === 'Escape' || e.key === 'BrowserBack') {
      e.preventDefault();
      back();
    }
  };
  window.addEventListener('keydown', onKey);
  document.addEventListener('focusin', onFocusIn);
  (window as unknown as { __tvBack?: () => boolean }).__tvBack = back;
  return () => {
    window.removeEventListener('keydown', onKey);
    document.removeEventListener('focusin', onFocusIn);
  };
}
