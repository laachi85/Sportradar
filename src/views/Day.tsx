import { useEffect, useRef, useState } from 'react';
import { addDays } from '../../shared/time';
import { useApp } from '../lib/appContext';
import { liveState } from '../lib/ui';
import { fmtDayNumber, fmtDayShort, fmtWeekdayShort } from '../lib/format';
import { Empty } from '../components/Empty';
import { COMPS_NOTE, Comps, Rail } from '../components/ui';

/** Naptár: 21 napos sáv (tegnaptól), egész napos versenyek chipként, alatta a nap idősínje. */
export function Day() {
  const app = useApp();
  const t = app.today;
  const [sel, setSel] = useState(() => {
    // A Ma oldal „Holnap …” gombja ide küld, a választott nappal.
    const d = sessionStorage.getItem('sr.day');
    sessionStorage.removeItem('sr.day');
    return d && d >= addDays(t, -1) && d <= addDays(t, 19) ? d : t;
  });
  const strip = useRef<HTMLDivElement>(null);
  const days = Array.from({ length: 21 }, (_, i) => addDays(t, i - 1));
  const busy = new Set(days.filter((d) => app.events.some((e) => e.startDate <= d && e.endDate >= d)));
  const nextBusy = days.find((d) => d > sel && busy.has(d));
  useEffect(() => {
    strip.current?.querySelector('[aria-pressed="true"]')?.scrollIntoView({ inline: 'nearest', block: 'nearest' });
  }, [sel]);

  const now = app.now.getTime();
  const allday = app.events.filter((e) => e.allDay && e.startDate <= sel && e.endDate >= sel && !app.covered.get(e.id)?.has(sel));
  const all = app.events.filter((e) => !e.allDay && e.startDate === sel);
  const list = all;
  const rail = useRef<HTMLDivElement>(null);
  // Mai napon a „most” vonalhoz görgetünk: a lezajlottak fölötte kiszürkítve maradnak.
  useEffect(() => {
    if (sel !== t) return;
    // Az időpontnál kezdünk: a becsukott „lezajlott” sor, alatta az élő és a következő események.
    const n = rail.current?.querySelector('.b-past') ?? rail.current?.querySelector('.b-now');
    if (n) n.scrollIntoView({ block: 'start' });
  }, [sel, t]);

  return (
    <>
      <header className="a-top">
        <div>
          <p className="a-date">Naptár</p>
          <h1>{sel === t ? 'Ma' : sel === addDays(t, 1) ? 'Holnap' : fmtDayShort(sel)}</h1>
        </div>
      </header>
      <div className="a-days" ref={strip} role="group" aria-label="Nap kiválasztása">
        {days.map((d) => {
          // 22:17 Laachi: nincs sportágankénti pötty. 22:52: egyetlen jelzés, ha aznap van esemény (a helye mindig fenntartva).
          const has = busy.has(d);
          return (
            <button key={d} type="button" className={`a-day${d === sel ? ' on' : ''}`} aria-pressed={d === sel} aria-label={`${fmtDayShort(d)}, ${fmtWeekdayShort(d)}${has ? ', van esemény' : ''}`} onClick={() => setSel(d)}>
              <small>{fmtWeekdayShort(d)}</small>
              <b className="tnum">{fmtDayNumber(d)}</b>
              <i className={`has${has ? ' on' : ''}`} aria-hidden="true" />
            </button>
          );
        })}
      </div>
      {allday.length > 0 && (
        <>
          <p className="a-note"><b>Zajló versenyek.</b> {COMPS_NOTE}</p>
          <Comps key={sel} list={allday} day={sel} />
        </>
      )}
      {list.length > 0 ? <div ref={rail}><Rail list={list} withNow={sel === t} /></div> : allday.length ? null : app.events.length ? (
        <Empty
          art="day"
          full
          title="Szabad nap"
          text="Ezen a napon nincs esemény a követett sportágakban."
          action={nextBusy ? { label: `Következő: ${nextBusy === addDays(t, 1) ? 'holnap' : fmtDayShort(nextBusy)}`, onClick: () => setSel(nextBusy) } : undefined}
        />
      ) : (
        <Empty art="follow" full title="Még üres a naptár" text="Válaszd ki, mely sportágakat követed, és itt jelennek meg az események." action={{ label: 'Sportágak kiválasztása', onClick: () => (window.location.hash = '/koves') }} />
      )}
    </>
  );
}
