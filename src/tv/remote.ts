import { bridge } from './mode';
import { pick, type Box, type Dir } from './spatial';

const KEYS: Record<string, Dir> = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right' };
const FOCUSABLE = 'a[href],button:not(:disabled),input:not(:disabled)';

const visible = (el: HTMLElement) => el.getClientRects().length > 0;
const list = (root: ParentNode) => [...root.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(visible);
const dialog = () => [...document.querySelectorAll<HTMLDialogElement>('dialog[open]')].pop() ?? null;
const main = () => document.querySelector<HTMLElement>('main.app');
const tab = () => document.querySelector<HTMLElement>('.nav a[aria-current="page"]');

function focus(el: HTMLElement) {
  // A kijelölt elem mindig látszik; a fejléc és a szegély helyét a scroll-padding tartja (tv.css).
  // Szándékosan animáció nélkül: gyenge tévén a finom görgetés minden lépést késleltetne.
  // A kijelölés előtt görgetünk: a kijelölt kártya nagyobb, és a nagyobb mérethez igazítva a sor elcsúszna.
  el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  el.focus({ preventScroll: true });
  if (el.matches('.a-day:not(.on)')) settle(el, () => el.click());
}

/** A tartalom első eleme; ha van kiválasztott (nap, sorrend), akkor az. */
function enter() {
  const m = main();
  if (!m) return;
  const all = list(m);
  const el = all.find((x) => x.matches('.a-day[aria-pressed="true"],.tf-g[aria-current]')) ?? all[0];
  if (el) focus(el);
}

/**
 * Ami csak nézetet vált (fül, nap), az rálépve vált, de csak ha ott is marad: az átlépettek nem rajzolódnak ki.
 * Ami megnyit vagy beállítást módosít, ahhoz OK kell.
 */
const SETTLE_MS = 180;
let tabTimer = 0;
function settle(el: HTMLElement, go: () => void) {
  window.clearTimeout(tabTimer);
  tabTimer = window.setTimeout(() => document.activeElement === el && go(), SETTLE_MS);
}
const openTab = (a: HTMLElement) => {
  window.clearTimeout(tabTimer);
  // az előzményekbe nem kerül be
  if (a.getAttribute('aria-current') !== 'page') window.location.replace(a.getAttribute('href')!);
};
function focusTab(a: HTMLElement) {
  a.focus({ preventScroll: true });
  settle(a, () => openTab(a));
}
/** A fülről lefelé: ha a fül tartalma még nem jött meg, megvárja. */
function enterTab(a: HTMLElement, tries = 60) {
  if (a.getAttribute('aria-current') === 'page') return enter();
  openTab(a);
  if (tries) requestAnimationFrame(() => document.activeElement === a && byUs(() => enterTab(a, tries - 1)));
}

/** Ha a nyíl irányában nincs elem, a lap szövege görög: a részletlapon a nem kijelölhető adatok is elérhetők. */
function scroll(dir: Dir): boolean {
  if (dir === 'left' || dir === 'right') return false;
  const d = dialog();
  const box = d ? d.querySelector<HTMLElement>('.sh-body,.is-body') : document.scrollingElement;
  if (!box) return false;
  const room = dir === 'down' ? box.scrollHeight - box.clientHeight - box.scrollTop : box.scrollTop;
  if (room < 2) return false;
  box.scrollBy({ top: (dir === 'down' ? 1 : -1) * Math.min(room, 160) });
  return true;
}

let last: Box | null = null;

/** Egy vízszintes sor vagy egy kártyarács: ezek között fel és le lépünk. */
const BLOCK = '[data-tv-row],.tg';

/** A szomszéd sor (vagy a rács közelebbi sora) eleme, amelyik a kiinduló alatt vagy fölött van; napválasztónál a kiválasztott nap. */
function enterBlock(b: HTMLElement, from: Box, dir: Dir): HTMLElement | undefined {
  const day = b.querySelector<HTMLElement>('.a-day.on');
  if (day) return day;
  const els = list(b).map((el) => ({ el, r: el.getBoundingClientRect() }));
  const top = dir === 'down' ? Math.min(...els.map((x) => x.r.top)) : Math.max(...els.map((x) => x.r.top));
  const mid = (from.left + from.right) / 2;
  const off = (r: DOMRect) => Math.abs((r.left + r.right) / 2 - mid) + (r.left < 0 || r.right > innerWidth ? 1e4 : 0);
  return els.filter((x) => Math.abs(x.r.top - top) < 8).reduce<{ el: HTMLElement; r: DOMRect } | null>((a, x) => (!a || off(x.r) < off(a.r) ? x : a), null)?.el;
}

export function move(dir: Dir): void {
  const d = dialog();
  const cur = document.activeElement as HTMLElement | null;
  const nav = document.querySelector<HTMLElement>('.nav');
  if (!d && cur && nav?.contains(cur)) {
    if (dir === 'down') return enterTab(cur);
    if (dir === 'up') return;
    const tabs = list(nav);
    const to = tabs[tabs.indexOf(cur) + (dir === 'right' ? 1 : -1)];
    if (to) focusTab(to);
    return;
  }
  const root = d ?? main();
  if (!root) return;
  // Napról lefelé: ha a nap tartalma még nem jött meg, előbb azt nyitja meg.
  if (dir === 'down' && cur?.matches('.a-day:not(.on)')) {
    window.clearTimeout(tabTimer);
    cur.click();
    requestAnimationFrame(() => document.activeElement === cur && cur.matches('.on') && byUs(() => move('down')));
    return;
  }
  const inBlock = !d && !!cur?.closest(BLOCK) && root.contains(cur);
  const all = inBlock ? [] : list(root);
  // Ha a kijelölt elem közben eltűnt (véget ért meccs, bezárt lista), a helyéhez legközelebbi jön.
  if (!cur || cur === d || !root.contains(cur) || !visible(cur)) {
    if (!all.length) return void scroll(dir);
    const l = last;
    const near = l && !d ? all.reduce((a, b) => (dist(b, l) < dist(a, l) ? b : a)) : all[0]!;
    return focus(near);
  }
  const from = cur.getBoundingClientRect();
  // Kétoszlopos képernyő (sportválasztó): a bal lista és a jobb rács külön, fel és le nem ugrik át egyikből a másikba.
  const pane = cur.closest<HTMLElement>('[data-tv-pane]');
  if (pane) {
    const mine = list(pane).filter((x) => x !== cur);
    const next = mine[pick(from, mine.map((x) => x.getBoundingClientRect()), dir)];
    // A részletlapon a messzebb lévő következő elemig görög, különben a közte lévő szöveg (közvetítések) kimaradna.
    if (next && pane.matches('.sh-body') && (dir === 'up' || dir === 'down')) {
      const n = next.getBoundingClientRect();
      const b = pane.getBoundingClientRect();
      if ((dir === 'down' ? n.top - b.bottom : b.top - n.bottom) > 0 && scroll(dir)) return;
    }
    if (next) return focus(next);
    const side = pane.dataset.tvPane;
    if (side === 'list' && dir === 'right') {
      const grid = root.querySelector<HTMLElement>('[data-tv-pane="grid"]');
      const first = grid && (grid.querySelector('input') ?? list(grid.querySelector('.tf-grid') ?? grid)[0] ?? list(grid)[0]);
      if (first) focus(first);
    } else if (side === 'grid' && dir === 'left') {
      const l = root.querySelector<HTMLElement>('[data-tv-pane="list"]');
      (l?.querySelector<HTMLElement>('[aria-current]') ?? (l && list(l)[0]))?.focus({ preventScroll: true });
    } else if (dir === 'down') scroll(dir);
    else if (dir === 'up' && !scroll(dir)) (root.querySelector<HTMLElement>('[data-tv-top]:not(:disabled)') ?? (d ? null : tab()))?.focus({ preventScroll: true });
    return;
  }
  if (cur.matches('[data-tv-top]')) {
    if (dir === 'down') root.querySelector<HTMLElement>('[data-tv-pane="list"] [aria-current]')?.focus({ preventScroll: true });
    return;
  }
  // Sorokból és rácsokból álló lap (Ma, Naptár): csak az érintett sort mérjük, a többi száz kártyát nem.
  const block = d ? null : cur.closest<HTMLElement>(BLOCK);
  if (block) {
    const mine = [...block.querySelectorAll<HTMLElement>(FOCUSABLE)];
    let to: HTMLElement | undefined;
    if (block.matches('[data-tv-row]')) {
      if (dir === 'left' || dir === 'right') to = mine[mine.indexOf(cur) + (dir === 'right' ? 1 : -1)];
    } else {
      const others = mine.filter((x) => x !== cur);
      to = others[pick(from, others.map((x) => x.getBoundingClientRect()), dir)];
    }
    if (!to && (dir === 'up' || dir === 'down')) {
      const blocks = [...root.querySelectorAll<HTMLElement>(BLOCK)];
      const i = blocks.indexOf(block) + (dir === 'down' ? 1 : -1);
      if (blocks[i]) to = enterBlock(blocks[i], from, dir);
      else if (dir === 'down') return void scroll(dir);
      else {
        window.scrollTo({ top: 0 });
        tab()?.focus({ preventScroll: true });
        return;
      }
    }
    if (to) {
      focus(to);
      if (dir === 'up' && root.querySelector(BLOCK)?.contains(to)) window.scrollTo({ top: 0 });
      last = to.getBoundingClientRect();
    }
    return;
  }
  const rest = all.filter((x) => x !== cur);
  const to = rest[pick(from, rest.map((x) => x.getBoundingClientRect()), dir)];
  // A lap törzséből a láblécbe csak a törzs végén lépünk, különben a közte lévő szöveg kimaradna.
  const body = d && cur.closest('.sh-body');
  if (to && body && !body.contains(to) && scroll(dir)) return;
  if (to) focus(to);
  else if (!scroll(dir) && dir === 'up' && !d) tab()?.focus({ preventScroll: true });
  if (to) last = to.getBoundingClientRect();
}

/** Ha a kijelölt elem magától tűnt el (véget ért a meccs, frissült az adat), a helyéhez legközelebbi kapja meg, gombnyomás nélkül. */
export function recover(): void {
  const m = main();
  if (!last || !m || dialog() || document.activeElement !== document.body) return;
  const l = last;
  const all = list(m);
  if (all.length) focus(all.reduce((a, b) => (dist(b, l) < dist(a, l) ? b : a)));
}

function dist(el: HTMLElement, l: Box) {
  const r = el.getBoundingClientRect();
  return Math.abs(r.top - l.top) * 2 + Math.abs(r.left - l.left);
}

/** Vissza gomb. Sorrend: nyitott lap bezárása, a fülekre lépés, a Ma fül, végül kilépés (false: a héj zárja az appot). */
export function back(): boolean {
  const d = dialog();
  if (d) {
    // A lap maga is visszaléphet (meccsről a tornához); ha nem teszi, bezárul.
    if (d.dispatchEvent(new Event('cancel', { cancelable: true }))) d.close();
    return true;
  }
  const t = tab();
  const cur = document.activeElement;
  if (t && !document.querySelector('.nav')?.contains(cur)) {
    window.scrollTo({ top: 0 });
    t.focus({ preventScroll: true });
    return true;
  }
  if (t && !t.getAttribute('href')?.endsWith('/ma')) {
    const ma = document.querySelector<HTMLElement>('.nav a[href="#/ma"]');
    ma?.focus({ preventScroll: true });
    if (ma) openTab(ma);
    return true;
  }
  return false;
}

/** Lap nyitásakor a böngésző a görgethető törzset jelölné ki; helyette az első látható elem, ha nincs, a lábléc gombja. */
let held: HTMLElement | null = null;
/**
 * Az Android WebView minden fülváltás (#-váltás) után az oldal első elemére viszi a kijelölést (requestFocus → focusFirstNode).
 * Ezért a váltás után egy ideig csak a saját lépésünk (`own`) mozdíthatja el; ami máshonnan jön, azt visszatesszük.
 */
const STEAL_MS = 4000;
let own = false;
let switched = -Infinity;
const byUs = <T,>(f: () => T): T => {
  own = true;
  try {
    return f();
  } finally {
    own = false;
  }
};
const onHash = () => (switched = performance.now());
function onFocusIn(e: FocusEvent) {
  const el = e.target as HTMLElement;
  if (!own && held && held !== el && performance.now() - switched < STEAL_MS && !dialog() && held.isConnected && visible(held)) return held.focus({ preventScroll: true });
  held = el;
  const d = el.closest('dialog');
  if (!d || el.matches(FOCUSABLE)) return;
  const all = list(d);
  const floor = d.querySelector('.sh-foot')?.getBoundingClientRect().top ?? innerHeight;
  const to = all.find((x) => x.closest('.sh-body') && x.getBoundingClientRect().bottom <= floor) ?? all.find((x) => x.closest('.sh-foot')) ?? all[0];
  to?.focus({ preventScroll: true });
}

/** Az ablak visszakapott fókuszánál (billentyűzet, másik app után) a böngésző elengedheti a kijelölést: visszakerül, ahol volt. */
function rehold() {
  if (document.activeElement === document.body && held?.isConnected) held.focus({ preventScroll: true });
}

export function startRemote(): () => void {
  // Nyomva tartott nyílnál csak akkor lépünk tovább, ha az előző lépés már kirajzolódott: így lassú tévén sem gyűlnek fel
  // a lépések, és elengedéskor azonnal megáll.
  let busy = false;
  const onKey = (e: KeyboardEvent) => {
    const el = e.target as HTMLElement;
    const input = el instanceof HTMLInputElement ? el : null;
    const dir = KEYS[e.key];
    if (dir || e.key === 'Enter') rehold();
    if (dir) {
      // Szövegmezőben oldalra a kurzor mozog, amíg van hová.
      if (input && (dir === 'left' ? (input.selectionStart ?? 0) > 0 : dir === 'right' && (input.selectionEnd ?? 0) < input.value.length)) return;
      e.preventDefault();
      if (e.repeat && busy) return;
      busy = true;
      requestAnimationFrame(() => requestAnimationFrame(() => (busy = false)));
      byUs(() => move(dir));
    } else if (e.key === 'Enter') {
      // Nyomva tartott OK ne nyomja meg többször ugyanazt.
      if (e.repeat) e.preventDefault();
      else if (input) bridge()?.keyboard();
    } else if (e.key === 'Escape' || e.key === 'BrowserBack') {
      e.preventDefault();
      byUs(back);
    }
  };
  window.addEventListener('keydown', onKey);
  if (document.activeElement !== document.body) held = document.activeElement as HTMLElement | null;
  document.addEventListener('focusin', onFocusIn);
  window.addEventListener('focus', rehold);
  window.addEventListener('hashchange', onHash);
  (window as unknown as { __tvBack?: () => boolean }).__tvBack = () => byUs(back);
  return () => {
    window.removeEventListener('keydown', onKey);
    document.removeEventListener('focusin', onFocusIn);
    window.removeEventListener('focus', rehold);
    window.removeEventListener('hashchange', onHash);
  };
}
