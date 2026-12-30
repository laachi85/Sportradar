import { teamFavIds as teamFavIds_ } from './lib/cards';
import { prepare, viewOf } from './lib/view';
import { Empty } from './components/Empty';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ApiEventsResponse, SportEvent } from '../shared/types';
import { budapestDate } from '../shared/time';
import { useEvents, useExtraTeams } from './lib/api';
import { AppCtx, type AppData } from './lib/appContext';
import { applyTheme, isDark, useFavorites, useSettings } from './lib/store';
import { usePushSync } from './lib/push';
import { calToken, useCalSync, type DeviceState } from './lib/calfeed';
import { makeVisible, refreshTeams, toggleTeam, useFollow } from './lib/follow';
import { favTeamMatcher, genderOf, sameTeam, teamCatalog, teamKey, type FavTeam, type TeamEntry } from '../shared/teams';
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
import { bridge, eventFromHash, IS_TV, offerPairing, setAsked } from './tv/mode';
import { recover, startRemote } from './tv/remote';
import { TvClock } from './tv/TvClock';
import { TvDay } from './tv/TvDay';
import { TvToday } from './tv/TvToday';
import { TvFollow } from './tv/TvFollow';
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

/** Tévén a csapatkatalógus csak akkor készül el, amikor kell (egy meccs lapja), és adatonként egyszer. */
const CATS = new WeakMap<ApiEventsResponse, TeamEntry[]>();
function catOf(data: ApiEventsResponse): TeamEntry[] {
  const c = CATS.get(data) ?? teamCatalog(data.events, data.teams ?? []);
  CATS.set(data, c);
  return c;
}

/** Amíg `hold`, az utolsó értéket adja: a Követésben kapcsolgatva a közben nem látható Ma és Naptár nem számolódik újra. */
function useHeld<T>(v: T, hold: boolean): T {
  const last = useRef(v);
  if (!hold) last.current = v;
  return last.current;
}

