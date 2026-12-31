import { useEffect, useMemo, useRef, useState, type FocusEvent } from 'react';
import type { SportEvent } from '../../shared/types';
import { addDays } from '../../shared/time';
import { Empty } from '../components/Empty';
import { Icon } from '../components/ui';
import { useApp } from '../lib/appContext';
import { fmtDayNumber, fmtDayShort, fmtWeekdayShort } from '../lib/format';
import { hourOf, liveState, onDay, shownAs } from '../lib/ui';
import { TvCard, TvRow } from './TvCard';

const PAGE = 24;
/** A nap szakaszai: a hosszú nap így áttekinthető, és nem óránként tördelt. */
export const partOf = (hour: number) => (hour < 6 ? 'Éjszaka' : hour < 12 ? 'Délelőtt' : hour < 18 ? 'Délután' : 'Este');

/** Naptár a tévén: három hét napjai felül, alatta a nap teljes szélességben, időrendben, három oszlopban. */
export function TvDay() {
  const app = useApp();
  const t = app.today;
  const [sel, setSel] = useState(() => {
    const d = sessionStorage.getItem('sr.day');
    sessionStorage.removeItem('sr.day');
    return d && d >= addDays(t, -1) && d <= addDays(t, 19) ? d : t;
  });
  const [past, setPast] = useState(false);
  const [max, setMax] = useState(PAGE);
  const strip = useRef<HTMLDivElement>(null);
  const days = Array.from({ length: 21 }, (_, i) => addDays(t, i - 1));
  const busy = useMemo(() => new Set(days.filter((d) => app.events.some((e) => e.startDate <= d && e.endDate >= d))), [app.events, t]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    strip.current?.querySelector('[aria-pressed="true"]')?.scrollIntoView({ inline: 'nearest', block: 'nearest' });
  }, [sel]);
  const pick = (d: string) => {
    setSel(d);
    setPast(false);
    setMax(PAGE);
  };
  const { allday, list, done } = useMemo(() => {
    const now = app.now.getTime();
    const at = new Map<string, number>();
    const day = app.events.filter((e) => !e.allDay && onDay(e, sel, now, app.today));
    for (const e of day) at.set(e.id, Date.parse(shownAs(e, app).start));
    day.sort((a, b) => at.get(a.id)! - at.get(b.id)!);
    const fin = (e: SportEvent) => liveState(e, now, app.today) === 'finished';
    return {
      allday: app.events.filter((e) => e.allDay && onDay(e, sel, now, app.today) && !app.covered.get(e.id)?.has(sel)),
      list: day.filter((e) => !fin(e)),
      done: day.filter(fin),
    };
  }, [app, sel]);
  const next = days.find((d) => d > sel && busy.has(d));
  const parts: [string, SportEvent[]][] = [];
  for (const e of list.slice(0, max)) {
    const p = partOf(hourOf(shownAs(e, app).start));
    const l = parts[parts.length - 1];
    if (l?.[0] === p) l[1].push(e);
    else parts.push([p, [e]]);
  }
  // Hosszú nap: a kártyák adagokban készülnek el, a következő adag még azelőtt, hogy a végére érnél.
  const body = useRef<HTMLDivElement>(null);
  const grow = (ev: FocusEvent) => {
    if (list.length <= max) return;
    const cards = [...body.current!.querySelectorAll('.tr .tg .tc')];
    if (cards.indexOf(ev.target) >= cards.length - 9) setMax(max + PAGE);
  };
  return (
    <>
      <h1 className="sr-only">Naptár, {fmtDayShort(sel)}</h1>
      <div className="a-days" ref={strip} role="group" aria-label="Nap kiválasztása" data-tv-row>
        {days.map((d) => (
          <button key={d} type="button" className={`a-day${d === sel ? ' on' : ''}`} aria-pressed={d === sel} aria-label={`${fmtDayShort(d)}, ${fmtWeekdayShort(d)}${busy.has(d) ? ', van esemény' : ''}`} onClick={() => pick(d)}>
            <small>{d === t ? 'Ma' : fmtWeekdayShort(d)}</small>
            <b className="tnum">{fmtDayNumber(d)}</b>
            <i className={`has${busy.has(d) ? ' on' : ''}`} aria-hidden="true" />
          </button>
        ))}
      </div>
      <div key={sel} ref={body} onFocus={grow}>
        {allday.length > 0 && <TvRow title="Zajló versenyek" note="pontos kezdési idő nélkül" list={allday} kind="comp" day={sel} />}
        {done.length > 0 && (
          <div className="tr-one" data-tv-row>
            <button type="button" className="tf-b" aria-expanded={past} onClick={() => setPast(!past)}>
              <Icon name="caret" className={`i${past ? ' up' : ''}`} />
              {past ? 'Lezajlottak elrejtése' : `${done.length} lezajlott esemény`}
            </button>
          </div>
        )}
        {past && (
          <div className="tg">
            {done.map((e) => (
              <TvCard key={e.id} e={e} sport />
            ))}
          </div>
        )}
        {parts.map(([p, l], i) => (
          <section key={`${p}${i}`} className="tr">
            <h2 className="tr-t">
              {p}
            </h2>
            <div className="tg">
              {l.map((e) => (
                <TvCard key={e.id} e={e} sport />
              ))}
            </div>
          </section>
        ))}
        {!list.length && !done.length && !allday.length && (
          <Empty
            art="day"
            full
            title="Szabad nap"
            text="Ezen a napon nincs esemény a követett sportágakban."
            action={next ? { label: `Következő: ${next === addDays(t, 1) ? 'holnap' : fmtDayShort(next)}`, onClick: () => pick(next) } : undefined}
          />
        )}
      </div>
    </>
  );
}
