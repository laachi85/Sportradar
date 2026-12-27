import { memo, useState, type CSSProperties, type ReactNode } from 'react';
import type { SportEvent } from '../../shared/types';
import { Comp, Crest, Hero, Icon, LiveLines, SportGlyph, ptCls, sc } from '../components/ui';
import { useApp } from '../lib/appContext';
import { fmtTime } from '../lib/format';
import { rowInfo, titleParts } from '../lib/title';
import { liveState, matchSides, shownAs, streamsFor, tv2x1 } from '../lib/ui';

/**
 * Tévés eseménykártya, három fér egymás mellé a teljes szélességben. Felül idő, állapot és csatorna, középen a két fél az
 * állással (vagy a futam neve), alul a verseny. `sport`: a sportág neve is kell, mert a sor címe nem mondja meg.
 */
export function TvCard({ e: tv, sport = false }: { e: SportEvent; sport?: boolean }) {
  const app = useApp();
  const e = shownAs(tv, app);
  const st = liveState(tv, app.now.getTime(), app.today);
  const t = titleParts(e);
  const ri = rowInfo(e);
  const m = matchSides(e, t.sides);
  const ch = app.bmap.get(e.id)?.[0]?.channel ?? streamsFor(e.series, [])[0]?.name;
  const logo = ch ? tv2x1(ch, app.dark) : null;
  const off = st === 'cancelled' ? 'Elmarad' : st === 'postponed' ? 'Elhalasztva' : '';
  const pts = e.live?.score ?? null;
  const state = off || (st === 'live' ? e.live?.label || 'Élő' : st === 'finished' ? (pts && e.live?.label) || 'Vége' : '');
  const foot = [sport && ri.sport, ri.comp, ri.stage].filter(Boolean).join(' · ') || ri.sport;
  const label = [fmtTime(e.start), state, t.title, pts ? `${pts[0]}–${pts[1]}` : '', foot, ch].filter(Boolean).join(', ');
  return (
    <button type="button" className={`tc ${st}`} style={sc(e)} aria-label={label} onClick={() => app.openEvent(tv)}>
      <span className="tc-h">
        <b className="tnum">{fmtTime(e.start)}</b>
        {state && (
          <span className={`tc-st${off ? ' off' : ''}`}>
            {st === 'live' && <i />}
            <LiveLines label={state} />
          </span>
        )}
        {app.favs.has(e.id) && <Icon name="starF" className="i fav" />}
        {ch && <span className="tc-ch">{logo ? <img src={logo} alt="" decoding="async" /> : <span>{ch}</span>}</span>}
      </span>
      {m ? (
        <span className="tc-m">
          {m.sides.map((p, i) => (
            <span key={p.name} className="tc-s">
              {m.pics && <Crest p={p as SportEvent['participants'][number]} size={20} onDark={app.dark} />}
              <span className="ell">{p.name}</span>
              {pts && <b className={`tnum ${ptCls(pts, i, e)}`}>{pts[i]}</b>}
            </span>
          ))}
        </span>
      ) : (
        <span className="tc-t">{t.title}</span>
      )}
      <span className="tc-f">
        {sport && <SportGlyph e={e} />}
        <span className="ell">{foot}</span>
      </span>
    </button>
  );
}

const FIRST = 5;

/**
 * Vízszintes sor címmel, a Google TV mintájára: le és fel sort vált, oldalra a soron belül lép (tv/remote.ts, data-tv-row).
 * Csak az első kártyák készülnek el; a sorra lépve a többi is, így sok sportágnál is gyors a megnyitás.
 */
export const TvRow = memo(function TvRow({ title, icon, note, list, kind = 'card', sport, day, more }: { title: ReactNode; icon?: SportEvent; note?: string; list: SportEvent[]; kind?: 'hero' | 'card' | 'comp'; sport?: boolean; day?: string; more?: { label: string; go: () => void } }) {
  const [all, setAll] = useState(false);
  const cut = !all && list.length > FIRST;
  const shown = cut ? list.slice(0, FIRST) : list;
  return (
    <section className={`tr ${kind}`} onFocus={cut ? () => setAll(true) : undefined}>
      <h2 className="tr-t">
        {icon && (
          <span className="tr-i" style={sc(icon) as CSSProperties}>
            <SportGlyph e={icon} />
          </span>
        )}
        {title}
        {note && <small className="tnum">{note}</small>}
      </h2>
      <div className="tr-r" data-tv-row>
        {shown.map((e) => (kind === 'hero' ? <Hero key={e.id} e={e} /> : kind === 'comp' ? <Comp key={e.id} e={e} day={day} /> : <TvCard key={e.id} e={e} sport={sport} />))}
        {more && !cut && (
          <button type="button" className="tc tc-more" onClick={more.go}>
            {more.label}
            <Icon name="caret" />
          </button>
        )}
      </div>
    </section>
  );
});
