import type { SportEvent } from '../../shared/types';
import { upsizeLogo } from '../../shared/catalog';
import type { FollowState } from '../../shared/follow';
import { favTeamMatcher } from '../../shared/teams';
import { budapestDate } from '../../shared/time';
import { flagUrl } from './flags';
import { pickToday } from './today';
import { rowInfo, titleParts } from './title';
import { darkLogo, expectedEnd, FILL, matchSides, place, sessionOn, shownAs, streamsFor, tv2x1, type LiveState } from './ui';
import type { View } from './view';

/** Egy mai sportesemény kártyája a tévé kezdőképernyőjéhez (Android ContentProvider, launcher). A képek teljes címmel. */
export interface TvCard {
  id: string;
  title: string;
  sides: { name: string; logo: string | null }[];
  sport: string;
  comp: string;
  stage: string;
  place: string;
  /** Kiírt kezdés és várható vég, UTC ISO. Az élő állapot ebből számolható a készüléken, hálózat nélkül is. */
  start: string;
  end: string;
  /** Elmaradt vagy elhalasztott esemény; ilyenkor soha nem élő. */
  off: Extract<LiveState, 'cancelled' | 'postponed'> | null;
  favorite: boolean;
  channels: { name: string; logo: string | null }[];
  stream: string | null;
  /** A sportág kártyaszíne (fehér szöveg olvasható rajta). */
  color: string;
}

export function tvCards(view: View, favs: Set<string>, now: Date, origin: string): TvCard[] {
  const today = budapestDate(now);
  const at = { matches: view.matches, now, today };
  const abs = (u: string | null) => (u ? new URL(u, origin).href : null);
  const logo = (u0: string) => {
    const u = upsizeLogo(darkLogo(u0));
    return u.startsWith('/') ? u : `/api/logo?u=${encodeURIComponent(u)}`;
  };
  const { rest } = pickToday(view.events, now.getTime(), today, view.covered, (e) => shownAs(e, at).start);
  return rest.map((tv: SportEvent) => {
    const e = shownAs(tv, at);
    const t = titleParts(e);
    const ri = rowInfo(e);
    const ses = sessionOn(tv, today);
    const channels = [...new Set((view.bmap.get(tv.id) ?? []).map((b) => b.channel))];
    // Az adás kártyája az épp zajló meccset mutatja, de az adás végéig él.
    const end = ses ? ses[1] : Math.max(expectedEnd(tv), expectedEnd(e));
    return {
      id: tv.id,
      title: t.title,
      sides: (matchSides(e, t.sides)?.sides ?? []).map((p) => ({ name: p.name, logo: abs(p.logo ? logo(p.logo) : flagUrl(p.country ?? null)) })),
      ...ri,
      place: place(tv),
      start: ses ? new Date(ses[0]).toISOString() : e.start,
      end: new Date(end).toISOString(),
      off: tv.status === 'cancelled' || tv.status === 'postponed' ? tv.status : null,
      favorite: favs.has(tv.id) || favs.has(e.id),
      channels: channels.map((name) => ({ name, logo: abs(tv2x1(name, true)) })),
      stream: streamsFor(tv.series, channels)[0]?.name ?? null,
      color: FILL[tv.sport],
    };
  });
}

/** A kedvenc csapatok közelgő (vagy 8 órán belül kezdődött, tehát akár még zajló) meccsei időrendben; ezek a csillagos eseményekkel egyenértékűek. */
export function teamFavIds(events: SportEvent[], follow: Pick<FollowState, 'teams'>, now: Date): string[] {
  if (!follow.teams?.length) return [];
  const mine = favTeamMatcher(follow.teams);
  const from = new Date(now.getTime() - 8 * 3600_000).toISOString();
  return events.filter((e) => e.start >= from && mine(e)).sort((a, b) => a.start.localeCompare(b.start)).map((e) => e.id);
}
