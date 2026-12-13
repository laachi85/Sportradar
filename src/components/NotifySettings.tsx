import { useState } from 'react';
import { Icon } from './ui';
import { disablePush, enablePush, testPush, usePush, type PushMode, type PushPrefs } from '../lib/push';

/** Értesítések a Beállításokban. A kapcsolók a Követés oldal sorait (f2-it/f2-row/f2-sw) használják, az előidő a téma-választó szegmensét. */
type Busy = 'idle' | 'busy' | 'done' | 'error';

function Sw({ on, title, sub, onToggle, children }: { on: boolean; title: string; sub: string; onToggle: () => void; children?: React.ReactNode }) {
  return (
    <div className={`f2-it nt-it${on ? ' on' : ''}`} style={{ ['--sc' as string]: 'var(--lime)' }}>
      <button type="button" className="f2-row nt-row" aria-pressed={on} onClick={onToggle}>
        <span className="f2-m">
          <b>{title}</b>
          <small className="f2-note">{sub}</small>
        </span>
        <span className="f2-sw" aria-hidden="true">
          <i />
        </span>
      </button>
      {on && children}
    </div>
  );
}

export function NotifySettings() {
  const push = usePush();
  const [en, setEn] = useState<Busy>('idle');
  const [ts, setTs] = useState<Busy>('idle');
  return (
    <NotifyView
      mode={push.mode}
      prefs={push.prefs}
      enable={en}
      test={ts}
      onChange={push.setPrefs}
      onEnable={async () => {
        if (en === 'busy') return;
        setEn('busy');
        try {
          await enablePush();
          setEn('idle');
        } catch {
          setEn('error');
        }
      }}
      onTest={async () => {
        if (ts === 'busy') return;
        setTs('busy');
        try {
          await testPush();
          setTs('done');
        } catch {
          setTs('error');
        }
        window.setTimeout(() => setTs('idle'), 4000);
      }}
      onDisable={() => {
        setTs('idle');
        void disablePush();
      }}
    />
  );
}

export function NotifyView({ mode, prefs, enable, test, onEnable, onChange, onTest, onDisable }: { mode: PushMode; prefs: PushPrefs; enable: Busy; test: Busy; onEnable: () => void; onChange: (p: PushPrefs) => void; onTest: () => void; onDisable: () => void }) {
  return (
    <section className="set-s" aria-labelledby="set-push">
      <h2 id="set-push">Értesítések</h2>
      {mode === 'off' && (
        <>
          <p className="set-note">Szólunk, mielőtt a kedvenc eseményeid kezdődnek, és reggel összefoglaljuk a napot.</p>
          <button type="button" className="btn-main" onClick={onEnable} aria-busy={enable === 'busy'}>
            <Icon name="bell" />
            <span aria-live="polite">{enable === 'busy' ? 'Bekapcsolás…' : enable === 'error' ? 'Nem sikerült, próbáld újra' : 'Értesítések bekapcsolása'}</span>
          </button>
        </>
      )}
      {mode === 'ios-install' && (
        <p className="set-note">iPhone-on csak a kezdőképernyőről indított app kaphat értesítést. Safariban koppints a Megosztás gombra, majd a „Főképernyőhöz adás” pontra, és onnan nyisd meg.</p>
      )}
      {mode === 'denied' && (
        <p className="set-note">Ezen a telefonon tiltva vannak a SportRadar értesítései. A telefon Beállítások → Értesítések menüjében engedélyezheted újra.</p>
      )}
      {mode === 'unsupported' && <p className="set-note">Ez a böngésző nem tud értesítést fogadni.</p>}
      {mode === 'on' && (
        <>
          <Sw on={prefs.favStart} title="Kedvenc esemény kezdése" sub="A csillaggal jelölt eseményekhez." onToggle={() => onChange({ ...prefs, favStart: !prefs.favStart })}>
            <div className="nt-lead">
              <div className="seg" role="radiogroup" aria-label="Mennyivel előtte">
                {([5, 15, 30, 60] as const).map((m) => (
                  <button key={m} type="button" role="radio" aria-checked={prefs.lead === m} className={prefs.lead === m ? 'on' : undefined} onClick={() => onChange({ ...prefs, lead: m })}>
                    {m === 60 ? '1 óra' : `${m} perc`}
                  </button>
                ))}
              </div>
            </div>
          </Sw>
          <Sw on={prefs.favChange} title="Változás a kedvenceknél" sub="Új időpont, új közvetítés, elmarad." onToggle={() => onChange({ ...prefs, favChange: !prefs.favChange })} />
          <Sw on={prefs.digest} title="Reggeli összefoglaló" sub="8:00-kor a követett sportágak mai műsora." onToggle={() => onChange({ ...prefs, digest: !prefs.digest })} />
          <Sw on={prefs.quiet} title="Csendes éjszaka" sub="23:00 és 7:00 között nem szólunk." onToggle={() => onChange({ ...prefs, quiet: !prefs.quiet })} />
          <div className="set-act">
            <button type="button" className="btn-sec" onClick={onTest} aria-busy={test === 'busy'}>
              <Icon name="bell" />
              <span aria-live="polite">{test === 'busy' ? 'Küldés…' : test === 'done' ? 'Elküldve, nézd meg a telefont' : test === 'error' ? 'Nem sikerült elküldeni' : 'Próbaértesítés'}</span>
            </button>
            <button type="button" className="nt-off" onClick={onDisable}>
              Kikapcsolás ezen a telefonon
            </button>
          </div>
        </>
      )}
    </section>
  );
}
