import { useState, type CSSProperties, type ReactElement } from 'react';
import { daysBetween } from '../../shared/time';
import type { SportEvent } from '../../shared/types';
import { ICONS, type IconName } from '../lib/icons';
import { artSvg } from '../lib/art';
import { flagUrl } from '../lib/flags';
import { FILL, TV_LOGO, TV_SQUARE, streamsFor, tvSquare, hourOf, liveState, orgLogo, place, seriesLabel, shortName, until } from '../lib/ui';
import { fmtTime } from '../lib/format';
import { useApp } from '../lib/appContext';

export function Icon({ name, className = 'i' }: { name: IconName; className?: string }) {
  return (
    <svg className={className} viewBox="0 0 256 256" aria-hidden="true">
      <path d={ICONS[name]} />
    </svg>
  );
}

/** Sportág ikonja: a MotoGP saját ikont kap, a többi a sportágét. */
export function SportGlyph({ e }: { e: Pick<SportEvent, 'sport' | 'series'> }) {
  return <Icon name={e.series === 'motogp' ? 'motogp' : e.sport} />;
}

export function Art({ sport }: { sport: SportEvent['sport'] }) {
  return <span className="art-w" aria-hidden="true" dangerouslySetInnerHTML={{ __html: artSvg(sport) }} />;
}

export function Flag({ country, small = false }: { country: string | null; small?: boolean }) {
  const src = flagUrl(country);
  if (!src) return null;
  return <img className={small ? 'flag sm' : 'flag'} src={src} alt="" width={18} height={18} loading="lazy" decoding="async" />;
}

/** TV-logó; ahol nincs logónk, a csatorna neve. `onDark`: sötét vagy színes háttérre. */
export function TvLogo({ channel, onDark }: { channel: string; onDark: boolean }) {
  const sq = tvSquare(channel, onDark);
  const k = TV_LOGO[channel];
  if (sq)
    return (
      <span className="tvq">
        <img src={sq} alt={channel} />
      </span>
    );
  if (!k) return <span className="tvt">{channel}</span>;
  return <img className={`tvl${TV_SQUARE.has(k) ? ' sq' : ''}`} src={`/logos/tv/tv-${k}-${onDark ? 'dark' : 'light'}.png`} alt={channel} height={16} />;
}

/** Szervezői logó (szövetség vagy liga), ha van hivatalos; különben a sportág ikonja. */
export function OrgMark({ e, onColor = false }: { e: Pick<SportEvent, 'sport' | 'series'>; onColor?: boolean }) {
  const l = orgLogo(e.series);
  if (!l) return <SportGlyph e={e} />;
  return <img className={`org${onColor ? ' on-color' : ''}`} src={l.light} alt="" height={16} />;
}

export const sc = (e: Pick<SportEvent, 'sport'>) => ({ '--sc': FILL[e.sport] }) as CSSProperties;

function channels(bmap: Map<string, { channel: string }[]>, id: string): string[] {
  return [...new Set((bmap.get(id) ?? []).map((b) => b.channel))];
}

/** Nagy kártya a Ma oldalon: élő vagy ma kezdődő esemény. */
export function Hero({ e }: { e: SportEvent }) {
  const app = useApp();
  const st = liveState(e, app.now.getTime(), app.today);
  const chs = channels(app.bmap, e.id);
  return (
    <button type="button" className="a-hero" style={sc(e)} onClick={() => app.openEvent(e)}>
      <Art sport={e.sport} />
      <span className="a-hero-top">
        <OrgMark e={e} onColor />
        <span className="a-hero-s">{seriesLabel(e)}</span>
        {st === 'live' ? (
          <span className="a-live">
            <i aria-hidden="true" />
            Élő
          </span>
        ) : (
          <span className="a-in">{until(e.start, app.now.getTime())}</span>
        )}
      </span>
      <span className="a-hero-t tnum">{fmtTime(e.start)}</span>
      <span className="a-hero-n">{shortName(e)}</span>
      <span className="a-hero-f">
        <Flag country={e.country} />
        <span className="a-hero-p">{place(e)}</span>
        <span className="a-hero-tv">
          {chs.length ? chs.slice(0, 2).map((c) => <TvLogo key={c} channel={c} onDark />) : <small>{streamsFor(e.series, [])[0]?.name ?? 'Közvetítés még nem ismert'}</small>}
        </span>
      </span>
    </button>
  );
}

