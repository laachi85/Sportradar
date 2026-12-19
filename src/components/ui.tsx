import { gearKey } from '../lib/gear';
import { GLYPHS, SPORT_ICONS, sportIconKey } from '../lib/sportIcons';
import { InfoSheet } from './InfoSheet';
import { useState, type CSSProperties, type ReactElement, type ReactNode, type SyntheticEvent } from 'react';
import type { SportEvent } from '../../shared/types';
import { upsizeLogo } from '../../shared/catalog';
import { ICONS, type IconName } from '../lib/icons';
import { artSvg } from '../lib/art';
import { countryFromHu, countryName, flagUrl, placeInfo } from '../lib/flags';
import { rowInfo, titleParts } from '../lib/title';
import { shortLabel } from '../lib/live';
import { FILL, TV_LOGO, TV_SQUARE, streamsFor, tvSquare, tv2x1, liveState, darkLogo, orgLogo, orgLogos, orgRatio, cardLogo, place, until, untilShort, matchSides } from '../lib/ui';
import { fmtDayShort, fmtTime } from '../lib/format';
import { useApp } from '../lib/appContext';

export function Icon({ name, className = 'i' }: { name: IconName; className?: string }) {
  return (
    <svg className={className} viewBox="0 0 256 256" aria-hidden="true">
      <path d={ICONS[name]} />
    </svg>
  );
}

/** Sportág ikonja (19:59 Laachi: Tabler-stílus, 24-es rács, 2-es vonal; a hiányzók saját rajz). A sorozat pontosít (FIS-szakág, szánkó, curling…). */
/** A szimbólumfájl a precache-ben van (revízióval frissül), ezért nincs ?v= (a precache a lekérdezéses címet nem ismerné fel). */
const GLYPH_URL = '/glyphs.svg';

export function SportGlyph({ e, className = 'i si' }: { e: Pick<SportEvent, 'sport' | 'series'> & { name?: string }; className?: string }) {
  const key = sportIconKey(e.sport, e.series, e.name);
  if (GLYPHS.has(key))
    return (
      <svg className={`${className} gl`} viewBox="0 0 24 24" aria-hidden="true">
        <use href={`${GLYPH_URL}#${key}`} />
      </svg>
    );
  const paths = SPORT_ICONS[key] ?? [];
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {paths.map((d, i) => (
        <path key={i} d={d} />
      ))}
    </svg>
  );
}

/**
 * 12-14 Laachi: a kártya jobb alsó sarkában a sportág generált sportszer-rajza (fehér vonal, átlátszó PNG, public/gear).
 * A pályarajz (artSvg) tartalék marad, ha egy sportágnak nincs képe.
 */
/** A képek CacheFirst gyorsítótárban vannak (vite.config): képcserénél ezt növelni kell, különben a telefon a régit mutatja. */
export const GEAR_V = 6;

export function Art({ e }: { e: Pick<SportEvent, 'sport' | 'series' | 'name'> }) {
  return (
    <span className="art-w g" aria-hidden="true">
      <img className="gear" src={`/gear/${gearKey(e)}.png?v=${GEAR_V}`} alt="" width={288} height={224} decoding="async" />
    </span>
  );
}
/** Pályarajz (régi kártyadísz) — tartalék, a teszt őrzi. */
export const fieldArt = artSvg;

export function Flag({ country, small = false }: { country: string | null; small?: boolean }) {
  const src = flagUrl(country);
  if (!src) return null;
  return <img className={small ? 'flag sm' : 'flag'} src={src} alt="" width={18} height={18} loading="lazy" decoding="async" />;
}

/** TV-logó; ahol nincs logónk, a csatorna neve. `onDark`: sötét vagy színes háttérre. */
/** Rövid csatornanév a jel alá. */
export function tvShort(c: string): string {
  return c
    .replace(/^M2 \/ Petőfi TV$/, 'M2')
    .replace(/^Spíler(\d) TV$/, 'Spíler$1')
    .replace(/^Auto Motor Sport TV$/, 'AMS TV');
}

/**
 * Kártya alsó sávja (Naptár és Ma kiemelt kártya). 12-13 12:11 Laachi (felülírja a 12-12 21:43-at):
 * helyszín BALRA, közvetítés JOBBRA; helyszín nélkül a közvetítés is jobbra marad.
 */
function BroadcastBar({ chs, stream, place: pl, className }: { chs: string[]; stream: string | undefined; place?: string; className: string }) {
  if (!chs.length && !stream && !pl) return null;
  return (
    <span className={className}>
      {pl && (
        <span className="bb-place">
          <Icon name="pin" className="i pin" />
          <span className="ell">{pl}</span>
        </span>
      )}
      {chs.length ? (
        <span className="bb-tv">
          {chs.slice(0, 2).map((c) => (
            <TvChip key={c} channel={c} />
          ))}
        </span>
      ) : stream ? (
        <span className="b-blk-none bb-tv">
          <Icon name="play" className="i" />
          {stream}
        </span>
      ) : null}
    </span>
  );
}

