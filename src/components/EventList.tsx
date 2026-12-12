import type { SportEvent } from '../../shared/types';
import { useApp } from '../lib/appContext';
import { fmtDayHeading } from '../lib/format';
import { eventsOnDay } from '../lib/filters';
import { EventCard } from './EventCard';

export function Cards({ events, day }: { events: SportEvent[]; day?: string }) {
  const app = useApp();
  return (
    <div className="cards">
      {events.map((ev) => (
        <EventCard
          key={ev.id}
          ev={ev}
          broadcasts={app.bmap.get(ev.id)}
          favorite={app.fav.events.includes(ev.id)}
          onOpen={app.openEvent}
          onToggleFavorite={(e) => app.toggleFav('events', e.id)}
          continuing={!!day && ev.allDay && ev.startDate < day}
        />
      ))}
    </div>
  );
}

/** A mai nap: a hátralévő események elöl, a már lezajlottak összecsukva alul. */
export function TodayCards({ events, day }: { events: SportEvent[]; day: string }) {
  const done = events.filter((e) => e.status === 'finished' && !e.allDay);
  const rest = events.filter((e) => !(e.status === 'finished' && !e.allDay));
  return (
    <>
      {rest.length > 0 ? <Cards events={rest} day={day} /> : <p className="empty">Mára már nincs hátralévő esemény.</p>}
      {done.length > 0 && (
        <details className="done">
          <summary>Ma már lezajlott ({done.length})</summary>
          <Cards events={done} day={day} />
        </details>
      )}
    </>
  );
}

/** Napokra bontott lista; az üres napok kimaradnak. */
export function DayGroups({ events, days, emptyText }: { events: SportEvent[]; days: string[]; emptyText: string }) {
  const app = useApp();
  // A többnapos esemény csak a kezdőnapján és a lista első napján jelenik meg, hogy ne ismétlődjön naponta.
  const groups = days
    .map((d, i) => ({ d, list: eventsOnDay(events, d).filter((e) => !e.allDay || e.startDate === d || i === 0) }))
    .filter((g) => g.list.length > 0);
  if (groups.length === 0) return <p className="empty">{emptyText}</p>;
  return (
    <>
      {groups.map(({ d, list }) => (
        <section key={d} className="day" aria-labelledby={`day-${d}`}>
          <h3 id={`day-${d}`} className="day__head">
            {fmtDayHeading(d, app.today)}
            <span className="day__count tnum">{list.length}</span>
          </h3>
          {d === app.today ? <TodayCards events={list} day={d} /> : <Cards events={list} day={d} />}
        </section>
      ))}
    </>
  );
}
