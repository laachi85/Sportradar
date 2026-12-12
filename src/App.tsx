import { useEffect, useMemo, useState } from 'react';
import type { SportEvent } from '../shared/types';
import { budapestDate } from '../shared/time';
import { broadcastsByEvent, useEvents } from './lib/api';
import { AppCtx, type AppData } from './lib/appContext';
import { applyTheme, useFavorites, useSettings } from './lib/store';
import { fmtAgo } from './lib/format';
import { UiIcon, type UiIconName } from './components/Icons';
import { EventSheet } from './components/EventSheet';
import { Overview } from './views/Overview';
import { Calendar } from './views/Calendar';
import { Sports } from './views/Sports';
import { Favorites } from './views/Favorites';
import { Settings } from './views/Settings';

type Tab = 'attekintes' | 'naptar' | 'sportagak' | 'kedvencek' | 'beallitasok';
const TABS: { id: Tab; label: string; icon: UiIconName }[] = [
  { id: 'attekintes', label: 'Áttekintés', icon: 'home' },
  { id: 'naptar', label: 'Naptár', icon: 'calendar' },
  { id: 'sportagak', label: 'Sportágak', icon: 'sports' },
  { id: 'kedvencek', label: 'Kedvencek', icon: 'star' },
  { id: 'beallitasok', label: 'Beállítások', icon: 'settings' },
];

function tabFromHash(): Tab {
  const h = window.location.hash.replace(/^#\/?/, '');
  return (TABS.find((t) => t.id === h)?.id ?? 'attekintes') as Tab;
}

export function App() {
  const [tab, setTab] = useState<Tab>(tabFromHash);
  const { state, reload } = useEvents();
  const { fav, toggle } = useFavorites();
  const [settings] = useSettings();
  const [open, setOpen] = useState<SportEvent | null>(null);
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const t = window.setInterval(() => setNow(new Date()), 60_000);
    return () => window.clearInterval(t);
  }, []);
  useEffect(() => {
    applyTheme(settings.theme);
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const h = () => applyTheme(settings.theme);
    mq.addEventListener('change', h);
    return () => mq.removeEventListener('change', h);
  }, [settings.theme]);
  useEffect(() => {
    const h = () => setTab(tabFromHash());
    window.addEventListener('hashchange', h);
    return () => window.removeEventListener('hashchange', h);
  }, []);
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [tab]);

  const go = (t: Tab) => {
    window.location.hash = `/${t}`;
  };

  const data = state.kind === 'ready' ? state.data : null;
  const app: AppData | null = useMemo(() => {
    if (!data) return null;
    return {
      events: data.events,
      bmap: broadcastsByEvent(data.broadcasts),
      sources: data.sources,
      now,
      today: budapestDate(now),
      fav,
      toggleFav: toggle,
      openEvent: setOpen,
      goCalendar: () => go('naptar'),
    };
  }, [data, now, fav, toggle]);

  const failing = data?.sources.filter((s) => !s.ok) ?? [];

  return (
    <div className="shell">
      <nav className="nav" aria-label="Fő navigáció">
        <span className="nav__brand" aria-hidden="true">
          SportRadar
        </span>
        {TABS.map((t) => (
          <a key={t.id} href={`#/${t.id}`} className={`nav__item${tab === t.id ? ' is-active' : ''}`} aria-current={tab === t.id ? 'page' : undefined}>
            <UiIcon name={t.icon} filled={t.id === 'kedvencek' && tab === t.id} />
            <span>{t.label}</span>
          </a>
        ))}
      </nav>

      <main className="main">
        {/* Az állapotsávnak fix helye van, így megjelenése nem tolja el a tartalmat. */}
        <div className="statusbar" role="status" aria-live="polite">
          {state.kind === 'ready' && state.offline && (
            <span className="statusbar__item">
              <UiIcon name="offline" size={16} /> Offline · utolsó adat {fmtAgo(state.data.generatedAt, now)}
            </span>
          )}
          {state.kind === 'ready' && !state.offline && failing.length > 0 && (
            <span className="statusbar__item">
              <UiIcon name="warning" size={16} /> {failing.length} adatforrás most nem elérhető
              <a href="#/beallitasok">Részletek</a>
            </span>
          )}
        </div>

        {state.kind === 'loading' && (
          <div className="view" aria-busy="true">
            <div className="skeleton" />
            <div className="skeleton" />
            <div className="skeleton" />
          </div>
        )}
        {state.kind === 'error' && (
          <div className="view">
            <div className="empty-state">
              <p>Nem sikerült betölteni a naptárat.</p>
              <p className="muted">{state.message} Ellenőrizd az internetkapcsolatot, majd próbáld újra.</p>
              <button type="button" className="btn btn--primary" onClick={() => void reload()}>
                Újrapróbálás
              </button>
            </div>
          </div>
        )}
        {app && (
          <AppCtx.Provider value={app}>
            {tab === 'attekintes' && <Overview />}
            {tab === 'naptar' && <Calendar />}
            {tab === 'sportagak' && <Sports />}
            {tab === 'kedvencek' && <Favorites />}
            {tab === 'beallitasok' && <Settings />}
            <EventSheet
              ev={open}
              broadcasts={open ? (app.bmap.get(open.id) ?? []) : []}
              favorite={open ? fav.events.includes(open.id) : false}
              now={now}
              onClose={() => setOpen(null)}
              onToggleFavorite={(e) => toggle('events', e.id)}
            />
          </AppCtx.Provider>
        )}
      </main>
    </div>
  );
}
