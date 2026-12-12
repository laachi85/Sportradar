import { useApp } from '../lib/appContext';
import { SERIES, SOURCE_LABEL, SPORTS } from '../../shared/catalog';
import { SportIcon, UiIcon } from '../components/Icons';

export function Sports() {
  const app = useApp();
  const upcomingCount = (pred: (sport: string, series: string) => boolean) =>
    app.events.filter((e) => e.endDate >= app.today && e.status !== 'cancelled' && pred(e.sport, e.series)).length;

  return (
    <div className="view">
      <header className="view__head">
        <h1>Sportágak</h1>
      </header>
      <p className="lead muted">A csillaggal jelölt sportág vagy sorozat összes eseménye a kedvenceid közé kerül.</p>
      <div className="sports">
        {SPORTS.map((s) => {
          const favSport = app.fav.sports.includes(s.id);
          const series = SERIES.filter((x) => x.sport === s.id);
          const sourceRuns = app.sources.filter((r) => series.some((x) => x.sources.includes(r.source)));
          const failing = sourceRuns.filter((r) => !r.ok);
          return (
            <section key={s.id} className={`sport-card sport-${s.id}`} aria-labelledby={`sp-${s.id}`}>
              <header className="sport-card__head">
                <span className="sport-card__icon">
                  <SportIcon sport={s.id} size={22} />
                </span>
                <h2 id={`sp-${s.id}`}>{s.name}</h2>
                <span className="sport-card__count tnum">{upcomingCount((sp) => sp === s.id)} közelgő</span>
                <button
                  type="button"
                  className={`star${favSport ? ' star--on' : ''}`}
                  aria-pressed={favSport}
                  aria-label={favSport ? `${s.name} eltávolítása a kedvencek közül` : `${s.name} hozzáadása a kedvencekhez`}
                  onClick={() => app.toggleFav('sports', s.id)}
                >
                  <UiIcon name="star" size={20} filled={favSport} />
                </button>
              </header>
              {failing.length > 0 && (
                <p className="notice notice--warn small">
                  <UiIcon name="warning" size={16} /> Egy adatforrás most nem elérhető; az utolsó letöltött adat látszik.
                </p>
              )}
              <ul className="series-list">
                {series.map((x) => {
                  const on = app.fav.series.includes(x.id);
                  return (
                    <li key={x.id}>
                      <span className="series-list__main">
                        <span>{x.name}</span>
                        <span className="small muted">
                          {upcomingCount((_, se) => se === x.id)} közelgő · {[...new Set(x.sources.map((src) => SOURCE_LABEL[src]))].join(', ')}
                        </span>
                      </span>
                      <button
                        type="button"
                        className={`star star--small${on ? ' star--on' : ''}`}
                        aria-pressed={on}
                        aria-label={on ? `${x.name} eltávolítása a kedvencek közül` : `${x.name} hozzáadása a kedvencekhez`}
                        onClick={() => app.toggleFav('series', x.id)}
                      >
                        <UiIcon name="star" size={18} filled={on} />
                      </button>
                    </li>
                  );
                })}
              </ul>
              {series.some((x) => x.tvOnly) && series.every((x) => x.tvOnly) && (
                <p className="small muted sport-card__note">Nincs nyilvános versenynaptár: csak a magyar TV-ben élőben közvetített versenyek látszanak, 1–2 héttel előre.</p>
              )}
            </section>
          );
        })}
      </div>
    </div>
  );
}
