import type { SportEvent } from '../types';
import { type Adapter, type FetchContext, SourceFormatError, dayEvent } from './common';

/**
 * FEI hivatalos táblázata: inside.fei.org/bidding-platform/events („FEI Games, Championships, Finals and Series”).
 * Szerveroldali HTML, évenként egy <table data-year-name="YYYY">, eseményenként <tbody class="event" data-type>,
 * mezők: name, nf (IOC-kód), location, approved_date („24 - 28 March”, „27 July - 2 August”, „4 September”).
 * Csak felnőtt vb, Eb és világkupa-döntő; korosztályos, póni, tenyész-, veterán, kontinens (nem európai), para kimarad.
 * „Week 42”, „TBC”, „End September” dátum nélküli → kimarad, amíg az FEI nem pontosítja.
 */
const URL = 'https://inside.fei.org/bidding-platform/events';

const DISC: Record<string, string> = {
  jumping: 'Díjugrató',
  dressage: 'Díjlovagló',
  eventing: 'Lovastusa',
  driving: 'Fogathajtó',
  endurance: 'Távlovagló',
  vaulting: 'Lovastorna',
};
const MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];

export function feiKind(disc: string, name: string): { name: string; series: string; featured: boolean } | null {
  const d = DISC[disc];
  if (!d) return null;
  if (/young|junior|child|pony|ponies|veteran|u25|breeding|youth|challenge|classics|olympic group|asian|american|paec|para|nations cup|trophy|qualifier|league/i.test(name)) return null;
  const sub = disc === 'driving' ? (/four in hand/i.test(name) ? ' (négyesfogat)' : /pairs/i.test(name) ? ' (kettesfogat)' : /singles/i.test(name) ? ' (egyesfogat)' : '') : '';
  if (/world cup.*final/i.test(name)) return { name: `${d} világkupa-döntő`, series: 'fei-wc', featured: disc === 'jumping' || disc === 'dressage' };
  if (/world championship/i.test(name)) return { name: `${d}-világbajnokság${sub}`, series: 'fei-champs', featured: true };
  if (/european championship/i.test(name)) return { name: `${d} Európa-bajnokság${sub}`, series: 'fei-champs', featured: disc !== 'endurance' && disc !== 'vaulting' };
  return null;
}

/** „24 - 28 March”, „8-12 April”, „27 July - 2 August”, „4 September”, „20 - 24 October 2027” → ISO kezdet/vég. */
export function feiDates(raw: string, year: number): { start: string; end: string } | null {
  const s = raw.replace(/\s+/g, ' ').trim().toLowerCase().replace(/\b\d{4}\b/, '').trim();
  const m = s.match(/^(\d{1,2})(?: ([a-z]+))?(?: ?- ?(\d{1,2})(?: ([a-z]+))?)?$/);
  if (!m) return null;
  const m2 = m[4] ?? m[2];
  const m1 = m[2] ?? m2;
  const i1 = MONTHS.indexOf(m1 ?? ''), i2 = MONTHS.indexOf(m2 ?? '');
  if (i1 < 0 || i2 < 0) return null;
  const iso = (mi: number, d: string) => `${year}-${String(mi + 1).padStart(2, '0')}-${d.padStart(2, '0')}`;
  return { start: iso(i1, m[1]!), end: iso(i2, m[3] ?? m[1]!) };
}

const text = (s: string) =>
  s.replace(/<[^>]+>/g, '').replace(/&#0?39;/g, "'").replace(/&amp;/g, '&').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();

export const fei: Adapter = {
  source: 'fei',
  label: 'Lovassport (FEI)',
  async run(ctx: FetchContext): Promise<SportEvent[]> {
    const html = await ctx.fetchText(URL);
    const fetchedAt = ctx.now.toISOString();
    const from = new Date(ctx.now.getTime() - 14 * 86400_000).toISOString().slice(0, 10);
    const to = new Date(ctx.now.getTime() + 400 * 86400_000).toISOString().slice(0, 10);
    const tables = [...html.matchAll(/<table[^>]*data-year-name="(\d{4})"[^>]*>([\s\S]*?)<\/table>/g)];
    if (!tables.length) throw new SourceFormatError('fei', 'nincs évenkénti táblázat');
    const out: SportEvent[] = [];
    for (const [, y, body] of tables) {
      const year = Number(y);
      let disc = '';
      for (const b of body!.matchAll(/<tbody class="(discipline|event)"([^>]*)>([\s\S]*?)<\/tbody>/g)) {
        if (b[1] === 'discipline') {
          disc = b[2]!.match(/data-discipline="(\w+)"/)?.[1] ?? '';
          continue;
        }
        if (!/data-type="championships"/.test(b[2]!)) continue;
        const evId = b[2]!.match(/data-event="(\d+)"/)?.[1];
        const name = text(b[3]!.match(/class="name">([\s\S]*?)</)?.[1] ?? '');
        const k = feiKind(disc, name);
        if (!k || !evId) continue;
        const field = (f: string) => text(b[3]!.match(new RegExp(`data-field="${f}"[^>]*>([\\s\\S]*?)</td>`))?.[1] ?? '');
        const nf = field('nf');
        const venue = field('location').replace(/\s*\(.*\)$/, '') || null;
        const dt = feiDates(field('approved_date'), year);
        if (!dt || dt.end < from || dt.start > to) continue;
        out.push(
          dayEvent(
            {
              id: `fei:${year}:${evId}`,
              sport: 'equestrian',
              series: k.series,
              name: venue ? `${k.name} · ${venue}` : k.name,
              startDate: dt.start,
              endDate: dt.end >= dt.start ? dt.end : dt.start,
              venue,
              country: /^[A-Z]{3}$/.test(nf) ? nf : null,
              featured: k.featured || nf === 'HUN',
              source: 'fei',
              sourceUrl: URL,
              fetchedAt,
            },
            ctx.now,
          ),
        );
      }
    }
    return out;
  },
};