/** TV-jel a kártya alsó sávjában: 12-13 12:17 Laachi: csak a (nagyobb) jel, név nélkül — a részletlapon ott a teljes név. Jel nélkül a rövid név. */
export function TvChip({ channel }: { channel: string }) {
  const sq = tvSquare(channel, true);
  const k = TV_LOGO[channel];
  return (
    <span className="tvchip" title={channel} aria-label={channel} role="img">
      {sq ? (
        <span className="tvq">
          <img src={sq} alt="" />
        </span>
      ) : k ? (
        <img className={`tvl${TV_SQUARE.has(k) ? ' sq' : ''}`} src={`/logos/tv/tv-${k}-dark.png`} alt="" height={16} />
      ) : (
        <span>{tvShort(channel)}</span>
      )}
    </span>
  );
}

export function TvLogo({ channel, onDark, full = false }: { channel: string; onDark: boolean; full?: boolean }) {
  // 21:16 Laachi: a részletlapon a teljes (széles) hivatalos logó, nagyobban.
  const sq = full && TV_LOGO[channel] && !TV_SQUARE.has(TV_LOGO[channel]) ? null : tvSquare(channel, onDark);
  const k = TV_LOGO[channel];
  if (!sq && !k) return <span className="tvt">{channel}</span>;
  // A jel alatt apró betűvel a csatorna neve, hogy egyértelmű legyen (Laachi, 2026-12-12).
  return (
    <span className="tvc" aria-label={channel}>
      {sq ? (
        <span className="tvq">
          <img src={sq} alt="" />
        </span>
      ) : (
        <img className={`tvl${TV_SQUARE.has(k!) ? ' sq' : ''}`} src={`/logos/tv/tv-${k}-${onDark ? 'dark' : 'light'}.png`} alt="" height={16} />
      )}
    </span>
  );
}

/**
 * 23:24 Laachi: bal oldalon a szervező logója, jobbra a sportág ikonja; ha nincs szervezői logó,
 * a sportág ikonja balra kerül, és jobbra nem ismétlődik.
 */
export function SportTail({ e }: { e: Pick<SportEvent, 'sport' | 'series'> & { name?: string } }) {
  return (
    <span className="sport-tail" aria-hidden="true">
      <SportGlyph e={e} />
    </span>
  );
}

/**
 * 13-12 09:40 Laachi: fejléc-sor mindenhol: BALRA a sportág ikonja a sportág nevével, JOBBRA a szervező logója,
 * KÖZÉPEN (ha van) az állapot: Élő / visszaszámláló. A konténer a `.hd` rácsot kapja.
 */
export function HeadRow({ e, onColor, card = false, mid, kickClass }: { e: SportEvent; onColor: boolean; card?: boolean; mid?: ReactNode; kickClass?: string }) {
  // 09:53 Laachi: az állapot MINDIG a jobb szélen; ha van szervező, a logója is jobbra kerül, az állapot elé.
  return (
    <>
      <span className="hd-l">
        <SportGlyph e={e} className="i si hd-ic" />
        <Kicker e={e} className={kickClass} />
      </span>
      <span className="hd-r">
        <OrgMark e={e} onColor={onColor} card={card} />
        {mid}
      </span>
    </>
  );
}

/** Szervezői logó (szövetség vagy liga), ha van hivatalos; különben a sportág ikonja. */
export function OrgMark({ e, onColor = false, card = false }: { e: Pick<SportEvent, 'sport' | 'series'> & { name?: string }; onColor?: boolean; card?: boolean }) {
  const ls = orgLogos(e.series, e.name ?? '');
  if (!ls.length) return null;
  // Színes kártyán (card) a fehér változat, ha van; sötét témában a sötét változat. ATP + WTA közös tornánál két logó.
  return (
    <>
      {ls.map((l) => {
        const src = card ? cardLogo(l) : onColor ? l.dark : l.light;
        const { width, height } = orgSize(orgRatio(src), 1);
        return (
          <span key={src} className="orgbox" aria-hidden="true">
            <img className={`org${onColor ? ' on-color' : ''}`} src={src} alt="" width={width} height={height} style={{ width, height }} />
          </span>
        );
      })}
    </>
  );
}

/**
 * 23:39 Laachi: a szervezői logók egységes méretűek legyenek; 23:42: a keskeny logók mellett ne maradjon üres hely.
 * Optikai méretezés: minden logó azonos területet kap (20×20 px-nek megfelelőt) a képaránya szerint, legfeljebb 40×22 px.
 * A doboz a logó szélességét veszi fel; a méret az előre tárolt képarányból jön, ezért betöltéskor semmi nem mozdul.
 */