export function App() {
  const [tab, setTab] = useState<Tab>(tabFromHash);
  const { state, reload } = useEvents();
  const { fav, toggle, setEvents } = useFavorites();
  const [settings] = useSettings();
  const [follow, saveFollow] = useFollow();
  useCalSync(follow, fav.events, saveFollow, setEvents);
  const [onboard, setOnboard] = useState(() => follow.items === null);
  // Tévén a legelső képernyő a telefonnal való összekötés; aki nem kéri, a tévén választ, vagy a már meglévő választásával megy tovább.
  const [welcome, setWelcome] = useState(() => IS_TV && offerPairing() && !eventFromHash(window.location.hash));
  const [linked, setLinked] = useState(() => (IS_TV ? eventFromHash(window.location.hash) : null));
  const [open, setOpenEv] = useState<SportEvent | null>(null);
  // 12-27 Laachi: a tornából megnyitott meccsről a Vissza a torna lapjára visz, nem a főoldalra.
  const [trail, setTrail] = useState<SportEvent[]>([]);
  const setOpen = useCallback((e: SportEvent | null) => {
    setTrail([]);
    setOpenEv(e);
  }, []);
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
  const ready = !onboard && !welcome;
  useEffect(() => {
    if (IS_TV && ready && !document.querySelector('dialog[open]')) document.querySelector<HTMLElement>('.nav a[aria-current="page"]')?.focus({ preventScroll: true });
  }, [ready]);
  const adopt = (d: DeviceState) => {
    saveFollow(d.follow);
    setEvents(d.favs);
    setOnboard(false);
    setWelcome(false);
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
  const teamCat = useMemo(() => (data && !IS_TV ? catOf(data) : []), [data]);
  useEffect(() => {
    // A kulcsokat a telefon frissíti: a tévé csak három hét eseményeit ismeri.
    if (IS_TV) return;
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
  const prepared = useMemo(() => (data ? prepare({ events: data.events, broadcasts: data.broadcasts, teams: [...(data.teams ?? []), ...extraTeams] }) : []), [data, extraTeams]);
  const hold = IS_TV && tab === 'koves' && !open;
  const heldVisible = useHeld(visible, hold);
  const heldTeamFavs = useHeld(teamFavIds, hold);
  const app: AppData | null = useMemo(() => {
    if (!data) return null;
    const evs = live.size ? prepared.map((e) => withLive(e, live.get(e.id))) : prepared;
    const favAll = new Set([...fav.events, ...heldTeamFavs]);
    return {
      ...viewOf(evs, data.broadcasts, heldVisible, favAll, now),
      sources: data.sources,
      generatedAt: data.generatedAt,
      now,
      today: budapestDate(now),
      dark,
      favs: favAll,
      toggleFav: (id: string) => toggle('events', id),
      openEvent: setOpen,
    };
  }, [data, live, prepared, heldVisible, now, dark, fav, toggle, heldTeamFavs]);

  useEffect(() => {
    if (IS_TV) recover();
  }, [app]);

  /** A meccs két csapata a részletlap „Csapatok” kártyájára: a katalógus tétele (minden névváltozattal), és kedvenc-e. */
  const sheetTeams = (e: SportEvent) => {
    const names = e.participants.length === 2 ? e.participants : [];
    if (names.length !== 2 || e.allDay) return [];
    const g = genderOf(e);
    const cat = data && IS_TV ? catOf(data) : teamCat;
    return names.map((p) => {
      const k = teamKey(p.name);
      const t: FavTeam = cat.find((x) => x.sport === e.sport && x.g === g && x.keys.includes(k)) ?? { sport: e.sport, g, name: p.name, ...(p.logo ? { logo: p.logo } : {}), keys: [k] };
      return { t: { ...t, name: p.name }, p, on: (follow.teams ?? []).some((x) => sameTeam(x, t)), sub: `${g === 'w' ? 'Női' : 'Férfi'} ${sportById(e.sport).name.toLowerCase()}` };
    });
  };

  if (welcome)
    return (
      <TvWelcome
        has={!onboard}
        onPaired={adopt}
        onSkip={() => {
          setAsked();
          setWelcome(false);
        }}
      />
    );
  if (onboard) {
    return (
      <main className="app">
        {IS_TV ? (
          <TvFollow first dark={dark} follow={follow} save={saveFollow} onDone={() => setOnboard(false)} />
        ) : (
          <Follow first dark={dark} follow={follow} save={saveFollow} onDone={() => setOnboard(false)} teams={teamCat} events={data?.events ?? []} now={now} />
        )}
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
        {tab === 'koves' && IS_TV && <TvFollow first={false} dark={dark} follow={follow} save={saveFollow} />}
        {tab === 'koves' && !IS_TV && <Follow first={false} dark={dark} follow={follow} save={saveFollow} teams={teamCat} events={data?.events ?? []} now={now} />}
        {app && (
          <AppCtx.Provider value={app}>
            {tab === 'ma' && (IS_TV ? <TvToday /> : <Today />)}
            {tab === 'naptar' && (IS_TV ? <TvDay /> : <Day />)}
            {tab === 'beallitasok' && (IS_TV ? <TvSettings onPaired={adopt} /> : <Settings follow={follow} favs={fav.events} />)}
            <EventSheet
              ev={open ? withLive(open, live.get(open.id) ?? app.events.find((e) => e.id === open.id)?.live) : null}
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
              onOpen={(e) => {
                if (open) setTrail([...trail, open]);
                setOpenEv(e);
              }}
              onBack={
                trail.length
                  ? () => {
                      setOpenEv(trail[trail.length - 1]!);
                      setTrail(trail.slice(0, -1));
                    }
                  : undefined
              }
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
              // Tévén a fülre lépés már vált, ahogy a Google TV appjaiban (tv/remote.ts).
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
