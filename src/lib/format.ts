import type { SportEvent } from '../../shared/types';
import { TZ, addDays, budapestDate } from '../../shared/time';

const timeFmt = new Intl.DateTimeFormat('hu-HU', { timeZone: TZ, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
const dayLongFmt = new Intl.DateTimeFormat('hu-HU', { timeZone: 'UTC', month: 'long', day: 'numeric', weekday: 'long' });
const dayShortFmt = new Intl.DateTimeFormat('hu-HU', { timeZone: 'UTC', month: 'short', day: 'numeric' });
const weekdayShortFmt = new Intl.DateTimeFormat('hu-HU', { timeZone: 'UTC', weekday: 'short' });
const monthFmt = new Intl.DateTimeFormat('hu-HU', { timeZone: 'UTC', year: 'numeric', month: 'long' });
const dateTimeFmt = new Intl.DateTimeFormat('hu-HU', {
  timeZone: TZ,
  month: 'short',
  day: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

const asUtcDate = (d: string) => new Date(`${d}T12:00:00Z`);

export function fmtTime(iso: string): string {
  return timeFmt.format(new Date(iso));
}

export function fmtDateTime(iso: string): string {
  return dateTimeFmt.format(new Date(iso));
}

/** „december 14., hétfő” – a „ma” és „holnap” szót kiírjuk helyette. */
export function fmtDayHeading(date: string, today: string): string {
  if (date === today) return 'Ma';
  if (date === addDays(today, 1)) return 'Holnap';
  if (date === addDays(today, -1)) return 'Tegnap';
  const s = dayLongFmt.format(asUtcDate(date));
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export function fmtDayShort(date: string): string {
  return dayShortFmt.format(asUtcDate(date));
}

export function fmtWeekdayShort(date: string): string {
  return weekdayShortFmt.format(asUtcDate(date)).replace('.', '');
}

export function fmtMonth(date: string): string {
  const s = monthFmt.format(asUtcDate(date));
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export function fmtDayNumber(date: string): string {
  return String(Number(date.slice(8, 10)));
}

/** Kártyán látható időpont: egyidős eseménynél óra:perc, többnaposnál dátumtartomány. */
export function fmtWhen(ev: SportEvent): string {
  if (!ev.allDay) return fmtTime(ev.start);
  if (ev.startDate === ev.endDate) return 'Egész nap';
  return `${fmtDayShort(ev.startDate)} – ${fmtDayShort(ev.endDate)}`;
}

/** „2 óra múlva”, „holnap 14:00” stb. – csak a következő 48 órára, utána dátum. */
export function fmtRelative(iso: string, now: Date): string {
  const diff = Date.parse(iso) - now.getTime();
  const min = Math.round(diff / 60000);
  if (min <= 0) return 'most';
  if (min < 60) return `${min} perc múlva`;
  const h = Math.floor(min / 60);
  if (h < 12) return `${h} óra múlva`;
  const today = budapestDate(now);
  const d = budapestDate(iso);
  if (d === today) return `ma ${fmtTime(iso)}`;
  if (d === addDays(today, 1)) return `holnap ${fmtTime(iso)}`;
  return fmtDateTime(iso);
}

export function fmtAgo(iso: string, now: Date): string {
  const min = Math.round((now.getTime() - Date.parse(iso)) / 60000);
  if (min < 1) return 'most';
  if (min < 60) return `${min} perce`;
  const h = Math.round(min / 60);
  if (h < 48) return `${h} órája`;
  return fmtDateTime(iso);
}

/** „december 13., vasárnap” – mindig a teljes dátum, „ma/holnap” nélkül. */
export function fmtDayLong(date: string): string {
  return dayLongFmt.format(asUtcDate(date));
}