export const ORG_AREA = 400;
export function orgSize(w: number, h: number): { width: number; height: number } {
  const r = w / h;
  let height = Math.sqrt(ORG_AREA / r);
  let width = height * r;
  if (width > 40) { width = 40; height = width / r; }
  if (height > 22) { height = 22; width = height * r; }
  return { width: Math.round(width), height: Math.round(height) };
}

export const sc = (e: Pick<SportEvent, 'sport'>) => ({ '--sc': FILL[e.sport] }) as CSSProperties;

function channels(bmap: Map<string, { channel: string }[]>, id: string): string[] {
  return [...new Set((bmap.get(id) ?? []).map((b) => b.channel))];
}

/** A csapatlogót a saját Workerünkön át kérjük (gyorsítótár, adatvédelem); a statikus előnézet közvetlenül. */
// Csak a statikus előnézet (512 fájlos keret): a csapatlogók egy közös fájlban, az indítás előtt betöltve.
const previewLogo = (u: string): string => (window as unknown as { __LOGOS?: Record<string, string> }).__LOGOS?.[u] ?? u;
// A saját, statikus logók (/logos/teams/…) közvetlenül; a külsők a Workeren át.
const logoSrc = (u0: string) => {
  const u = upsizeLogo(u0);
  return u.startsWith('/') ? u : import.meta.env.VITE_LOGO_DIRECT ? previewLogo(u) : `/api/logo?u=${encodeURIComponent(u)}`;
};

/** Csapat jele: a hivatalos logó fehér körön, válogatottnál a zászló. */
export function Crest({ p, size = 28, onDark = true }: { p: SportEvent['participants'][number]; size?: number; onDark?: boolean }) {
  const orig = p.logo ? logoSrc(p.logo) : flagUrl(p.country ?? null);
  if (!orig) return null;
  const src = p.logo && onDark ? logoSrc(darkLogo(p.logo)) : orig;
  return (
    <span className={p.logo ? 'crest' : 'crest fl'} style={{ width: size, height: size }} aria-hidden="true">
      <img
        src={src}
        alt=""
        loading="lazy"
        decoding="async"
        onLoad={p.logo ? opticalSize : undefined}
        onError={(ev) => {
          const img = ev.currentTarget;
          // Ha a tartalék kép sem tölt be, ne látszódjon a böngésző törött-kép jele; a doboz helye megmarad (nincs ugrás).
          if (img.src !== new URL(orig, location.href).href) img.src = orig;
          else img.style.visibility = 'hidden';
        }}
      />
    </span>
  );
}

/**
 * 21:53 Laachi: a csapatlogók ne lógjanak ki és ne érjenek össze, de a méretek egyensúlya maradjon.
 * Optikai méretezés: minden logó ugyanakkora felületet kap a fix dobozban (négyzetes 84 %,
 * a széles hosszabb, de soha nem lóg ki a dobozból). A doboz mérete nem változik, így nincs ugrás.
 */
function opticalSize(ev: SyntheticEvent<HTMLImageElement>) {
  const img = ev.currentTarget;
  const nw = img.naturalWidth || 1;
  const nh = img.naturalHeight || 1;
  // 12-14 Laachi: a logók egyforma méretűnek látsszanak. A kép átlátszó szélét levágjuk (a tartalom
  // befoglaló dobozát mérjük), így a sok üres hellyel rajzolt logó sem lesz kisebb a többinél.
  let [cx, cy, cw, ch] = [0, 0, nw, nh];
  try {
    const S = 64;
    const k0 = S / Math.max(nw, nh);
    const w0 = Math.max(1, Math.round(nw * k0));
    const h0 = Math.max(1, Math.round(nh * k0));
    const cv = document.createElement('canvas');
    cv.width = w0;
    cv.height = h0;
    const g = cv.getContext('2d', { willReadFrequently: true });
    if (g) {
      g.drawImage(img, 0, 0, w0, h0);
      const d = g.getImageData(0, 0, w0, h0).data;
      let x1 = w0, y1 = h0, x2 = -1, y2 = -1;
      for (let y = 0; y < h0; y++)
        for (let x = 0; x < w0; x++)
          if (d[(y * w0 + x) * 4 + 3]! > 24) {
            if (x < x1) x1 = x;
            if (x > x2) x2 = x;
            if (y < y1) y1 = y;
            if (y > y2) y2 = y;
          }
      if (x2 >= x1 && y2 >= y1) [cx, cy, cw, ch] = [x1 / k0, y1 / k0, (x2 - x1 + 1) / k0, (y2 - y1 + 1) / k0];
    }
  } catch {
    /* idegen forrású kép: marad a teljes kép */
  }
  const box = img.parentElement?.clientWidth || 28;
  const r = cw / ch;
  const base = 0.84 * box;
  // Egyforma felület (base²), a doboznál sosem nagyobb tartalom.
  let tw = base * Math.sqrt(r);
  let th = base / Math.sqrt(r);
  const fit = Math.min(1, box / tw, box / th);
  tw *= fit;
  th *= fit;
  const k = tw / cw;
  img.style.width = `${nw * k}px`;
  img.style.height = `${nh * k}px`;
  img.style.maxWidth = 'none';
  img.style.transform = `translate(${(nw / 2 - (cx + cw / 2)) * k}px, ${(nh / 2 - (cy + ch / 2)) * k}px)`;
}

