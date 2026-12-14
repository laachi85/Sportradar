import type { Broadcast, SportEvent } from '../shared/types';
import { isUnreliableTeamLogo } from '../shared/catalog';
import type { StoredEvent } from '../shared/reconcile';
/** D1-sorok és átalakításuk (index.ts és push.ts közösen). */

export interface EventRow {
  id: string;
  sport: string;
  series: string;
  name: string;
  start: string;
  end: string | null;
  all_day: number;
  start_date: string;
  end_date: string;
  venue: string | null;
  country: string | null;
  participants: string;
  status: string;
  featured: number;
  source: string;
  source_url: string | null;
  run_key: string;
  dedupe_key: string;
  fetched_at: string;
  first_seen: string;
  updated_at: string;
  miss_count: number;
}

export function rowToEvent(r: EventRow): StoredEvent {
  return {
    id: r.id,
    sport: r.sport as SportEvent['sport'],
    series: r.series,
    name: r.name,
    start: r.start,
    end: r.end,
    allDay: r.all_day === 1,
    startDate: r.start_date,
    endDate: r.end_date,
    venue: r.venue,
    country: r.country,
    participants: JSON.parse(r.participants) as SportEvent['participants'],
    status: r.status as SportEvent['status'],
    featured: r.featured === 1,
    source: r.source as SportEvent['source'],
    sourceUrl: r.source_url,
    fetchedAt: r.fetched_at,
    dedupeKey: r.dedupe_key,
    runKey: r.run_key,
    firstSeen: r.first_seen,
    updatedAt: r.updated_at,
    missCount: r.miss_count,
  };
}

export function publicEvent(e: StoredEvent): SportEvent {
  const { runKey: _r, firstSeen: _f, updatedAt: _u, missCount: _m, ...rest } = e;
  // 12-14: a korábban tárolt API-Sports-röpilogók (fehér háttér, helyőrző) ne jussanak ki; a kliens a katalógusból pótol.
  if (!rest.participants.some((p) => p.logo && isUnreliableTeamLogo(p.logo))) return rest;
  return { ...rest, participants: rest.participants.map(({ logo, ...p }) => (logo && !isUnreliableTeamLogo(logo) ? { ...p, logo } : p)) };
}


export interface BroadcastRow {
  event_id: string;
  channel: string;
  kind: string;
  start: string;
  end: string | null;
  live: number;
  link: string | null;
  program_title: string;
  source: string;
  checked_at: string;
}

export function rowToBroadcast(b: BroadcastRow): Broadcast {
  return { eventId: b.event_id, channel: b.channel, kind: b.kind as Broadcast['kind'], start: b.start, end: b.end, live: b.live === 1, link: b.link, programTitle: b.program_title, source: 'porthu', checkedAt: b.checked_at };
}
