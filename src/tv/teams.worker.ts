/** A teljes csapatkatalógus a keresőhöz, a felülettől külön szálon: a másfél éves eseménylista beolvasása így nem akasztja meg a tévét. */
import { teamCatalog } from '../../shared/teams';
import type { ApiEventsResponse } from '../../shared/types';

void (async () => {
  const r = await fetch('/api/events');
  if (!r.ok) throw new Error(String(r.status));
  const d = (await r.json()) as ApiEventsResponse;
  postMessage(teamCatalog(d.events, d.teams ?? []));
})();