const hasCrests = (e: SportEvent) => e.participants.length === 2 && e.participants.every((p) => p.logo || flagUrl(p.country ?? null));

/** Két csapat egymás alatt, jellel: a „Hazai – Vendég” sor helyett, ha mindkettőnek van jele. */
/** 21:24 Laachi: minden kártyán a sorozat és a sportág, egy sorban: „NBA · Kosárlabda”. */
export function Kicker({ e, className }: { e: SportEvent; className?: string }) {
  const t = titleParts(e);
  return (
    <span className={`kick${className ? ` ${className}` : ''}`}>
      {/* 00:02 Laachi: ahol ott a szervező logója, a neve csak felolvasónak marad (nem ismétlődik). */}
      {t.league && <b className={orgLogo(e.series, e.name) ? 'sr-only' : undefined}>{t.league}</b>}
      {t.league && t.sport && !orgLogo(e.series, e.name) && <span aria-hidden="true"> · </span>}
      {t.sport && <span className="kick-s">{t.sport}</span>}
    </span>
  );
}

/** „Élő”, élő forrásnál a perccel/szakasszal: „Élő · 23'”, „Élő · Félidő”. */
export function liveText(e: SportEvent): string {
  const l = e.live?.label;
  return l && l !== 'Élő' ? `Élő · ${l}` : 'Élő';
}

/** 12-18: a pontszám osztályai: vezető/lemaradó fél (döntetlennél egyik sem) és élő/lezajlott (a stílus ezekből dolgozik). */
export function ptCls(pts: [string, string], i: number, e: SportEvent): string {
  const a = parseFloat(pts[0]!);
  const b = parseFloat(pts[1]!);
  const me = i === 0 ? a : b;
  const other = i === 0 ? b : a;
  const side = Number.isNaN(a) || Number.isNaN(b) || a === b ? '' : me > other ? 'lead' : 'trail';
  return `${side} ${e.live?.state === 'in' ? 'on' : 'done'}`;
}

export function Teams({ e, className, size }: { e: SportEvent; className: string; size: number }) {
  const t = titleParts(e);
  // 22:30 Laachi: ha a címben két fél áll (UFC, válogatott, TV-meccs), ugyanaz az elrendezés, mint a csapatoknál;
  // válogatottnál zászlóval, egyébként kép nélkül, a nevek egymás alatt.
  const m = matchSides(e, t.sides);
  if (!m) {
    return (
      <span className={className}>
        {t.title}
        {t.sub && <small className="ttl-sub">{t.sub}</small>}
      </span>
    );
  }
  const { sides: ps, pics } = m;
  // 12-18: élő/lezajlott meccsnél a pontszám a név sorának végén (ESPN, src/lib/live.ts).
  const pts = e.live?.score ?? null;
  return (
    <span className={`${className} teams${pics ? '' : ' plain'}`} aria-label={`${t.title}${pts ? `, ${pts[0]}–${pts[1]}` : ''}${t.sub ? `, ${t.sub}` : ''}`}>
      {/* 12-18 18:44 Laachi: ugyanaz, mint a listában: a szám a név sorában, a név méretében, jobbra igazítva. */}
      <span className={pts ? `tm-pair ${e.live?.state === 'in' ? 'on' : 'done'}` : 'tm-flat'}>
        {ps.map((p, i) => [
          <span key={p.name} className="team" aria-hidden="true">
            {pics && <Crest p={p as SportEvent['participants'][number]} size={size} />}
            <span className="tn">{p.name}</span>
          </span>,
          pts && (
            <b key={`pt${i}`} className={`pt tnum ${ptCls(pts, i, e)}`} aria-hidden="true">
              {pts[i]}
            </b>
          ),
        ])}
      </span>
      {t.sub && (
        <small className="ttl-sub" aria-hidden="true">
          {t.sub}
        </small>
      )}
    </span>
  );
}

