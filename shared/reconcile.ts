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

/**
 * Ennyi egymás utáni hiányig számoljuk a kimaradást (csak nyilvántartás; fölötte nem írunk, hogy kíméljük a D1-keretet).
 * 12-19 Laachi: a hiány SOSEM jelent „Elmarad”-ot. A forrás gyakran csak ablakot ad (a mai meccs már nincs a listán),
 * részlegesen kér le, vagy új azonosítóra vált; ezek mind téves „Elmarad”-ot adtak (MLSZ, BBL, vízilabda-vk, IBU, WSL).
 * Elmaradtnak csak az számít, amit a forrás maga annak jelöl (ESPN, UEFA, FIS, IBU, livescore stb. állapota).
 */
export const MISS_LIMIT = 2;

/**
 * Forrás, amely új azonosítókra váltott: a régi, még nem lezárult sorok egy sikeres új futás után törlődnek, nem „elmaradt”-ként maradnak.
 * 12-13: az IBSF heti versenyei (ibsf:{eseményazonosító}) helyett futamonként (ibsf:race:{futamazonosító}).
 */
const RETIRED: { source: string; keep: RegExp }[] = [{ source: 'ibsf', keep: /^ibsf:race:/ }];

/**
 * Részleges forrás: egy futás nem kéri le az összes sorozatát, így a hiány nem jelent elmaradást.
 * 12-19: a krikett-lekérő egyszerre legfeljebb 3 sorozatot néz; a kimaradt BBL összes jövőbeli meccse „Elmarad” lett.
 * Az ESPN az elmaradt meccset külön állapottal jelzi (Abandoned/Cancelled), azt a lekérő átveszi.
 */
const PARTIAL = /^espn:cricket:/;

/** Ugyanannak a forrásnak egy megtartott eseménye az eltűnt sor azonosítójával kezdődik: a részletes sorok (pl. IBU-futamok) váltották ki a hétvégi sort. */
function supersededByChild(old: StoredEvent, keptIds: Set<string>): boolean {
  // A folytatás ':' vagy (számra végződő azonosítónál) nem számjegy, így „x:12” nem váltja ki „x:1”-et.
  const endsDigit = /\d$/.test(old.id);
  for (const id of keptIds) {
    if (id.length <= old.id.length || !id.startsWith(old.id)) continue;
    const next = id[old.id.length]!;
    if (next === ':' || (endsDigit && !/\d/.test(next))) return true;
  }
  return false;
}

/** Az esemény tartalma a nyilvántartási mezők (fetchedAt, runKey stb.) nélkül: ha ez nem változik, nem írunk. */
export function contentKey(e: SportEvent): string {
  return JSON.stringify([e.sport, e.series, e.name, e.start, e.end ?? null, e.allDay, e.startDate, e.endDate, e.venue ?? null, e.country ?? null,
    e.participants, e.status, e.featured, e.source, e.sourceUrl ?? null, e.dedupeKey]);
}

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
    // 12-13 Laachi (D1 napi írási keret 79%-on): a puszta újralekérés (fetchedAt) nem ok az újraírásra,
    // csak a tartalom vagy a futáskulcs változása. Így óránként nem írjuk újra a csoport minden eseményét.
    if (!changed && (old.runKey !== runKey || contentKey(old) !== contentKey(event))) changed = true;
    if (changed) upserts.push({ ...event, runKey, firstSeen: old.firstSeen, updatedAt: nowIso, missCount: 0 });
  }

  const tvKept = new Map<string, number[]>();
  for (const { event: e } of input.kept) if (e.source === 'porthu') tvKept.set(e.name, [...(tvKept.get(e.name) ?? []), Date.parse(e.start)]);
  for (const old of input.existing) {
    if (keptIds.has(old.id) || !input.okRunKeys.has(old.runKey)) continue;
    if (input.rawIds.has(old.id)) {
      // Jobb forrás váltotta ki (pl. pontos szakaszidők a napra pontos hétvége helyett).
      deletes.push(old.id);
      continue;
    }
    const isFuture = Date.parse(old.allDay ? `${old.endDate}T23:59:59Z` : (old.end ?? old.start)) > input.now.getTime();
    // 12-13 audit: a port.hu az elkezdett adás idejét utólag percekre pontosítja (08:56 → 08:55), ami új azonosítót ad.
    // A régi példány múltbeliként bent maradna, és a lezajlottak között kétszer látszana: ha ugyanaz a cím 30 percen
    // belül a mostani műsorban van, a régi sor törlődik.
    if (!isFuture && old.source === 'porthu' && tvTwinKept(old, tvKept)) {
      deletes.push(old.id);
      continue;
    }
    if (!isFuture) continue; // a múltbeli esemény maradhat, a forrás már nem listázza
    // Régi azonosítójú, még nem lezárult sor: az új (pontosabb) sorok váltják ki. A lezárultak múltként maradnak.
    // 12-13: ismeretlen párosítás helykitöltője („TBD – TBD” vagy a napi „… – a párosítás még nem ismert” sor) nem marad el,
    // csak kiváltja a valódi meccs: eltűnéskor töröljük, nem lesz „törölt” státuszú.
    if (/:(?:tbd|tbl):/.test(old.id) || (old.participants.length === 2 && old.participants.every((p) => /^TBD$/i.test(p.name.trim())))) {
      deletes.push(old.id);
      continue;
    }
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
    if (supersededByChild(old, keptIds)) {
      deletes.push(old.id);
      continue;
    }
    if (PARTIAL.test(old.id) || old.missCount >= MISS_LIMIT) continue;
    // Hiányzik: megtartjuk változatlan állapottal (nem lesz „Elmarad”), csak a kimaradást számoljuk.
    upserts.push({ ...old, missCount: old.missCount + 1 });
  }
  return { upserts, deletes, changes };
}

function tvTwinKept(old: StoredEvent, tvKept: Map<string, number[]>): boolean {
  const t = Date.parse(old.start);
  return (tvKept.get(old.name) ?? []).some((s) => s !== t && Math.abs(s - t) <= 30 * 60_000);
}

function isNaturalProgression(a: string, b: string): boolean {
  return (a === 'upcoming' && (b === 'live' || b === 'finished')) || (a === 'live' && b === 'finished');
}
