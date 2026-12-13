import { describe, expect, it } from 'vitest';
import { triathlon, triCity, triKind } from '../shared/adapters/triathlon';
import { fixtureCtx } from './helpers';

// A fixture valódi api.triathlon.org válasz (2026-12-13), kivágott eseményekkel.
describe('Triatlon (World Triathlon API)', () => {
  it('kulcs nélkül üres lista, lekérés nélkül', async () => {
    const ctx = fixtureCtx('2026-12-13T00:00:00Z', []);
    expect(await triathlon.run(ctx)).toEqual([]);
    expect(ctx.calls).toEqual([]);
  });
  it('kategóriák', () => {
    expect(triKind('2027 T50 Hamburg Elite World Championship Finals', ['T50 World Championship', 'T50 World Championship Finals'])?.series).toBe('tri-champs');
    expect(triKind('2027 T50 Yokohama World Championship', ['T50 World Championship'])?.series).toBe('tri-wtcs');
    expect(triKind('2027 T100 Gold Coast World Championship', ['T100 World Championship'])?.series).toBe('tri-t100');
    expect(triKind('2027 T50 Hamburg Age-Group World Championship', ['Age-Group Event', 'World Championships'])).toBeNull();
    expect(triKind('2027 T50 Hamburg Para World Championship', ['World Championships'])).toBeNull();
    expect(triKind('2027 Europe Triathlon Junior Cup Tiszaujvaros', ['Continental Junior Cup'], 'HUN')).toBeNull();
    expect(triKind('2027 Europe Triathlon Cup Tata', ['Continental Cup'], 'HUN')?.featured).toBe(true);
    expect(triKind('2027 Europe Triathlon Cup Wels', ['Continental Cup'], 'AUT')).toBeNull();
    expect(triKind('2027 T50 Hamburg World Championship Finals', [])).toBeNull();
  });
  it('város a címből', () => {
    expect(triCity('2027 T50 Yokohama World Championship')).toBe('Yokohama');
    expect(triCity('2027 World Triathlon Cup Jeddah')).toBe('Jeddah');
    expect(triCity('2027 Europe Triathlon Elite Championships Kitzbühel')).toBe('Kitzbühel');
    expect(triCity("2026 World Triathlon Women's Cup Dubai")).toBe('Dubai');
  });
  it('kulccsal: apikey fejléc, elit versenyek, törölt kimarad, magyar kiemelve', async () => {
    const base = fixtureCtx('2026-12-13T00:00:00Z', [[/api\.triathlon\.org\/v1\/events/, 'triathlon_events.json']]);
    let header: string | undefined;
    const ctx = { ...base, secrets: { triathlonApiKey: 'teszt' }, fetchText: (u: string, i?: { headers?: Record<string, string> }) => ((header = i?.headers?.apikey), base.fetchText(u, i)) };
    const ev = await triathlon.run(ctx);
    expect(header).toBe('teszt');
    expect(ev.some((e) => /El Galala/.test(e.sourceUrl ?? '') || e.venue === 'El Galala')).toBe(false);
    expect(ev.find((e) => e.venue === 'Hamburg')).toMatchObject({ series: 'tri-champs', featured: true, country: 'GER', startDate: '2027-09-08' });
    expect(ev.find((e) => e.venue === 'Tata')).toMatchObject({ series: 'tri-wc', featured: true, country: 'HUN' });
    expect(ev.filter((e) => e.venue === 'Hamburg')).toHaveLength(1);
    expect(ev.some((e) => e.venue === 'Tiszaujvaros')).toBe(false);
    expect(ev.find((e) => e.venue === 'Kitzbühel')?.name).toBe('Triatlon Európa-bajnokság · Kitzbühel');
  });
});
