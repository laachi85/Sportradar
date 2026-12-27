import { useState } from 'react';
import { SourceList } from '../components/SourceList';
import { useApp } from '../lib/appContext';
import type { DeviceState } from '../lib/calfeed';
import { useSettings, type ThemePref } from '../lib/store';
import { TvCode, unpair } from './TvConnect';
import { bridge, isPaired } from './mode';

/** A tévén csak az van a Beállításokban, ami ott használható: telefon, téma, adatforrások, verzió. */
export function TvSettings({ onPaired }: { onPaired: (d: DeviceState) => void }) {
  const app = useApp();
  const [settings, setSettings] = useSettings();
  const [paired, setP] = useState(isPaired);
  const [code, setCode] = useState(false);
  const themes: [ThemePref, string][] = [
    ['dark', 'Sötét'],
    ['light', 'Világos'],
  ];
  const cur: ThemePref = settings.theme === 'light' ? 'light' : 'dark';
  const v = bridge()?.version();
  return (
    <div className="set">
      <h1 className="sr-only">Beállítások</h1>
      <div data-tv-pane="list">
      <section className="set-s" aria-labelledby="set-ph">
        <h2 id="set-ph">Telefon</h2>
        {code ? (
          <>
            <p className="set-note">A telefonodon a SportiCal Beállítások fülén, a Tévé résznél írd be a kódot.</p>
            <TvCode
              onPaired={(d) => {
                setP(true);
                onPaired(d);
              }}
            />
            <button type="button" className="btn-sec" onClick={() => setCode(false)}>
              Kész
            </button>
          </>
        ) : (
          <>
            <p className="set-note">{paired ? 'Össze van kötve. Amit a telefonon vagy itt változtatsz a követésen, a másikon is megjelenik.' : 'Nincs összekötve. Összekötés után a tévé és a telefon ugyanazt követi.'}</p>
            <div className="set-act tv-act">
              <button type="button" className={paired ? 'btn-sec' : 'btn-main'} onClick={() => setCode(true)}>
                {paired ? 'Másik telefon' : 'Összekötés'}
              </button>
              {paired && (
                <button
                  type="button"
                  className="btn-sec"
                  onClick={() => {
                    unpair();
                    setP(false);
                  }}
                >
                  Leválasztás
                </button>
              )}
            </div>
          </>
        )}
      </section>
      <section className="set-s" aria-labelledby="set-theme">
        <h2 id="set-theme">Megjelenés</h2>
        <div className="seg" role="radiogroup" aria-label="Téma">
          {themes.map(([t, label]) => (
            <button key={t} type="button" role="radio" aria-checked={cur === t} className={cur === t ? 'on' : undefined} onClick={() => setSettings({ ...settings, theme: t })}>
              {label}
            </button>
          ))}
        </div>
      </section>
      {v && <p className="set-note tv-ver">SportiCal Google TV {v}</p>}
      </div>
      <section className="set-s" aria-labelledby="set-src" data-tv-pane="grid">
        <h2 id="set-src">Adatforrások</h2>
        <SourceList runs={app.sources} now={app.now} />
        <p className="set-note">Óránként frissül. Ha egy forrás nem elérhető, az utolsó letöltött adat marad látható.</p>
      </section>
    </div>
  );
}