/** Nagy kártya a Ma oldalon: élő vagy ma kezdődő esemény. */
export function Hero({ e }: { e: SportEvent }) {
  const app = useApp();
  const st = liveState(e, app.now.getTime(), app.today);
  const d = shownAs(e, app);
  const chs = channels(app.bmap, e.id);
  return (
    <button type="button" className="a-hero" style={sc(e)} onClick={() => app.openEvent(e)}>
      <Art e={e} />
      {/* 09:40 Laachi: az Élő / visszaszámláló felül, középen; a nagy idő alatta egyedül. */}
      <span className="a-hero-top hd">
        <HeadRow
          e={e}
          onColor
          card
          kickClass="a-hero-s"
          mid={
            st === 'live' ? (
              // 12-18: a kártya fejlécében kevés a hely: élő forrásnál a pirula a percet/szakaszt mutatja („● 29'”), a pulzáló pont jelzi az élőt.
              <span className="a-live" aria-label={liveText(d)}>
                <i aria-hidden="true" />
                {d.live?.label ? shortLabel(d.live.label) : 'Élő'}
              </span>
            ) : st === 'upcoming' ? (
              <span className="a-in" aria-label={until(e.start, app.now.getTime())}>
                {untilShort(e.start, app.now.getTime())}
              </span>
            ) : null
          }
        />
      </span>
      <span className="a-hero-t tnum">{fmtTime(d.start)}</span>
      <Teams e={d} className="a-hero-n" size={32} />
      <BroadcastBar chs={chs} stream={streamsFor(e.series, [])[0]?.name} place={place(e)} className="b-blk-bar a-hero-bar" />
    </button>
  );
}

/**
 * 12-14 Laachi: a közvetítés kártyáján az aznapi párosítás (pl. PDC-vb esti blokk). 21:50: egy sor, a műsoridő szerint
 * frissül (az épp zajló, élő ponttal, különben a következő), hogy a kártya ne legyen nagyobb a többinél. Minden meccs a részletlapon.
 */
/** Az adás épp zajló meccse (live), különben a következő; null, ha az adás meccsei mind lezajlottak. */
export function currentPair(list: SportEvent[] | undefined, now: number, today: string): { m: SportEvent; live: boolean } | null {
  if (!list?.length) return null;
  const left = list.filter((m) => liveState(m, now, today) !== 'finished');
  // a zajlónál újabb kezdés már a következő meccs: az előző befejeződött (a forrás eredményt nem ad azonnal)
  const i = left.findIndex((m, k) => liveState(m, now, today) === 'live' && !(left[k + 1] && Date.parse(left[k + 1]!.start) <= now));
  if (i >= 0) return { m: left[i]!, live: true };
  const next = left.find((m) => liveState(m, now, today) === 'upcoming');
  return next ? { m: next, live: false } : null;
}

/**
 * 12-14 21:54 Laachi: a közvetítés kártyája úgy nézzen ki, mint egy meccskártya. Ha az adásnak van épp zajló (vagy következő)
 * meccse, a kártya azt mutatja (két fél zászlóval, a meccs ideje); a sorozat, a csatorna és a lap az adásé marad.
 */
export function shownAs(e: SportEvent, app: { matches: Map<string, SportEvent[]>; now: Date; today: string }): SportEvent {
  const c = currentPair(app.matches.get(e.id), app.now.getTime(), app.today);
  return c ? { ...e, name: c.m.name, participants: c.m.participants, start: c.m.start, live: c.m.live } : e;
}

/** Lista sor: idő, sportág, név, első csatorna. */
/** Egész napos vagy többnapos verseny chipje. */
/**
 * Időpont nélküli (napra pontos) verseny sorként: elöl a zászló, a lekerekítés koncentrikus vele,
 * a kártya vége a sportág színébe vált, benne a sportág rajza.
 */
