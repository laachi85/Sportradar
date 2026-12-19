import { describe, expect, it } from 'vitest';
import { timedEvent } from '../shared/adapters/common';
import { cleanFollow, makeVisible, type FollowState } from '../shared/follow';
import { favTeamMatcher, genderOf, sidesOf, teamCatalog, teamKey, type FavTeam } from '../shared/teams';
import { readFollow, refreshTeams, toggleFavOnly, toggleTeam } from '../src/lib/follow';
import type { Participant, SportEvent } from '../shared/types';

/**
 * 12-19 Laachi: kedvenc csapat. „Ugye nincs az, hogy foci-FTC-t jelöl és látom a kézi FTC-t is?” – soha nem lép át másik
 * sportágba vagy nembe. Névváltozatok a valódi adatból (2026-12-19 élő D1).
 */
const now = new Date('2026-12-19T12:00:00Z');
let n = 0;
const FTC_LOGO = 'https://cdn.mksz.hu/mksz-public/2026/12/19/31873-FTC_300x300.png';
const ev = (sport: SportEvent['sport'], series: string, name: string, ps: (string | Participant)[] = [], source: SportEvent['source'] = 'mksz'): SportEvent => ({
  ...timedEvent({ source, fetchedAt: now.toISOString(), id: `t:${n++}`, sport, series, name, start: '2026-12-20T17:00:00Z', end: null }, now),
  participants: ps.map((p) => (typeof p === 'string' ? { name: p } : p)),
});

