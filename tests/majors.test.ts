import { describe, expect, it } from 'vitest';
import { SERIES } from '../shared/catalog';
import { MAJORS, dropCoveredMajors, majors } from '../shared/adapters/majors';
import { dedupe } from '../shared/pipeline';
import { ITEMS, makeVisible } from '../src/lib/follow';
import type { SportEvent } from '../shared/types';

const now = new Date('2026-12-13T12:00:00Z');
const ctx = { now, fetchText: async () => { throw new Error('nincs lekérés'); } };

describe('Világesemények táblája (vb, Eb, olimpia)', () => {
  it('minden sor létező sorozatba kerül, a sorozat sportága egyezik, a dátum érvényes', () => {
    for (const r of MAJORS) {
      const s = SERIES.find((x) => x.id === r.series);
      expect(s, r.id).toBeDefined();
      expect(s!.sport, r.id).toBe(r.sport);
      expect(r.start <= r.end, r.id).toBe(true);
      expect(/^\d{4}-\d{2}-\d{2}$/.test(r.start) && /^\d{4}-\d{2}-\d{2}$/.test(r.end), r.id).toBe(true);
    }
    expect(new Set(MAJORS.map((r) => r.id)).size).toBe(MAJORS.length);
  });

  it('0 lekérés; a 2027-es vb-k, a két olimpia és a sportágankénti LA 2028 sorok megvannak', async () => {
    const ev = await majors.run(ctx);
    const names = ev.map((e) => e.name);
    expect(names).toContain('Férfi kézilabda-világbajnokság · Németország');
    expect(names).toContain('Női kézilabda-világbajnokság · Magyarország');
    expect(names).toContain('Nyári olimpia · Los Angeles');
    expect(names).toContain('Téli olimpia · Francia-Alpok');
    expect(names).toContain('Olimpia, kézilabda · Los Angeles');
    expect(ev.every((e) => e.allDay && e.featured && e.source === 'majors')).toBe(true);
  });

  it('minden táblabeli esemény látszik a sportág követésével (a Versenyek alatt is választható)', async () => {
    const ev = await majors.run(ctx);
    for (const e of ev) {
      const items = ITEMS.filter((i) => i.sport === e.sport && (!i.only || i.only.includes(e.series)));
      expect(items.length, e.id).toBeGreaterThan(0);
      expect(items.some((i) => makeVisible({ items: [i.id], leagues: {} })(e)), e.id).toBe(true);
      expect(items.some((i) => i.lg.length === 0 || i.lg.some((l) => l.series.includes(e.series))), e.id).toBe(true);
    }
  });

  it('ha a sportág saját forrása hozza ugyanazt a tornát, a táblabeli sor kimarad', async () => {
    const ev = await majors.run(ctx);
    const own: SportEvent = { ...ev.find((e) => e.id === 'majors:la2028-athletics')!, id: 'worldathletics:1', source: 'worldathletics', dedupeKey: 'worldathletics:1', name: 'Olympic Games Los Angeles 2028' };
    const out = dedupe([...ev, own]);
    expect(out.some((e) => e.id === 'majors:la2028-athletics')).toBe(false);
    expect(out.some((e) => e.id === 'worldathletics:1')).toBe(true);
    // más jellegű esemény (pl. Gyémánt Liga) nem takarja el
    const dl = { ...own, name: 'Weltklasse Zürich' };
    expect(dropCoveredMajors([...ev, dl]).some((e) => e.id === 'majors:la2028-athletics')).toBe(true);
  });
});

describe('Six Nations előre (Laachi 12-13 „5 igen”)', () => {
  it('a férfi és a női 2027-es Six Nations a táblában van, Hat Nemzet sorozatban', () => {
    const m = MAJORS.find((r) => r.id === 'six-nations-m-2027')!;
    expect(m).toMatchObject({ sport: 'rugby', series: 'six-nations', start: '2027-02-05', end: '2027-03-13' });
    expect(MAJORS.find((r) => r.id === 'six-nations-w-2027')).toMatchObject({ start: '2027-04-10', end: '2027-05-15' });
  });
});
