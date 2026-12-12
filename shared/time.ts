/** Időzóna-segédek. Minden tárolt időpont UTC; megjelenítés mindig Europe/Budapest. */

export const TZ = 'Europe/Budapest';

const dateFmt = new Intl.DateTimeFormat('en-CA', {
  timeZone: TZ,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

const partsFmt = new Intl.DateTimeFormat('en-GB', {
  timeZone: TZ,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23',
});

/** Budapesti naptári nap (YYYY-MM-DD) egy UTC időponthoz. */
export function budapestDate(iso: string | Date): string {
  const d = typeof iso === 'string' ? new Date(iso) : iso;
  return dateFmt.format(d);
}

/** A budapesti idő eltolása UTC-hez képest percben az adott pillanatban (CET: 60, CEST: 120). */
export function budapestOffsetMinutes(at: Date): number {
  const p: Record<string, string> = {};
  for (const part of partsFmt.formatToParts(at)) p[part.type] = part.value;
  const asUtc = Date.UTC(
    Number(p.year),
    Number(p.month) - 1,
    Number(p.day),
    Number(p.hour),
    Number(p.minute),
    Number(p.second),
  );
  return Math.round((asUtc - Math.floor(at.getTime() / 1000) * 1000) / 60000);
}

/** Egy budapesti helyi időpont (nap + óra:perc) UTC ISO-ja. A DST-váltást kezeli. */
export function budapestLocalToUtc(date: string, time = '00:00'): string {
  const [y, m, d] = date.split('-').map(Number) as [number, number, number];
  const [hh, mm] = time.split(':').map(Number) as [number, number];
  const guess = Date.UTC(y, m - 1, d, hh, mm);
  // Két kör elég: az első becslés eltolásával korrigálunk, majd újra ellenőrzünk.
  let ts = guess - budapestOffsetMinutes(new Date(guess)) * 60000;
  ts = guess - budapestOffsetMinutes(new Date(ts)) * 60000;
  return new Date(ts).toISOString();
}

/** YYYY-MM-DD napok közti különbség napokban. */
export function addDays(date: string, days: number): string {
  const [y, m, d] = date.split('-').map(Number) as [number, number, number];
  const t = new Date(Date.UTC(y, m - 1, d + days));
  return t.toISOString().slice(0, 10);
}

export function daysBetween(a: string, b: string): number {
  const ta = Date.parse(`${a}T00:00:00Z`);
  const tb = Date.parse(`${b}T00:00:00Z`);
  return Math.round((tb - ta) / 86400000);
}

const MONTHS_EN: Record<string, number> = {
  Jan: 1, Feb: 2, Mar: 3, Apr: 4, May: 5, Jun: 6, Jul: 7, Aug: 8, Sep: 9, Oct: 10, Nov: 11, Dec: 12,
};

/**
 * FIS-féle dátumtartomány feldolgozása: „01-06 Dec 2026”, „28 Nov-01 Dec 2026”,
 * „30 Dec 2026-01 Jan 2027”, „14 Dec 2026”.
 */
export function parseFisDateRange(text: string): { start: string; end: string } | null {
  const t = text.replace(/\s+/g, ' ').trim();
  const pad = (n: number) => String(n).padStart(2, '0');
  const mk = (d: number, mo: number, y: number) => `${y}-${pad(mo)}-${pad(d)}`;
  let m = /^(\d{1,2})-(\d{1,2}) ([A-Z][a-z]{2}) (\d{4})$/.exec(t);
  if (m) {
    const mo = MONTHS_EN[m[3]!];
    if (!mo) return null;
    return { start: mk(+m[1]!, mo, +m[4]!), end: mk(+m[2]!, mo, +m[4]!) };
  }
  m = /^(\d{1,2}) ([A-Z][a-z]{2})-(\d{1,2}) ([A-Z][a-z]{2}) (\d{4})$/.exec(t);
  if (m) {
    const mo1 = MONTHS_EN[m[2]!];
    const mo2 = MONTHS_EN[m[4]!];
    if (!mo1 || !mo2) return null;
    return { start: mk(+m[1]!, mo1, +m[5]!), end: mk(+m[3]!, mo2, +m[5]!) };
  }
  m = /^(\d{1,2}) ([A-Z][a-z]{2}) (\d{4})-(\d{1,2}) ([A-Z][a-z]{2}) (\d{4})$/.exec(t);
  if (m) {
    const mo1 = MONTHS_EN[m[2]!];
    const mo2 = MONTHS_EN[m[5]!];
    if (!mo1 || !mo2) return null;
    return { start: mk(+m[1]!, mo1, +m[3]!), end: mk(+m[4]!, mo2, +m[6]!) };
  }
  m = /^(\d{1,2}) ([A-Z][a-z]{2}) (\d{4})$/.exec(t);
  if (m) {
    const mo = MONTHS_EN[m[2]!];
    if (!mo) return null;
    const d = mk(+m[1]!, mo, +m[3]!);
    return { start: d, end: d };
  }
  return null;
}

/**
 * Londoni (brit) helyi időpont UTC ISO-ja. Az EU-s és a brit óraátállítás ugyanabban a pillanatban történik,
 * és London mindig egy órával jár Budapest mögött, ezért a budapesti átváltásra építünk.
 */
export function londonLocalToUtc(date: string, time = '00:00'): string {
  return new Date(Date.parse(budapestLocalToUtc(date, time)) + 3600_000).toISOString();
}
