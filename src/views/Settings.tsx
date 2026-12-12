import { useEffect, useState } from 'react';
import { useApp } from '../lib/appContext';
import { useSettings, type ThemePref } from '../lib/store';
import { fmtAgo } from '../lib/format';
import { SOURCE_LABEL } from '../../shared/catalog';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

const RUN_LABEL: Record<string, string> = {
  jolpica: 'Forma–1 (Jolpica)',
  'espn-f1': 'Forma–1 (ESPN)',
  motogp: 'MotoGP',
  'espn-atp': 'Tenisz – ATP',
  'espn-wta': 'Tenisz – WTA',
  worldaquatics: 'Úszás, vízilabda',
  worldathletics: 'Atlétika',
  'fis-al': 'Alpesi sí',
  'fis-cc': 'Sífutás',
  'fis-jp': 'Síugrás',
  'fis-nk': 'Északi összetett',
  porthu: 'Magyar TV-műsor',
};

export function Settings() {
  const app = useApp();
  const [settings, setSettings] = useSettings();
  const [installEvt, setInstallEvt] = useState<BeforeInstallPromptEvent | null>(null);
  const standalone = typeof window !== 'undefined' && window.matchMedia('(display-mode: standalone)').matches;

  useEffect(() => {
    const h = (e: Event) => {
      e.preventDefault();
      setInstallEvt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', h);
    return () => window.removeEventListener('beforeinstallprompt', h);
  }, []);

  const themes: [ThemePref, string][] = [
    ['system', 'Rendszer'],
    ['light', 'Világos'],
    ['dark', 'Sötét'],
  ];

  return (
    <div className="view">
      <header className="view__head">
        <h1>Beállítások</h1>
      </header>

      <section className="panel" aria-labelledby="set-theme">
        <h2 id="set-theme">Megjelenés</h2>
        <div className="seg seg--wide" role="radiogroup" aria-label="Téma">
          {themes.map(([v, label]) => (
            <button key={v} type="button" role="radio" aria-checked={settings.theme === v} className={`seg__btn${settings.theme === v ? ' seg__btn--on' : ''}`} onClick={() => setSettings({ ...settings, theme: v })}>
              {label}
            </button>
          ))}
        </div>
        <p className="small muted">Minden időpont magyar idő szerint (Europe/Budapest) jelenik meg, a téli és nyári időszámítás automatikus.</p>
      </section>

      <section className="panel" aria-labelledby="set-install">
        <h2 id="set-install">Telepítés</h2>
        {standalone ? (
          <p className="small muted">Az alkalmazás telepítve van.</p>
        ) : installEvt ? (
          <button
            type="button"
            className="btn btn--primary"
            onClick={async () => {
              await installEvt.prompt();
              setInstallEvt(null);
            }}
          >
            Telepítés a kezdőképernyőre
          </button>
        ) : (
          <p className="small muted">Androidon a Chrome menüjében (⋮) válaszd a „Hozzáadás a kezdőképernyőhöz” vagy „Alkalmazás telepítése” pontot.</p>
        )}
      </section>

      <section className="panel" aria-labelledby="set-notif">
        <h2 id="set-notif">Értesítések</h2>
        <p className="small muted">
          A push-értesítések (24 órával és 1 órával a kezdés előtt, kezdéskor, közvetítés megjelenésekor és időpontváltozáskor) a következő
          fejlesztési lépésben készülnek el, a Cloudflare-telepítés után.
        </p>
      </section>

      <section className="panel" aria-labelledby="set-src">
        <h2 id="set-src">Adatforrások</h2>
        {app.sources.length === 0 ? (
          <p className="small muted">Még nem futott frissítés.</p>
        ) : (
          <ul className="src-list">
            {[...app.sources]
              .sort((a, b) => (RUN_LABEL[a.key ?? a.source] ?? '').localeCompare(RUN_LABEL[b.key ?? b.source] ?? '', 'hu'))
              .map((s) => (
                <li key={s.key ?? s.source}>
                  <span className={`status-dot ${s.ok ? 'is-ok' : 'is-bad'}`} aria-hidden="true" />
                  <span className="src-list__main">
                    <span>{RUN_LABEL[s.key ?? s.source] ?? s.source}</span>
                    <span className="small muted">
                      {SOURCE_LABEL[s.source]} ·{' '}
                      {s.ok ? `frissítve ${fmtAgo(s.startedAt, app.now)}` : s.lastOkAt ? `nem elérhető, utolsó jó adat ${fmtAgo(s.lastOkAt, app.now)}` : 'nem elérhető'}
                    </span>
                  </span>
                </li>
              ))}
          </ul>
        )}
        <p className="small muted">A naptár óránként automatikusan frissül. Ha egy forrás nem elérhető, az utolsó letöltött adat marad látható.</p>
      </section>
    </div>
  );
}