export function Comp({ e, day }: { e: SportEvent; day?: string }) {
  const app = useApp();
  const t = titleParts(e);
  const one = e.startDate === e.endDate;
  const total = Math.round((Date.parse(e.endDate) - Date.parse(e.startDate)) / 864e5) + 1;
  const nth = day ? Math.round((Date.parse(day) - Date.parse(e.startDate)) / 864e5) + 1 : 0;
  const showNth = !one && nth > 0 && nth <= total;
  // 21:45 Laachi: szétszedve — dátum, hányadik nap / összes, helyszín; a kártya lehet kicsit magasabb.
  // 21:52 Laachi: ország a helyszínből is (pl. „Reggio Calabria, Italy” → Olaszország, zászlóval)
  const pi = placeInfo(e.venue, e.country);
  const where = [...pi.parts.slice(-2), countryName(pi.country)].filter(Boolean).join(', ');
  // 12-15 Laachi: az elmaradt verseny a kártyán is látszik, nem csak a részletlapon (mint a Naptár meccskártyáin).
  const st = e.status === 'cancelled' ? 'Elmarad' : e.status === 'postponed' ? 'Elhalasztva' : null;
  return (
    <button type="button" className={`a-comp${st ? ' off' : ''}`} style={sc(e)} onClick={() => app.openEvent(e)}>
      <span className="a-comp-top hd">
        <HeadRow e={e} onColor={app.dark} mid={st ? <span className="a-comp-st">{st}</span> : null} />
      </span>
      <span className="a-comp-tt">
        <b className={`a-comp-t${e.status === 'cancelled' ? ' strike' : ''}`}>{t.title}</b>
        {t.sub && <small className="a-comp-sub">{t.sub}</small>}
      </span>
      {/* 22:20 Laachi: a helyszín a cím alatt, a dátum elválasztója fölött. */}
      {where && (
        <span className="a-comp-ln a-comp-where">
          {pi.country ? <Flag country={pi.country} /> : <Icon name="pin" className="i" />}
          <span className="ell">{where}</span>
        </span>
      )}
      <span className="a-comp-info">
        <span className="a-comp-ln">
          <Icon name="cal" className="i" />
          <span className="ell tnum">{one ? fmtDayShort(e.startDate) : `${fmtDayShort(e.startDate)} – ${fmtDayShort(e.endDate)}`}</span>
          {showNth && (
            <span className="a-comp-nth tnum">
              {nth}. nap / {total}
            </span>
          )}
        </span>
        {/* 22:25 Laachi: nincs haladássáv, a „N. nap / összes” címke elég. */}
      </span>
    </button>
  );
}

/** 12-13 16:42 Laachi: a felhasználó értse, mik a zajló versenyek és miért külön vannak. 16:47: info gomb a cím mögött; 17:04: a szöveg alulról nyíló lapon; a sok meccses tornák is ide kerülnek. */
export function CompsTitle({ as: Tag = 'h2', className = 'a-h2' }: { as?: 'h2' | 'p'; className?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Tag className={`${className} a-ct`}>
        Zajló versenyek
        <button type="button" className="a-info" aria-haspopup="dialog" aria-label="Mik ezek?" onClick={() => setOpen(true)}>
          <Icon name="info" />
        </button>
      </Tag>
      <InfoSheet open={open} title="Zajló versenyek" onClose={() => setOpen(false)}>
        <p>Több napon át tartó versenyek, amelyeknek erre a napra nincs pontos kezdési idejük, ezért nem az időrendben, hanem itt látod őket.</p>
        <p>A sok meccsből álló tornák (például tenisz, darts, snooker) is itt szerepelnek, amíg tartanak. A negyeddöntőtől minden meccsük pontos időponttal a napi listába kerül, előtte csak a magyar versenyzők meccsei.</p>
        <p>Ha egy versenynek aznap van futama vagy tévéadása pontos időponttal, az is megjelenik a napi listában.</p>
      </InfoSheet>
    </>
  );
}

/** 21:35 Laachi: a zajló versenyek egy vízszintesen görgethető kártyasáv, nem egymás alatti lista. */
export function Comps({ list, day }: { list: SportEvent[]; day?: string }) {
  return (
    <div className="a-comps" role="list">
      {list.map((e) => (
        <div key={e.id} role="listitem" className="a-comp-li">
          <Comp e={e} day={day} />
        </div>
      ))}
    </div>
  );
}