const hbWomen = ev('handball', 'hun-hb-women', 'K&H Női Liga · 12. forduló', [{ name: 'FTC-Toyota Kovács', logo: FTC_LOGO }, 'Vasas SC']);
const hbWomenEhf = ev('handball', 'ehf', 'Női EHF Bajnokok Ligája: CSM Bucuresti – FTC-Toyota Kovács', ['CSM Bucuresti', 'FTC-Toyota Kovács'], 'ehf');
const hbMen = ev('handball', 'hun-hb-men', 'K&H Férfi Liga · 15. forduló', [{ name: 'Ferencvárosi TC', logo: FTC_LOGO }, 'ETO University HT']);
const socMlsz = ev('soccer', 'hun-nb1', '19. forduló', [{ name: 'Ferencvárosi TC', logo: 'https://adatbank.mlsz.hu/img/EgyesuletLogo/Logo/13/12402.png' }, 'Nyíregyháza Spartacus FC'], 'mlsz');
const socEspn = ev('soccer', 'uel', 'Ligaszakasz, 7. forduló', [{ name: 'Ferencvaros', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/622.png' }, 'Juventus'], 'espn');
const socTv = ev('soccer', 'soccer-tv', 'Labdarúgás: OTP Bank Liga – Ferencváros - Újpest', [], 'porthu');
const wpMvlsz = ev('waterpolo', 'hun-wp-men', 'OB I', ['FTC-Telekom', 'BVSC'], 'mvlsz');
const wpEa = ev('waterpolo', 'ea-wp-cl', 'BL', [{ name: 'FTC Telekom Waterpolo', logo: '/logos/teams/wp/ftc.png' }, 'Pro Recco'], 'europeanaquatics');
const hockey = ev('hockey', 'icehl', 'ICE', ['Ferencvaros', 'Vienna Capitals'], 'livescore');
const gyorEhf = ev('handball', 'ehf', 'Női EHF Bajnokok Ligája: Györi Audi ETO KC – Metz', ['Györi Audi ETO KC', 'Metz Handball'], 'ehf');
const gyorMksz = ev('handball', 'hun-hb-women', 'K&H Női Liga', [{ name: 'Győri Audi ETO KC', logo: 'https://cdn.mksz.hu/eto.png' }, 'Vác']);
const all = [hbWomen, hbWomenEhf, hbMen, socMlsz, socEspn, socTv, wpMvlsz, wpEa, hockey, gyorEhf, gyorMksz];

const cat = teamCatalog(all);
const pick = (sport: string, g: 'm' | 'w', name: string): FavTeam => {
  const t = cat.find((x) => x.sport === sport && x.g === g && x.keys.includes(teamKey(name)));
  if (!t) throw new Error(`nincs: ${sport} ${g} ${name}`);
  return t;
};
const hits = (t: FavTeam) => all.filter((e) => favTeamMatcher([t])(e)).map((e) => e.id);

describe('kedvenc csapat: sportág és nem', () => {
  it('a foci-FTC csak a focimeccseket hozza (MLSZ, ESPN, TV-cím), kézit, vízilabdát, hokit nem', () => {
    expect(hits(pick('soccer', 'm', 'Ferencvárosi TC'))).toEqual([socMlsz.id, socEspn.id, socTv.id]);
  });
  it('a női kézi-FTC a női meccseket hozza (MKSZ és EHF), a férfit nem, pedig a logó azonos', () => {
    expect(hits(pick('handball', 'w', 'FTC-Toyota Kovács'))).toEqual([hbWomen.id, hbWomenEhf.id]);
  });
  it('a férfi kézi-FTC csak a férfi meccset hozza', () => {
    expect(hits(pick('handball', 'm', 'Ferencvárosi TC'))).toEqual([hbMen.id]);
  });
  it('vízilabda: FTC-Telekom (MVLSZ) és FTC Telekom Waterpolo (EA) egy csapat', () => {
    expect(hits(pick('waterpolo', 'm', 'FTC-Telekom'))).toEqual([wpMvlsz.id, wpEa.id]);
  });
  it('Györi (EHF, ékezet nélkül) és Győri (MKSZ) egy csapat', () => {
    expect(hits(pick('handball', 'w', 'Győri Audi ETO KC'))).toEqual([gyorEhf.id, gyorMksz.id]);
  });
  it('a nem a sorozatból vagy a címből jön', () => {
    expect(genderOf(hbWomen)).toBe('w');
    expect(genderOf(hbWomenEhf)).toBe('w');
    expect(genderOf(hbMen)).toBe('m');
    expect(sidesOf(socTv)).toEqual(['Ferencváros', 'Újpest']);
  });
});

describe('kedvenc csapat a követésben', () => {
  const ftcW = pick('handball', 'w', 'FTC-Toyota Kovács');
  const base: FollowState = { items: ['handball', 'soccer'], leagues: { handball: ['K&H Férfi Liga (NB I)'] } };
  it('a kedvenc meccse akkor is látszik, ha a versenye ki van kapcsolva; a többi női meccs nem', () => {
    const v = makeVisible(toggleTeam(base, ftcW));
    expect(v(hbWomen)).toBe(true);
    expect(v(gyorMksz)).toBe(false);
    expect(makeVisible(base)(hbWomen)).toBe(false);
  });
  it('a kedvenc nem követett sportágban is látszik', () => {
    const wp = pick('waterpolo', 'm', 'FTC Telekom Waterpolo');
    expect(makeVisible(toggleTeam({ items: [], leagues: {} }, wp))(wpEa)).toBe(true);
  });
  it('„Csak a kedvenc csapatom”: a sportágból csak a kedvenc meccsei, a többi sportág érintetlen', () => {
    const f = toggleFavOnly(toggleTeam({ items: ['handball', 'soccer'], leagues: {} }, ftcW), 'handball');
    const v = makeVisible(f);
    expect([hbWomen, hbWomenEhf, hbMen, gyorMksz].map(v)).toEqual([true, true, false, false]);
    expect(v(socMlsz)).toBe(true);
  });
  it('az utolsó kedvenc törlésével a „Csak a kedvenc” is megszűnik, a sportág újra teljes', () => {
    const f = toggleTeam(toggleFavOnly(toggleTeam({ items: ['handball'], leagues: {} }, ftcW), 'handball'), ftcW);
    expect(f.favOnly).toBeUndefined();
    expect(f.teams).toBeUndefined();
    expect(makeVisible(f)(gyorMksz)).toBe(true);
  });
  it('a szerver (iCal, értesítés) ugyanígy látja a megtisztított követést', () => {
    const f = toggleFavOnly(toggleTeam(base, ftcW), 'handball');
    const srv = makeVisible(cleanFollow(JSON.parse(JSON.stringify(f))));
    expect([hbWomen, hbMen, gyorMksz].map(srv)).toEqual([true, false, false]);
  });
  it('új névváltozat (szponzorcsere) a katalógusból bekerül a mentett kedvencbe', () => {
    const saved: FollowState = { items: [], leagues: {}, teams: [{ sport: 'handball', g: 'w', name: 'FTC-Toyota Kovács', keys: ['ferencvaros'] }] };
    const renamed = ev('handball', 'hun-hb-women', 'K&H Női Liga', [{ name: 'FTC-Új Szponzor', logo: FTC_LOGO }, 'Vác']);
    const f = refreshTeams(saved, teamCatalog([...all, renamed]));
    expect(makeVisible(f)(renamed)).toBe(true);
    expect(refreshTeams(f, teamCatalog([...all, renamed]))).toBe(f);
  });
});

describe('tárolás', () => {
  it('az újraolvasás (minden mentés után lefut) megtartja a kedvenceket és a „Csak a kedvenc” kapcsolót', () => {
    const store = new Map<string, string>();
    (globalThis as { localStorage?: unknown }).localStorage = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v) };
    const ftcW = pick('handball', 'w', 'FTC-Toyota Kovács');
    const f = toggleFavOnly(toggleTeam({ items: ['handball'], leagues: {} }, ftcW), 'handball');
    store.set('sr.follow.v2', JSON.stringify({ ...f, tvlg: 99 }));
    const r = readFollow();
    expect(r.teams?.map((t) => t.name)).toEqual(['FTC-Toyota Kovács']);
    expect(r.favOnly).toEqual(['handball']);
    // régi (tvlg nélküli) tárolóból is, a migráció után
    store.set('sr.follow.v2', JSON.stringify(f));
    expect(readFollow().teams?.length).toBe(1);
    expect(JSON.parse(store.get('sr.follow.v2')!).teams.length).toBe(1);
  });
});

describe('feliratok', () => {
  it('egyéni sportban játékos, csapatsportban csapat (12-19 Laachi: „az egyéni nevek is csapatként vannak jelölve”)', async () => {
    const { sideNoun, sidesHeading } = await import('../shared/teams');
    expect(['tennis', 'darts', 'snooker', 'handball', 'soccer'].map((s) => sideNoun(s as SportEvent['sport']))).toEqual(['játékos', 'játékos', 'játékos', 'csapat', 'csapat']);
    const h = ['Csapatok', 'Játékosok', 'Csapatok, játékosok'] as [string, string, string];
    expect(sidesHeading(['tennis', 'darts'], h)).toBe('Játékosok');
    expect(sidesHeading(['soccer'], h)).toBe('Csapatok');
    expect(sidesHeading(['soccer', 'tennis'], h)).toBe('Csapatok, játékosok');
  });
});
