import { describe, expect, it } from 'vitest';
import { triathlon, triKind } from '../shared/adapters/triathlon';
import { fixtureCtx } from './helpers';

// A fixture a developers.triathlon.org „Event Listings” leírásában szereplő mezőkkel készült (élő kulcs innen nem érhető el).
describe('Triatlon (World Triathlon API)', () => {
  it('kulcs nélkül üres lista, lekérés nélkül', async () => {
    const ctx = fixtureCtx('2026-12-13T00:00:00Z', []);
    expect(await triathlon.run(ctx)).toEqual([]);
    expect(ctx.calls).toEqual([]);
  });
  it('kategóriák', () => {
    expect(triKind('2027 World Triathlon Championship Finals Hamburg')?.series).toBe('tri-champs');
    expect(triKind('2027 World Triathlon Championship Series Yokohama')?.series).toBe('tri-wtcs');
    expect(triKind('2027 World Triathlon Age-Group Championships Hamburg')).toBeNull();
    expect(triKind('2027 Europe Triathlon Junior Cup Kitzbuehel')).toBeNull();
    expect(triKind('2027 Tiszaujvaros World Triathlon Cup')?.series).toBe('tri-wc');
  });
  it('kulccsal: apikey fejléc, felnőtt versenyek, magyar vk kiemelve', async () => {
    const base = fixtureCtx('2026-12-13T00:00:00Z', [[/api\.triathlon\.org\/v1\/events/, 'triathlon_events.json']]);
    let header: string | undefined;
    const ctx = { ...base, secrets: { triathlonApiKey: 'teszt' }, fetchText: (u: string, i?: { headers?: Record<string, string> }) => ((header = i?.headers?.apikey), base.fetchText(u, i)) };
    const ev = await triathlon.run(ctx);
    expect(header).toBe('teszt');
    expect(ev.map((e) => e.id)).toEqual(['triathlon:190001', 'triathlon:190002', 'triathlon:190004']);
    expect(ev.find((e) => e.id === 'triathlon:190004')).toMatchObject({ featured: true, country: 'HUN', venue: 'Tiszaujvaros', sport: 'triathlon' });
  });
});
