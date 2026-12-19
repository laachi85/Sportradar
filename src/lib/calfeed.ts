import { useEffect } from 'react';
import type { FollowState } from '../../shared/follow';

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

export const calBody = (token: string, f: FollowState): string =>
  JSON.stringify({ token, follow: { items: f.items ?? [], leagues: f.leagues, ...(f.tvOff?.length ? { tvOff: f.tvOff } : {}), ...(f.teams?.length ? { teams: f.teams } : {}), ...(f.favOnly?.length ? { favOnly: f.favOnly } : {}) } });

/** Elküldi a követést, ha a token létezik és a legutóbb elküldötthöz képest változott. true: a szerver naprakész. */
export async function syncCal(f: FollowState): Promise<boolean> {
  const token = calToken();
  if (!token) return false;
  const body = calBody(token, f);
  try {
    if (localStorage.getItem(SENT) === body) return true;
  } catch {
    /* tároló nélkül is küldjük */
  }
  try {
    const r = await fetch('/api/cal', { method: 'PUT', headers: { 'content-type': 'application/json' }, body });
    if (!r.ok) return false;
    try {
      localStorage.setItem(SENT, body);
    } catch {
      /* a következő változáskor újra megy */
    }
    return true;
  } catch {
    return false;
  }
}

export function isCalSynced(f: FollowState): boolean {
  const token = calToken();
  try {
    return !!token && localStorage.getItem(SENT) === calBody(token, f);
  } catch {
    return false;
  }
}

/** Az App-ban: a Követés minden változása (rövid várakozással) a naptárba is átmegy; hálózat visszatérésekor újrapróbál. */
export function useCalSync(follow: FollowState): void {
  useEffect(() => {
    if (!calToken()) return;
    const t = window.setTimeout(() => void syncCal(follow), 800);
    const online = () => void syncCal(follow);
    window.addEventListener('online', online);
    return () => {
      window.clearTimeout(t);
      window.removeEventListener('online', online);
    };
  }, [follow]);
}
