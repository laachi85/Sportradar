import { usePush } from '../lib/push';
import { useEffect, useLayoutEffect, useRef, type PointerEvent, type RefObject } from 'react';
import type { Broadcast, Participant, SportEvent } from '../../shared/types';
import { addDays, budapestDate } from '../../shared/time';
import { fmtDayLong, fmtDayShort, fmtTime, fmtWeekdayShort } from '../lib/format';
import { STREAM_ONLY, streamsFor, liveState, until, untilShort, nextStart } from '../lib/ui';
import { shortLabel } from '../lib/live';
import { countryFromHu, countryName, flagUrl, placeInfo } from '../lib/flags';
import { Art, Crest, Flag, HeadRow, Icon, SportGlyph, TvLogo, sc } from './ui';
import { titleParts } from '../lib/title';
import { sideNoun, type FavTeam } from '../../shared/teams';
import { IS_TV } from '../tv/mode';
import { canWatch, otthonId, watch } from '../tv/watch';

export interface SheetTeam {
  t: FavTeam;
  p: Participant;
  on: boolean;
  sub: string;
}

interface Props {
  ev: SportEvent | null;
  broadcasts: Broadcast[];
  favorite: boolean;
  now: Date;
  dark: boolean;
  onClose: () => void;
  onToggleFavorite: (ev: SportEvent) => void;
  /** Tornánál a meccsei (időrendben). */
  matches: SportEvent[];
  onOpen: (ev: SportEvent) => void;
  /** Ha a meccset egy torna lapjáról nyitották: vissza oda. */
  onBack?: () => void;
  /** 12-19 Laachi: a meccs a kedvenc csapat miatt csillagos (a gomb ilyenkor nem veszi le). */
  teamFav?: boolean;
  /** A két csapat a „Csapatok” kártyára (csak csapat- és páros meccsnél). */
  teams?: SheetTeam[];
  onToggleTeam?: (t: FavTeam) => void;
}

/** Rövid nap a fejlécbe az idő mellé: „Ma”, „Holnap” vagy „szo, dec. 19.” (21:17 Laachi: ne messze és ne hosszan). */
function shortDay(d: string, today: string): string {
  if (d === today) return 'Ma';
  if (d === addDays(today, 1)) return 'Holnap';
  return `${fmtWeekdayShort(d)}, ${fmtDayShort(d)}`;
}