/** Napi idősín: az üres órák összecsúsznak, a „most” vonal átvág a napon. */
export function Rail({ list, withNow }: { list: SportEvent[]; withNow: boolean }) {
  const app = useApp();
  const now = app.now.getTime();
  const [showPast, setShowPast] = useState(false);
  // 20:44 Laachi: a lezajlott események alapból becsukva, egy sorral nyithatók ki helyben.
  const past = list.filter((e) => liveState(e, now, app.today) === 'finished');
  if (!showPast && past.length) list = list.filter((e) => !past.includes(e));
  const out: ReactElement[] = [];
  if (past.length)
    out.push(
      <button key="past" type="button" className="b-past" aria-expanded={showPast} onClick={() => setShowPast(!showPast)}>
        <Icon name="caret" className={`i${showPast ? ' up' : ''}`} />
        {showPast ? 'Lezajlottak elrejtése' : `${past.length} lezajlott esemény`}
      </button>,
    );
  // 12-19 Laachi: „7 óra szünet” két, 15 perc különbséggel kezdődő tétel között. A közvetítés kártyája a meccs idejét mutatja
  // (shownAs), a szünet és a sorrend viszont az adás kezdetéből számolt. Mostantól minden a kiírt időből megy.
  const shown = new Map(list.map((e) => [e.id, Date.parse(shownAs(e, app).start)]));
  list = [...list].sort((a, b) => shown.get(a.id)! - shown.get(b.id)!);
  let last: number | null = null;
  let nowDone = !withNow;
  const nowLine = (
    <div key="now" className="b-now" role="presentation">
      <span className="tnum">Most · {fmtTime(app.now.toISOString())}</span>
    </div>
  );
  for (const e of list) {
    const t = shown.get(e.id)!;
    if (!nowDone && t > now) {
      out.push(nowLine);
      nowDone = true;
    }
    // a valódi eltelt idő számít (10:59 → 13:00 nem 3 óra)
    const gap = last === null ? 0 : Math.floor((t - last) / 36e5);
    if (gap >= 3)
      out.push(
        <div key={`gap-${e.id}`} className="b-gap">
          {gap} óra szünet
        </div>,
      );
    last = t;
    out.push(
      <div key={e.id} className="b-item">
        <span className="b-time tnum">
          {/* 12-14 Laachi: a közvetítés kártyája a meccset mutatja, így az idő is a meccsé (egy idő látszik). */}
          {fmtTime(shownAs(e, app).start)}
          {/* 13-12 09:26 Laachi: a Naptárban az Élő bal oldalt, az időpont alatt. */}
          {liveState(e, now, app.today) === 'live' && <span className="b-live">Élő</span>}
          {/* 12-18: a perc/szakasz a pirula alatt (a keskeny időoszlopban a pirula maga rövid marad). */}
          {liveState(e, now, app.today) === 'live' && e.live?.label && e.live.label !== 'Élő' && <small className="b-lv">{e.live.label}</small>}
        </span>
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
  const stream = streamsFor(e.series, [])[0]?.name;
  return (
    <button type="button" className={`b-blk ${st}`} style={sc(e)} onClick={() => app.openEvent(e)}>
      <Art e={e} />
      <span className="b-blk-h hd">
        <HeadRow
          e={e}
          onColor
          card
          mid={st === 'cancelled' ? <span className="b-tag">Elmarad</span> : st === 'postponed' ? <span className="b-tag">Elhalasztva</span> : null}
        />
      </span>
      <Teams e={shownAs(e, app)} className={`b-blk-n${st === 'cancelled' ? ' strike' : ''}`} size={28} />
<BroadcastBar chs={chs} stream={stream} place={p && !titleParts(e).title.includes(p) ? p : undefined} className="b-blk-bar" />
    </button>
  );
}

/**
 * 12-18 Laachi: listasor (Ma még, lezajlottak, következő napok). Elöl MINDIG a sportág színes ikonja (a zászló nem szoríthatja ki),
 * felül „Sportág · Verseny · Szakasz” (szervezői rövidítés nélkül, teniszben WTA/ATP marad), alatta a két fél egymás alatt
 * zászlóval/címerrel, így a nevek nem vágódnak le; egyéni versenynél a futam neve.
 */
// 12-19 20:26 Laachi látványterv-próba (sr.rowv=f): a régi leválasztott TV-cella a sor jobb szélén; élő/lezajlott
// állásnál a cellában az állás és a perc áll, a TV-jel ilyenkor az időpont alá kerül.
const ROWV_F = typeof localStorage !== 'undefined' && localStorage.getItem('sr.rowv') === 'f';

export function Row({ e: tv, group, stage = true }: { e: SportEvent; group?: boolean; stage?: boolean }) {
  const app = useApp();
  // 12-14 Laachi: a közvetítés sora is meccssorként, az adás épp zajló (vagy következő) meccsével (shownAs).
  const e = shownAs(tv, app);
  const st = liveState(tv, app.now.getTime(), app.today);
  const chs = channels(app.bmap, e.id);
  const t = titleParts(e);
  const ri = rowInfo(e);
  const m = matchSides(e, t.sides);
  const off = st === 'cancelled' ? 'Elmarad' : st === 'postponed' ? 'Elhalasztva' : '';
  const pts = e.live?.score ?? null;
  const lv = st === 'live' && e.live?.label && e.live.label !== 'Élő' ? e.live.label : '';
  // 12-19 20:09 Laachi: versenyenkénti nézetben, ha a felső sorban csak a perc lenne, az üres sornak tűnik:
  // ilyenkor a perc (vagy „Vége”) az időpont alá kerül, mint a FotMobban az állapot.
  const kTv = ROWV_F && !!chs[0];
  const minInTime = ROWV_F || (!!group && !off && !app.favs.has(e.id) && !(stage && ri.stage));
  const cellPts = false;
  const showK = (kTv && !group) || !group || (!!pts && !!m && !minInTime) || !!off || app.favs.has(e.id) || (stage && !!ri.stage);
  const cellTv = false;
  const minTxt = pts && m ? (lv ? shortLabel(lv) : st === 'finished' ? 'Vége' : '') : '';
  const label = [fmtTime(e.start), st === 'live' ? 'élő' : '', lv, ri.sport, ri.comp, ri.stage, t.title, pts ? `${pts[0]}–${pts[1]}` : '', st === 'finished' && e.live?.label ? e.live.label : '', off]
    .filter(Boolean)
    .join(', ');
  return (
    <button type="button" className={`a-row d-row${group ? ' g-r' : ''}${ROWV_F ? ' f-row' : ''}${cellPts || cellTv ? ' f-has' : ''} ${st}`} style={sc(e)} onClick={() => app.openEvent(tv)} aria-label={label}>
      <span className="a-row-t tnum" aria-hidden="true">
        {/* 12-19 21:30 Laachi: Versenyek nézetben a TV-jel az időpont fölött, hogy ne nyisson üres felső sort. */}
        {kTv && group && (
          <span className="f-tv2" title={chs[0]}>
            {tv2x1(chs[0]!, app.dark) ? <img src={tv2x1(chs[0]!, app.dark)!} alt="" /> : <span className="tvt">{chs[0]}</span>}
          </span>
        )}
        <span className="a-row-tt">
          {fmtTime(e.start)}
          {st === 'live' && <i className="a-dot" />}
        </span>
        {minInTime && minTxt && (
          <small className="d-min d-tmin" title={lv || undefined}>
            {minTxt}
          </small>
        )}
        {/* 12-18 18:30 Laachi: a Ma listában a TV-jel az időpont alá kerül. */}
        {chs[0] && !cellTv && !kTv && (
          <span className="a-row-tvs">
            <TvLogo channel={chs[0]} onDark={app.dark} />
          </span>
        )}
      </span>
      {/* 12-19: versenyenkénti nézetben a sportág ikonja és neve a csoport fejlécében van, a sorban nem ismételjük. */}
      {!group && !ROWV_F && (
        <span className="a-row-ic d-ic" aria-hidden="true">
          <SportGlyph e={e} />
        </span>
      )}
      {/* 12-18 18:44 Laachi: egy változat mindkét témában; a számok a nevek méretében, a nevek sorában, jobbra igazítva (rács), a perc a felirat sorában. */}
      <span className={`d-m${pts && m ? ` has-pts ${e.live?.state === 'in' ? 'on' : 'done'}` : ''}${ROWV_F && !group ? ' f-m' : ''}`} aria-hidden="true">
        {showK && (
          <span className="d-kr">
            <small className="d-k">
              {app.favs.has(e.id) && <Icon name="starF" className="i fav" />}
              {off && <b className="d-off">{off}{(!group || (stage && ri.stage)) && ' · '}</b>}
              {group ? (stage ? ri.stage : '') : (
                <>
                  <b className="d-sp">{ri.sport}</b>
                  {[ri.comp, ri.stage].filter(Boolean).map((x) => ` · ${x}`)}
                </>
              )}
            </small>
            {kTv && !group && (
              <span className="f-tv2" title={chs[0]}>
                {tv2x1(chs[0]!, app.dark) ? <img src={tv2x1(chs[0]!, app.dark)!} alt="" /> : <span className="tvt">{chs[0]}</span>}
              </span>
            )}
            {pts && m && !minInTime && !ROWV_F && (
              <small className="d-min" title={lv || undefined}>
                {lv ? shortLabel(lv) : st === 'finished' ? 'Vége' : ''}
              </small>
            )}
          </span>
        )}
        {ROWV_F && !group && (
          <span className="d-ic f-ic" style={{ gridRow: m ? '2 / span 2' : '2' }}>
            <SportGlyph e={e} />
          </span>
        )}
        {m ? (
          m.sides.map((p, i) => [
            <b key={p.name} className={`d-side${st === 'cancelled' ? ' strike' : ''}`} style={ROWV_F && !group ? { gridRow: i + 2 } : undefined}>
              {m.pics && <Crest p={p as SportEvent['participants'][number]} size={16} onDark={app.dark} />}
              <span className="ell">{p.name}</span>
            </b>,
            pts && (
              <b key={`pt${i}`} className={`d-pt tnum ${ptCls(pts, i, e)}`} style={ROWV_F && !group ? { gridRow: i + 2 } : undefined}>
                {pts[i]}
              </b>
            ),
          ])
        ) : (
          <b className={`d-title${st === 'cancelled' ? ' strike' : ''}`}>{t.title}</b>
        )}
      </span>
      {cellPts && (
        <span className={`f-cell f-pts ${e.live?.state === 'in' ? 'on' : 'done'}`} aria-hidden="true">
          {showK && <small className="d-k f-sp">&nbsp;</small>}
          {[0, 1].map((i) => (
            <b key={i} className={`f-pt tnum ${ptCls(pts!, i, e)}`}>
              {pts![i]}
            </b>
          ))}
        </span>
      )}
      {cellTv && (
        <span className="f-cell f-tv" aria-hidden="true">
          <TvLogo channel={chs[0]!} onDark={app.dark} />
        </span>
      )}
    </button>
  );
}
