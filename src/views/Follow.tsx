import { Fragment, useRef, useState } from 'react';
import { Empty } from '../components/Empty';
import { CATALOG, ITEMS, SECTION_LABEL, type FollowItem, type FollowState, type League, isFull, setAllLeagues, setEverything, setGroup, toggleItem, toggleLeague, toggleTv, tvSeriesOf, tvNote, TV_LABEL } from '../lib/follow';
import { FILL, orgLogo, orgRatio } from '../lib/ui';
import { Crest, Icon, SportGlyph, orgSize } from '../components/ui';
import { toggleFavOnly, toggleTeam } from '../lib/follow';
import { favTeamMatcher, sameTeam, sideNoun, sidesHeading, sidesOf, teamKey, type FavTeam, type TeamEntry } from '../../shared/teams';
import { SERIES, sportById } from '../../shared/catalog';
import type { SportEvent } from '../../shared/types';
import { addDays, budapestDate } from '../../shared/time';
import { fmtDayShort, fmtTime } from '../lib/format';

const norm = (x: string) => x.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

interface Props {
  first: boolean;
  follow: FollowState;
  save: (f: FollowState) => void;
  onDone?: () => void;
  dark: boolean;
  /** 12-19 Laachi: a csapatkatalógus (keresés) és az események (a kedvenc következő meccse). */
  teams?: TeamEntry[];
  events?: SportEvent[];
  now?: Date;
}

const gLabel = (t: FavTeam) => (t.g === 'w' ? 'női' : 'férfi');

/** A kedvenc csapat sora a Követésben: logó, név, alatta sportág · nem · következő meccs (vagy a versenyei). */
function TeamRow({ t, on, sub, dark, onToggle }: { t: FavTeam; on: boolean; sub: string; dark: boolean; onToggle: () => void }) {
  return (
    <button type="button" className={`f2-l fv-l${on ? ' on' : ''}`} aria-pressed={on} aria-label={`${t.name}, ${sub}: ${on ? `kedvenc ${sideNoun(t.sport)}, koppintással leveszed` : `kedvenc ${sideNoun(t.sport)}nak jelölöm`}`} onClick={onToggle}>
      <span className="f2-lm" aria-hidden="true">
        {t.logo ? <Crest p={{ name: t.name, logo: t.logo }} size={32} onDark={dark} /> : <SportGlyph e={{ sport: t.sport, series: t.sport }} />}
      </span>
      <span className="f2-lt">
        {t.name}
        <small>{sub}</small>
      </span>
      <b className={`fv-star${on ? ' on' : ''}`} aria-hidden="true">
        <Icon name={on ? 'starF' : 'star'} />
      </b>
    </button>
  );
}

