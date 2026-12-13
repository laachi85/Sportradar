import { describe, expect, it } from 'vitest';
import { dayEvent } from '../shared/adapters/common';
import { tvEvents, type TvProgram } from '../shared/adapters/porthu';
import { adoptIsuContext } from '../shared/pipeline';

const NOW = new Date('2026-12-13T08:00:00Z');
const prog = (p: Partial<TvProgram>): TvProgram => ({
  id: 'p', channelId: 'tvchannel-320', channel: 'M4 Sport+', title: '', episode: null, start: '', end: null, live: true, repeat: false, url: null, ...p,
});
const gpf = dayEvent(
  { id: 'isu:1', sport: 'figureskating', series: 'isu-fs', name: 'Grand Prix-döntő', startDate: '2026-12-10', endDate: '2026-12-12', venue: 'Chongqing', country: 'CHN', featured: true, source: 'isu', fetchedAt: '' },
  NOW,
);
const nhk = dayEvent(
  { id: 'isu:2', sport: 'figureskating', series: 'isu-fs', name: 'Grand Prix: Tokyo', startDate: '2026-11-27', endDate: '2026-11-29', venue: 'Tokyo', country: 'JPN', source: 'isu', fetchedAt: '' },
  NOW,
);
const euros = dayEvent(
  { id: 'isu:3', sport: 'figureskating', series: 'isu-fs', name: 'Műkorcsolya: Európa-bajnokság', startDate: '2027-01-26', endDate: '2027-01-31', venue: 'Sheffield', country: 'GBR', featured: true, source: 'isu', fetchedAt: '' },
  NOW,
);

describe('ISU-gála a TV-műsorból', () => {
  const [gala] = tvEvents([prog({ title: 'Műkorcsolya és Jégtánc Grand Prix', episode: 'Gála', start: '2026-12-13T19:50:00+01:00', end: '2026-12-13T22:00:00+01:00' })], NOW);

  it('a döntő utáni napi gála-adás ISU-sorozatot és helyszínt kap', () => {
    const out = adoptIsuContext(gala!, [gpf, nhk, euros]);
    expect(out.series).toBe('isu-fs');
    expect(out.venue).toBe('Chongqing');
    expect(out.country).toBe('CHN');
    expect(out.featured).toBe(true);
    expect(out.id).toBe(gala!.id);
  });

  it('két nappal később már nem párosul', () => {
    const late = { ...gala!, startDate: '2026-12-14' };
    expect(adoptIsuContext(late, [gpf]).series).toBe('figureskating-tv');
  });

  it('nem Grand Prix-adás csak a helyszín szerint párosul Eb-hez', () => {
    const [eb] = tvEvents([prog({ title: 'Műkorcsolya Eb, Sheffield', episode: 'Női szabadprogram', start: '2027-01-30T18:00:00+01:00' })], NOW);
    expect(adoptIsuContext(eb!, [gpf, euros]).venue).toBe('Sheffield');
    const [noPlace] = tvEvents([prog({ title: 'Műkorcsolya Eb', start: '2027-01-30T18:00:00+01:00' })], NOW);
    expect(adoptIsuContext(noPlace!, [euros]).series).toBe('figureskating-tv');
  });
});

describe('Gála-kártya címe', () => {
  it('„Műkorcsolya és Jégtánc Grand Prix – Gála” ISU-sorozatban: Grand Prix / Gála', async () => {
    const { titleParts } = await import('../src/lib/title');
    const t = titleParts({ name: 'Műkorcsolya és Jégtánc Grand Prix – Gála', series: 'isu-fs', sport: 'figureskating', venue: 'Chongqing', country: 'CHN', participants: [], allDay: false, startDate: '2026-12-13', endDate: '2026-12-13', source: 'porthu' });
    expect(t.title).toBe('Grand Prix');
    expect(t.sub).toBe('Gála');
  });
  it('TV-sorozatban is ugyanez', async () => {
    const { titleParts } = await import('../src/lib/title');
    const t = titleParts({ name: 'Műkorcsolya és Jégtánc Grand Prix – Gála', series: 'figureskating-tv', sport: 'figureskating', venue: null, participants: [], source: 'porthu' });
    expect(t.title).toBe('Grand Prix');
  });
});
