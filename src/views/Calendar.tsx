import { useMemo, useState } from 'react';
import { useApp } from '../lib/appContext';
import { applyFilter, eventsOnDay, useFilter } from '../lib/filters';
import { FilterBar } from '../components/FilterBar';
import { DayGroups, Cards } from '../components/EventList';
import { UiIcon } from '../components/Icons';
import { addDays, daysBetween } from '../../shared/time';
import { fmtDayHeading, fmtDayNumber, fmtDayShort, fmtMonth, fmtWeekdayShort } from '../lib/format';
import { sportById } from '../../shared/catalog';

type Mode = 'list' | 'week' | 'month';

/** Hétfő a hét első napja. */
function mondayOf(date: string): string {
  const dow = new Date(`${date}T12:00:00Z`).getUTCDay(); // 0 = vasárnap
  return addDays(date, -((dow + 6) % 7));
}

function range(from: string, n: number): string[] {
  return Array.from({ length: n }, (_, i) => addDays(from, i));
}

export function Calendar() {
  const app = useApp();
  const [mode, setMode] = useState<Mode>(() => (sessionStorage.getItem('sr.calmode') as Mode) || 'list');
  const [filter, setFilter] = useFilter();
  const [anchor, setAnchor] = useState(app.today);
  const [listDays, setListDays] = useState(30);
  const [picked, setPicked] = useState(app.today);

  const filtered = useMemo(() => applyFilter(app.events, filter, app.fav, app.bmap), [app.events, filter, app.fav, app.bmap]);
  const setM = (m: Mode) => {
    sessionStorage.setItem('sr.calmode', m);
    setMode(m);
  };

  const weekStart = mondayOf(anchor);
  const monthStart = `${anchor.slice(0, 7)}-01`;
  const monthGridStart = mondayOf(monthStart);
  const nextMonth = addDays(`${anchor.slice(0, 7)}-28`, 4).slice(0, 7);
  const gridDays = Math.ceil((daysBetween(monthGridStart, `${nextMonth}-01`) ) / 7) * 7;

  const shift = (dir: -1 | 1) => {
    if (mode === 'week') setAnchor(addDays(anchor, 7 * dir));
    else {
      const d = new Date(`${monthStart}T12:00:00Z`);
      d.setUTCMonth(d.getUTCMonth() + dir);
      const next = d.toISOString().slice(0, 10);
      setAnchor(next);
      setPicked(next);
    }
  };

  const title = mode === 'week' ? `${fmtDayShort(weekStart)} – ${fmtDayShort(addDays(weekStart, 6))}` : mode === 'month' ? fmtMonth(monthStart) : null;
  const filtersActive = filter.scope !== 'all' || filter.broadcastOnly || filter.featuredOnly;

  return (
    <div className="view">
      <header className="view__head">
        <h1>Naptár</h1>
        <div className="seg" role="tablist" aria-label="Nézet">
          {(['list', 'week', 'month'] as const).map((m) => (
            <button key={m} type="button" role="tab" aria-selected={mode === m} className={`seg__btn${mode === m ? ' seg__btn--on' : ''}`} onClick={() => setM(m)}>
              {m === 'list' ? 'Lista' : m === 'week' ? 'Hét' : 'Hónap'}
            </button>
          ))}
        </div>
      </header>
      <FilterBar filter={filter} onChange={setFilter} />

      {mode !== 'list' && (
        <div className="pager">
          <button type="button" className="icon-btn" aria-label={mode === 'week' ? 'Előző hét' : 'Előző hónap'} onClick={() => shift(-1)}>
            <UiIcon name="chevronLeft" />
          </button>
          <span className="pager__title tnum">{title}</span>
          <button type="button" className="icon-btn" aria-label={mode === 'week' ? 'Következő hét' : 'Következő hónap'} onClick={() => shift(1)}>
            <UiIcon name="chevronRight" />
          </button>
          <button
            type="button"
            className="btn btn--small"
            disabled={mode === 'week' ? weekStart === mondayOf(app.today) : monthStart.slice(0, 7) === app.today.slice(0, 7)}
            onClick={() => {
              setAnchor(app.today);
              setPicked(app.today);
            }}
          >
            Ma
          </button>
        </div>
      )}

      {mode === 'list' && (
        <>
          <DayGroups
            events={filtered}
            days={range(app.today, listDays)}
            emptyText={filtersActive ? 'Ezekkel a szűrőkkel nincs esemény a következő napokban.' : 'Nincs esemény a következő napokban.'}
          />
          <button type="button" className="btn btn--ghost" onClick={() => setListDays(listDays + 30)}>
            További 30 nap
          </button>
        </>
      )}

      {mode === 'week' && (
        <>
          <div className="weekstrip" role="list">
            {range(weekStart, 7).map((d) => {
              const n = eventsOnDay(filtered, d).length;
              return (
                <a key={d} role="listitem" href={`#day-${d}`} className={`weekstrip__day${d === app.today ? ' is-today' : ''}`}>
                  <span className="weekstrip__wd">{fmtWeekdayShort(d)}</span>
                  <span className="weekstrip__num tnum">{fmtDayNumber(d)}</span>
                  <span className="weekstrip__count tnum" aria-label={`${n} esemény`}>{n || '–'}</span>
                </a>
              );
            })}
          </div>
          <DayGroups events={filtered} days={range(weekStart, 7)} emptyText="Ezen a héten nincs esemény ezekkel a szűrőkkel." />
        </>
      )}

      {mode === 'month' && (
        <>
          <div className="month" role="grid" aria-label={fmtMonth(monthStart)}>
            {range(monthGridStart, 7).map((d) => (
              <span key={`h${d}`} className="month__wd" role="columnheader">
                {fmtWeekdayShort(d)}
              </span>
            ))}
            {range(monthGridStart, gridDays).map((d) => {
              const list = eventsOnDay(filtered, d);
              const sports = [...new Set(list.map((e) => e.sport))];
              const inMonth = d.slice(0, 7) === monthStart.slice(0, 7);
              return (
                <button
                  key={d}
                  type="button"
                  role="gridcell"
                  aria-selected={picked === d}
                  aria-label={`${fmtDayHeading(d, app.today)}: ${list.length} esemény`}
                  className={`month__cell${inMonth ? '' : ' is-out'}${d === app.today ? ' is-today' : ''}${picked === d ? ' is-picked' : ''}`}
                  onClick={() => setPicked(d)}
                >
                  <span className="month__num tnum">{fmtDayNumber(d)}</span>
                  <span className="month__dots" aria-hidden="true">
                    {sports.slice(0, 4).map((s) => (
                      <span key={s} className={`mdot sport-${s}`} title={sportById(s).name} />
                    ))}
                  </span>
                </button>
              );
            })}
          </div>
          <section className="day" aria-labelledby="picked-day">
            <h3 id="picked-day" className="day__head">
              {fmtDayHeading(picked, app.today)}
            </h3>
            {eventsOnDay(filtered, picked).length > 0 ? (
              <Cards events={eventsOnDay(filtered, picked)} day={picked} />
            ) : (
              <p className="empty">Ezen a napon nincs esemény.</p>
            )}
          </section>
        </>
      )}
    </div>
  );
}
