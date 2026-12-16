import { describe, expect, it } from 'vitest';
import { apiSportsHandball, apiSportsVolleyball, apiStatus, teamName } from '../shared/adapters/apisports';
import { fixtureCtx } from './helpers';

// Valódi API-Sports válaszok (2026-12-13, games?date=), kivágva: a magyar meccsek + néhány külföldi.
function ctxWith(routes: [RegExp, string][]) {
  const base = fixtureCtx('2026-12-13T08:30:00Z', routes);
  const headers: (string | undefined)[] = [];
  return {
    headers,
    ctx: {
      ...base,
      secrets: { apiSportsKey: 'teszt' },
      fetchText: (u: string, i?: { headers?: Record<string, string> }) => (headers.push(i?.headers?.['x-apisports-key']), base.fetchText(u, i)),
    },
  };
}

describe('API-Sports (kézi, röpi)', () => {
  it('kulcs nélkül üres lista, lekérés nélkül', async () => {
    const ctx = fixtureCtx('2026-12-13T08:30:00Z', []);
    expect(await apiSportsHandball.run(ctx)).toEqual([]);
    expect(ctx.calls).toEqual([]);
  });
  it('csapatnév: női jel le, ékezet vissza', () => {
    expect(teamName('Kisvardai KC W', true)).toBe('Kisvárdai KC');
    expect(teamName('MAV Elore SC W', true)).toBe('MÁV Előre SC');
    expect(teamName('Telekom Veszprem', true)).toBe('Telekom Veszprém');
    expect(teamName('Norway W', false)).toBe('Norway');
  });
  it('kártyacím: fejléc MKSZ · Kézilabda, cím a párosítás, alcím a verseny', async () => {
    const { titleParts } = await import('../src/lib/title');
    const t = titleParts({ name: 'Női NB I: Győr – FTC', series: 'hun-hb-women', sport: 'handball', venue: null, participants: [{ name: 'Győr' }, { name: 'FTC' }] });
    expect(t).toMatchObject({ league: 'MKSZ', sport: 'Kézilabda', title: 'Győr – FTC', sub: 'Női NB I · Alapszakasz' });
  });
  it('státusz', () => {
    expect(apiStatus('NS')).toBeNull();
    expect(apiStatus('2H')).toBe('live');
    expect(apiStatus('S3')).toBe('live');
    expect(apiStatus('FT')).toBe('finished');
    expect(apiStatus('POST')).toBe('postponed');
  });
  it('kézi: ma + holnap, csak magyar NB I és kupa, kulcs a fejlécben', async () => {
    const { ctx, headers } = ctxWith([
      [/handball.*date=2026-12-13/, 'apisports_handball.json'],
      [/handball.*date=2026-12-14/, 'apisports_handball14.json'],
    ]);
    const ev = await apiSportsHandball.run(ctx);
    expect(headers).toEqual(['teszt', 'teszt']);
    expect(ev.map((e) => e.name)).toEqual(['K&H Férfi Liga · 12. forduló: Dabas – NEKA', 'Női Magyar Kupa: Eszterházy – Kisvárdai KC']);
    expect(ev[0]).toMatchObject({ series: 'hun-hb-men', start: '2026-12-13T17:00:00.000Z', status: 'upcoming', featured: true });
    expect(ev[0]!.participants[0]).toEqual({ name: 'Dabas', logo: 'https://media.api-sports.io/handball/teams/410.png' });
    expect(ev[1]!.series).toBe('hun-hb-women');
  });
  it('röpi: Extraliga férfi és női', async () => {
    const { ctx } = ctxWith([[/volleyball.*date=2026-12-1[34]/, 'apisports_volleyball.json']]);
    const ev = await apiSportsVolleyball.run(ctx);
    // A holnapi kérésre ugyanaz a minta jön vissza, az azonosító azonos: a pipeline duplikátumszűrése kezeli.
    const names = [...new Set(ev.map((e) => e.name))];
    expect(names).toEqual(['Női Extraliga: KNRC – SZBBRA', 'Extraliga: Debrecen – Miskolc']);
    expect(ev.find((e) => e.series === 'hun-vb-men')?.featured).toBe(false);
  });
  it('csomag-hiba: kivétel, a tárolt adat marad', async () => {
    const base = fixtureCtx('2026-12-13T08:30:00Z', []);
    const ctx = { ...base, secrets: { apiSportsKey: 'x' }, fetchText: async () => JSON.stringify({ errors: { plan: 'Free plans do not have access to this date' }, response: [] }) };
    await expect(apiSportsVolleyball.run(ctx)).rejects.toThrow(/Free plans/);
  });
  it('percenkénti korlát: várakozás és újrapróbálás', async () => {
    const { ctx } = ctxWith([[/handball.*date=2026-12-13/, 'apisports_handball.json'], [/handball.*date=2026-12-14/, 'apisports_handball14.json']]);
    let n = 0;
    const waits: number[] = [];
    const limited = JSON.stringify({ errors: { rateLimit: 'Too many requests. You have exceeded the limit of requests per minute of your subscription.' }, response: [] });
    const c2 = { ...ctx, sleep: async (ms: number) => void waits.push(ms), fetchText: async (u: string, i?: { headers?: Record<string, string> }) => (n++ === 0 ? limited : ctx.fetchText(u, i)) };
    const ev = await apiSportsHandball.run(c2);
    expect(waits).toEqual([8000]);
    expect(ev).toHaveLength(2);
  });
  it('a holnapi nap hibája mellett a mai meccsek megmaradnak', async () => {
    const { ctx } = ctxWith([[/handball.*date=2026-12-13/, 'apisports_handball.json']]);
    const limited = JSON.stringify({ errors: { rateLimit: 'Too many requests' }, response: [] });
    const c2 = { ...ctx, sleep: async () => {}, fetchText: async (u: string, i?: { headers?: Record<string, string> }) => (/12-14/.test(u) ? limited : ctx.fetchText(u, i)) };
    expect((await apiSportsHandball.run(c2)).map((e) => e.name)).toEqual(['K&H Férfi Liga · 12. forduló: Dabas – NEKA']);
  });
});
