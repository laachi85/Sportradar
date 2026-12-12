import { useEffect, useRef } from 'react';
import type { Broadcast, SportEvent } from '../../shared/types';
import { addDays, budapestDate } from '../../shared/time';
import { fmtDayLong, fmtDayShort, fmtTime } from '../lib/format';
import { streamsFor, liveState, seriesLabel, until } from '../lib/ui';
import { Art, Crest, Flag, Icon, OrgMark, TvLogo, sc } from './ui';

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

function dayWord(d: string, today: string): string {
  if (d === today) return 'Ma, ';
  if (d === addDays(today, 1)) return 'Holnap, ';
  return '';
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
  const streams = ev ? streamsFor(ev.series, broadcasts.map((b) => b.channel)) : [];
  const duel = !!ev && !ev.allDay && ev.participants.length === 2 && ev.participants.every((p) => p.logo || p.country);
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
              <span>{seriesLabel(ev)}</span>
            </div>
            <h2 id="sheet-title" className={`${st === 'cancelled' ? 'strike' : ''}${duel ? ' vh' : ''}`}>
              {ev.name}
            </h2>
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
                  <b className="tnum">{fmtTime(ev.start)}</b>
                  {st === 'live' ? <span className="livetag">Élő</span> : <small>{st === 'upcoming' ? until(ev.start, now.getTime()) : st === 'cancelled' ? 'Elmarad' : st === 'postponed' ? 'Elhalasztva' : 'Lezajlott'}</small>}
                </span>
              </div>
            )}
            {!duel && <div className="sh-when">
              <b className="tnum">
                {ev.allDay ? `${fmtDayShort(ev.startDate)}${ev.endDate !== ev.startDate ? ` – ${fmtDayShort(ev.endDate)}` : ''}` : fmtTime(ev.start)}
              </b>
              {st === 'live' && <span className="livetag">Élő</span>}
              {st === 'upcoming' && !ev.allDay && <span className="soon">{until(ev.start, now.getTime())}</span>}
              {st === 'cancelled' && <span className="soon">Elmarad</span>}
              {st === 'postponed' && <span className="soon">Elhalasztva</span>}
            </div>}
            {(ev.venue || ev.country) && (
              <div className="sh-place">
                <Flag country={ev.country} />
                {ev.venue ?? ''}
              </div>
            )}
          </header>
          <div className="sh-body">
            {!ev.allDay && (
              <p className="sh-line">
                <Icon name="clock" />
                {dayWord(budapestDate(ev.start), today)}
                {fmtDayLong(budapestDate(ev.start))}, magyar idő szerint
              </p>
            )}
            {days.size > 0 && (
              <>
                <h3>Meccsek</h3>
                {[...days].map(([d, list]) => (
                  <div key={d} className="sh-day">
                    <p className="sh-dayh">
                      {dayWord(d, today)}
                      {fmtDayLong(d)}
                    </p>
                    {list.map((m) => (
                      <button key={m.id} type="button" className="sh-m" onClick={() => onOpen(m)}>
                        <b className="tnum">{fmtTime(m.start)}</b>
                        <span className="sh-mn">
                          {m.participants.map((p, i) => (
                            <span key={i} className="sh-mp">
                              <Flag country={p.country ?? null} />
                              {p.name}
                              {i === 0 && <span aria-hidden="true"> –</span>}
                            </span>
                          ))}
                          {m.venue?.includes(' · ') && <small>{m.venue.slice(m.venue.indexOf(' · ') + 3)}</small>}
                        </span>
                        {liveState(m, now.getTime(), today) === 'live' && <span className="livetag">Élő</span>}
                      </button>
                    ))}
                  </div>
                ))}
              </>
            )}
            <h3>Hol nézhető?</h3>
            {broadcasts.length ? (
              broadcasts.map((b) => (
                <div key={`${b.channel}-${b.start}`} className="sh-bc">
                  <span className="sh-tv">
                    <TvLogo channel={b.channel} onDark={dark} />
                  </span>
                  <span className="sh-pt">
                    {b.programTitle || b.channel}
                    {!b.live && <small> · felvételről</small>}
                  </span>
                  <b className="tnum">
                    {budapestDate(b.start) !== budapestDate(ev.start) ? `${fmtDayShort(budapestDate(b.start))} ` : ''}
                    {fmtTime(b.start)}
                  </b>
                </div>
              ))
            ) : streams.length ? null : (
              <p className="sh-none">Közvetítés még nem ismert</p>
            )}
            {streams.length > 0 && (
              <div className="sh-stream">
                {streams.map((s) =>
                  s.url ? (
                    <a key={s.name} href={s.url} target="_blank" rel="noopener noreferrer">
                      <Icon name="play" />
                      {s.name} <small>{s.note}</small>
                    </a>
                  ) : (
                    <span key={s.name}>
                      <Icon name="play" />
                      {s.name} <small>{s.note}</small>
                    </span>
                  ),
                )}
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
