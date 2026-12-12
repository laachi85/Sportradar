import type { SportEvent } from '../types';
import { type Adapter, type FetchContext, SourceFormatError, dayEvent } from './common';

/**
 * Superbike-vb (WorldSBK): a worldsbk.com/en/calendar szerveroldali kártyái (forduló, napok, pálya, ország).
 * A futamidőket a hivatalos oldal az idény elején közli; addig napos esemény. Élő próba 2026-12-12.
 */
const MON: Record<string, string> = { Jan: '01', Feb: '02', Mar: '03', Apr: '04', May: '05', Jun: '06', Jul: '07', Aug: '08', Sep: '09', Oct: '10', Nov: '11', Dec: '12' };
const ROUND_HU: Record<string, string> = {
  Australian: 'Ausztrál', Portuguese: 'Portugál', Valencian: 'Valenciai', Dutch: 'Holland', Aragon: 'Aragóniai', Czech: 'Cseh',
  'Emilia-Romagna': 'Emilia-romagnai', UK: 'Brit', French: 'Francia', Italian: 'Olasz', Estoril: 'Estorili', Chinese: 'Kínai',
  Spanish: 'Spanyol', Hungarian: 'Magyar', Indonesian: 'Indonéz', Argentinean: 'Argentin', Argentine: 'Argentin', Catalunya: 'Katalán',
  Jerez: 'Jerezi', German: 'Német', Polish: 'Lengyel', Balaton: 'Balatoni', Cremona: 'Cremonai',
};

export interface SbkCard {
  code: string;
  year: string;
  start: string;
  end: string;
  round: number;
  name: string;
  circuit: string | null;
  country: string | null;
}

const clean = (s: string) => s.replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();

export function parseSbkCalendar(html: string): SbkCard[] {
  const out: SbkCard[] = [];
  for (const c of html.split('class="calendar-grid__card ').slice(1)) {
    const link = c.match(/href="\/en\/calendar\/event\/((\d{4})-[A-Z0-9]+)"/);
    const date = clean(c.match(/calendar-grid__card-date">([\s\S]*?)<\/div>/)?.[1] ?? '');
    const d = date.match(/^(\d{2}) ([A-Z][a-z]{2})(?: - (\d{2}) ([A-Z][a-z]{2}))?$/);
    if (!link || !d || !MON[d[2]!]) continue;
    const y = link[2]!;
    const start = `${y}-${MON[d[2]!]}-${d[1]}`;
    const endMon = MON[d[4] ?? d[2]!]!;
    // Év határán átnyúló hétvége (dec–jan) nincs a naptárban; ha mégis, a záró nap a következő év.
    const end = `${endMon < MON[d[2]!]! ? Number(y) + 1 : y}-${endMon}-${d[3] ?? d[1]}`;
    out.push({
      code: link[1]!,
      year: y,
      start,
      end,
      round: Number(clean(c.match(/calendar-grid__card-number">([\s\S]*?)<\/span>/)?.[1] ?? '0')),
      name: clean(c.match(/calendar-grid__card-name">([\s\S]*?)<\/span>/)?.[1] ?? ''),
      circuit: clean(c.match(/calendar-grid__card-circuit">([\s\S]*?)<\/span>/)?.[1] ?? '') || null,
      country: c.match(/alt="([A-Z]{3}) flag"/)?.[1] ?? null,
    });
  }
  return out;
}

export function sbkNameHu(c: SbkCard): string {
  const key = c.name.replace(/ Round$/, '');
  const hu = ROUND_HU[key];
  return hu ? `Superbike: ${hu} forduló` : `Superbike: ${c.name}`;
}

export const worldSbk: Adapter = {
  source: 'worldsbk',
  label: 'Superbike-vb (WorldSBK)',
  async run(ctx: FetchContext): Promise<SportEvent[]> {
    const fetchedAt = ctx.now.toISOString();
    const cards = parseSbkCalendar(await ctx.fetchText('https://www.worldsbk.com/en/calendar'));
    if (!cards.length) throw new SourceFormatError('worldsbk', 'nincs fordulókártya');
    return cards.map((c) =>
      dayEvent(
        {
          id: `worldsbk:${c.code}`,
          sport: 'motorsport',
          series: 'worldsbk',
          name: sbkNameHu(c),
          startDate: c.start,
          endDate: c.end < c.start ? c.start : c.end,
          venue: c.circuit,
          country: c.country,
          featured: c.country === 'HUN',
          source: 'worldsbk',
          sourceUrl: `https://www.worldsbk.com/en/calendar/event/${c.code}`,
          fetchedAt,
        },
        ctx.now,
      ),
    );
  },
};