/** Esemény alsó lapon: a fejléc a sportág színében, a közepe görget, egy művelet a láblécben. */
export function EventSheet({ ev, broadcasts, favorite, now, dark, onClose, onToggleFavorite, matches, onOpen, onBack, teamFav = false, teams = [], onToggleTeam }: Props) {
  const push = usePush();
  const notify = push.on && push.prefs.favStart;
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (ev && !d.open) d.showModal();
    if (!ev && d.open) d.close();
  }, [ev]);
  // Meccsről visszalépve a torna listája ott áll, ahol volt, a megnyitott meccsen; új lap mindig az elejéről indul.
  const spots = useRef<{ id: string; top: number; child: string }[]>([]);
  const id = ev?.id;
  useLayoutEffect(() => {
    const d = ref.current;
    const body = d?.querySelector<HTMLElement>('.sh-body');
    if (!id || !d || !body) {
      spots.current = [];
      return;
    }
    const s = spots.current[spots.current.length - 1];
    const back = s?.id === id ? spots.current.pop()! : null;
    body.scrollTop = back?.top ?? 0;
    if (!d.open) return;
    const row = back && [...body.querySelectorAll<HTMLElement>('.sh-m')].find((x) => x.dataset.ev === back.child);
    const to = row || (IS_TV && (body.querySelector<HTMLElement>('button,a[href]') ?? d.querySelector<HTMLElement>('.sh-btn')));
    if (to) to.focus({ preventScroll: true, focusVisible: IS_TV } as FocusOptions);
  }, [id]);

  const today = budapestDate(now);
  const st = ev ? liveState(ev, now.getTime(), today) : 'upcoming';
  const watchable = IS_TV && !!ev && canWatch();
  const streams = ev
    ? streamsFor(
        ev.series,
        broadcasts.map((b) => b.channel),
      ).filter((s) => !broadcasts.some((b) => STREAM_ONLY[b.channel]?.startsWith(s.name)))
    : [];
  // 12-14 Laachi: a Spíler X sora már a TV2 Play Prémiumot mondja, külön TV2 Play-sor mellette fölösleges.
  // 21:15 Laachi: a részletlapon a helyszín mellett a város és az ország neve is, ha tudjuk.
  // 21:15 / 21:52 Laachi: helyszín, város és ország; az ország a helyszínből is kitalálható.
  const pi = placeInfo(ev?.venue, ev?.country);
  const place = pi.parts[0] ?? '';
  const cityCountry = [...pi.parts.slice(1), countryName(pi.country)].filter(Boolean).join(', ');
  const tp = ev ? titleParts(ev) : null!;
  // 22:30 Laachi: válogatott-meccsnél a címből vett két ország is csapatfejlécet kap, zászlóval.
  const sides: Participant[] = !ev ? [] : ev.participants.length === 2 ? ev.participants : (tp.sides?.map((name) => ({ name, country: countryFromHu(name) ?? undefined })) ?? []);
  // 12-13 12:01 Laachi: a jégkorong (és minden logó nélküli páros) is úgy jelenjen meg, mint a csapatmeccsek: a két fél
  // egymással szemben, középen az idő. Kép nélkül csak a név látszik (helyőrző soha).
  const duel = !!ev && !ev.allDay && sides.length === 2;
  const duelPics = duel && sides.every((p) => p.logo || flagUrl(p.country ?? null));
  // 13-12 09:26 Laachi: az állapot (Élő / visszaszámláló / Lezajlott) az időpont alatt, eseményfüggően:
  // meccsnél a középső idő alatt, egyébként az idő/dátum blokk alatt. A sportág ikonja a jobb szélen marad.
  const status = !ev
    ? ''
    : st === 'live'
      ? // 12-18: élő forrásnál a perc/szakasz is („Élő · 23'”).
        ev.live?.label && ev.live.label !== 'Élő'
        ? `Élő · ${shortLabel(ev.live.label)}`
        : 'Élő'
      : st === 'finished' && ev.live?.label
        ? ev.live.label
        : st === 'upcoming'
        ? ev.allDay
          ? ''
          : untilShort(nextStart(ev, now.getTime()), now.getTime())
        : st === 'cancelled'
          ? 'Elmarad'
          : st === 'postponed'
            ? 'Elhalasztva'
            : 'Lezajlott';
  const statusTag = status ? (
    <span className={`sh-st ${st === 'live' ? 'livetag' : 'soon'}`} aria-label={st === 'upcoming' && ev ? until(nextStart(ev, now.getTime()), now.getTime()) : undefined}>
      {status}
    </span>
  ) : null;
  const score = ev?.live?.score ?? null;
  const drag = useSheetDrag(ref, onClose);
  const days = new Map<string, SportEvent[]>();
  for (const m of matches) {
    const d = budapestDate(m.start);
    // Az éjfél előtt kezdődött, még zajló meccs is a listában marad.
    if (d < today && !['live', 'upcoming'].includes(liveState(m, now.getTime(), today))) continue;
    days.set(d, [...(days.get(d) ?? []), m]);
  }

  return (
    <dialog
      ref={ref}
      className="sheet"
      aria-labelledby="sheet-title"
      // A rendszer Vissza gombja és az Esc: meccsről a tornához, onnan zárás. Lehúzás és háttérre koppintás mindent bezár.
      onCancel={(e) => {
        if (!onBack || e.target !== ref.current) return;
        e.preventDefault();
        onBack();
      }}
      onClose={onBack ?? onClose}
      onClick={(e) => {
        if (e.target === ref.current) onClose();
      }}
    >
      {ev && (
        <div className="sheet-in" style={sc(ev)}>
          <header className="sh-head" {...drag}>
            <Art e={ev} />
            <div className="grab" aria-hidden="true" />
            {/* 22:13 Laachi: nincs látható X, lehúzással zár (háttérre koppintás, Vissza és Esc is zár). Billentyűzetnek és felolvasónak rejtett gomb marad. */}
            <button type="button" className="sh-x vh-f" onClick={onClose}>
              Bezárás
            </button>
            {/* 09:40 Laachi: sportág balra, szervező jobbra; egyéni elrendezésnél az állapot felül középen, mint a kártyán. */}
            <div className="sh-org hd">
              <HeadRow e={ev} onColor card mid={duel ? null : statusTag} />
            </div>
            {/* 12-13 Laachi: a részletlap felépítése a kártyáé: nap, nagy idő, alatta cím és leírás (meccsnél is). */}
            {duel && (
              // 21:05 Laachi: izgalmasabb fejléc, csapatlogókkal: a két csapat egymással szemben, középen az idő.
              <div className={`sh-duel${duelPics ? '' : ' plain'}`} aria-hidden="true">
                {sides.map((p, i) => (
                  <span key={p.name} className={`sh-team t${i}`}>
                    {duelPics && <Crest p={p} size={64} />}
                    <b>{p.name}</b>
                  </span>
                ))}
                <span className={`sh-mid${score ? ' scored' : ''}`}>
                  <em>
                    {shortDay(budapestDate(ev.start), today)}
                    {score && ` ${fmtTime(ev.start)}`}
                  </em>
                  {/* 12-18: élő vagy lezajlott meccsnél középen az állás, a kezdés kicsiben fölötte. */}
                  <b className="tnum">{score ? `${score[0]}–${score[1]}` : fmtTime(ev.start)}</b>
                  {statusTag}
                </span>
              </div>
            )}
            {!duel && (
              <div className={`sh-when${ev.allDay ? ' days' : ''}`}>
                {!ev.allDay && <em>{shortDay(budapestDate(ev.start), today)}</em>}
                <b className="tnum">
                  {ev.allDay ? `${fmtDayShort(ev.startDate)}${ev.endDate !== ev.startDate ? ` – ${fmtDayShort(ev.endDate)}` : ''}` : fmtTime(ev.start)}
                </b>
              </div>
            )}
            <h2 id="sheet-title" className={`${st === 'cancelled' ? 'strike' : ''}${duel ? ' vh' : ''}`}>
              {tp.title}
              {duel && score && <span className="vh">{`, állás ${score[0]}–${score[1]}`}</span>}
            </h2>
            {tp.sub && <p className="sh-sub">{tp.sub}</p>}
            {/* Tévén bal oldalt az esemény adatai, jobbra teljes magasságban a lista: a helyszín is balra kerül. */}
            {IS_TV && (place || cityCountry) && (
              <p className="sh-tvp">
                {pi.country ? <Flag country={pi.country} /> : <Icon name="pin" />}
                <span>{[place, cityCountry].filter(Boolean).join(', ')}</span>
              </p>
            )}
          </header>
          <div className="sh-body" data-tv-pane="grid">
            {/* 21:10 Laachi: rendezettebb alsó rész: egységes infósorok ikonnal, egy kártyában. */}
            {!IS_TV && (place || cityCountry) && (
              <div className="sh-info">
                <div className="sh-row">
                  <span className="sh-ic">{pi.country ? <Flag country={pi.country} /> : <Icon name="pin" />}</span>
                  <span>
                    {place || cityCountry}
                    {place && cityCountry && <small>{cityCountry}</small>}
                  </span>
                </div>
              </div>
            )}
            {days.size > 0 && (
              <>
                <h3>Meccsek</h3>
                {/* 21:19 Laachi: a meccsek is rendezetten: naponként egy kártya, sorban idő, két játékos egymás alatt. */}
                {[...days].map(([d, list]) => (
                  <section key={d} className="sh-day" aria-label={fmtDayLong(d)}>
                    <p className="sh-dayh">{shortDay(d, today)}</p>
                    <div className="sh-info">
                      {list.map((m) => {
                        const st = liveState(m, now.getTime(), today);
                        return (
                          <button key={m.id} type="button" className={`sh-m${st === 'finished' ? ' done' : ''}`} data-ev={m.id} onClick={() => {
                            spots.current.push({ id: ev.id, top: ref.current?.querySelector('.sh-body')?.scrollTop ?? 0, child: m.id });
                            onOpen(m);
                          }}>
                            <b className="tnum sh-mt">{fmtTime(m.start)}</b>
                            <span className="sh-mn">
                              {!m.participants.length && <span className="sh-mp">{titleParts(m).title}</span>}
                              {m.participants.map((p, i) => (
                                <span key={i} className="sh-mp">
                                  <Flag country={p.country ?? null} />
                                  <span>{p.name}</span>
                                </span>
                              ))}
                              {(() => {
                                const stg = /^(.+?):\s/.exec(m.name)?.[1]?.split(' · ').slice(1).join(' · ');
                                return stg ? <small>{stg}</small> : null;
                              })()}
                            </span>
                            {st === 'live' ? <span className="livetag">Élő</span> : <Icon name="caret" className="i sh-mc" />}
                          </button>
                        );
                      })}
                    </div>
                  </section>
                ))}
              </>
            )}
            {/* 12-19 Laachi: kedvenc csapat. A csillag a csapat minden meccsét jelöli (csak ebben a sportágban és nemben). */}
            {teams.length === 2 && onToggleTeam && (
              <>
                <h3>{sideNoun(ev.sport) === 'játékos' ? 'Játékosok' : 'Csapatok'}</h3>
                <div className="sh-info">
                  {teams.map((x) => (
                    <button
                      key={x.p.name}
                      type="button"
                      className={`sh-row fv-team${x.on ? ' on' : ''}`}
                      aria-pressed={x.on}
                      aria-label={`${x.p.name}: ${x.on ? `kedvenc ${sideNoun(ev.sport)}, koppintással leveszed` : `kedvenc ${sideNoun(ev.sport)}nak jelölöm`}`}
                      onClick={() => onToggleTeam(x.t)}
                    >
                      <span className="sh-ic">
                        {x.p.logo || x.p.country ? <Crest p={x.p} size={30} onDark={dark} /> : <SportGlyph e={ev} />}
                      </span>
                      <span className="fv-t">
                        {x.p.name}
                        <small>{x.on ? `Kedvenc ${sideNoun(ev.sport)}od` : x.sub}</small>
                      </span>
                      <b className={`fv-star${x.on ? ' on' : ''}`} aria-hidden="true">
                        <Icon name={x.on ? 'starF' : 'star'} />
                      </b>
                    </button>
                  ))}
                </div>
              </>
            )}
            {/* 12-27 Laachi: a „Hol nézhető?” mindenhol az utolsó (torna: a meccsek, meccs: a játékosok vagy csapatok után). */}
            <h3>Hol nézhető?</h3>
            {/* 21:55 Laachi: logó fent, saját helyen; alatta a műsor címe és az időpont; az online lehetőségek ugyanebben a listában. */}
            {broadcasts.length || streams.length ? (
              <div className="sh-info sh-watch">
                {broadcasts.map((b) => {
                  // 01-02 Laachi: tévén az Otthon launcherbe bekötött csatorna a sorra nyomva megnyílik.
                  const open = watchable && otthonId(b.channel) !== null;
                  const key = `${b.channel}-${b.start}`;
                  const body = (
                    <>
                      <span className={`sh-w-logo${STREAM_ONLY[b.channel] ? ' sh-w-dual' : ''}`}>
                        <TvLogo channel={b.channel} onDark={dark} />
                        {/* 12-14 Laachi: a Spíler X alatt a TV2 Play jele, ahol nézhető */}
                        {STREAM_ONLY[b.channel] && <img className="sh-w-sub" src="/logos/stream/tv2play.svg" alt="TV2 Play" />}
                      </span>
                      <span className="sh-w-b">
                        <span className="sh-w-t">{b.programTitle || b.channel}</span>
                        <span className="sh-w-m tnum">
                          {STREAM_ONLY[b.channel] ? (
                            <span className="sh-w-tag">Online</span>
                          ) : (
                            <span className={`sh-w-tag${b.live ? ' live' : ''}`}>{b.live ? 'Élő' : 'Felvétel'}</span>
                          )}
                          {b.channel}{STREAM_ONLY[b.channel] ? ` · ${STREAM_ONLY[b.channel]}` : ''} · {budapestDate(b.start) !== budapestDate(ev.start) ? `${fmtDayShort(budapestDate(b.start))} ` : ''}
                          {fmtTime(b.start)}
                          {open && (
                            <span className="sh-w-open">
                              <Icon name="play" /> Csatorna megnyitása
                            </span>
                          )}
                        </span>
                      </span>
                    </>
                  );
                  return open ? (
                    <button key={key} className="sh-w" onClick={() => watch(b.channel)}>
                      {body}
                    </button>
                  ) : (
                    <div key={key} className="sh-w">
                      {body}
                    </div>
                  );
                })}
                {streams.map((s) => {
                  const body = (
                    <>
                      <span className="sh-w-logo sh-w-stream">
                        {s.logo ? <img className="sh-w-slogo" src={dark ? s.logo.dark : s.logo.light} alt="" /> : <Icon name="play" />}
                      </span>
                      <span className="sh-w-b">
                        <span className="sh-w-t">{s.name}</span>
                        <span className="sh-w-m">
                          <span className="sh-w-tag">Online</span>
                          {s.note}
                          {s.url && <Icon name="link" className="i sh-w-ext" />}
                        </span>
                      </span>
                    </>
                  );
                  return s.url ? (
                    <a key={s.name} className="sh-w" href={s.url} target="_blank" rel="noopener noreferrer">
                      {body}
                    </a>
                  ) : (
                    <div key={s.name} className="sh-w">
                      {body}
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="sh-info">
                <div className="sh-row">
                  <span className="sh-ic">
                    <Icon name="tv" />
                  </span>
                  <span className="muted">Közvetítés még nem ismert</span>
                </div>
              </div>
            )}
          </div>
          <footer className="sh-foot" data-tv-pane="list">
            {teamFav ? (
              // A csapat csillaga dönt: innen nem vehető le, a gomb csak az állapotot mutatja.
              <button type="button" className="sh-btn on" aria-pressed="true" aria-disabled="true" aria-describedby="fv-why">
                <Icon name="starF" />
                {`Kedvenc ${sideNoun(ev.sport)}od meccse`}
                <span id="fv-why" className="sr-only">{sideNoun(ev.sport) === 'játékos' ? 'A csillagot a Játékosok kártyán, a játékos mellől veheted le.' : 'A csillagot a Csapatok kártyán, a csapat mellől veheted le.'}</span>
              </button>
            ) : (
              <button type="button" className={`sh-btn${favorite ? ' on' : ''}`} aria-pressed={favorite} onClick={() => onToggleFavorite(ev)}>
                <Icon name={favorite ? 'starF' : 'star'} />
                {favorite ? (notify ? 'Kedvenc · értesítést kapsz' : 'Kedvencekben') : 'Kedvencekhez'}
              </button>
            )}
          </footer>
        </div>
      )}
    </dialog>
  );
}

/** 22:13 Laachi: a lap lehúzással záródik. A fejlécet húzva követi az ujjat; elég messzire vagy gyorsan húzva bezár, különben visszaugrik. */
export function useSheetDrag(ref: RefObject<HTMLDialogElement | null>, onClose: () => void) {
  const g = useRef<{ y: number; t: number; dy: number; id: number } | null>(null);
  const set = (dy: number, anim: boolean) => {
    const d = ref.current;
    if (!d) return;
    d.style.transition = anim ? 'transform .2s cubic-bezier(.2,.8,.2,1)' : 'none';
    d.style.transform = dy ? `translateY(${dy}px)` : '';
  };
  return {
    onPointerDown(e: PointerEvent<HTMLElement>) {
      if (e.button !== 0 || (e.target as HTMLElement).closest('button,a')) return;
      g.current = { y: e.clientY, t: e.timeStamp, dy: 0, id: e.pointerId };
      e.currentTarget.setPointerCapture(e.pointerId);
    },
    onPointerMove(e: PointerEvent<HTMLElement>) {
      const s = g.current;
      if (!s || s.id !== e.pointerId) return;
      s.dy = Math.max(0, e.clientY - s.y);
      set(s.dy, false);
    },
    onPointerUp(e: PointerEvent<HTMLElement>) {
      const s = g.current;
      g.current = null;
      if (!s) return;
      const v = s.dy / Math.max(1, e.timeStamp - s.t);
      const h = ref.current?.offsetHeight ?? 600;
      if (s.dy > Math.min(120, h * 0.25) || (s.dy > 24 && v > 0.6)) {
        const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
        if (reduce) {
          set(0, false);
          onClose();
        } else {
          set(h, true);
          window.setTimeout(() => {
            set(0, false);
            onClose();
          }, 200);
        }
      } else set(0, true);
    },
    onPointerCancel() {
      g.current = null;
      set(0, true);
    },
  };
}
