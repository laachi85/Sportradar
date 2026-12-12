import { useApp } from '../lib/appContext';
import { isFavorite } from '../lib/filters';
import { Cards, TodayCards } from '../components/EventList';
import { addDays } from '../../shared/time';
import type { SportEvent } from '../../shared/types';
import { fmtRelative } from '../lib/format';

const byStart = (a: SportEvent, b: SportEvent) => a.start.localeCompare(b.start);

export function Overview() {
  const app = useApp();
  const { events, today, now, fav, bmap } = app;
  const weekEnd = addDays(today, 7);
  const active = events.filter((e) => e.status !== 'cancelled');

  const live = active.filter((e) => e.status === 'live' && !e.allDay).sort(byStart);
  const nextUp = active.filter((e) => e.status === 'upcoming' && !e.allDay).sort(byStart)[0];
  const todays = active
    .filter((e) => e.startDate === today && !(e.status === 'live' && !e.allDay))
    .sort((a, b) => Number(a.allDay) - Number(b.allDay) || byStart(a, b));
  const ongoing = active.filter((e) => e.allDay && e.startDate < today && e.endDate >= today).sort(byStart);
  // „Legfontosabb” = kiemelt, kedvenc vagy magyar TV-ben közvetített.
  const important = active
    .filter((e) => e.startDate > today && e.startDate <= weekEnd)
    .filter((e) => e.featured || isFavorite(e, fav) || (bmap.get(e.id)?.some((b) => b.live) ?? false))
    .sort(byStart);
  const featuredLater = active.filter((e) => e.featured && e.startDate > weekEnd).sort(byStart);
  const favUpcoming = active
    .filter((e) => isFavorite(e, fav) && e.endDate >= today && e.status !== 'finished')
    .sort(byStart);
  const hasFav = fav.sports.length + fav.series.length + fav.events.length > 0;

  return (
    <div className="view">
      <header className="view__head">
        <h1>Áttekintés</h1>
      </header>

      {live.length > 0 ? (
        <section className="focus focus--live" aria-labelledby="ov-live">
          <h2 id="ov-live">
            <span className="dot" aria-hidden="true" /> Most élő
          </h2>
          <Cards events={live} />
        </section>
      ) : nextUp ? (
        <section className="focus" aria-labelledby="ov-next">
          <h2 id="ov-next">
            Következő esemény <span className="focus__rel tnum">{fmtRelative(nextUp.start, now)}</span>
          </h2>
          <Cards events={[nextUp]} />
        </section>
      ) : null}

      <section aria-labelledby="ov-today">
        <h2 id="ov-today" className="section-title">
          Ma
        </h2>
        {todays.length > 0 ? <TodayCards events={todays} day={today} /> : <p className="empty">Ma nincs esemény a követett sportágakban.</p>}
      </section>

      {ongoing.length > 0 && (
        <section aria-labelledby="ov-ongoing">
          <h2 id="ov-ongoing" className="section-title">
            Zajló versenyek
          </h2>
          <Cards events={ongoing} />
        </section>
      )}

      <section aria-labelledby="ov-week">
        <h2 id="ov-week" className="section-title">
          A következő 7 nap legfontosabb eseményei
        </h2>
        {important.length > 0 ? (
          <Cards events={important.slice(0, 8)} />
        ) : (
          <p className="empty">A következő 7 napban nincs kiemelt vagy magyar TV-ben élőben közvetített esemény.</p>
        )}
        {important.length > 8 && (
          <button type="button" className="btn btn--ghost" onClick={app.goCalendar}>
            Mind a {important.length} esemény a naptárban
          </button>
        )}
      </section>

      <section aria-labelledby="ov-fav">
        <h2 id="ov-fav" className="section-title">
          Közelgő kedvencek
        </h2>
        {!hasFav ? (
          <p className="empty">Jelölj meg egy sportágat, sorozatot vagy eseményt a csillaggal, és itt látod a következő alkalmakat.</p>
        ) : favUpcoming.length > 0 ? (
          <Cards events={favUpcoming.slice(0, 5)} />
        ) : (
          <p className="empty">A kedvenceidnek most nincs közelgő eseménye.</p>
        )}
      </section>

      {featuredLater.length > 0 && (
        <section aria-labelledby="ov-featured">
          <h2 id="ov-featured" className="section-title">
            Közelgő kiemelt versenyek
          </h2>
          <Cards events={featuredLater.slice(0, 5)} />
        </section>
      )}
    </div>
  );
}
