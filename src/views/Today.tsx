import { addDays } from '../../shared/time';
import { useApp } from '../lib/appContext';
import { pickToday } from '../lib/today';
import { fmtDayLong } from '../lib/format';
import { Chip, Hero, Row } from '../components/ui';

/**
 * Ma: a nagy kártyákon csak mai esemény (élő vagy ma kezdődő). A következő napok lent,
 * elválasztva, „Holnap · …” címmel, hogy ne lehessen összekeverni a maiakkal.
 */
export function Today() {
  const app = useApp();
  const t = app.today;
  const { heroes, rest, done, multi, days } = pickToday(app.events, app.now.getTime(), t, app.covered);

  return (
    <>
      <header className="a-top">
        <div>
          <p className="a-date">{fmtDayLong(t)}</p>
          <h1>Ma</h1>
        </div>
      </header>
      {heroes.length ? (
        <div className="a-rail" aria-label="Élő és mai következő események">
          {heroes.map((e) => (
            <Hero key={e.id} e={e} />
          ))}
        </div>
      ) : (
        <p className="a-empty">Ma már nincs több esemény a követett sportágakban.</p>
      )}
      {rest.length > 0 && (
        <section>
          <h2 className="a-h2">Ma még</h2>
          <div className="a-list">
            {rest.map((e) => (
              <Row key={e.id} e={e} />
            ))}
          </div>
        </section>
      )}
      {done > 0 && <p className="a-done">Ma már lezajlott {done} esemény</p>}
      {multi.length > 0 && (
        <section>
          <h2 className="a-h2">Zajló versenyek</h2>
          <div className="a-chips">
            {multi.map((e) => (
              <Chip key={e.id} e={e} />
            ))}
          </div>
        </section>
      )}
      {days.length > 0 && <p className="a-later">Következő napok</p>}
      {days.map(({ d, list }) => (
        <section key={d}>
          <h2 className="a-h2">
            {d === addDays(t, 1) ? 'Holnap · ' : ''}
            {fmtDayLong(d)}
          </h2>
          <div className="a-list">
            {list.map((e) => (
              <Row key={e.id} e={e} />
            ))}
          </div>
        </section>
      ))}
    </>
  );
}
