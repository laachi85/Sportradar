import type { Broadcast, SportEvent } from './types';
import { SERIES, SERIES_STREAM, SPORTS, isSubEvent } from './catalog';
import { addDays } from './time';

/**
 * iCalendar (RFC 5545) feed: Google, Apple és Outlook naptárba feliratkozható.
 * Időpontok UTC-ben (Z), egész napos esemény VALUE=DATE alakban, a vége kizárólagos (+1 nap).
 */
export interface FeedFilter {
  sports?: string[];
  series?: string[];
  /** 12-19 Laachi: a naptár pontosan azt mutassa, amit az app (makeVisible a tárolt követésből); ha van, a fenti kettő nem számít. */
  visible?: (e: SportEvent) => boolean;
}

const esc = (s: string) => s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
const utc = (iso: string) => new Date(iso).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
const day = (d: string) => d.replace(/-/g, '');

/** 75 bájtnál hosszabb sor tördelése (RFC 5545 3.1), UTF-8 karaktert nem vágunk ketté. */
export function fold(line: string): string {
  const enc = new TextEncoder();
  if (enc.encode(line).length <= 75) return line;
  const out: string[] = [];
  let cur = '';
  let len = 0;
  for (const ch of line) {
    const n = enc.encode(ch).length;
    if (len + n > (out.length ? 74 : 75)) {
      out.push(cur);
      cur = '';
      len = 0;
    }
    cur += ch;
    len += n;
  }
  out.push(cur);
  return out.join('\r\n ');
}

/** Ha nincs végidő, a naptárban ennyi ideig foglal helyet (csak megjelenítés, nem adat). */
const DEFAULT_MIN: Record<string, number> = { soccer: 115, basketball: 150, hockey: 160, americanfootball: 200, baseball: 190, handball: 100, biathlon: 75 };

export function filterEvents(events: SportEvent[], f: FeedFilter): SportEvent[] {
  // A torna meccsei közül csak a kiemelt (magyar játékos, döntő) kerül a naptárba.
  if (f.visible) return events.filter((e) => (!isSubEvent(e.id) || e.featured) && f.visible!(e));
  return events.filter((e) => (!isSubEvent(e.id) || e.featured) && (!f.sports?.length || f.sports.includes(e.sport)) && (!f.series?.length || f.series.includes(e.series)));
}

export function buildIcs(events: SportEvent[], broadcasts: Broadcast[], f: FeedFilter, now: Date, host = 'sportradar'): string {
  const bc = new Map<string, Broadcast[]>();
  for (const b of broadcasts) (bc.get(b.eventId) ?? bc.set(b.eventId, []).get(b.eventId)!).push(b);
  const sel = filterEvents(events, f);
  const names = !f.visible && f.sports?.length ? SPORTS.filter((s) => f.sports!.includes(s.id)).map((s) => s.name) : [];
  const L: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//SportiCal//HU',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `X-WR-CALNAME:${esc(names.length && names.length <= 3 ? `SportiCal: ${names.join(', ')}` : 'SportiCal')}`,
    'X-WR-TIMEZONE:Europe/Budapest',
    'REFRESH-INTERVAL;VALUE=DURATION:PT6H',
    'X-PUBLISHED-TTL:PT6H',
  ];
  for (const e of sel) {
    const series = SERIES.find((s) => s.id === e.series);
    const tv = (bc.get(e.id) ?? []).map((b) => `${b.channel} ${new Date(b.start).toLocaleTimeString('hu-HU', { timeZone: 'Europe/Budapest', hour: '2-digit', minute: '2-digit' })}`);
    const st = SERIES_STREAM[e.series];
    const stream = st ? `Stream: ${st.name} (${st.note})` : '';
    const desc = [series?.name, tv.length ? `Közvetítés: ${[...new Set(tv)].join(', ')}` : stream ? '' : 'Közvetítés még nem ismert', stream, e.sourceUrl ?? ''].filter(Boolean).join('\n');
    L.push('BEGIN:VEVENT', `UID:${esc(e.id)}@${host}`, `DTSTAMP:${utc(now.toISOString())}`);
    if (e.allDay) {
      L.push(`DTSTART;VALUE=DATE:${day(e.startDate)}`, `DTEND;VALUE=DATE:${day(addDays(e.endDate, 1))}`);
    } else {
      const end = e.end ?? new Date(Date.parse(e.start) + (DEFAULT_MIN[e.sport] ?? 120) * 60_000).toISOString();
      L.push(`DTSTART:${utc(e.start)}`, `DTEND:${utc(end)}`);
    }
    L.push(`SUMMARY:${esc(e.status === 'cancelled' ? `Elmarad: ${e.name}` : e.status === 'postponed' ? `Elhalasztva: ${e.name}` : e.name)}`);
    if (e.venue) L.push(`LOCATION:${esc(e.venue)}`);
    L.push(`DESCRIPTION:${esc(desc)}`);
    if (e.sourceUrl) L.push(`URL:${e.sourceUrl}`);
    if (e.status === 'cancelled') L.push('STATUS:CANCELLED');
    L.push('END:VEVENT');
  }
  L.push('END:VCALENDAR');
  return L.map(fold).join('\r\n') + '\r\n';
}
