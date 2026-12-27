import { useMemo } from 'react';
import type { SportEvent } from '../../shared/types';
import { addDays } from '../../shared/time';
import { Empty } from '../components/Empty';
import { useApp } from '../lib/appContext';
import { fmtDayLong, fmtDayShort, fmtTime } from '../lib/format';
import { rowInfo } from '../lib/title';
import { pickToday } from '../lib/today';
import { shownAs } from '../lib/ui';
import { TvRow } from './TvCard';

const goDay = (d: string) => {
  sessionStorage.setItem('sr.day', d);
  window.location.hash = '/naptar';
};

/** Sportágankénti sorok, a legkorábbi eseményük sorrendjében; a soron belül időrend. */
export function bySport(list: SportEvent[], sportOf: (e: SportEvent) => string): [string, SportEvent[]][] {
  const m = new Map<string, SportEvent[]>();
  for (const e of list) {
    const k = sportOf(e);
    const a = m.get(k);
    if (a) a.push(e);
    else m.set(k, [e]);
  }
  return [...m];
}

/** Ma a tévén: legfelül az élő és a következő események, alatta sportáganként egy-egy sor. */
export function TvToday() {
  const app = useApp();
  const { heroes, finished, multi, days, rows } = useMemo(() => {
    const p = pickToday(app.events, app.now.getTime(), app.today, app.covered, (e) => shownAs(e, app).start);
    return { ...p, rows: bySport(p.rest, (e) => rowInfo(shownAs(e, app)).sport) };
  }, [app]);
  const tomorrow = addDays(app.today, 1);
  if (!app.events.length)
    return <Empty art="follow" full title="Még üres a naptár" text="Válaszd ki, mely sportágakat követed, és itt jelennek meg az események." action={{ label: 'Sportágak kiválasztása', onClick: () => (window.location.hash = '/koves') }} />;
  return (
    <>
      <h1 className="sr-only">Ma, {fmtDayLong(app.today)}</h1>
      {heroes.length > 0 ? (
        <TvRow title="Most és hamarosan" list={heroes} kind="hero" />
      ) : (
        <section className="tr">
          <h2 className="tr-t">Mára ennyi volt</h2>
          <p className="tf-e">
            {finished.length ? `Ma ${finished.length} esemény zajlott le.` : 'Ma nincs esemény a követett sportágakban.'}
            {days[0]?.d === tomorrow && ` Holnap az első ${fmtTime(shownAs(days[0].list[0]!, app).start)}-kor kezdődik.`}
          </p>
        </section>
      )}
      {rows.map(([s, list]) => (
        <TvRow key={s} title={s} icon={list[0]} note={`ma még ${list.length}`} list={list} />
      ))}
      {multi.length > 0 && <TvRow title="Zajló versenyek" note="pontos kezdési idő nélkül" list={multi} kind="comp" day={app.today} />}
      {finished.length > 0 && <TvRow title="Ma lezajlott" note={`${finished.length} esemény`} list={[...finished].reverse()} sport />}
      {days.map(({ d, list }) => (
        <TvRow key={d} title={d === tomorrow ? 'Holnap' : fmtDayLong(d).replace(/^.*, /, '').replace(/^./, (c) => c.toUpperCase())} note={`${fmtDayShort(d)} · ${list.length} esemény`} list={list.slice(0, 11)} sport more={{ label: `Mind a ${list.length} esemény`, go: () => goDay(d) }} />
      ))}
    </>
  );
}
