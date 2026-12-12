import type { Broadcast, SportEvent } from '../../shared/types';
import { seriesById } from '../../shared/catalog';
import { fmtTime, fmtWhen } from '../lib/format';
import { SportIcon, UiIcon } from './Icons';

export const STATUS_LABEL: Record<SportEvent['status'], string> = {
  upcoming: 'Közelgő',
  live: 'Élő',
  finished: 'Befejezett',
  postponed: 'Elhalasztva',
  cancelled: 'Törölve',
};

export function BroadcastLine({ list }: { list: Broadcast[] | undefined }) {
  const tv = (list ?? []).filter((b) => b.kind === 'tv');
  if (tv.length === 0) return <span className="bc bc--unknown">Közvetítés még nem ismert</span>;
  const first = tv[0]!;
  const channels = [...new Set(tv.map((b) => b.channel))];
  return (
    <span className="bc">
      <UiIcon name="tv" size={15} />
      <span>
        {channels.join(', ')}
        <span className="bc__meta">
          {' · '}
          {first.live ? 'élő' : 'felvételről'} {fmtTime(first.start)}
        </span>
      </span>
    </span>
  );
}

interface Props {
  ev: SportEvent;
  broadcasts: Broadcast[] | undefined;
  favorite: boolean;
  onOpen: (ev: SportEvent) => void;
  onToggleFavorite: (ev: SportEvent) => void;
  /** Napi nézetben a többnapos esemény nem a kezdőnapján: „folytatódik” jelzés. */
  continuing?: boolean;
}

export function EventCard({ ev, broadcasts, favorite, onOpen, onToggleFavorite, continuing }: Props) {
  const series = seriesById(ev.series);
  const muted = ev.status === 'finished' || ev.status === 'cancelled';
  return (
    <article className={`card sport-${ev.sport}${muted ? ' card--muted' : ''}`}>
      <button type="button" className="card__main" onClick={() => onOpen(ev)}>
        <span className="card__icon">
          <SportIcon sport={ev.sport} />
        </span>
        <span className="card__body">
          <span className="card__top">
            <span className="card__when tnum">{continuing ? 'Folytatódik' : fmtWhen(ev)}</span>
            {ev.status === 'live' && (
              <span className="badge badge--live">
                <span className="dot" aria-hidden="true" />
                Élő
              </span>
            )}
            {(ev.status === 'postponed' || ev.status === 'cancelled') && (
              <span className="badge badge--warn">{STATUS_LABEL[ev.status]}</span>
            )}
            {ev.featured && ev.status !== 'live' && <span className="badge badge--featured">Kiemelt</span>}
          </span>
          <span className={`card__title${ev.status === 'cancelled' ? ' strike' : ''}`}>{ev.name}</span>
          <span className="card__meta">
            {series?.name ?? ev.series}
            {ev.venue && !ev.name.includes(ev.venue) ? ` · ${ev.venue}` : ''}
          </span>
          <BroadcastLine list={broadcasts} />
        </span>
      </button>
      <button
        type="button"
        className={`star${favorite ? ' star--on' : ''}`}
        aria-pressed={favorite}
        aria-label={favorite ? `${ev.name} eltávolítása a kedvencek közül` : `${ev.name} hozzáadása a kedvencekhez`}
        onClick={() => onToggleFavorite(ev)}
      >
        <UiIcon name="star" size={20} filled={favorite} />
      </button>
    </article>
  );
}
