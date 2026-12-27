import { useEffect, useState } from 'react';
import { budapestDate } from '../../shared/time';
import { fmtDayLong, fmtTime } from '../lib/format';

/** Dátum és óra a fejlécben; a percváltáskor lép. */
export function TvClock() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const t = window.setTimeout(() => setNow(new Date()), 60_050 - (now.getTime() % 60_000));
    return () => window.clearTimeout(t);
  }, [now]);
  return (
    <p className="tv-clock tnum">
      {fmtDayLong(budapestDate(now))} <b>{fmtTime(now.toISOString())}</b>
    </p>
  );
}
