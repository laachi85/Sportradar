import { teamFavIds as teamFavIds_ } from './lib/cards';
import { buildView } from './lib/view';
import { Empty } from './components/Empty';
import { useEffect, useMemo, useState } from 'react';
import type { SportEvent } from '../shared/types';
import { budapestDate } from '../shared/time';
import { useEvents, useExtraTeams } from './lib/api';
import { AppCtx, type AppData } from './lib/appContext';
import { applyTheme, isDark, useFavorites, useSettings } from './lib/store';
import { usePushSync } from './lib/push';
import { calToken, useCalSync, type DeviceState } from './lib/calfeed';
import { makeVisible, refreshTeams, toggleTeam, useFollow } from './lib/follow';
import { favTeamMatcher, genderOf, sameTeam, teamCatalog, teamKey, type FavTeam } from '../shared/teams';
import { sportById } from '../shared/catalog';
import { fmtAgo } from './lib/format';
import { useLive, withLive } from './lib/live';
import { EventSheet } from './components/EventSheet';
import { Icon } from './components/ui';
import type { IconName } from './lib/icons';
import { Today } from './views/Today';
import { Day } from './views/Day';
import { Follow } from './views/Follow';
import { Settings } from './views/Settings';
import { bridge, eventFromHash, IS_TV } from './tv/mode';
import { startRemote } from './tv/remote';
import { TvClock } from './tv/TvClock';
import { TvWelcome } from './tv/TvConnect';
import { TvSettings } from './tv/TvSettings';

type Tab = 'ma' | 'naptar' | 'koves' | 'beallitasok';
// 12-13 20:34 Laachi: a Beállítások saját fület kap (a Követés fejlécében alig volt megtalálható)
const TABS: { id: Tab; label: string; icon: IconName; on: IconName }[] = [
  { id: 'ma', label: 'Ma', icon: 'home', on: 'homeF' },
  { id: 'naptar', label: 'Naptár', icon: 'cal', on: 'calF' },
  { id: 'koves', label: 'Követés', icon: 'sliders', on: 'sliders' },
  { id: 'beallitasok', label: 'Beállítások', icon: 'gear', on: 'gear' },
];

