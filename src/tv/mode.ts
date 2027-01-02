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
  /** Az 1.1-es héjtól: az Otthon launcher fogadja-e a csatornanyitást, és a csatorna megnyitása ott. */
  canWatch?(): boolean;
  watch?(id: string): void;
}

export const bridge = (): TvBridge | undefined => (window as unknown as { SportiCalTv?: TvBridge }).SportiCalTv;

const PAIRED = 'sr.tvPaired';
export const isPaired = () => localStorage.getItem(PAIRED) === '1';
export const setPaired = (on: boolean) => (on ? localStorage.setItem(PAIRED, '1') : localStorage.removeItem(PAIRED));

/** Az összekötést a tévé az első megnyitáskor mindig felajánlja, akkor is, ha a tévén már van választott sportág. */
const ASKED = 'sr.tvAsked';
export const offerPairing = () => !isPaired() && localStorage.getItem(ASKED) !== '1';
export const setAsked = () => localStorage.setItem(ASKED, '1');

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
