import { useEffect, useRef } from 'react';
import type { Broadcast, SportEvent } from '../../shared/types';
import { addDays, budapestDate } from '../../shared/time';
import { fmtDayLong, fmtDayShort, fmtTime, fmtWeekdayShort } from '../lib/format';
import { streamsFor, liveState, until } from '../lib/ui';
import { countryName, placeInfo } from '../lib/flags';
import { Art, Crest, Flag, Icon, Kicker, OrgMark, TvLogo, sc } from './ui';
import { titleParts } from '../lib/title';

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
}

/** Rövid nap a fejlécbe az idő mellé: „Ma”, „Holnap” vagy „szo, dec. 19.” (21:17 Laachi: ne messze és ne hosszan). */
function shortDay(d: string, today: string): string {
  if (d === today) return 'Ma';
  if (d === addDays(today, 1)) return 'Holnap';
  return `${fmtWeekdayShort(d)}, ${fmtDayShort(d)}`;
}

/** Esemény alsó lapon: a fejléc a sportág színében, a közepe görget, egy művelet a láblécben. */
export function EventSheet({ ev, broadcasts, favorite, now, dark, onClose, onToggleFavorite, matches, onOpen }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (ev && !d.open) d.showModal();
    if (!ev && d.open) d.close();
  }, [ev]);

  const today = budapestDate(now);
  const st = ev ? liveState(ev, now.getTime(), today) : 'upcoming';
  const streams = ev
    ? streamsFor(
        ev.series,
        broadcasts.map((b) => b.channel),
      )
    : [];
  const duel = !!ev && !ev.allDay && ev.participants.length === 2 && ev.participants.every((p) => p.logo || p.country);
  // 21:15 Laachi: a részletlapon a helyszín mellett a város és az ország neve is, ha tudjuk.
  // 21:15 / 21:52 Laachi: helyszín, város és ország; az ország a helyszínből is kitalálható.
  const pi = placeInfo(ev?.venue, ev?.country);
  const place = pi.parts[0] ?? '';
  const cityCountry = [...pi.parts.slice(1), countryName(pi.country)].filter(Boolean).join(', ');
  const tp = ev ? titleParts(ev) : null!;
  const days = new Map<string, SportEvent[]>();
  for (const m of matches) {
    const d = budapestDate(m.start);
    if (d < today) continue;
    days.set(d, [...(days.get(d) ?? []), m]);
  }

  return (
    <dialog
      ref={ref}
      className="sheet"
      aria-labelledby="sheet-title"
      onClose={onClose}
      onClick={(e) => {
        if (e.target === ref.current) onClose();
      }}
    >
      {ev && (
        <div className="sheet-in" style={sc(ev)}>
          <header className="sh-head">
            <Art sport={ev.sport} />
            <div className="grab" aria-hidden="true" />
            <button type="button" className="sh-x" aria-label="Bezárás" onClick={onClose}>
              <Icon name="x" />
            </button>
            <div className="sh-org">
              <OrgMark e={ev} onColor />
              <Kicker e={ev} />
            </div>
            <h2 id="sheet-title" className={`${st === 'cancelled' ? 'strike' : ''}${duel ? ' vh' : ''}`}>
              {tp.title}
            </h2>
            {tp.sub && !duel && <p className="sh-sub">{tp.sub}</p>}
            {duel && (
              // 21:05 Laachi: izgalmasabb fejléc, csapatlogókkal: a két csapat egymással szemben, középen az idő.
              <div className="sh-duel" aria-hidden="true">
                {ev.participants.slice(0, 2).map((p, i) => (
                  <span key={p.name} className={`sh-team t${i}`}>
                    <Crest p={p} size={64} />
                    <b>{p.name}</b>
                  </span>
                ))}
                <span className="sh-mid">
                  <em>{shortDay(budapestDate(ev.start), today)}</em>
                  <b className="tnum">{fmtTime(ev.start)}</b>
                  {st === 'live' ? (
                    <span className="livetag">Élő</span>
                  ) : (
                    <small>
                      {st === 'upcoming' ? until(ev.start, now.getTime()) : st === 'cancelled' ? 'Elmarad' : st === 'postponed' ? 'Elhalasztva' : 'Lezajlott'}
                    </small>
                  )}
                </span>
              </div>
            )}
            {!duel && (
              <div className={`sh-when${ev.allDay ? ' days' : ''}`}>
                {!ev.allDay && <em>{shortDay(budapestDate(ev.start), today)}</em>}
                <b className="tnum">
                  {ev.allDay ? `${fmtDayShort(ev.startDate)}${ev.endDate !== ev.startDate ? ` – ${fmtDayShort(ev.endDate)}` : ''}` : fmtTime(ev.start)}
                </b>
                {st === 'live' && <span className="livetag">Élő</span>}
                {st === 'upcoming' && !ev.allDay && <span className="soon">{until(ev.start, now.getTime())}</span>}
                {st === 'cancelled' && <span className="soon">Elmarad</span>}
                {st === 'postponed' && <span className="soon">Elhalasztva</span>}
              </div>
            )}
          </header>
          <div className="sh-body">
            {/* 21:10 Laachi: rendezettebb alsó rész: egységes infósorok ikonnal, egy kártyában. */}
            {(place || cityCountry) && (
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
                          <button key={m.id} type="button" className={`sh-m${st === 'finished' ? ' done' : ''}`} onClick={() => onOpen(m)}>
                            <b className="tnum sh-mt">{fmtTime(m.start)}</b>
                            <span className="sh-mn">
                              {m.participants.map((p, i) => (
                                <span key={i} className="sh-mp">
                                  <Flag country={p.country ?? null} />
                                  <span>{p.name}</span>
                                </span>
                              ))}
                              {m.venue?.includes(' · ') && <small>{m.venue.slice(m.venue.indexOf(' · ') + 3)}</small>}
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
            <h3>Hol nézhető?</h3>
            {/* 21:55 Laachi: logó fent, saját helyen; alatta a műsor címe és az időpont; az online lehetőségek ugyanebben a listában. */}
            {broadcasts.length || streams.length ? (
              <div className="sh-info sh-watch">
                {broadcasts.map((b) => (
                  <div key={`${b.channel}-${b.start}`} className="sh-w">
                    <span className="sh-w-logo">
                      <TvLogo channel={b.channel} onDark={dark} full />
                    </span>
                    <span className="sh-w-b">
                      <span className="sh-w-t">{b.programTitle || b.channel}</span>
                      <span className="sh-w-m tnum">
                        <span className={`sh-w-tag${b.live ? ' live' : ''}`}>{b.live ? 'Élő' : 'Felvétel'}</span>
                        {b.channel} · {budapestDate(b.start) !== budapestDate(ev.start) ? `${fmtDayShort(budapestDate(b.start))} ` : ''}
                        {fmtTime(b.start)}
                      </span>
                    </span>
                  </div>
                ))}
                {streams.map((s) => {
                  const body = (
                    <>
                      <span className="sh-w-logo sh-w-stream">
                        <Icon name="play" />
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
          <footer className="sh-foot">
            <button type="button" className={`sh-btn${favorite ? ' on' : ''}`} aria-pressed={favorite} onClick={() => onToggleFavorite(ev)}>
              <Icon name={favorite ? 'starF' : 'star'} />
              {favorite ? 'Kedvencekben' : 'Kedvencekhez'}
            </button>
          </footer>
        </div>
      )}
    </dialog>
  );
}
