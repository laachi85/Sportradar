import { describe, expect, it } from 'vitest';
import { apiSportsVolleyball } from '../shared/adapters/apisports';
import { logosFromEvents } from '../shared/teamlogos';
import { publicEvent } from '../worker/rows';
import { enrichSides } from '../src/lib/merge';
import type { SportEvent, TeamLogo } from '../shared/types';
import { fixtureCtx } from './helpers';

// 12-14 Laachi: a röpikártyákon fehér hátterű (Győr) és „image not available” (TFSE) logó, a Vasasnak kétféle jele.
// Mind az API-Sports röpis képtárából jött.
const vb = (participants: SportEvent['participants'], name = 'Női Bajnokok Ligája · 3. forduló: Vasas – Levallois Paris SC'): SportEvent => ({
  id: 'apisports:volleyball:211653', sport: 'volleyball', series: 'cev-cl', name, start: '2026-12-15T17:30:00.000Z', end: null, allDay: false,
  startDate: '2026-12-15', endDate: '2026-12-15', venue: null, country: null, participants, status: 'upcoming', featured: false,
  source: 'apisports', sourceUrl: null, fetchedAt: '', dedupeKey: 'x',
}) as SportEvent;
const DP_VASAS = 'https://images.dataproject.com/hvf/TeamLogo/100/40/TeamLogo_422.jpg';
const teams: TeamLogo[] = [
  { sport: 'volleyball', name: 'Vasas Óbuda', logo: DP_VASAS, seenAt: '' },
  { sport: 'volleyball', name: 'TFSE', logo: 'https://images.dataproject.com/hvf/TeamLogo/100/40/TeamLogo_397.jpg', seenAt: '' },
];

describe('Röpi csapatlogók: csak tiszta forrásból', () => {
  it('az API-Sports röpimeccse nem hoz logót', async () => {
    const base = fixtureCtx('2026-12-13T08:30:00Z', [[/volleyball.*date=2026-12-1[34]/, 'apisports_volleyball.json']]);
    const ev = await apiSportsVolleyball.run({ ...base, secrets: { apiSportsKey: 'teszt' } });
    expect(ev.length).toBeGreaterThan(0);
    expect(ev.flatMap((e) => e.participants).some((p) => p.logo)).toBe(false);
  });

  it('a már tárolt API-Sports-röpilogó nem kerül a katalógusba és nem jut ki az API-n', () => {
    const e = vb([{ name: 'Vasas', logo: 'https://media.api-sports.io/volley/teams/634.png' }, { name: 'Levallois Paris SC', logo: 'https://media.api-sports.io/volley/teams/3864.png' }]);
    expect(logosFromEvents([e], '')).toEqual([]);
    const out = publicEvent({ ...e, runKey: 'apisports-vb', firstSeen: '', updatedAt: '', missCount: 0 });
    expect(out.participants).toEqual([{ name: 'Vasas' }, { name: 'Levallois Paris SC' }]);
    // Kézi API-Sports-logó marad.
    const hb = { ...e, sport: 'handball', participants: [{ name: 'Dabas', logo: 'https://media.api-sports.io/handball/teams/410.png' }, { name: 'Vác' }] } as SportEvent;
    expect(publicEvent({ ...hb, runKey: 'x', firstSeen: '', updatedAt: '', missCount: 0 }).participants[0]!.logo).toBe('https://media.api-sports.io/handball/teams/410.png');
  });

  it('csak az egyik félhez van tiszta logó: egyik fél sem kap jelet (nincs kétféle Vasas-jel, nincs üres hely)', () => {
    const [e] = enrichSides([vb([{ name: 'Vasas' }, { name: 'Levallois Paris SC' }])], teams);
    expect(e!.participants.some((p) => p.logo)).toBe(false);
  });

  it('mindkét magyar klubhoz van szövetségi logó: azt kapják', () => {
    const [e] = enrichSides([vb([{ name: 'Vasas' }, { name: 'TFSE' }], 'Női Extraliga: Vasas – TFSE')], teams);
    expect(e!.participants.map((p) => p.logo)).toEqual([DP_VASAS, teams[1]!.logo]);
  });
});
