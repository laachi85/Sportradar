import { memo, useState, type CSSProperties, type ReactNode } from 'react';
import type { SportEvent } from '../../shared/types';
import { Art, Comp, Crest, Icon, SportGlyph, ptCls, sc } from '../components/ui';
import { useApp } from '../lib/appContext';
import { fmtTime } from '../lib/format';
import { rowInfo, titleParts } from '../lib/title';
import { shortLabel } from '../lib/live';
import { liveState, matchSides, nextStart, place, shownAs, streamsFor, tv2x1, untilShort } from '../lib/ui';

/**
 * Tévés eseménykártya a sportág színével és tárgyrajzával, mint a telefon nagy kártyái, de háromméteres távolságra méretezve.
 * `big`: a két fél egymással szemben, középen az idő vagy az állás (Most és hamarosan). A kicsi kártyán a felek egymás alatt.
 * `sport`: a sportág neve is kell, mert a sor címe nem mondja meg. A lezajlott esemény színtelen, így a hátralévők emelkednek ki.
 */
export function TvCard({ e: tv, sport = false, big = false }: { e: SportEvent; sport?: boolean; big?: boolean }) {
  const app = useApp();
  const now = app.now.getTime();
  const e = shownAs(tv, app);
  const st = liveState(tv, now, app.today);
  const gone = st === 'finished' || st === 'cancelled' || st === 'postponed';
  const onDark = !gone || app.dark;
  const t = titleParts(e);
  const ri = rowInfo(e);
  const m = matchSides(e, t.sides);
  const ch = app.bmap.get(e.id)?.[0]?.channel ?? streamsFor(e.series, [])[0]?.name;
  const logo = ch ? tv2x1(ch, onDark) : null;
  const off = st === 'cancelled' ? 'Elmarad' : st === 'postponed' ? 'Elhalasztva' : '';
  const pts = e.live?.score ?? null;
  const lv = st === 'live' ? e.live?.label || 'Élő' : '';
  const state = off || lv || (st === 'finished' ? (pts && e.live?.label) || 'Vége' : '');
  const pill = state || (big ? untilShort(nextStart(tv, now), now) : '');
  const comp = [(sport || big) && ri.sport, ri.comp, ri.stage].filter(Boolean).join(' · ') || ri.sport;
  const where = big ? place(e) : '';
  const time = fmtTime(e.start);
  const label = [time, state, t.title, pts ? `${pts[0]}–${pts[1]}` : '', comp, where, ch].filter(Boolean).join(', ');
  const fav = app.favs.has(e.id) && <Icon name="starF" className="i fav" />;
  const pillEl = pill && <span className={`tc-st${st === 'live' ? ' live' : ''}`}>{st === 'live' ? shortLabel(pill) : pill}</span>;
  const chEl = ch && <span className="tc-ch">{logo ? <img src={logo} alt="" decoding="async" /> : <span>{ch}</span>}</span>;
  const crest = (p: { name: string }, size: number) => m?.pics && <Crest p={p as SportEvent['participants'][number]} size={size} onDark={onDark} />;
  return (
    <button type="button" className={`tc${big ? ' big' : ''}${gone ? ' gone' : ''}${off ? ' off' : ''}`} style={sc(e)} aria-label={label} onClick={() => app.openEvent(tv)}>
      {!gone && <Art e={e} />}
      {big ? (
        <>
          <span className="tc-h">
            <SportGlyph e={e} />
            <span className="ell">{comp}</span>
            {fav}
            {pillEl}
          </span>
          {m ? (
            <span className={`tc-v${m.pics ? '' : ' np'}`}>
              {m.sides.map((p) => (
                <span key={p.name} className="tc-vs">
                  {crest(p, 56)}
                  <span className="tc-vn">{p.name}</span>
                </span>
              ))}
              <b className="tc-vt tnum">{pts ? `${pts[0]}–${pts[1]}` : time}</b>
            </span>
          ) : (
            <span className="tc-solo">
              <b className="tnum">{time}</b>
              <span>{t.title}</span>
            </span>
          )}
          <span className="tc-f">
            <span className="ell">{[pts && m ? time : '', where].filter(Boolean).join(' · ')}</span>
            {chEl}
          </span>
        </>
      ) : (
        <>
          <span className="tc-h">
            <b className="tnum">{time}</b>
            {pillEl}
            {fav}
            {chEl}
          </span>
          {m ? (
            <span className="tc-m">
              {m.sides.map((p, i) => (
                <span key={p.name} className="tc-s">
                  {crest(p, 28)}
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
            <span className="ell">{comp}</span>
          </span>
        </>
      )}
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
        {shown.map((e) => (kind === 'hero' ? <TvCard key={e.id} e={e} big /> : kind === 'comp' ? <Comp key={e.id} e={e} day={day} /> : <TvCard key={e.id} e={e} sport={sport} />))}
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
