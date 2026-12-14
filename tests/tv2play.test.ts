import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import { fetchTv2PlayPrograms, isTv2PlayChannel, parseTv2Play } from '../shared/adapters/tv2play';
import { matchBroadcasts, tvEvents } from '../shared/adapters/porthu';
import { timedEvent } from '../shared/adapters/common';

// 12-14 Laachi: a Spíler X (TV2 Play Prémium) élő focimeccsei közvetítésként a hivatalos meccsekhez.
const rows = JSON.parse(fs.readFileSync(new URL('./fixtures/tv2play-epg.json', import.meta.url), 'utf8'));
const NOW = new Date('2026-12-14T20:00:00Z');

describe('Spíler X (TV2 Play)', () => {
  it('csak a spilerx csatornák meccsei, budapesti időből UTC, rövidítés nélküli párosítással', () => {
    const p = parseTv2Play(rows);
    expect(p.every((x) => isTv2PlayChannel(x.channel))).toBe(true);
    const bha = p.find((x) => x.episode === 'Brighton - Ipswich Town')!;
    expect(bha).toMatchObject({ channel: 'Spíler X1', title: 'Labdarúgás: Premier League 2026/2027', start: '2026-12-20T13:55:00.000Z', live: true });
    expect(p.some((x) => /Premier League TV/.test(x.title))).toBe(false);
  });

  it('a hivatalos meccshez párosul', () => {
    const ev = timedEvent({ id: 'espn:1', sport: 'soccer', series: 'epl', name: 'Brighton & Hove Albion – Ipswich Town', start: '2026-12-20T14:00:00Z',
      participants: [{ name: 'Brighton & Hove Albion' }, { name: 'Ipswich Town' }], source: 'espn', fetchedAt: NOW.toISOString() } as never, NOW);
    const b = matchBroadcasts([ev], parseTv2Play(rows), NOW);
    expect(b.map((x) => x.channel)).toContain('Spíler X1');
  });

  it('hivatalos forrás nélküli meccs (szaúdi Szuperkupa) TV-eseményként', () => {
    const ev = tvEvents(parseTv2Play(rows), NOW).find((e) => e.name.includes('Al Nassr'))!;
    expect(ev).toMatchObject({ sport: 'soccer', series: 'soccer-tv', start: '2026-12-20T15:45:00.000Z' });
  });

  it('üres napnál megáll', async () => {
    const urls: string[] = [];
    const ctx = { now: NOW, fetchText: async (u: string) => { urls.push(u); return urls.length === 1 ? JSON.stringify(rows) : '[]'; } };
    expect((await fetchTv2PlayPrograms(ctx as never)).length).toBeGreaterThan(0);
    expect(urls).toEqual(['https://tv2play.hu/api/epg/data?date=2026-12-14', 'https://tv2play.hu/api/epg/data?date=2026-12-15']);
  });
});
