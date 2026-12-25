import { useEffect, useRef } from 'react';
import { cleanFollow, type FollowState } from '../../shared/follow';

/**
 * 12-19 Laachi: az iCal-naptár pontosan azt mutassa, amit a készülék követ, és a Követés változását magától átvegye.
 * Fiók nincs: a készülék egy véletlen tokent kap (csak az első feliratkozáskor), a szerver a tokenhez a követést tárolja
 * (PUT /api/cal), a naptár címe /api/feed.ics?k=<token>. A szerverre csak változáskor megy kérés.
 */
const TOKEN = 'sportical-cal-token';
const SENT = 'sportical-cal-sent';

function newToken(): string {
  const b = crypto.getRandomValues(new Uint8Array(18));
  return btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function calToken(create = false): string | null {
  try {
    let t = localStorage.getItem(TOKEN);
    if (!t && create) {
      t = newToken();
      localStorage.setItem(TOKEN, t);
    }
    return t;
  } catch {
    return null;
  }
}

/** Párosításkor a tévé a telefon tokenjét veszi át; leváláskor újat kap (null). A küldött állapot törlődik. */
export function setCalToken(t: string | null): void {
  localStorage.setItem(TOKEN, t ?? newToken());
  localStorage.removeItem(SENT);
}

export const calBody = (token: string, f: FollowState, favs: string[] = []): string =>
  JSON.stringify({ token, follow: { items: f.items ?? [], leagues: f.leagues, ...(f.tvOff?.length ? { tvOff: f.tvOff } : {}), ...(f.teams?.length ? { teams: f.teams } : {}), ...(f.favOnly?.length ? { favOnly: f.favOnly } : {}) }, favs });

const readSent = (): string | null => {
  try {
    return localStorage.getItem(SENT);
  } catch {
    return null;
  }
};
const writeSent = (body: string) => {
  try {
    localStorage.setItem(SENT, body);
  } catch {
    /* a következő változáskor újra megy */
  }
};

/** Elküldi a követést, ha a token létezik és a legutóbb elküldötthöz képest változott. true: a szerver naprakész. */
export async function syncCal(f: FollowState, favs: string[]): Promise<boolean> {
  const token = calToken();
  if (!token) return false;
  const body = calBody(token, f, favs);
  if (readSent() === body) return true;
  try {
    const r = await fetch('/api/cal', { method: 'PUT', headers: { 'content-type': 'application/json' }, body, keepalive: true });
    if (!r.ok) return false;
    writeSent(body);
    return true;
  } catch {
    return false;
  }
}

export function isCalSynced(f: FollowState, favs: string[]): boolean {
  const token = calToken();
  return !!token && readSent() === calBody(token, f, favs);
}

export interface DeviceState {
  follow: FollowState;
  favs: string[];
}

const canon = (d: DeviceState) => JSON.stringify([cleanFollow(d.follow), d.favs]);

/**
 * A telefon és a tévé ugyanazt a tokent használja, bármelyiken lehet változtatni. Az alap a legutóbb egyeztetett állapot:
 * ha itt változott valami, a helyi megy fel; ha csak a szerveren, azt vesszük át. Így egy régi állapot nem írja felül az újat.
 */
export function mergeRemote(local: DeviceState, sent: string | null, remote: DeviceState): 'same' | 'push' | 'adopt' {
  if (canon(local) === canon(remote)) return 'same';
  if (!sent) return 'push';
  const s = JSON.parse(sent) as Partial<DeviceState>;
  // A kedvencek 12-25 óta mennek fel; a régebbi elküldött állapotban nincsenek.
  if (!s.follow || !s.favs) return 'push';
  return canon(local) === canon({ follow: s.follow, favs: s.favs }) ? 'adopt' : 'push';
}

export async function fetchDevice(token: string): Promise<DeviceState | null> {
  try {
    const r = await fetch(`/api/cal?k=${token}`, { cache: 'no-store' });
    if (!r.ok) return null;
    const d = (await r.json()) as Partial<DeviceState>;
    return d.follow && Array.isArray(d.favs) ? { follow: d.follow, favs: d.favs } : null;
  } catch {
    return null;
  }
}

/**
 * A Követés és a csillagok minden változása (rövid várakozással) felmegy; megnyitáskor, visszatéréskor és 5 percenként
 * a másik készülék változását is átveszi.
 */
export function useCalSync(follow: FollowState, favs: string[], setFollow: (f: FollowState) => void, setFavs: (ids: string[]) => void): void {
  const cur = useRef({ follow, favs, setFollow, setFavs });
  cur.current = { follow, favs, setFollow, setFavs };
  useEffect(() => {
    if (!calToken()) return;
    const t = window.setTimeout(() => void syncCal(follow, favs), 800);
    return () => window.clearTimeout(t);
  }, [follow, favs]);
  useEffect(() => {
    const pull = async () => {
      const token = calToken();
      // Kilépéskor a várakozó változás még felmegy (a tévén utána az app időzítői megállnak).
      if (document.visibilityState !== 'visible') return void syncCal(cur.current.follow, cur.current.favs);
      if (!token) return;
      const remote = await fetchDevice(token);
      const { follow: f, favs: v, setFollow: sf, setFavs: sv } = cur.current;
      if (!remote || token !== calToken()) return void syncCal(f, v);
      const what = mergeRemote({ follow: f, favs: v }, readSent(), remote);
      if (what === 'push') return void syncCal(f, v);
      if (what === 'adopt') {
        sf(remote.follow);
        sv(remote.favs);
        writeSent(calBody(token, remote.follow, remote.favs));
      }
    };
    void pull();
    const run = () => void pull();
    const t = window.setInterval(run, 5 * 60_000);
    window.addEventListener('online', run);
    document.addEventListener('visibilitychange', run);
    return () => {
      window.clearInterval(t);
      window.removeEventListener('online', run);
      document.removeEventListener('visibilitychange', run);
    };
  }, []);
}
