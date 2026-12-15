import type { SportEvent } from '../types';
import { type Adapter, type FetchContext, SourceFormatError, dayEvent } from './common';
import { unzip } from '../unzip';

/**
 * FIS hivatalos nyilvános API (api.fis-ski.com, kulcs nélkül, 10 kérés/perc).
 * A /data-feeds/calendar egy ZIP-ben adja az aktuális szezon összes futamát szakáganként (TAB-os CSV).
 * Futamidőt nem ad (minden futam 00:00), ezért a futamok napra pontosak; a kezdési időt a TV-műsor adja
 * (lásd fiscover.ts). Feltétel: nem kereskedelmi, saját használat (Laachi 2026-12-13 jóváhagyta).
 * A www.fis-ski.com HTML/iCal a Cloudflare-ről 403, ez a host 200 (2026-12-13 élő próba).
 */
export const FIS_CALENDAR_URL = 'https://api.fis-ski.com/data-feeds/calendar';

export type FisSector = 'AL' | 'CC' | 'JP' | 'NK' | 'FS' | 'SB';

const SECTOR: Record<FisSector, { series: string; file: string }> = {
  AL: { series: 'fis-al', file: 'A_raceal.csv' },
  CC: { series: 'fis-cc', file: 'A_racecc.csv' },
  JP: { series: 'fis-jp', file: 'A_racejp.csv' },
  NK: { series: 'fis-nk', file: 'A_racenk.csv' },
  FS: { series: 'fis-fs', file: 'A_racefs.csv' },
  SB: { series: 'fis-sb', file: 'A_racesb.csv' },
};

/** Csak a Világkupa és a világbajnokság futamai (edzés, selejtező-sorozat, alsóbb kupák nem). */
const CATEGORIES = new Set(['WC', 'WSC']);

/** Versenyszám-nevek magyarul; ami nincs a listában, angolul marad (nem találunk ki fordítást). */
const DISCIPLINE_HU: [RegExp, string][] = [
  [/^Downhill$/i, 'lesiklás'],
  [/^Super G$/i, 'szuper-G'],
  [/^Giant Slalom$/i, 'óriás-műlesiklás'],
  [/^Slalom$/i, 'műlesiklás'],
  [/^(Alpine|Team) Combined$/i, 'kombináció'],
  [/^Parallel Giant Slalom/i, 'párhuzamos óriás-műlesiklás'],
  [/^Parallel Slalom/i, 'párhuzamos műlesiklás'],
  [/^Parallel/i, 'párhuzamos verseny'],
  [/^Big Air/i, 'big air'],
  [/^Slopestyle/i, 'slopestyle'],
  [/^Halfpipe/i, 'félcső'],
  [/^Dual Moguls/i, 'páros mogul'],
  [/^Moguls/i, 'mogul'],
  [/^Aerials/i, 'akrobatika'],
  [/^Ski Cross/i, 'síkrossz'],
  [/^Snowboard Cross/i, 'snowboard cross'],
  [/Sprint Qualification/i, 'sprint selejtező'],
  [/Team Sprint/i, 'csapatsprint'],
  [/Sprint/i, 'sprint'],
  [/Mass Start/i, 'tömegrajtos verseny'],
  [/Interval Start/i, 'egyéni indítású verseny'],
  [/Pursuit/i, 'üldözéses verseny'],
  [/Skiathlon/i, 'skiatlon'],
  [/Relay/i, 'váltó'],
  [/Large Hill/i, 'nagysánc'],
  [/Normal Hill/i, 'normálsánc'],
  [/Flying Hill/i, 'sírepülés'],
  [/Gundersen/i, 'Gundersen'],
  [/Compact/i, 'compact verseny'],
  [/^Individual$/i, 'egyéni verseny'],
  [/^Team$/i, 'csapatverseny'],
];

export function disciplineHu(ev: string): string {
  let clean = ev.replace(/\s+/g, ' ').trim().replace(/^Freeski /i, '');
  // „Aerials Team”, „Ski Cross Team”, „Parallel Team”: a versenyszám csapatváltozata.
  const team = /\sTeam$/i.test(clean);
  if (team) clean = clean.replace(/\sTeam$/i, '');
  for (const [re, hu] of DISCIPLINE_HU) if (re.test(clean)) return team ? `${hu}, csapat` : hu;
  return team ? `${clean} Team` : clean;
}

const GENDER_HU: Record<string, string> = { M: 'férfi', W: 'női', X: 'vegyes', A: 'vegyes' };

