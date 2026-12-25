/**
 * Tévés mód: ugyanaz az app a /tv címen, távirányítóra és 960 px széles képre szabva.
 * Az Android-héj (android/) ezt a címet nyitja meg, és a `SportiCalTv` hidat adja hozzá.
 */
export const IS_TV = typeof window !== 'undefined' && (/^\/tv\/?$/.test(window.location.pathname) || import.meta.env?.VITE_TV === '1');

/** Az Android-héj által adott műveletek; böngészőben nincsenek. */
interface TvBridge {
  /** A kártyák (launcher) ezzel a tokennel kérik a mai eseményeket. */
  setToken(token: string): void;
  /** A kijelölt szövegmezőhöz feljön a képernyő-billentyűzet. */
  keyboard(): void;
  version(): string;
}

export const bridge = (): TvBridge | undefined => (window as unknown as { SportiCalTv?: TvBridge }).SportiCalTv;

const PAIRED = 'sr.tvPaired';
export const isPaired = () => localStorage.getItem(PAIRED) === '1';
export const setPaired = (on: boolean) => (on ? localStorage.setItem(PAIRED, '1') : localStorage.removeItem(PAIRED));

/** Az eseményre mutató hivatkozás: `#/event/<azonosító>` (a launcher kártyájáról). */
export function eventFromHash(hash: string): string | null {
  const m = /^#\/event\/(.+)$/.exec(hash);
  if (!m) return null;
  try {
    return decodeURIComponent(m[1]!);
  } catch {
    return null;
  }
}