/** Követés: csoportok, kereső, versenyenkénti választás. Első induláskor teljes képernyő „Kezdjük” gombbal. */
export function Follow({ first, follow, save, onDone, dark, teams: cat = [], events = [], now = new Date() }: Props) {
  const [q, setQ] = useState('');
  const qRef = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState<string | null>(null);
  // 21:11 Laachi: egy gomb, ami minden kapcsolót kikapcsol; visszavonható, amíg nem változtatsz mást.
  const [undo, setUndo] = useState<FollowState | null>(null);
  const on = new Set(follow.items ?? []);
  const nq = norm(q.trim());
  const groups = CATALOG.map((g) => ({ g: g.g, items: g.items.filter((s) => !nq || norm(`${s.name} ${s.org} ${s.note ?? ''} ${s.lg.map((l) => l.label).join(' ')}`).includes(nq)) })).filter((g) => g.items.length);
  const n = on.size;
  const favs = follow.teams ?? [];
  const isFav = (t: FavTeam) => favs.some((x) => sameTeam(x, t));
  const today = budapestDate(now);
  const comps = (t: FavTeam) => {
    const c = cat.find((x) => sameTeam(x, t) || (x.sport === t.sport && x.g === t.g && x.keys.includes(t.keys[0]!)));
    // a sportág és a nem már elöl áll: „Női kézilabda K&H Liga (NB I), Magyar Kupa” → „K&H Liga (NB I)”
    const sp = sportById(t.sport).name.toLowerCase();
    const strip = (n: string) => n.replace(new RegExp(`^(férfi |női )?${sp} `, 'i'), '').replace(/,(?![^(]*\))\s.*$/, '');
    return [...new Set((c?.series ?? []).map((id) => SERIES.find((x) => x.id === id)).filter((x) => x && !x.tvOnly).map((x) => strip(x!.name)))].slice(0, 2).join(', ');
  };
  /** „ma 18:00, Vasas SC ellen” – a következő meccs; ha nincs, a versenyei. */
  const nextOf = (t: FavTeam) => {
    const m = favTeamMatcher([t]);
    const from = new Date(now.getTime() - 2 * 3600_000).toISOString();
    const e = events.filter((x) => !x.allDay && x.start >= from && m(x)).sort((a, b) => a.start.localeCompare(b.start))[0];
    if (!e) return comps(t);
    const d = budapestDate(new Date(e.start));
    const day = d === today ? 'ma' : d === addDays(today, 1) ? 'holnap' : fmtDayShort(d);
    const opp = sidesOf(e).find((x) => !t.keys.includes(teamKey(x)));
    return `${day} ${fmtTime(e.start)}${opp ? `, ${opp} ellen` : ''}`;
  };
  const subOf = (t: FavTeam, rest: string) => [sportById(t.sport).name, gLabel(t), rest].filter(Boolean).join(' · ');
  // A kereső csapatot is talál (3 betűtől), sportáganként és nemenként külön sorban.
  const teamHits =
    nq.length >= 3
      ? cat
          .filter((t) => norm(t.name).includes(nq) || t.keys.some((k) => k.includes(nq)))
          .slice(0, 8)
      : [];
  const allOn = ITEMS.every((s) => isFull(follow, s.id));

  const row = (s: FollowItem) => {
    const isOn = on.has(s.id);
    const sel = follow.leagues[s.id] ?? s.lg.map((l) => l.label);
    const exp = open === s.id && s.lg.length > 1;
    const hasTv = tvSeriesOf(s).length > 0;
    const tvOn = hasTv && !follow.tvOff?.includes(s.id);
    const nSel = sel.length + (tvOn ? 1 : 0);
    const nAll = s.lg.length + (hasTv ? 1 : 0);
    return (
      <div key={s.id} className={`f2-it${isOn ? ' on' : ''}`} style={{ ['--sc' as string]: FILL[s.sport] }}>
        <button
          type="button"
          className="f2-row"
          aria-pressed={isOn}
          onClick={() => {
            setUndo(null);
            save(toggleItem(follow, s.id));
            if (isOn && open === s.id) setOpen(null);
          }}
        >
          <span className="f2-ic">
            <SportGlyph e={{ sport: s.sport, series: s.only?.[0] ?? s.id }} />
          </span>
          <span className="f2-m">
            <b>{s.name}</b>
            <small>{s.org}</small>
            {s.note && <small className="f2-note">{s.note}</small>}
          </span>
          <span className="f2-sw" aria-hidden="true">
            <i />
          </span>
        </button>
        {isOn && s.lg.length > 1 && (
          <button type="button" className="f2-more" aria-expanded={exp} onClick={() => setOpen(exp ? null : s.id)}>
            {exp ? 'Kész' : !nSel ? 'Nincs kiválasztott verseny' : nSel < nAll ? `Versenyek: ${nSel} / ${nAll}` : 'Versenyek kiválasztása'}
            <Icon name="caret" />
          </button>
        )}
        {exp && (
          <div className="f2-lg">
            {/* 12-19 Laachi: ha a sportágban van kedvenc csapat, kérhető, hogy csak az ő meccsei látsszanak. */}
            {(() => {
              const mine = favs.filter((t) => t.sport === s.sport);
              if (!mine.length) return null;
              const only = !!follow.favOnly?.includes(s.id);
              const names = mine.map((t) => t.name).join(', ');
              return (
                <button type="button" className={`f2-l fv-only${only ? ' on' : ''}`} aria-pressed={only} onClick={() => save(toggleFavOnly(follow, s.id))}>
                  <span className="f2-lm" aria-hidden="true">
                    {mine[0]!.logo ? <Crest p={{ name: mine[0]!.name, logo: mine[0]!.logo }} size={32} onDark={dark} /> : <Icon name="starF" />}
                  </span>
                  <span className="f2-lt">
                    {`Csak a kedvenc ${sideNoun(s.sport)}${mine.length > 1 ? 'aim' : 'om'}`}
                    <small>{`${names}: csak az ő meccsei látszanak, a lenti versenyek szünetelnek.`}</small>
                  </span>
                  <span className="f2-lc" aria-hidden="true">
                    <Icon name="check" />
                  </span>
                </button>
              );
            })()}
            {/* 12-13 Laachi: összes ki/be a versenyeknél is (pl. fociban csak vb és Eb) */}
            <div className="f2-lgh">
              <span className="f2-lgn" aria-live="polite">
                {`${nSel} / ${nAll} kiválasztva`}
              </span>
              <button type="button" className="f2-all" onClick={() => { setUndo(null); save(setAllLeagues(follow, s.id, nSel < nAll)); }}>
                {nSel < nAll ? 'Mind be' : 'Mind ki'}
              </button>
            </div>
            {s.lg.map((l, i) => {
              const lon = sel.includes(l.label);
              const m = leagueMark(s, l);
              // 12-14 Laachi: szakaszok (Hazai, Világverseny, Európai, Ligák és profi sorozatok), minden listában
              const head = sectioned(s) && (i === 0 || s.lg[i - 1]!.sec !== l.sec);
              return (
                <Fragment key={l.label}>
                  {head && <h3 className="a-cap f2-lsec">{SECTION_LABEL[l.sec]}</h3>}
                  <button type="button" className={`f2-l${lon ? ' on' : ''}`} aria-pressed={lon} onClick={() => save(toggleLeague(follow, s.id, l.label))}>
                    <span className="f2-lm" aria-hidden="true">
                      {m.logo ? (
                        <img src={dark ? m.logo.dark : m.logo.light} alt="" width={m.w} height={m.h} style={{ width: m.w, height: m.h }} />
                      ) : (
                        <SportGlyph e={{ sport: m.sport, series: m.series }} />
                      )}
                    </span>
                    <span className="f2-lt">{l.label}</span>
                    <span className="f2-lc" aria-hidden="true">
                      <Icon name="check" />
                    </span>
                  </button>
                </Fragment>
              );
            })}
            {hasTv && sectioned(s) && <h3 className="a-cap f2-lsec">Egyéb</h3>}
            {hasTv && (
              <button type="button" className={`f2-l f2-ltv${tvOn ? ' on' : ''}`} aria-pressed={tvOn} onClick={() => save(toggleTv(follow, s.id))}>
                <span className="f2-lm" aria-hidden="true">
                  <Icon name="tv" />
                </span>
                <span className="f2-lt">
                  {TV_LABEL}
                  <small>{tvNote(s)}</small>
                </span>
                <span className="f2-lc" aria-hidden="true">
                  <Icon name="check" />
                </span>
              </button>
            )}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className={`f2${first ? ' first' : ''}`}>
      <header className="a-top f2-top">
        <div>
          <h1>{first ? 'Mit követsz?' : 'Követés'}</h1>
        </div>
        {/* 20:34 Laachi: a fő kapcsoló a fejlécben. 12-14 Laachi: egy nyomás MINDENT be, egy MINDENT ki
            (sportágak, versenyek, Egyéb TV-közvetítések); utána a Visszavonás ikon mellette, amíg mást nem változtatsz. */}
        <div className="f2-acts">
          {undo && (
            <button
              type="button"
              className="f2-clear f2-undo"
              aria-label="Visszavonás"
              title="Visszavonás"
              onClick={() => {
                save(undo);
                setUndo(null);
              }}
            >
              <Icon name="undo" />
            </button>
          )}
          <button
            type="button"
            className="f2-clear"
            onClick={() => {
              setUndo(follow);
              setOpen(null);
              save(setEverything(follow, !allOn));
            }}
          >
            <Icon name={allOn ? 'x' : 'check'} />
            {allOn ? 'Mind ki' : 'Mind be'}
          </button>
        </div>
      </header>
      <div className="f2-sub">
        <p className="fw-sub">Csak ezek jelennek meg a naptárban és a reggeli összefoglalóban.</p>
      </div>
      {/* 12-19 Laachi: a kedvenc kiválasztása után a mező elveszti a fókuszt, és nem egyértelmű, hogyan jutsz vissza a listához:
          beírt szövegnél jól látható „×” törli a keresést (a mező fix 52 px-es, a gomb a jobb szélén, nem tol el semmit). */}
      <div className="f2-q">
        <label className="f2-ql">
          <Icon name="search" />
          <span className="sr-only">Keresés</span>
          <input ref={qRef} type="search" placeholder="Sportág, liga, csapat, játékos" value={q} autoComplete="off" onChange={(e) => setQ(e.target.value)} />
        </label>
        {q && (
          <button
            type="button"
            className="f2-qx"
            aria-label="Keresés törlése"
            onClick={() => {
              setQ('');
              qRef.current?.blur();
              window.scrollTo({ top: 0 });
            }}
          >
            <Icon name="x" />
          </button>
        )}
      </div>
      {!nq && (
        <nav className="f2-jump" aria-label="Ugrás csoportra">
          {CATALOG.map((g) => (
            <a
              key={g.g}
              href={`#g-${encodeURIComponent(g.g)}`}
              onClick={(ev) => {
                ev.preventDefault();
                document.getElementById(`g-${g.g}`)?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
              }}
            >
              {g.g}
            </a>
          ))}
        </nav>
      )}
      {!nq && !first && (
        <section className="f2-g fv-g" aria-labelledby="fv-h">
          <div className="f2-gh">
            <h2 id="fv-h">{favs.length ? sidesHeading(favs.map((t) => t.sport), ['Kedvenc csapatok', 'Kedvenc játékosok', 'Kedvenceid']) : 'Kedvenc csapatok'}</h2>
            {favs.length > 0 && <span className="f2-lgn">{`${favs.length} kedvenc`}</span>}
          </div>
          <div className="f2-lg fv-list">
            {favs.length ? (
              favs.map((t) => <TeamRow key={`${t.sport}|${t.g}|${t.keys[0]}`} t={t} on sub={subOf(t, nextOf(t))} dark={dark} onToggle={() => save(toggleTeam(follow, t))} />)
            ) : (
              <p className="fv-empty">
                <Icon name="star" />
                <span>Még nincs kedvenc csapatod vagy játékosod. Írd be a nevét a fenti keresőbe, vagy koppints a csillagra egy meccs lapján.</span>
              </p>
            )}
          </div>
        </section>
      )}
      {teamHits.length > 0 && (
        <section className="f2-g fv-g" aria-labelledby="fv-hits">
          <div className="f2-gh">
            <h2 id="fv-hits">{sidesHeading(teamHits.map((t) => t.sport), ['Csapatok', 'Játékosok', 'Csapatok, játékosok'])}</h2>
            <span className="f2-lgn">{`${teamHits.length} találat`}</span>
          </div>
          <div className="f2-lg fv-list">
            {teamHits.map((t) => (
              <TeamRow key={`${t.sport}|${t.g}|${t.keys[0]}`} t={t} on={isFav(t)} sub={subOf(t, comps(t))} dark={dark} onToggle={() => save(toggleTeam(follow, t))} />
            ))}
          </div>
        </section>
      )}
      {groups.length || teamHits.length ? (
        groups.map((g) => (
          <section key={g.g} className="f2-g" id={`g-${g.g}`}>
            <div className="f2-gh">
              <h2>{g.g}</h2>
              {g.items.length > 1 && (() => {
                const ids = g.items.map((s) => s.id);
                const all = ids.every((id) => isFull(follow, id));
                return (
                  <button
                    type="button"
                    className="f2-all"
                    aria-label={`${g.g}: ${all ? 'mind ki' : 'mind be'}`}
                    onClick={() => {
                      setUndo(null);
                      if (all && open && ids.includes(open)) setOpen(null);
                      save(setGroup(follow, ids, !all));
                    }}
                  >
                    {all ? 'Mind ki' : 'Mind be'}
                  </button>
                );
              })()}
            </div>
            {g.items.map(row)}
          </section>
        ))
      ) : (
        <Empty art="search" title="Nincs találat" text={`A(z) „${q.trim()}” keresésre nincs sportág vagy liga. Próbáld rövidebben, pl. „foci”.`} action={{ label: 'Keresés törlése', onClick: () => setQ('') }} />
      )}
      {first ? (
        <div className="f2-foot" data-tv-side>
          <button type="button" className="fw-go" disabled={!n} onClick={onDone}>
            {n ? `Kezdjük · ${n} sportág` : 'Válassz legalább egyet'}
          </button>
        </div>
      ) : (
        <p className="f2-saved" role="status">
          {n ? `${n} sportágat követsz. A változás azonnal mentődik.` : 'Válassz legalább egy sportágat.'}
        </p>
      )}
    </div>
  );
}

/** Szakaszcímek minden versenylistában (egységes kép, egy szakasznál is). */
export function sectioned(item: FollowItem) {
  return item.lg.length > 1;
}

/**
 * 08:02 Laachi: logós, jól átlátható versenyválasztó. A verseny hivatalos logója; ha ugyanaz a logó több versenynél
 * is szerepelne (pl. FIS minden szakágnál), a szakág ikonja különbözteti meg; ha logó nincs, a sportág ikonja.
 * 12-14: az Olimpia sor mindenhol az olimpia jelét kapja.
 */
export function leagueMark(item: FollowItem, l: League) {
  const series = l.series;
  if (l.kind === 'og' || series.some((x) => /-og$|^og-/.test(x))) return { logo: null, sport: 'multisport' as const, series: 'og-summer', w: 0, h: 0 };
  const logoOf = (ss: string[]) => ss.map((x) => orgLogo(x)).find(Boolean) ?? null;
  const logo = logoOf(series);
  const dupLogo = logo && item.lg.filter((o) => logoOf(o.series)?.light === logo.light).length > 1;
  if (!logo || dupLogo) return { logo: null, sport: item.sport, series: series[0] ?? item.id, w: 0, h: 0 };
  const { width, height } = orgSize(orgRatio(logo.light), 1);
  // a választóban nagyobb: kétszeres terület
  const k = Math.min(1.5, 56 / width, 36 / height);
  return { logo, sport: item.sport, series: series[0] ?? item.id, w: Math.round(width * k), h: Math.round(height * k) };
}
