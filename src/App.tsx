import { enrichSides, huNations, mergeCompetitions, mergeJointTennis, tvWindowMatches } from './lib/merge';
import { Empty } from './components/Empty';
import { isSubEvent, parentIdOf } from '../shared/catalog';
import { useEffect, useMemo, useState } from 'react';
import type { Broadcast, SportEvent } from '../shared/types';
import { budapestDate } from '../shared/time';
import { addTvStages } from './lib/title';
import { broadcastsByEvent, useEvents, useExtraTeams } from './lib/api';
import { AppCtx, type AppData } from './lib/appContext';
import { applyTheme, isDark, useFavorites, useSettings } from './lib/store';
import { usePushSync } from './lib/push';
import { useCalSync } from './lib/calfeed';
import { makeVisible, refreshTeams, toggleTeam, useFollow } from './lib/follow';
import { favTeamMatcher, genderOf, sameTeam, teamCatalog, teamKey, type FavTeam } from '../shared/teams';
import { sportById } from '../shared/catalog';
import { fmtAgo } from './lib/format';
import { useLive, withLive } from './lib/live';
import { EventSheet } from './components/EventSheet';
import { Icon, currentPair } from './components/ui';
import type { IconName } from './lib/icons';
import { Today } from './views/Today';
import { Day } from './views/Day';
import { Follow } from './views/Follow';
import { Settings } from './views/Settings';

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
  const { fav, toggle } = useFavorites();
  const [settings] = useSettings();
  const [follow, saveFollow] = useFollow();
  useCalSync(follow);
  const [onboard, setOnboard] = useState(() => follow.items === null);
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

  const go = (t: Tab) => {
    window.location.hash = `/${t}`;
  };

  const data = state.kind === 'ready' ? state.data : null;
  const extraTeams = useExtraTeams();
  // 12-19 Laachi: kedvenc csapat. A katalógus az adatból (névváltozatok az azonos logóból); a mentett kedvencek kulcsai frissülnek.
  const teamCat = useMemo(() => (data ? teamCatalog(data.events, data.teams ?? []) : []), [data]);
  useEffect(() => {
    const f2 = refreshTeams(follow, teamCat);
    if (f2 !== follow) saveFollow(f2);
  }, [teamCat, follow, saveFollow]);
  const teamOf = useMemo(() => favTeamMatcher(follow.teams), [follow.teams]);
  // Csillagos = egyenként jelölt meccs + a kedvenc csapatok meccsei. Az értesítés a jövőbeli csapatmeccseket is megkapja.
  const teamFavIds = useMemo(() => {
    if (!data || !follow.teams?.length) return [] as string[];
    const from = new Date(now.getTime() - 3 * 3600_000).toISOString();
    return data.events.filter((e) => e.start >= from && teamOf(e)).sort((a, b) => a.start.localeCompare(b.start)).map((e) => e.id);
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
    const joint = mergeJointTennis(addTvStages(huNations(enrichSides(evs, [...(data.teams ?? []), ...extraTeams])), data.broadcasts).filter(visible));
    const merged = mergeCompetitions(joint.events);
    const sorted = merged.events.sort((a, b) => a.start.localeCompare(b.start));
    const matches = new Map<string, SportEvent[]>();
    for (const e of sorted) {
      const p0 = parentIdOf(e.id);
      const p = p0 ? (joint.alias.get(p0) ?? p0) : null;
      if (p) matches.set(p, [...(matches.get(p) ?? []), e]);
    }
    // A verseny napi TV-adása megkapja az adás idejére eső meccseket (kártya és részletlap).
    for (const [tv, comp] of merged.tvComp) {
      const ev = sorted.find((x) => x.id === tv);
      const list = ev ? tvWindowMatches(ev, matches.get(comp) ?? [], now.getTime()) : [];
      if (list.length) matches.set(tv, list);
    }
    // 12-14: a kiemelt (külön kártyás) meccs megkapja az adás csatornáját; amíg az adás épp őt mutatná, az adás kártyája
    // nem jelenik meg külön, hogy ugyanaz a meccs ne legyen kétszer.
    const favAll = new Set([...fav.events, ...teamFavIds]);
    const extraB: Broadcast[] = [];
    const hideTv = new Set<string>();
    const today = budapestDate(now);
    for (const [tv, list] of matches) {
      if (!merged.tvComp.has(tv)) continue;
      const own = data.broadcasts.filter((b) => b.eventId === tv);
      // 12-19: a kedvenc torna-meccs ugyanígy jár el, mint a kiemelt: megkapja a csatornát, és amíg az adás kártyája épp őt
      // mutatná, a kártya nem jelenik meg külön (Laachi: az adás kártyája a műsor szerint frissül, ne legyen kétszer).
      const own2 = (m: SportEvent) => m.featured || favAll.has(m.id);
      for (const m of list) if (own2(m)) for (const b of own) extraB.push({ ...b, eventId: m.id });
      const cur = currentPair(list, now.getTime(), today)?.m;
      if (cur && own2(cur)) hideTv.add(tv);
    }
    return {
      // A közvetítés kártyája a meccs idejét mutatja, a sorrend is ahhoz igazodik (20:15-ös meccs a 20:00-s után).
      events: sorted
        // 12-19 Laachi: a kedvenc (csillagos vagy kedvenc játékos/csapat) torna-meccse saját sort kap, nem csak a torna kártyáján látszik.
        .filter((e) => (!isSubEvent(e.id) || e.featured || favAll.has(e.id)) && !hideTv.has(e.id))
        .map((e) => ({ e, t: currentPair(matches.get(e.id), now.getTime(), today)?.m.start ?? e.start }))
        .sort((a, b) => a.t.localeCompare(b.t))
        .map((x) => x.e),
      matches,
      covered: merged.coveredDays,
      bmap: broadcastsByEvent(extraB.length ? [...data.broadcasts, ...extraB] : data.broadcasts),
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
            {tab === 'beallitasok' && <Settings follow={follow} />}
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
            <a key={t.id} href={`#/${t.id}`} aria-current={cur ? 'page' : undefined} aria-label={t.label}>
              <Icon name={cur ? t.on : t.icon} />
              <span className="lbl" aria-hidden="true">{t.label}</span>
            </a>
          );
        })}
      </nav>
    </>
  );
}
