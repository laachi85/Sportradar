import { useState } from 'react';
import type { FollowState } from '../../shared/follow';
import { calToken, syncCal } from '../lib/calfeed';

/** 12-25 Laachi: a Google TV-s SportiCal összekapcsolása a tévén látott hatjegyű kóddal. A hiba helye fenntartott. */
export function TvPairing({ follow, favs }: { follow: FollowState; favs: string[] }) {
  const [code, setCode] = useState('');
  const [state, setState] = useState<'idle' | 'busy' | 'ok'>('idle');
  const [error, setError] = useState('');

  const connect = async () => {
    if (state === 'busy') return;
    setState('busy');
    setError('');
    try {
      const token = calToken(true);
      // A tévé a szerverről veszi át a követést, ezért annak előbb fent kell lennie.
      if (!token || !(await syncCal(follow, favs))) throw new Error('Nincs kapcsolat a szerverrel. Próbáld újra.');
      const r = await fetch('/api/tv/pair', { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ code, token }) });
      if (!r.ok) throw new Error(((await r.json().catch(() => null)) as { error?: string } | null)?.error ?? 'Nem sikerült. Próbáld újra.');
      setState('ok');
      setCode('');
    } catch (e) {
      setState('idle');
      setError(e instanceof TypeError || !(e instanceof Error) ? 'Nincs kapcsolat a szerverrel. Próbáld újra.' : e.message);
    }
  };

  return (
    <section className="set-s" aria-labelledby="set-tv">
      <h2 id="set-tv">Tévé</h2>
      <p className="set-note">Nyisd meg a SportiCalt a tévén, és írd be az ott látható kódot. Utána a két készülék ugyanazt követi.</p>
      <form
        className="tvp"
        onSubmit={(e) => {
          e.preventDefault();
          void connect();
        }}
      >
        <input
          className="tvp-in tnum"
          aria-label="Hatjegyű kód a tévéről"
          aria-describedby="tvp-msg"
          inputMode="numeric"
          autoComplete="one-time-code"
          placeholder="000 000"
          value={code.length > 3 ? `${code.slice(0, 3)} ${code.slice(3)}` : code}
          onChange={(e) => {
            setCode(e.target.value.replace(/\D/g, '').slice(0, 6));
            setError('');
            if (state === 'ok') setState('idle');
          }}
        />
        <button type="submit" className="btn-main" disabled={code.length !== 6 || state === 'busy'}>
          Összekapcsolás
        </button>
      </form>
      <p id="tvp-msg" className={`set-note tvp-msg${error ? ' err-t' : ''}`} role="status">
        {error || (state === 'busy' ? 'Kapcsolódás…' : state === 'ok' ? 'Kész, a tévé átvette a követésedet.' : '')}
      </p>
    </section>
  );
}
