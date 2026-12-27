import { useCallback, useEffect, useRef, useState } from 'react';
import { calToken, fetchDevice, setCalToken, type DeviceState } from '../lib/calfeed';
import { bridge, setPaired } from './mode';

type State = { kind: 'load' } | { kind: 'code'; code: string } | { kind: 'error'; text: string } | { kind: 'done' };

/**
 * A párosító kód a tévén. A kód 10 percig él; lejáratkor magától új jön. Amint a telefonon beírták, a tévé átveszi
 * a telefon követését (`onPaired`), és onnantól ugyanazt a tárolt állapotot használják.
 */
export function TvCode({ onPaired }: { onPaired: (d: DeviceState) => void }) {
  const [st, setSt] = useState<State>({ kind: 'load' });
  const [round, setRound] = useState(0);
  const done = useRef(onPaired);
  done.current = onPaired;
  const again = useCallback(() => {
    setSt({ kind: 'load' });
    setRound((n) => n + 1);
  }, []);

  useEffect(() => {
    let stop = false;
    let timer = 0;
    const wait = (ms: number) => new Promise<void>((r) => (timer = window.setTimeout(r, ms)));
    const run = async () => {
      const r = await fetch('/api/tv/pair', { method: 'POST' }).catch(() => null);
      if (stop) return;
      if (!r?.ok) {
        const text = ((await r?.json().catch(() => null)) as { error?: string } | null)?.error ?? 'Nincs kapcsolat a szerverrel.';
        return setSt({ kind: 'error', text });
      }
      const p = (await r.json()) as { code: string; secret: string; expiresAt: string };
      if (stop) return;
      setSt({ kind: 'code', code: p.code });
      // A tévé órája pontatlan lehet, ezért a hátralévő időt a kéréstől mérjük, nem a lejárat időpontjából.
      const until = performance.now() + 9.5 * 60_000;
      while (!stop && performance.now() < until) {
        await wait(3000);
        if (stop) return;
        const g = await fetch('/api/tv/pair', { headers: { 'x-pair-secret': p.secret }, cache: 'no-store' }).catch(() => null);
        if (g?.status === 404) break;
        const token = g?.ok ? ((await g.json()) as { token: string | null }).token : null;
        const d = token ? await fetchDevice(token) : null;
        if (stop || !token || !d) continue;
        setCalToken(token);
        setPaired(true);
        bridge()?.setToken(token);
        setSt({ kind: 'done' });
        return done.current(d);
      }
      if (!stop) again();
    };
    void run();
    return () => {
      stop = true;
      window.clearTimeout(timer);
    };
  }, [round, again]);

  return (
    <div className="tv-code">
      <p className="tv-code-n tnum" aria-live="polite">
        {st.kind === 'code' ? `${st.code.slice(0, 3)} ${st.code.slice(3)}` : st.kind === 'done' ? 'Kész' : '––– –––'}
      </p>
      <div className="tv-code-s">
        {st.kind === 'error' ? (
          <>
            <span>{st.text}</span>
            <button type="button" className="btn-sec" onClick={again}>
              Újrapróbálás
            </button>
          </>
        ) : (
          <span>{st.kind === 'load' ? 'Kód kérése…' : st.kind === 'done' ? 'A tévé átvette a telefonod követését.' : 'A kód 10 percig jó, utána magától új jön.'}</span>
        )}
      </div>
    </div>
  );
}

/** Első indítás a tévén: a telefon követésének átvétele, vagy választás a tévén. */
export function TvWelcome({ has, onPaired, onSkip }: { has: boolean; onPaired: (d: DeviceState) => void; onSkip: () => void }) {
  const skip = useRef<HTMLButtonElement>(null);
  useEffect(() => skip.current?.focus({ preventScroll: true }), []);
  return (
    <main className="app tv-hi">
      <div>
        <h1>Kösd össze a telefonoddal</h1>
        <ol>
          <li>Nyisd meg a SportiCalt a telefonodon.</li>
          <li>Menj a Beállítások fül Tévé részéhez.</li>
          <li>Írd be ezt a kódot.</li>
        </ol>
        <p className="tf-e">Utána a tévé és a telefon ugyanazt követi. Később a Beállításokban is összekötheted.</p>
        <button ref={skip} type="button" className="btn-sec tv-skip" onClick={onSkip}>
          {has ? 'Most nem' : 'Inkább itt választok sportágakat'}
        </button>
      </div>
      <TvCode onPaired={onPaired} />
    </main>
  );
}

/** Leválás: a tévé új tokent kap, a mostani követése nála marad, de a telefon változásait már nem veszi át. */
export function unpair(): void {
  setCalToken(null);
  setPaired(false);
  const t = calToken();
  if (t) bridge()?.setToken(t);
}