/** Lista sor: idő, sportág, név, első csatorna. */
export function Row({ e }: { e: SportEvent }) {
  const app = useApp();
  const st = liveState(e, app.now.getTime(), app.today);
  const chs = channels(app.bmap, e.id);
  const p = place(e);
  const sub = [p && !e.name.includes(p) ? p : '', seriesLabel(e)].filter(Boolean).join(' · ');
  return (
    <button type="button" className={`a-row ${st}`} style={sc(e)} onClick={() => app.openEvent(e)}>
      <span className="a-row-t tnum">
        {fmtTime(e.start)}
        {st === 'live' && <i className="a-dot" aria-label="élő" />}
      </span>
      <span className="a-row-ic">
        <SportGlyph e={e} />
      </span>
      <span className="a-row-m">
        <b className={st === 'cancelled' ? 'strike' : undefined}>
          {app.favs.has(e.id) && <Icon name="starF" className="i fav" />}
          {shortName(e)}
        </b>
        <small>
          <Flag country={e.country} small />
          {st === 'cancelled' ? 'Elmarad · ' : st === 'postponed' ? 'Elhalasztva · ' : ''}
          {sub}
        </small>
      </span>
      <span className="a-row-tv">{chs[0] && <TvLogo channel={chs[0]} onDark={app.dark} />}</span>
    </button>
  );
}

/** Egész napos vagy többnapos verseny chipje. */
/**
 * Időpont nélküli (napra pontos) verseny sorként: elöl a zászló, a lekerekítés koncentrikus vele,
 * a kártya vége a sportág színébe vált, benne a sportág rajza.
 */
export function Comp({ e, day }: { e: SportEvent; day: string }) {
  const app = useApp();
  const n = daysBetween(e.startDate, e.endDate) + 1;
  const i = daysBetween(e.startDate, day) + 1;
  const flag = flagUrl(e.country);
  return (
    <button type="button" className="a-comp" style={sc(e)} onClick={() => app.openEvent(e)}>
      <Art sport={e.sport} />
      {flag ? (
        <img className="a-comp-f" src={flag} alt="" width={28} height={28} loading="lazy" decoding="async" />
      ) : (
        <span className="a-comp-f a-comp-g" aria-hidden="true">
          <SportGlyph e={e} />
        </span>
      )}
      <span className="a-comp-m">
        <b>{e.name}</b>
        <small>
          {seriesLabel(e)}
          {n > 1 && i >= 1 && i <= n ? ` · ${i}. nap / ${n}` : ''}
        </small>
      </span>
    </button>
  );
}

/** Legfeljebb 3 verseny látszik; a többi egy koppintással nyílik ki helyben. */
export function Comps({ list, day }: { list: SportEvent[]; day: string }) {
  const [all, setAll] = useState(false);
  const shown = all ? list : list.slice(0, 3);
  return (
    <div className="a-comps">
      {shown.map((e) => (
        <Comp key={e.id} e={e} day={day} />
      ))}
      {list.length > 3 && (
        <button type="button" className="a-comps-more" aria-expanded={all} onClick={() => setAll(!all)}>
          {all ? 'Kevesebb' : `+${list.length - 3} további verseny`}
        </button>
      )}
    </div>
  );
}

/** Napi idősín: az üres órák összecsúsznak, a „most” vonal átvág a napon. */
export function Rail({ list, withNow }: { list: SportEvent[]; withNow: boolean }) {
  const app = useApp();
  const now = app.now.getTime();
  const out: ReactElement[] = [];
  let lastH: number | null = null;
  let nowDone = !withNow;
  const nowLine = <div key="now" className="b-now" role="presentation"><span className="tnum">Most · {fmtTime(app.now.toISOString())}</span></div>;
  for (const e of list) {
    if (!nowDone && Date.parse(e.start) > now) {
      out.push(nowLine);
      nowDone = true;
    }
    const h = hourOf(e.start);
    if (lastH !== null && h - lastH >= 3) out.push(<div key={`gap-${e.id}`} className="b-gap">{h - lastH} óra szünet</div>);
    lastH = h;
    out.push(
      <div key={e.id} className="b-item">
        <span className="b-time tnum">{fmtTime(e.start)}</span>
        <Block e={e} />
      </div>,
    );
  }
  if (!nowDone) out.push(nowLine);
  return <div className="b-rail">{out}</div>;
}

function Block({ e }: { e: SportEvent }) {
  const app = useApp();
  const st = liveState(e, app.now.getTime(), app.today);
  const chs = channels(app.bmap, e.id);
  const p = place(e);
  return (
    <button type="button" className={`b-blk ${st}`} style={sc(e)} onClick={() => app.openEvent(e)}>
      <Art sport={e.sport} />
      <span className="b-blk-h">
        <OrgMark e={e} onColor />
        <span>{seriesLabel(e)}</span>
        {st === 'live' && <span className="b-live">Élő</span>}
        {st === 'cancelled' && <span className="b-tag">Elmarad</span>}
        {st === 'postponed' && <span className="b-tag">Elhalasztva</span>}
      </span>
      <span className={`b-blk-n${st === 'cancelled' ? ' strike' : ''}`}>{shortName(e)}</span>
      <span className="b-blk-f">
        <Flag country={e.country} />
        {p && !e.name.includes(p) ? p : ''}
        <span className="b-blk-tv">
          {chs.length ? chs.slice(0, 2).map((c) => <TvLogo key={c} channel={c} onDark />) : <small>{streamsFor(e.series, [])[0]?.name ?? 'Közvetítés még nem ismert'}</small>}
        </span>
      </span>
    </button>
  );
}
