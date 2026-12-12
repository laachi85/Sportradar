import { useApp } from '../lib/appContext';
import { isFavorite } from '../lib/filters';
import { DayGroups } from '../components/EventList';
import { addDays } from '../../shared/time';

export function Favorites() {
  const app = useApp();
  const total = app.fav.sports.length + app.fav.series.length + app.fav.events.length;
  const list = app.events.filter((e) => isFavorite(e, app.fav) && e.status !== 'cancelled');
  const days = Array.from({ length: 120 }, (_, i) => addDays(app.today, i));
  return (
    <div className="view">
      <header className="view__head">
        <h1>Kedvencek</h1>
      </header>
      {total === 0 ? (
        <div className="empty-state">
          <p>Még nincs kedvenced.</p>
          <p className="muted">Egy eseményt a kártyáján lévő csillaggal jelölhetsz meg, egy egész sportágat vagy sorozatot a Sportágak oldalon.</p>
        </div>
      ) : (
        <DayGroups events={list} days={days} emptyText="A kedvenceidnek a következő 4 hónapban nincs eseménye." />
      )}
    </div>
  );
}