export interface FisRace {
  raceId: string;
  eventId: string;
  season: string;
  discipline: string;
  category: string;
  gender: string;
  date: string;
  description: string;
  place: string;
  country: string | null;
  comment: string;
}

/** A FIS CSV-mezői szóközzel kitöltöttek, és helyenként NUL bájt is van bennük. */
function clean(v: string | undefined): string {
  return (v ?? '').replace(/\0/g, '').trim();
}

/** Egy szakág futamfájlja (TAB-bal tagolt, fejléces CSV). */
export function parseFisRaces(text: string): FisRace[] {
  const lines = text.split('\n').map((l) => l.replace(/\r$/, '')).filter((l) => l.trim() !== '');
  if (lines.length === 0) return [];
  const head = lines[0]!.split('\t').map(clean);
  const col = (name: string) => {
    const i = head.indexOf(name);
    if (i < 0) throw new SourceFormatError('fis', `hiányzó oszlop: ${name}`);
    return i;
  };
  const c = {
    raceId: col('Raceid'), eventId: col('Eventid'), season: col('Seasoncode'), discipline: col('Disciplinecode'), category: col('Catcode'),
    gender: col('Gender'), date: col('Racedate'), description: col('DESCRIPTION'), place: col('Place'), country: col('Nationcode'), comment: col('Webcomment'),
  };
  const out: FisRace[] = [];
  for (const line of lines.slice(1)) {
    const f = line.split('\t');
    const date = /^\d{4}-\d{2}-\d{2}/.exec(clean(f[c.date]))?.[0];
    const raceId = clean(f[c.raceId]);
    if (!date || !/^\d+$/.test(raceId)) continue;
    out.push({
      raceId,
      eventId: clean(f[c.eventId]),
      season: clean(f[c.season]),
      discipline: clean(f[c.discipline]),
      category: clean(f[c.category]),
      gender: clean(f[c.gender]),
      date,
      description: clean(f[c.description]),
      place: clean(f[c.place]),
      country: /^[A-Z]{3}$/.test(clean(f[c.country])) ? clean(f[c.country]) : null,
      comment: clean(f[c.comment]),
    });
  }
  return out;
}

export function fisRaceEvents(sector: FisSector, races: FisRace[], now: Date): SportEvent[] {
  const def = SECTOR[sector];
  const fetchedAt = now.toISOString();
  return races
    .filter((r) => CATEGORIES.has(r.category) && r.place)
    .map((r) => {
      const what = [GENDER_HU[r.gender], disciplineHu(r.description)].filter(Boolean).join(' ');
      const where = r.category === 'WSC' ? `${r.place}, vb` : r.place;
      return dayEvent(
        {
          id: `fis:race:${r.raceId}`,
          sport: 'winter',
          series: def.series,
          name: `${where}: ${what}`,
          startDate: r.date,
          endDate: r.date,
          venue: r.place,
          country: r.country,
          // „Cancelled” vagy „Cancelled: rescheduled to …”; az áttett futam külön sorként jön („Replaces: …”).
          status: /^cancel/i.test(r.comment) ? 'cancelled' : null,
          source: 'fis',
          sourceUrl: `https://www.fis-ski.com/DB/general/results.html?sectorcode=${sector}&raceid=${r.raceId}`,
          fetchedAt,
        },
        now,
      );
    });
}

/** Egy lekérés: a teljes szezon mind a hat szakágban. A ZIP-et a FIS naponta egyszer frissíti. */
export const fisCalendar: Adapter = {
  source: 'fis',
  label: 'FIS Világkupa és vb (sí, sífutás, síugrás, északi összetett, freestyle, snowboard)',
  async run(ctx: FetchContext): Promise<SportEvent[]> {
    if (!ctx.fetchBytes) throw new SourceFormatError('fis', 'a lekérő nem tud bináris választ adni');
    const files = await unzip(await ctx.fetchBytes(FIS_CALENDAR_URL));
    const dec = new TextDecoder();
    const out: SportEvent[] = [];
    for (const sector of Object.keys(SECTOR) as FisSector[]) {
      const data = files.get(SECTOR[sector].file);
      if (!data) throw new SourceFormatError('fis', `hiányzó fájl: ${SECTOR[sector].file}`);
      out.push(...fisRaceEvents(sector, parseFisRaces(dec.decode(data)), ctx.now));
    }
    if (out.length === 0) throw new SourceFormatError('fis', 'nem találtam Világkupa-futamot');
    return out;
  },
};