function tabFromHash(): Tab {
  const h = window.location.hash.replace(/^#\/?/, '');
  return h === 'naptar' || h === 'koves' || h === 'beallitasok' ? h : 'ma';
}

export function App() {
  const [tab, setTab] = useState<Tab>(tabFromHash);
  const { state, reload } = useEvents();
  const { fav, toggle, setEvents } = useFavorites();
  const [settings] = useSettings();
  const [follow, saveFollow] = useFollow();
  useCalSync(follow, fav.events, saveFollow, setEvents);
  const [onboard, setOnboard] = useState(() => follow.items === null);
  // Tévén előbb a telefon követését kínáljuk; aki nem kéri, ugyanazt a választót kapja, mint a telefonon.
  const [welcome, setWelcome] = useState(IS_TV);
  const [linked, setLinked] = useState(() => (IS_TV ? eventFromHash(window.location.hash) : null));
  const [open, setOpen] = useState<SportEvent | null>(null);
  const [now, setNow] = useState(() => new Date());
  const [dark, setDark] = useState(() => isDark(settings.theme));

  useEffect(() => {
    const t = window.setInterval(() => setNow(new Date()), 60_000);
    return () => window.clearInterval(t);
  }, []);
  useEffect(() => {
    const h = () => {
      applyTheme(settings.theme);
      setDark(isDark(settings.theme));
    };
    h();
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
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
  }, [tab, onboard]);

  useEffect(() => {
    if (!IS_TV) return;
    const token = calToken(true);
    if (token) bridge()?.setToken(token);
    // A launcher kártyájáról futó appba érkező esemény
    (window as unknown as { __tvOpen?: (id: string) => void }).__tvOpen = setLinked;
    return startRemote();
  }, []);
  // Tévén mindig legyen kijelölt elem: indulás és első választás után az aktuális fül.
  const ready = !onboard;
  useEffect(() => {
    if (IS_TV && ready && !document.querySelector('dialog[open]')) document.querySelector<HTMLElement>('.nav a[aria-current="page"]')?.focus({ preventScroll: true });
  }, [ready]);
  const adopt = (d: DeviceState) => {
    saveFollow(d.follow);
    setEvents(d.favs);
    setOnboard(false);
  };

  const data = state.kind === 'ready' ? state.data : null;
  const extraTeams = useExtraTeams();
  useEffect(() => {
    if (!linked || !data) return;
    const e = data.events.find((x) => x.id === linked);
    if (e) setOpen(e);
    setLinked(null);
  }, [linked, data]);
  // 12-19 Laachi: kedvenc csapat. A katalógus az adatból (névváltozatok az azonos logóból); a mentett kedvencek kulcsai frissülnek.
  const teamCat = useMemo(() => (data ? teamCatalog(data.events, data.teams ?? []) : []), [data]);
  useEffect(() => {
    const f2 = refreshTeams(follow, teamCat);
    if (f2 !== follow) saveFollow(f2);
  }, [teamCat, follow, saveFollow]);
  const teamOf = useMemo(() => favTeamMatcher(follow.teams), [follow.teams]);
  // Csillagos = egyenként jelölt meccs + a kedvenc csapatok meccsei. Az értesítés a jövőbeli csapatmeccseket is megkapja.
  const teamFavIds = useMemo(() => {
    return data ? teamFavIds_(data.events, follow, now) : [];
    // a percenkénti óra nem számít, csak az adat és a kedvencek
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, teamOf]);
  const pushFavs = useMemo(() => [...new Set([...fav.events, ...teamFavIds])].slice(0, 300), [fav.events, teamFavIds]);
  usePushSync(follow, pushFavs);
  const visible = useMemo(() => makeVisible(follow), [follow]);
  // 12-18: élő állás csak a követett eseményekre (a böngésző kérdezi az ESPN-t, D1 nélkül).
  const followed = useMemo(() => (data ? data.events.filter(visible) : []), [data, visible]);
  const live = useLive(followed, now);
  const app: AppData | null = useMemo(() => {
    if (!data) return null;
    const evs = live.size ? data.events.map((e) => withLive(e, live.get(e.id))) : data.events;
    const favAll = new Set([...fav.events, ...teamFavIds]);
    return {
      ...buildView({ events: evs, broadcasts: data.broadcasts, teams: [...(data.teams ?? []), ...extraTeams] }, visible, favAll, now),
      sources: data.sources,
      generatedAt: data.generatedAt,
      now,
      today: budapestDate(now),
      dark,
      favs: favAll,
      toggleFav: (id: string) => toggle('events', id),
      openEvent: setOpen,
    };
  }, [data, live, extraTeams, visible, now, dark, fav, toggle, teamFavIds]);

  /** A meccs két csapata a részletlap „Csapatok” kártyájára: a katalógus tétele (minden névváltozattal), és kedvenc-e. */
  const sheetTeams = (e: SportEvent) => {
    const names = e.participants.length === 2 ? e.participants : [];
    if (names.length !== 2 || e.allDay) return [];
    const g = genderOf(e);
    return names.map((p) => {
      const k = teamKey(p.name);
      const t: FavTeam = teamCat.find((x) => x.sport === e.sport && x.g === g && x.keys.includes(k)) ?? { sport: e.sport, g, name: p.name, ...(p.logo ? { logo: p.logo } : {}), keys: [k] };
      return { t: { ...t, name: p.name }, p, on: (follow.teams ?? []).some((x) => sameTeam(x, t)), sub: `${g === 'w' ? 'Női' : 'Férfi'} ${sportById(e.sport).name.toLowerCase()}` };
    });
  };

  if (onboard) {
    if (welcome) return <TvWelcome onPaired={adopt} onSkip={() => setWelcome(false)} />;
    return (
      <main className="app">
        <Follow first dark={dark} follow={follow} save={saveFollow} onDone={() => setOnboard(false)} teams={teamCat} events={data?.events ?? []} now={now} />
      </main>
    );
  }

  return (
    <>
      <main className="app">
        {/* Az állapotsávnak fix helye van, így megjelenése nem tolja el a tartalmat. */}
        <div className="statusbar" role="status" aria-live="polite">
          {state.kind === 'ready' && state.offline && <span>Offline · utolsó adat {fmtAgo(state.data.generatedAt, now)}</span>}
        </div>
        {state.kind === 'loading' && (
          <div aria-busy="true" className="skel">
            <div className="skel-h" />
            <div className="skel-hero" />
            <div className="skel-row" />
            <div className="skel-row" />
          </div>
        )}
        {state.kind === 'error' && (
          <Empty art="offline" full title="Nem érjük el a naptárat" text={`${state.message} Ellenőrizd az internetkapcsolatot, majd próbáld újra.`} action={{ label: 'Újrapróbálás', onClick: () => void reload() }} />
        )}
        {tab === 'koves' && <Follow first={false} dark={dark} follow={follow} save={saveFollow} teams={teamCat} events={data?.events ?? []} now={now} />}
        {app && (
          <AppCtx.Provider value={app}>
            {tab === 'ma' && <Today />}
            {tab === 'naptar' && <Day />}
            {tab === 'beallitasok' && (IS_TV ? <TvSettings onPaired={adopt} /> : <Settings follow={follow} favs={fav.events} />)}
            <EventSheet
              ev={open ? withLive(open, live.get(open.id)) : null}
              broadcasts={open ? (app.bmap.get(open.id) ?? []) : []}
              favorite={open ? app.favs.has(open.id) : false}
              teamFav={open ? !!teamOf(open) : false}
              teams={open ? sheetTeams(open) : []}
              onToggleTeam={(t) => saveFollow(toggleTeam(follow, t))}
              now={now}
              dark={dark}
              onClose={() => setOpen(null)}
              onToggleFavorite={(e) => toggle('events', e.id)}
              matches={open ? (app.matches.get(open.id) ?? []) : []}
              onOpen={setOpen}
            />
          </AppCtx.Provider>
        )}
      </main>
      <nav className="nav" aria-label="Fő navigáció">
        {TABS.map((t) => {
          const cur = tab === t.id;
          return (
            <a
              key={t.id}
              href={`#/${t.id}`}
              aria-current={cur ? 'page' : undefined}
              aria-label={t.label}
              // Tévén a fülre lépés már vált, ahogy a Google TV appjaiban; az előzményekbe nem kerül be.
              onFocus={IS_TV && !cur ? () => window.location.replace(`#/${t.id}`) : undefined}
            >
              <Icon name={cur ? t.on : t.icon} />
              <span className="lbl" aria-hidden="true">{t.label}</span>
            </a>
          );
        })}
        {IS_TV && <TvClock />}
      </nav>
    </>
  );
}
