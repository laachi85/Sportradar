import { useState } from 'react';
import type { SportEvent } from '../../shared/types';
import { addDays } from '../../shared/time';
import { useApp } from '../lib/appContext';
import { pickToday } from '../lib/today';
import { fmtDayLong, fmtDayShort, fmtTime } from '../lib/format';
import { Comps, CompsTitle, GroupedList, Hero, Icon, Row } from '../components/ui';
import { Empty } from '../components/Empty';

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

/** 21:26 Laachi: a ma lezajlottak alapból becsukva, egy sorban („N ma lezajlott esemény”), helyben nyílnak. */
function Finished({ list }: { list: SportEvent[] }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className="b-past a-past" aria-expanded={open} onClick={() => setOpen(!open)}>
        <Icon name="caret" className={`i${open ? ' up' : ''}`} />
        {open ? 'Lezajlottak elrejtése' : `${list.length} ma lezajlott esemény`}
      </button>
      {open && (
        <div className="a-list">
          {list.map((e) => (
            <Row key={e.id} e={e} />
          ))}
        </div>
      )}
    </>
  );
}

const DAY_MAX = 5;

/** 21:26 Laachi: a következő napok napválasztóval, nem egymás alatt; egy napból legfeljebb 5 sor, a többi a Naptárban. */
function NextDays({ days }: { days: { d: string; list: SportEvent[] }[] }) {
  const app = useApp();
  const [sel, setSel] = useState(days[0]!.d);
  const cur = days.find((x) => x.d === sel) ?? days[0]!;
  const tomorrow = addDays(app.today, 1);
  const wd = (d: string) => new Intl.DateTimeFormat('hu-HU', { weekday: 'long', timeZone: 'UTC' }).format(new Date(`${d}T12:00:00Z`));
  const label = (d: string) => (d === tomorrow ? 'Holnap' : wd(d).charAt(0).toUpperCase() + wd(d).slice(1));
  return (
    <section className="a-next">
      <h2 className="a-h2">Következő napok</h2>
      <div className="a-days" role="tablist" aria-label="Nap választása">
        {days.map(({ d, list }) => (
          <button key={d} type="button" role="tab" aria-selected={d === cur.d} className="a-dchip" onClick={() => setSel(d)}>
            <b>{label(d)}</b>
            <small>
              {fmtDayShort(d)} · {list.length} esemény
            </small>
          </button>
        ))}
      </div>
      <div className="a-list" role="tabpanel" aria-label={fmtDayLong(cur.d)}>
        {cur.list.slice(0, DAY_MAX).map((e) => (
          <Row key={e.id} e={e} />
        ))}
      </div>
      {cur.list.length > DAY_MAX && (
        <button
          type="button"
          className="a-over-btn a-more"
          onClick={() => {
            sessionStorage.setItem('sr.day', cur.d);
            window.location.hash = '/naptar';
          }}
        >
          Mind a {cur.list.length} esemény a Naptárban
          <Icon name="caret" />
        </button>
      )}
    </section>
  );
}

export function Today() {
  const app = useApp();
  const t = app.today;
  const { heroes, rest, finished, multi, days } = pickToday(app.events, app.now.getTime(), t, app.covered);
  // 22:52 Laachi: ha a követett sportágakban egyáltalán nincs esemény, egész képernyős üres állapot egy lépéssel.
  if (!app.events.length)
    return (
      <>
        <header className="a-top">
          <div>
            <p className="a-date">{fmtDayLong(t)}</p>
            <h1>Ma</h1>
          </div>
        </header>
        <Empty art="follow" full title="Még üres a naptár" text="Válaszd ki, mely sportágakat követed, és itt jelennek meg az események." action={{ label: 'Sportágak kiválasztása', onClick: () => (window.location.hash = '/koves') }} />
      </>
    );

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
      {(rest.length > 0 || finished.length > 0) && (
        <section>
          <h2 className="a-h2">{rest.length ? 'Ma még' : 'Ma'}</h2>
          {/* 21:35 Laachi: a becsukott „lezajlott” sor a mai események elején */}
          {finished.length > 0 && <Finished list={finished} />}
          {localStorage.getItem('sr.rowv') === 'c' ? (
            <GroupedList list={rest} />
          ) : (
            <div className="a-list">
              {rest.map((e) => (
                <Row key={e.id} e={e} />
              ))}
            </div>
          )}
        </section>
      )}
      {multi.length > 0 && (
        <section>
          <CompsTitle />
          <Comps list={multi} day={t} />
        </section>
      )}
      {days.length > 0 && <NextDays days={days} />}
    </>
  );
}
