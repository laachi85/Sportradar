import { useState } from 'react';
import type { SportEvent } from '../../shared/types';
import { addDays } from '../../shared/time';
import { useApp } from '../lib/appContext';
import { pickToday } from '../lib/today';
import { fmtDayLong, fmtTime } from '../lib/format';
import { Comps, Hero, Icon, Row } from '../components/ui';

/**
 * Ma: a nagy kártyákon csak mai esemény (élő vagy ma kezdődő). A következő napok lent,
 * elválasztva, „Holnap · …” címmel, hogy ne lehessen összekeverni a maiakkal.
 */
/** Esti vonalrajz: reflektoros stadion holddal. Díszítés, a felolvasó nem látja. */
const NIGHT = `<svg viewBox="0 0 160 110" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round">
<path d="M128 18a12 12 0 1 0 10 18a10 10 0 0 1-10-18Z"/>
<path d="M98 14v.01M150 50v.01M112 40v.01M86 30v.01" stroke-width="2.4"/>
<path d="M8 96h144M18 96V58M142 96V58"/>
<path d="M12 52h12v6H12ZM136 52h12v6h-12Z"/>
<path d="M18 58 54 96M142 58l-36 38" stroke-dasharray="2 4" opacity=".7"/>
<path d="M34 96c10-14 82-14 92 0"/>
<ellipse cx="80" cy="96" rx="30" ry="5"/>
</svg>`;

/** Üres állapot a nagy kártyák helyén, ha mára nincs több esemény: kis kártya, rajz és egy lépés holnapra. */
function DayOver({ next, done }: { next?: { d: string; list: SportEvent[] }; done: number }) {
  const app = useApp();
  const tomorrow = addDays(app.today, 1);
  const n = next && next.d === tomorrow ? next.list : [];
  return (
    <div className="a-over">
      <span className="a-over-art" dangerouslySetInnerHTML={{ __html: NIGHT }} />
      <div className="a-over-m">
        <h2>Mára ennyi volt</h2>
        <p>
          {done ? `Ma ${done} esemény zajlott le.` : 'Ma nincs esemény a követett sportágakban.'}
          {n.length > 0 && ` Holnap az első ${fmtTime(n[0]!.start)}-kor kezdődik.`}
        </p>
        {n.length > 0 && (
          <button
            type="button"
            className="a-over-btn"
            onClick={() => {
              sessionStorage.setItem('sr.day', tomorrow);
              window.location.hash = '/naptar';
            }}
          >
            Holnap · {n.length} esemény
            <Icon name="caret" />
          </button>
        )}
      </div>
    </div>
  );
}

/** A ma lezajlott események kiszürkítve; a legutóbbi 5 látszik, a többi helyben nyílik. */
function Finished({ list }: { list: SportEvent[] }) {
  const [all, setAll] = useState(false);
  const shown = all ? list : list.slice(0, 5);
  return (
    <div className="a-list">
      {shown.map((e) => (
        <Row key={e.id} e={e} />
      ))}
      {list.length > 5 && (
        <button type="button" className="a-comps-more" aria-expanded={all} onClick={() => setAll(!all)}>
          {all ? 'Kevesebb' : `+${list.length - 5} további`}
        </button>
      )}
    </div>
  );
}

export function Today() {
  const app = useApp();
  const t = app.today;
  const { heroes, rest, finished, multi, days } = pickToday(app.events, app.now.getTime(), t, app.covered);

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
        <DayOver next={days[0]} done={finished.length} />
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
      {finished.length > 0 && (
        <section>
          <h2 className="a-h2">Ma lezajlott</h2>
          <Finished list={finished} />
        </section>
      )}
      {multi.length > 0 && (
        <section>
          <h2 className="a-h2">Zajló versenyek</h2>
          <Comps list={multi} day={t} />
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
