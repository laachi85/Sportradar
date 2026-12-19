import { describe, expect, it } from 'vitest';
import { MLSZ_LEAGUES, makeMlszLeague } from '../shared/adapters/handball-basket-hun';
import { fixtureCtx } from './helpers';

// 12-19 Laachi: „A magyar bajnokik miért van írva, hogy elmarad?” Valódi adatbank-lapok 2026-12-19 17:00-ról.
// Az első csapat sorsolásában a 18. (NB I) / 15. (futsal) forduló helyén már meccslink áll dátum helyett,
// pedig a meccsek még hátravannak; a következő dátumos forduló messze van (01-30, ill. 12-28).
const NOW = '2026-12-19T16:00:00Z';
const nb1 = MLSZ_LEAGUES.find((l) => l.key === 'mlsz')!;
const futsal = MLSZ_LEAGUES.find((l) => l.key === 'mlsz-futsal')!;

describe('MLSZ: dátum nélküli, de még hátralévő forduló', () => {
  it('NB I: a 18. forduló hétvégi meccsei bekerülnek (téli szünet előtt is)', async () => {
    const ctx = fixtureCtx(NOW, [
      [/33586\/1\.html$/, 'mlsz_nb1_r1_1219.html'],
      [/33586\/18\.html$/, 'mlsz_nb1_r18_1219.html'],
      [/33586\/\d+\.html$/, 'mlsz_nb1_r18_1219.html'],
    ]);
    const ev = await makeMlszLeague(nb1).run(ctx);
    expect(ctx.calls).toContain('https://adatbank.mlsz.hu/league/67/0/33586/18.html');
    const r18 = ev.filter((e) => e.id.startsWith('mlsz:67/0/33586:18:'));
    expect(r18.map((e) => e.name)).toContain('18. forduló: Kispest–Honvéd FC – ETO FC');
    expect(r18.length).toBeGreaterThanOrEqual(5);
    // A 18. forduló már elkezdődött (ma van meccse): a 17.-et nem kérjük le.
    expect(ctx.calls).not.toContain('https://adatbank.mlsz.hu/league/67/0/33586/17.html');
    expect(ctx.calls.length).toBeLessThanOrEqual(1 + nb1.maxRounds + 1);
  });
  it('futsal: a hétfői 15. forduló bekerül; mivel még el sem kezdődött, a 14. is kell; a keret nem nő', async () => {
    const ctx = fixtureCtx(NOW, [
      [/33930\/1\.html$/, 'mlsz_futsal_r1_1219.html'],
      [/33930\/15\.html$/, 'mlsz_futsal_r15_1219.html'],
      [/33930\/\d+\.html$/, 'mlsz_futsal_r14_1219.html'],
    ]);
    const ev = await makeMlszLeague(futsal).run(ctx);
    const r15 = ev.filter((e) => e.id.startsWith('mlsz:67/0/33930:15:'));
    expect(r15.length).toBe(5);
    expect(r15.every((e) => e.startDate === '2026-12-21' || e.start?.startsWith('2026-12-21'))).toBe(true);
    expect(ctx.calls.slice(1, 3)).toEqual([15, 14].map((r) => `https://adatbank.mlsz.hu/league/67/0/33930/${r}.html`));
    expect(ctx.calls.length).toBeLessThanOrEqual(1 + futsal.maxRounds + 1);
  });
});
