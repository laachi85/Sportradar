import type { SportEvent } from './types';

/** Az adatbázisban tárolt esemény: a közös mezők + nyilvántartási adatok. */
export interface StoredEvent extends SportEvent {
  runKey: string;
  firstSeen: string;
  updatedAt: string;
  missCount: number;
}

export interface Change {
  eventId: string;
  field: 'created' | 'start' | 'end' | 'status' | 'name' | 'venue' | 'removed';
  oldValue: string | null;
  newValue: string | null;
}

export interface ReconcileInput {
  now: Date;
  /** A már tárolt események (legalább azoké a forrásoké, amelyek most sikeresen futottak). */
  existing: StoredEvent[];
  /** Sikeres futások kulcsai. Hibás forrás eseményeihez nem nyúlunk: az utolsó jó adat marad. */
  okRunKeys: Set<string>;
  /** Duplikátumszűrés utáni, megtartott események, futáskulccsal. */
  kept: { event: SportEvent; runKey: string }[];
  /** Duplikátumszűrés előtti azonosítók: ami itt szerepel, de nem maradt meg, azt egy jobb forrás váltotta ki. */
  rawIds: Set<string>;
}

export interface ReconcileOutput {
  upserts: StoredEvent[];
  deletes: string[];
  changes: Change[];
}

/** Ennyi egymás utáni sikeres futásnak kell hiányolnia egy jövőbeli eseményt, hogy töröltnek jelöljük. */
export const MISS_LIMIT = 2;

/**
 * Forrás, amely új azonosítókra váltott: a régi, még nem lezárult sorok egy sikeres új futás után törlődnek, nem „elmaradt”-ként maradnak.
 * 12-13: az IBSF heti versenyei (ibsf:{eseményazonosító}) helyett futamonként (ibsf:race:{futamazonosító}).
 */
const RETIRED: { source: string; keep: RegExp }[] = [{ source: 'ibsf', keep: /^ibsf:race:/ }];

const TRACKED: (keyof SportEvent & Change['field'])[] = ['start', 'end', 'status', 'name', 'venue'];

export function reconcile(input: ReconcileInput): ReconcileOutput {
  const nowIso = input.now.toISOString();
  const existing = new Map(input.existing.map((e) => [e.id, e]));
  const upserts: StoredEvent[] = [];
  const deletes: string[] = [];
  const changes: Change[] = [];
  const keptIds = new Set<string>();

  for (const { event, runKey } of input.kept) {
    keptIds.add(event.id);
    const old = existing.get(event.id);
    if (!old) {
      upserts.push({ ...event, runKey, firstSeen: nowIso, updatedAt: nowIso, missCount: 0 });
      changes.push({ eventId: event.id, field: 'created', oldValue: null, newValue: event.start });
      continue;
    }
    let changed = old.missCount !== 0;
    for (const f of TRACKED) {
      const a = old[f] ?? null;
      const b = event[f] ?? null;
      if (a !== b) {
        changed = true;
        // Az időből számolt státusz (közelgő → élő → befejezett) természetes, nem jelezzük változásként.
        const natural = f === 'status' && isNaturalProgression(String(a), String(b));
        if (!natural) changes.push({ eventId: event.id, field: f, oldValue: a === null ? null : String(a), newValue: b === null ? null : String(b) });
      }
    }
    if (old.fetchedAt !== event.fetchedAt) changed = true;
    if (changed) upserts.push({ ...event, runKey, firstSeen: old.firstSeen, updatedAt: nowIso, missCount: 0 });
  }

  for (const old of input.existing) {
    if (keptIds.has(old.id) || !input.okRunKeys.has(old.runKey)) continue;
    if (input.rawIds.has(old.id)) {
      // Jobb forrás váltotta ki (pl. pontos szakaszidők a napra pontos hétvége helyett).
      deletes.push(old.id);
      continue;
    }
    const isFuture = Date.parse(old.allDay ? `${old.endDate}T23:59:59Z` : (old.end ?? old.start)) > input.now.getTime();
    if (!isFuture) continue; // a múltbeli esemény maradhat, a forrás már nem listázza
    // Régi azonosítójú, még nem lezárult sor: az új (pontosabb) sorok váltják ki. A lezárultak múltként maradnak.
    if (RETIRED.some((r) => old.source === r.source && !r.keep.test(old.id))) {
      deletes.push(old.id);
      continue;
    }
    if (old.source === 'porthu') {
      // TV-műsorból készült jövőbeli esemény eltűnt a műsorból: töröljük, nem találgatunk.
      deletes.push(old.id);
      changes.push({ eventId: old.id, field: 'removed', oldValue: old.start, newValue: null });
      continue;
    }
    const missCount = old.missCount + 1;
    if (missCount >= MISS_LIMIT && old.status !== 'cancelled') {
      upserts.push({ ...old, missCount, status: 'cancelled', updatedAt: nowIso });
      changes.push({ eventId: old.id, field: 'status', oldValue: old.status, newValue: 'cancelled' });
    } else if (old.status !== 'cancelled') {
      upserts.push({ ...old, missCount });
    }
  }
  return { upserts, deletes, changes };
}

function isNaturalProgression(a: string, b: string): boolean {
  return (a === 'upcoming' && (b === 'live' || b === 'finished')) || (a === 'live' && b === 'finished');
}
