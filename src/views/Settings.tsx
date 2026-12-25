import { useEffect, useState } from 'react';
import { useApp } from '../lib/appContext';
import { useSettings, type ThemePref } from '../lib/store';
import type { FollowState } from '../lib/follow';
import { calToken, isCalSynced, syncCal } from '../lib/calfeed';
import { Icon } from '../components/ui';
import { NotifySettings } from '../components/NotifySettings';
import { TvPairing } from '../components/TvPairing';
import { SourceList } from '../components/SourceList';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
}

export function Settings({ follow, favs }: { follow: FollowState; favs: string[] }) {
  const app = useApp();
  const [settings, setSettings] = useSettings();
  const [installEvt, setInstallEvt] = useState<BeforeInstallPromptEvent | null>(null);
  const [copied, setCopied] = useState(false);
  const standalone = window.matchMedia('(display-mode: standalone)').matches;

  useEffect(() => {
    const h = (e: Event) => {
      e.preventDefault();
      setInstallEvt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', h);
    return () => window.removeEventListener('beforeinstallprompt', h);
  }, []);

  // 12-19: a naptár a készülék tárolt követését mutatja (makeVisible a szerveren), így a Követés változását is átveszi.
  const [token] = useState(() => calToken(true));
  useEffect(() => {
    void syncCal(follow, favs);
  }, [follow, favs]);
  const feed = `${window.location.origin}/api/feed.ics${token ? `?k=${token}` : ''}`;
  const webcal = feed.replace(/^https?:/, 'webcal:');

  const themes: [ThemePref, string][] = [
    ['system', 'Rendszer'],
    ['light', 'Világos'],
    ['dark', 'Sötét'],
  ];

  return (
    <div className="set">
      <header className="a-top">
        <div>
          <h1>Beállítások</h1>
        </div>
      </header>

      <section className="set-s" aria-labelledby="set-theme">
        <h2 id="set-theme">Megjelenés</h2>
        <div className="seg" role="radiogroup" aria-label="Téma">
          {themes.map(([v, label]) => (
            <button key={v} type="button" role="radio" aria-checked={settings.theme === v} className={settings.theme === v ? 'on' : undefined} onClick={() => setSettings({ ...settings, theme: v })}>
              {label}
            </button>
          ))}
        </div>
        <p className="set-note">Minden időpont magyar idő szerint látszik.</p>
      </section>

      <NotifySettings />

      <section className="set-s" aria-labelledby="set-cal">
        <h2 id="set-cal">Naptár-feliratkozás</h2>
        <p className="set-note">Pontosan a követett események a telefonod naptárában. Ha a Követésen változtatsz, a naptár magától átveszi.</p>
        <div className="set-act">
          <a
            className="btn-main"
            href={webcal}
            onClick={async (e) => {
              // Az első feliratkozásnál a követésnek már a szerveren kell lennie, különben a naptár üresen indulna.
              if (isCalSynced(follow, favs)) return;
              e.preventDefault();
              await syncCal(follow, favs);
              window.location.href = webcal;
            }}
          >
            <Icon name="cal" />
            Hozzáadás a naptárhoz
          </a>
          <button
            type="button"
            className="btn-sec"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(feed);
                setCopied(true);
                window.setTimeout(() => setCopied(false), 2500);
              } catch {
                setCopied(false);
              }
            }}
          >
            <Icon name="link" />
            <span aria-live="polite">{copied ? 'Link kimásolva' : 'Link másolása'}</span>
          </button>
        </div>
      </section>

      <TvPairing follow={follow} favs={favs} />

      <section className="set-s" aria-labelledby="set-install">
        <h2 id="set-install">Telepítés</h2>
        {standalone ? (
          <p className="set-note">Az alkalmazás telepítve van.</p>
        ) : installEvt ? (
          <button
            type="button"
            className="btn-main"
            onClick={async () => {
              await installEvt.prompt();
              setInstallEvt(null);
            }}
          >
            Telepítés a kezdőképernyőre
          </button>
        ) : (
          <p className="set-note">Androidon a Chrome menüjében (⋮) válaszd az „Alkalmazás telepítése” pontot.</p>
        )}
      </section>

      <section className="set-s" aria-labelledby="set-src">
        <h2 id="set-src">Adatforrások</h2>
        <SourceList runs={app.sources} now={app.now} />
        <p className="set-note">Óránként frissül. Ha egy forrás nem elérhető, az utolsó letöltött adat marad látható.</p>
      </section>
    </div>
  );
}
