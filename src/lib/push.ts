import { useCallback, useEffect, useState } from 'react';
import { DEFAULT_PUSH, cleanPrefs, type PushPrefs } from '../../shared/notify';
import type { FollowState } from '../../shared/follow';

/**
 * Értesítések a kliensen. Fiók nincs: a böngésző push-feliratkozása az azonosító, és bekapcsolás után a
 * követés, a csillagok és a beállítások a szerverre is felkerülnek (csak változáskor), különben nem tudna szólni.
 */
export type PushMode = 'off' | 'on' | 'ios-install' | 'denied' | 'unsupported';
export type { PushPrefs };
export { DEFAULT_PUSH };

const KEY = 'sr.push.v1';
const SENT = 'sr.push.sent.v1';

interface Stored {
  mode: PushMode;
  prefs: PushPrefs;
}

function read(): Stored {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Partial<Stored> | null;
    const modes: PushMode[] = ['off', 'on', 'ios-install', 'denied', 'unsupported'];
    return { mode: v?.mode && modes.includes(v.mode) ? v.mode : 'off', prefs: cleanPrefs(v?.prefs) };
  } catch {
    return { mode: 'off', prefs: DEFAULT_PUSH };
  }
}

const listeners = new Set<() => void>();
function write(s: Stored) {
  localStorage.setItem(KEY, JSON.stringify(s));
  for (const l of listeners) l();
}

function isIos(): boolean {
  return /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
}

async function currentSub(): Promise<PushSubscription | null> {
  const reg = await navigator.serviceWorker.getRegistration();
  return (await reg?.pushManager.getSubscription()) ?? null;
}

/** A tényleges állapot a böngészőből (a tárolt csak a villanásmentes első rajzhoz kell). */
export async function detectMode(): Promise<PushMode> {
  const standalone = window.matchMedia('(display-mode: standalone)').matches || (navigator as unknown as { standalone?: boolean }).standalone === true;
  if (!('serviceWorker' in navigator)) return 'unsupported';
  if (!('PushManager' in window) || !('Notification' in window)) return isIos() && !standalone ? 'ios-install' : 'unsupported';
  if (Notification.permission === 'denied') return 'denied';
  return (await currentSub()) && Notification.permission === 'granted' ? 'on' : 'off';
}

function keyBytes(b64: string): Uint8Array<ArrayBuffer> {
  const p = b64.replace(/-/g, '+').replace(/_/g, '/');
  const bin = atob(p + '='.repeat((4 - (p.length % 4)) % 4));
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

function syncBody(sub: PushSubscription, prefs: PushPrefs, follow: FollowState, favs: string[]): string {
  return JSON.stringify({ subscription: sub.toJSON(), prefs, follow: { items: follow.items ?? [], leagues: follow.leagues, ...(follow.tvOff?.length ? { tvOff: follow.tvOff } : {}), ...(follow.teams?.length ? { teams: follow.teams } : {}), ...(follow.favOnly?.length ? { favOnly: follow.favOnly } : {}) }, favs });
}

async function put(body: string): Promise<void> {
  const r = await fetch('/api/push', { method: 'PUT', headers: { 'content-type': 'application/json' }, body });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  localStorage.setItem(SENT, body);
}

/** A legutóbb ismert követés és csillagok (az App adja), hogy a Beállításokból indított szinkron is teljes legyen. */
let latest: { follow: FollowState; favs: string[] } = { follow: { items: [], leagues: {} }, favs: [] };

export async function enablePush(): Promise<PushMode> {
  const perm = await Notification.requestPermission();
  if (perm !== 'granted') {
    const mode: PushMode = perm === 'denied' ? 'denied' : 'off';
    write({ ...read(), mode });
    return mode;
  }
  const k = await fetch('/api/push/key');
  if (!k.ok) throw new Error(`HTTP ${k.status}`);
  const { key } = (await k.json()) as { key: string };
  const reg = await navigator.serviceWorker.ready;
  // A feliratkozás a böngésző push-szolgáltatásán múlik; ha nem válaszol, ne pörögjön a gomb a végtelenségig.
  const sub =
    (await reg.pushManager.getSubscription()) ??
    (await Promise.race([
      reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(key) }),
      new Promise<never>((_, rej) => window.setTimeout(() => rej(new Error('időtúllépés')), 20_000)),
    ]));
  const s = read();
  await put(syncBody(sub, s.prefs, latest.follow, latest.favs));
  write({ ...s, mode: 'on' });
  return 'on';
}

export async function disablePush(): Promise<void> {
  const sub = await currentSub();
  if (sub) {
    await fetch('/api/push', { method: 'DELETE', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ endpoint: sub.endpoint }) }).catch(() => undefined);
    await sub.unsubscribe().catch(() => false);
  }
  localStorage.removeItem(SENT);
  write({ ...read(), mode: 'off' });
}

export async function testPush(): Promise<void> {
  const sub = await currentSub();
  if (!sub) throw new Error('Nincs feliratkozás.');
  const r = await fetch('/api/push/test', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ endpoint: sub.endpoint }) });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
}

export function usePush() {
  const [s, setS] = useState<Stored>(read);
  const [mode, setMode] = useState<PushMode>(() => read().mode);
  useEffect(() => {
    const l = () => {
      const v = read();
      setS(v);
      setMode(v.mode);
    };
    listeners.add(l);
    let live = true;
    detectMode()
      .then((m) => {
        if (!live) return;
        // A telefon beállításaiban visszavont engedély vagy lejárt feliratkozás: a tárolt állapot is kövesse
        // (a tárolt állapot csak a villanásmentes első rajzhoz kell).
        if (m !== read().mode) write({ ...read(), mode: m });
        else setMode(m);
      })
      .catch(() => undefined);
    return () => {
      live = false;
      listeners.delete(l);
    };
  }, []);
  const setPrefs = useCallback((prefs: PushPrefs) => write({ ...read(), prefs }), []);
  return { mode, prefs: s.prefs, setPrefs, on: mode === 'on' };
}

/** Az App hívja: bekapcsolt értesítésnél a követés, a csillagok és a beállítások változását felküldi (késleltetve, csak ha változott). */
export function usePushSync(follow: FollowState, favs: string[]) {
  const { on, prefs } = usePush();
  latest = { follow, favs };
  const favKey = favs.join('|');
  useEffect(() => {
    if (!on) return;
    const t = window.setTimeout(async () => {
      try {
        const sub = await currentSub();
        if (!sub) return;
        const body = syncBody(sub, prefs, follow, favs);
        if (body !== localStorage.getItem(SENT)) await put(body);
      } catch {
        /* hálózati hiba: a következő változáskor vagy indításkor újra próbálja */
      }
    }, 1500);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [on, prefs, follow, favKey]);
}
