import { useEffect, useRef } from 'react';
import type { Broadcast, SportEvent } from '../../shared/types';
import { SOURCE_LABEL, seriesById, sportById } from '../../shared/catalog';
import { fmtAgo, fmtDayHeading, fmtDayShort, fmtTime } from '../lib/format';
import { budapestDate } from '../../shared/time';
import { STATUS_LABEL } from './EventCard';
import { SportIcon, UiIcon } from './Icons';

interface Props {
  ev: SportEvent | null;
  broadcasts: Broadcast[];
  favorite: boolean;
  now: Date;
  onClose: () => void;
  onToggleFavorite: (ev: SportEvent) => void;
}

function whenText(ev: SportEvent, today: string): string {
  if (ev.allDay) {
    if (ev.startDate === ev.endDate) return `${fmtDayHeading(ev.startDate, today)}, egész nap`;
    return `${fmtDayShort(ev.startDate)} – ${fmtDayShort(ev.endDate)}`;
  }
  const day = fmtDayHeading(budapestDate(ev.start), today);
  return `${day}, ${fmtTime(ev.start)}${ev.end ? `–${fmtTime(ev.end)}` : ''}`;
}

/** Eseményrészlet alsó lapon: fejléc látszik, a közepe görget, egy fő művelet a láblécben. */
export function EventSheet({ ev, broadcasts, favorite, now, onClose, onToggleFavorite }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (ev && !d.open) d.showModal();
    if (!ev && d.open) d.close();
  }, [ev]);

  const today = budapestDate(now);
  const series = ev ? seriesById(ev.series) : undefined;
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
        <div className={`sheet__inner sport-${ev.sport}`}>
          <header className="sheet__head">
            <span className="sheet__sport">
              <SportIcon sport={ev.sport} size={18} />
              {sportById(ev.sport).name} · {series?.name ?? ev.series}
            </span>
            <button type="button" className="icon-btn" aria-label="Bezárás" onClick={onClose}>
              <UiIcon name="close" />
            </button>
          </header>
          <div className="sheet__body">
            <h2 id="sheet-title" className={ev.status === 'cancelled' ? 'strike' : undefined}>
              {ev.name}
            </h2>
            <p className="sheet__status">
              <span className={`badge ${ev.status === 'live' ? 'badge--live' : ev.status === 'postponed' || ev.status === 'cancelled' ? 'badge--warn' : 'badge--plain'}`}>
                {ev.status === 'live' && <span className="dot" aria-hidden="true" />}
                {STATUS_LABEL[ev.status]}
              </span>
              {ev.featured && <span className="badge badge--featured">Kiemelt</span>}
            </p>

            <dl className="facts">
              <div>
                <dt>Időpont</dt>
                <dd className="tnum">
                  {whenText(ev, today)}
                  <span className="facts__hint">magyar idő szerint</span>
                </dd>
              </div>
              {(ev.venue || ev.country) && (
                <div>
                  <dt>Helyszín</dt>
                  <dd>{[ev.venue, ev.country].filter(Boolean).join(', ')}</dd>
                </div>
              )}
              {ev.participants.length > 0 && (
                <div>
                  <dt>Résztvevők</dt>
                  <dd>{ev.participants.map((p) => p.name).join(', ')}</dd>
                </div>
              )}
            </dl>

            <h3>Közvetítés Magyarországon</h3>
            {broadcasts.length === 0 ? (
              <p className="muted">
                Közvetítés még nem ismert. A magyar TV-műsor 1–2 héttel előre jelenik meg; ha addig
                megerősített adás kerül bele, itt látszik.
              </p>
            ) : (
              <ul className="bc-list">
                {broadcasts.map((b) => (
                  <li key={`${b.channel}-${b.start}`}>
                    <UiIcon name="tv" size={18} />
                    <span className="bc-list__main">
                      <strong>{b.channel}</strong>
                      <span className="tnum">
                        {fmtDayHeading(budapestDate(b.start), today)}, {fmtTime(b.start)} · {b.live ? 'élő' : 'felvételről'}
                      </span>
                      <span className="muted small">{b.programTitle}</span>
                    </span>
                    {b.link && (
                      <a className="icon-btn" href={b.link} target="_blank" rel="noreferrer" aria-label={`${b.channel} műsor a port.hu-n`}>
                        <UiIcon name="external" size={18} />
                      </a>
                    )}
                  </li>
                ))}
              </ul>
            )}
            {broadcasts.length > 0 && <p className="muted small">Megerősítve a port.hu TV-műsora alapján.</p>}

            <p className="sheet__source small muted">
              Forrás:{' '}
              {ev.sourceUrl ? (
                <a href={ev.sourceUrl} target="_blank" rel="noreferrer">
                  {SOURCE_LABEL[ev.source]}
                </a>
              ) : (
                SOURCE_LABEL[ev.source]
              )}{' '}
              · frissítve {fmtAgo(ev.fetchedAt, now)}
              {series?.tvOnly && (
                <>
                  <br />
                  Ehhez a sportághoz nincs nyilvános versenynaptár, ezért csak a magyar TV-ben élőben
                  közvetített futamok látszanak.
                </>
              )}
            </p>
          </div>
          <footer className="sheet__foot">
            <button type="button" className={`btn btn--primary${favorite ? ' btn--on' : ''}`} aria-pressed={favorite} onClick={() => onToggleFavorite(ev)}>
              <UiIcon name="star" size={18} filled={favorite} />
              {favorite ? 'Kedvencekben' : 'Kedvencekhez'}
            </button>
          </footer>
        </div>
      )}
    </dialog>
  );
}
