import { memo, useCallback, useDeferredValue, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { CATALOG, ITEMS, SECTION_LABEL, TV_LABEL, isFull, setAllLeagues, setEverything, setGroup, setLeagues, toggleFavOnly, toggleItem, toggleLeague, toggleTeam, toggleTv, tvNote, tvSeriesOf, type FollowItem, type FollowState, type League, type Section } from '../lib/follow';
import { FILL } from '../lib/ui';
import { Crest, Icon, SportGlyph } from '../components/ui';
import { leagueMark } from '../views/Follow';
import { sameTeam, sideNoun, type FavTeam, type TeamEntry } from '../../shared/teams';
import { sportById } from '../../shared/catalog';

/**
 * Sportválasztó távirányítóra. Bal oldalt a csoportok (rálépve vált), jobbra csak a kijelölt csoport tételei; ugyanez az elrendezés
 * a sportágak versenyeinél. A kapcsolás azonnal látszik; a mentés (és vele az app többi része) akkor fut, amikor megálltál.
 */

const SAVE_MS = 1200;
const MINE = 'mine';
const SEARCH = 'search';

const norm = (x: string) => x.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
const TEXT = new Map(ITEMS.map((s) => [s.id, norm(`${s.name} ${s.org} ${s.note ?? ''}`)]));
const LEAGUES = ITEMS.flatMap((s) => (s.lg.length > 1 ? s.lg.map((l) => ({ s, l, text: norm(`${l.label} ${s.name}`) })) : []));

type Act = (fn: (f: FollowState) => FollowState) => void;

/** Hány verseny van kiválasztva a sportágban (az Egyéb TV-közvetítések sorral együtt). */
export function leagueCount(f: FollowState, s: FollowItem): { n: number; all: number } {
  const tv = tvSeriesOf(s).length > 0;
  const all = s.lg.length + (tv ? 1 : 0);
  if (!f.items?.includes(s.id)) return { n: 0, all };
  return { n: (f.leagues[s.id]?.length ?? s.lg.length) + (tv && !f.tvOff?.includes(s.id) ? 1 : 0), all };
}

const Check = ({ on }: { on: boolean }) => (
  <span className={`tf-c${on ? ' on' : ''}`} aria-hidden="true">
    {on && <Icon name="check" />}
  </span>
);

const Sport = memo(function Sport({ s, on, n, all, act, open }: { s: FollowItem; on: boolean; n: number; all: number; act: Act; open: (id: string) => void }) {
  const more = s.lg.length > 1;
  return (
    <div className={`tf-s${on ? ' on' : ''}${more ? ' more' : ''}`} style={{ '--sc': FILL[s.sport] } as CSSProperties}>
      <button type="button" className="tf-t" aria-pressed={on} onClick={() => act((f) => toggleItem(f, s.id))}>
        <span className="tf-i">
          <SportGlyph e={{ sport: s.sport, series: s.only?.[0] ?? s.id }} />
        </span>
        <b>{s.name}</b>
        <Check on={on} />
      </button>
      {more && (
        <button type="button" className="tf-m" aria-label={`${s.name} versenyei: ${on ? `${n} / ${all} kiválasztva` : `${all} verseny`}`} onClick={() => open(s.id)}>
          <span>
            <b className="tnum">{on ? `${n} / ${all}` : all}</b>
            <small>verseny</small>
          </span>
          <Icon name="caret" />
        </button>
      )}
    </div>
  );
});

const marks = new WeakMap<League, ReturnType<typeof leagueMark>>();
const markOf = (s: FollowItem, l: League) => {
  const m = marks.get(l) ?? leagueMark(s, l);
  marks.set(l, m);
  return m;
};

const LeagueTile = memo(function LeagueTile({ s, l, on, dark, sub, act }: { s: FollowItem; l: League; on: boolean; dark: boolean; sub?: boolean; act: Act }) {
  const m = markOf(s, l);
  const k = m.logo ? Math.min(1, 40 / m.w, 32 / m.h) : 1;
  return (
    <button type="button" className={`tf-l${on ? ' on' : ''}`} aria-pressed={on} onClick={() => act((f) => (f.items?.includes(s.id) ? toggleLeague(f, s.id, l.label) : setLeagues(f, s.id, [l.label], true)))}>
      <span className="tf-lm" aria-hidden="true">
        {m.logo ? <img src={dark ? m.logo.dark : m.logo.light} alt="" width={Math.round(m.w * k)} height={Math.round(m.h * k)} decoding="async" /> : <SportGlyph e={{ sport: m.sport, series: m.series }} />}
      </span>
      <span className="tf-lt">
        {l.label}
        {sub && <small>{s.name}</small>}
      </span>
      <Check on={on} />
    </button>
  );
});

const Team = memo(function Team({ t, on, dark, act }: { t: FavTeam; on: boolean; dark: boolean; act: Act }) {
  const sub = `${sportById(t.sport).name}, ${t.g === 'w' ? 'női' : 'férfi'}`;
  return (
    <button type="button" className="tf-l tf-team on" aria-pressed={on} aria-label={`${t.name}, ${sub}: ${on ? 'kedvenc' : 'nem kedvenc'}`} onClick={() => act((f) => toggleTeam(f, t))}>
      <span className="tf-lm" aria-hidden="true">
        {t.logo ? <Crest p={{ name: t.name, logo: t.logo }} size={32} onDark={dark} /> : <SportGlyph e={{ sport: t.sport, series: t.sport }} />}
      </span>
      <span className="tf-lt">
        {t.name}
        <small>{sub}</small>
      </span>
      <span className={`tf-star${on ? ' on' : ''}`} aria-hidden="true">
        <Icon name={on ? 'starF' : 'star'} />
      </span>
    </button>
  );
});

/** A jobb oldal fejléce: cím, visszavonás és a Mind be/ki (fix helyen és szélességgel). */
function Head({ title, note, all, onAll, undo }: { title: string; note?: string; all?: boolean; onAll?: () => void; undo?: (() => void) | null }) {
  return (
    <div className="tf-h">
      <h2>{title}</h2>
      {note && <p>{note}</p>}
      {undo && (
        <button type="button" className="tf-b" onClick={undo}>
          <Icon name="undo" />
          Visszavonás
        </button>
      )}
      {onAll && (
        <button type="button" className="tf-b tf-all" onClick={onAll}>
          {all ? 'Mind ki' : 'Mind be'}
        </button>
      )}
    </div>
  );
}

interface Entry {
  id: string;
  label: string;
  count?: string;
  icon?: 'search' | 'check';
}
function List({ label, items, sel, pick }: { label: string; items: Entry[]; sel: string; pick: (id: string) => void }) {
  return (
    <div className="tf-list" data-tv-pane="list" role="group" aria-label={label}>
      {items.map((x) => (
        <button key={x.id} type="button" className="tf-g" aria-current={x.id === sel ? 'true' : undefined} onFocus={() => x.id !== sel && pick(x.id)} onClick={() => pick(x.id)}>
          <span>{x.label}</span>
          {x.count && <small className="tnum">{x.count}</small>}
        </button>
      ))}
    </div>
  );
}

const SECS: Section[] = ['hun', 'world', 'europe', 'pro'];

/** Egy sportág versenyei, ugyanazzal a két oszloppal. Sok versenynél a szakaszok közül indul, nem az összesből. */
function Leagues({ s, f, dark, act, bulk, undo, onClose }: { s: FollowItem; f: FollowState; dark: boolean; act: Act; bulk: Act; undo: (() => void) | null; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const on = !!f.items?.includes(s.id);
  const chosen = useMemo(() => new Set(on ? (f.leagues[s.id] ?? s.lg.map((l) => l.label)) : []), [on, f.leagues, s]);
  const hasTv = tvSeriesOf(s).length > 0;
  const tvOn = on && hasTv && !f.tvOff?.includes(s.id);
  const mine = (f.teams ?? []).filter((t) => t.sport === s.sport);
  const secs = SECS.filter((x) => s.lg.some((l) => l.sec === x));
  const { n, all } = leagueCount(f, s);
  const items: Entry[] = [
    { id: 'all', label: 'Minden verseny', count: `${n}/${all}` },
    ...secs.map((x) => {
      const ls = s.lg.filter((l) => l.sec === x);
      return { id: x, label: x === 'pro' ? 'Ligák, sorozatok' : SECTION_LABEL[x], count: `${ls.filter((l) => chosen.has(l.label)).length}/${ls.length}` };
    }),
    ...(hasTv || mine.length ? [{ id: 'other', label: 'Egyéb', count: hasTv ? `${tvOn ? 1 : 0}/1` : undefined }] : []),
  ];
  const [sel, setSel] = useState<string>(all > 24 ? secs[0]! : 'all');
  useLayoutEffect(() => {
    const d = ref.current!;
    d.showModal();
    d.querySelector<HTMLElement>('.tf-g[aria-current]')?.focus({ preventScroll: true });
  }, []);
  const shown = sel === 'all' ? secs : secs.filter((x) => x === sel);
  const labels = s.lg.filter((l) => shown.includes(l.sec)).map((l) => l.label);
  const full = sel === 'all' ? on && isFull(f, s.id) : labels.every((l) => chosen.has(l));
  const setAll = () =>
    bulk((x) => {
      if (sel !== 'all') return setLeagues(x, s.id, labels, !full);
      return setAllLeagues(x.items?.includes(s.id) ? x : toggleItem(x, s.id), s.id, !full);
    });
  const only = !!f.favOnly?.includes(s.id);
  return (
    <dialog ref={ref} className="tf-d" aria-labelledby="tf-dh" style={{ '--sc': FILL[s.sport] } as CSSProperties} onClose={onClose}>
      <header className="tf-dt">
        <span className="tf-i">
          <SportGlyph e={{ sport: s.sport, series: s.only?.[0] ?? s.id }} />
        </span>
        <h1 id="tf-dh">{s.name}</h1>
        <p>{s.org}</p>
      </header>
      <div className="tf">
        <List label="Szakaszok" items={items} sel={sel} pick={setSel} />
        <div className="tf-p" data-tv-pane="grid" key={sel}>
          <Head title={items.find((x) => x.id === sel)!.label} all={full} onAll={sel === 'other' ? undefined : setAll} undo={undo} />
          <div className="tf-grid l">
            {shown.map((x) => [
              shown.length > 1 && (
                <h3 key={x} className="a-cap">
                  {SECTION_LABEL[x]}
                </h3>
              ),
              ...s.lg.filter((l) => l.sec === x).map((l) => <LeagueTile key={l.label} s={s} l={l} on={chosen.has(l.label)} dark={dark} act={act} />),
            ])}
            {(sel === 'all' || sel === 'other') && (hasTv || mine.length > 0) && shown.length > 1 && <h3 className="a-cap">Egyéb</h3>}
            {(sel === 'all' || sel === 'other') && hasTv && (
              <button type="button" className={`tf-l w${tvOn ? ' on' : ''}`} aria-pressed={tvOn} onClick={() => act((x) => toggleTv(x.items?.includes(s.id) ? x : setLeagues(x, s.id, [], true), s.id))}>
                <span className="tf-lm" aria-hidden="true">
                  <Icon name="tv" />
                </span>
                <span className="tf-lt">
                  {TV_LABEL}
                  <small>{tvNote(s)}</small>
                </span>
                <Check on={tvOn} />
              </button>
            )}
            {(sel === 'all' || sel === 'other') && mine.length > 0 && (
              <button type="button" className={`tf-l w${only ? ' on' : ''}`} aria-pressed={only} onClick={() => act((x) => toggleFavOnly(x, s.id))}>
                <span className="tf-lm" aria-hidden="true">
                  <Icon name="starF" />
                </span>
                <span className="tf-lt">
                  {`Csak a kedvenc ${sideNoun(s.sport)}${mine.length > 1 ? 'aim' : 'om'}`}
                  <small>{`${mine.map((t) => t.name).join(', ')}: csak az ő meccsei látszanak, a versenyek szünetelnek.`}</small>
                </span>
                <Check on={only} />
              </button>
            )}
          </div>
        </div>
      </div>
    </dialog>
  );
}

/** A teljes csapatlista a kereső első megnyitásakor töltődik, külön szálon; addig (és hiba esetén) a sportágak és ligák kereshetők. */
let catalog: TeamEntry[] | null = null;
function useCatalog(): { cat: TeamEntry[]; state: 'load' | 'ok' | 'error' } {
  const [st, setSt] = useState<{ cat: TeamEntry[]; state: 'load' | 'ok' | 'error' }>(() => ({ cat: catalog ?? [], state: catalog ? 'ok' : 'load' }));
  useEffect(() => {
    if (catalog) return;
    const fail = () => setSt({ cat: [], state: 'error' });
    let w: Worker;
    try {
      w = new Worker(new URL('./teams.worker.ts', import.meta.url), { type: 'module' });
    } catch {
      return fail();
    }
    w.onmessage = (e: MessageEvent<TeamEntry[]>) => {
      catalog = e.data;
      setSt({ cat: catalog, state: 'ok' });
      w.terminate();
    };
    w.onerror = fail;
    return () => w.terminate();
  }, []);
  return st;
}

function Search({ f, dark, act, open }: { f: FollowState; dark: boolean; act: Act; open: (id: string) => void }) {
  const [q, setQ] = useState('');
  const nq = norm(useDeferredValue(q).trim());
  const { cat, state } = useCatalog();
  // A levett kedvenc a helyén marad, amíg itt vagy, így egy téves gombnyomás visszavonható.
  const [seen, setSeen] = useState<FavTeam[]>(f.teams ?? []);
  const favs = f.teams ?? [];
  const extra = favs.filter((t) => !seen.some((x) => sameTeam(x, t)));
  if (extra.length) setSeen([...seen, ...extra]);
  const sports = nq.length >= 2 ? ITEMS.filter((s) => TEXT.get(s.id)!.includes(nq)).slice(0, 6) : [];
  const leagues = nq.length >= 2 ? LEAGUES.filter((x) => norm(x.l.label).includes(nq)).slice(0, 12) : [];
  const teams = useMemo(() => (nq.length >= 3 ? cat.filter((t) => norm(t.name).includes(nq) || t.keys.some((k) => k.includes(nq))).slice(0, 12) : []), [cat, nq]);
  const isFav = (t: FavTeam) => favs.some((x) => sameTeam(x, t));
  return (
    <>
      <label className="tf-q">
        <Icon name="search" />
        <span className="sr-only">Keresés</span>
        <input type="search" placeholder="Sportág, verseny, csapat vagy játékos" value={q} autoComplete="off" enterKeyHint="search" onChange={(e) => setQ(e.target.value)} />
      </label>
      {!nq ? (
        <>
          <h3 className="a-cap">Kedvenc csapatok, játékosok</h3>
          {seen.length ? (
            <div className="tf-grid">
              {seen.map((t) => (
                <Team key={`${t.sport}|${t.g}|${t.keys[0]}`} t={t} on={isFav(t)} dark={dark} act={act} />
              ))}
            </div>
          ) : (
            <p className="tf-e">Még nincs kedvenced. Keresd meg a nevét, vagy jelöld meg egy meccs lapján.</p>
          )}
        </>
      ) : (
        <>
          {sports.length > 0 && (
            <>
              <h3 className="a-cap">Sportágak</h3>
              <Sports list={sports} f={f} act={act} open={open} />
            </>
          )}
          {leagues.length > 0 && (
            <>
              <h3 className="a-cap">Versenyek</h3>
              <div className="tf-grid">
                {leagues.map(({ s, l }) => (
                  <LeagueTile key={`${s.id}|${l.label}`} s={s} l={l} sub on={!!f.items?.includes(s.id) && (f.leagues[s.id]?.includes(l.label) ?? true)} dark={dark} act={act} />
                ))}
              </div>
            </>
          )}
          {teams.length > 0 && (
            <>
              <h3 className="a-cap">Csapatok, játékosok</h3>
              <div className="tf-grid">
                {teams.map((t) => (
                  <Team key={`${t.sport}|${t.g}|${t.keys[0]}`} t={t} on={isFav(t)} dark={dark} act={act} />
                ))}
              </div>
            </>
          )}
          {state !== 'ok' && nq.length >= 3 && <p className="tf-e">{state === 'load' ? 'A csapatok listája még töltődik…' : 'A csapatok listája most nem érhető el. A sportágak és versenyek kereshetők.'}</p>}
          {state === 'ok' && !sports.length && !leagues.length && !teams.length && <p className="tf-e">{`Nincs találat erre: „${q.trim()}”. Próbáld rövidebben.`}</p>}
        </>
      )}
    </>
  );
}

function Sports({ list, f, act, open }: { list: FollowItem[]; f: FollowState; act: Act; open: (id: string) => void }) {
  return (
    <div className="tf-grid">
      {list.map((s) => {
        const { n, all } = leagueCount(f, s);
        return <Sport key={s.id} s={s} on={!!f.items?.includes(s.id)} n={n} all={all} act={act} open={open} />;
      })}
    </div>
  );
}

export function TvFollow({ first, follow, save, onDone, dark }: { first: boolean; follow: FollowState; save: (f: FollowState) => void; onDone?: () => void; dark: boolean }) {
  const [f, setF] = useState(follow);
  const [sel, setSel] = useState(first ? 'Csapatsportok' : MINE);
  const [open, setOpen] = useState<string | null>(null);
  const [undo, setUndo] = useState<FollowState | null>(null);
  // A „Követett sportok” a belépéskori lista: a kikapcsolt sportág a helyén marad, visszakapcsolható.
  const [kept, setKept] = useState<string[]>(follow.items ?? []);
  const root = useRef<HTMLDivElement>(null);

  // Mentés a háttérben
  const cur = useRef(f);
  const saved = useRef(follow);
  const saver = useRef(save);
  saver.current = save;
  const timer = useRef(0);
  const flush = useCallback(() => {
    window.clearTimeout(timer.current);
    if (cur.current === saved.current) return;
    saved.current = cur.current;
    saver.current(cur.current);
  }, []);
  const put = useCallback(
    (n: FollowState) => {
      cur.current = n;
      setF(n);
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(flush, SAVE_MS);
    },
    [flush],
  );
  useEffect(() => {
    const hide = () => document.visibilityState !== 'visible' && flush();
    // Megelőzi a szinkron figyelőjét, így kilépéskor már a friss követés megy fel.
    document.addEventListener('visibilitychange', hide, true);
    return () => {
      document.removeEventListener('visibilitychange', hide, true);
      flush();
    };
  }, [flush]);
  // A telefonon közben történt változás átvétele, ha itt nincs mentésre váró.
  useEffect(() => {
    if (follow === saved.current || cur.current !== saved.current) return;
    saved.current = follow;
    cur.current = follow;
    setF(follow);
    setKept(follow.items ?? []);
  }, [follow]);

  const act = useCallback<Act>(
    (fn) => {
      setUndo(null);
      put(fn(cur.current));
    },
    [put],
  );
  const bulk = useCallback<Act>(
    (fn) => {
      const before = cur.current;
      put(fn(before));
      setUndo(before);
    },
    [put],
  );
  const doUndo = undo
    ? () => {
        put(undo);
        setUndo(null);
        // A gomb eltűnik, a kijelölés a szomszédjára kerül.
        ([...document.querySelectorAll<HTMLElement>('.tf-all')].pop() ?? null)?.focus({ preventScroll: true });
      }
    : null;
  const pick = useCallback((id: string) => {
    setSel(id);
    setUndo(null);
    if (id === MINE) setKept(cur.current.items ?? []);
  }, []);

  useEffect(() => {
    if (first) root.current?.querySelector<HTMLElement>('.tf-g[aria-current]')?.focus({ preventScroll: true });
  }, [first]);

  const on = useMemo(() => new Set(f.items ?? []), [f.items]);
  const items: Entry[] = [
    { id: MINE, label: 'Követett sportok', count: String(on.size) },
    { id: SEARCH, label: 'Keresés, kedvencek', count: f.teams?.length ? String(f.teams.length) : undefined },
    ...CATALOG.map((g) => ({ id: g.g, label: g.g, count: `${g.items.filter((s) => on.has(s.id)).length}/${g.items.length}` })),
  ];
  const group = CATALOG.find((g) => g.g === sel);
  const everything = sel === MINE && ITEMS.every((s) => isFull(f, s.id));
  const mine = ITEMS.filter((s) => kept.includes(s.id) || on.has(s.id));
  const sport = open ? ITEMS.find((s) => s.id === open) : null;
  const n = on.size;

  return (
    <div className={`tf-w${first ? ' first' : ''}`} ref={root}>
      {first ? (
        <header className="tf-top">
          <h1>Mit követsz?</h1>
          <button type="button" className="btn-main" data-tv-top disabled={!n} onClick={() => { flush(); onDone?.(); }}>
            {n ? `Kezdjük · ${n} sportág` : 'Válassz legalább egyet'}
          </button>
        </header>
      ) : (
        <h1 className="sr-only">Követés</h1>
      )}
      <div className="tf">
        <List label="Csoportok" items={items} sel={sel} pick={pick} />
        <div className="tf-p" data-tv-pane="grid" key={sel}>
          {group && (
            <>
              <Head title={group.g} all={group.items.every((s) => isFull(f, s.id))} onAll={() => bulk((x) => { const ids = group.items.map((s) => s.id); return setGroup(x, ids, !ids.every((id) => isFull(x, id))); })} undo={doUndo} />
              <Sports list={group.items} f={f} act={act} open={setOpen} />
            </>
          )}
          {sel === MINE && (
            <>
              <Head title="Minden sport" all={everything} onAll={() => bulk((x) => setEverything(x, !everything))} undo={doUndo} />
              {mine.length ? <Sports list={mine} f={f} act={act} open={setOpen} /> : <p className="tf-e">Még nem követsz sportágat. Bal oldalt válassz egy csoportot, és jobbra lépve kapcsold be, ami érdekel.</p>}
            </>
          )}
          {sel === SEARCH && <Search f={f} dark={dark} act={act} open={setOpen} />}
        </div>
      </div>
      {sport && <Leagues key={sport.id} s={sport} f={f} dark={dark} act={act} bulk={bulk} undo={doUndo} onClose={() => { setOpen(null); setUndo(null); }} />}
    </div>
  );
}
