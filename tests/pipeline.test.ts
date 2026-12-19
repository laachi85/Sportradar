import { describe, expect, it } from 'vitest';
import type { SportEvent } from '../shared/types';
import { classifyProgram, matchBroadcasts, parsePortHu, tvEvents, type TvProgram } from '../shared/adapters/porthu';
import { motoGp } from '../shared/adapters/motogp';
import { ADAPTERS, ADAPTER_GROUPS, EXTRA_SOCCER_GROUP, EXTRA_SOCCER_GROUPS, LS_GROUPS, CF_BLOCKED, dedupe, runPipeline } from '../shared/pipeline';
import { reconcile, type StoredEvent } from '../shared/reconcile';
import { dayEvent, timedEvent } from '../shared/adapters/common';
import { fixture, fixtureCtx } from './helpers';

const NOW = new Date('2026-12-12T08:00:00Z');

function ev(p: Partial<SportEvent> & Pick<SportEvent, 'id' | 'start'>): SportEvent {
  return timedEvent(
    {
      sport: 'winter',
      series: 'fis-al',
      name: 'Teszt',
      end: null,
      source: 'fis',
      fetchedAt: NOW.toISOString(),
      ...p,
    } as Parameters<typeof timedEvent>[0],
    NOW,
  );
}

function prog(p: Partial<TvProgram>): TvProgram {
  return { id: 'p1', channelId: 'tvchannel-94', channel: 'Eurosport 1', title: '', episode: null, start: '', end: null, live: true, repeat: false, url: null, ...p };
}

describe('TV-műsor (port.hu)', () => {
  it('sportág felismerése a címből, ékezetes szóhatárral is', () => {
    expect(classifyProgram('Alpesi sí: Világkupa Beaver Creek nők')).toEqual({ sport: 'winter', tvSeries: 'fis-al' });
    expect(classifyProgram('Biatlon: Világkupa Le Grand Bornand férfiak')).toEqual({ sport: 'biathlon' });
    expect(classifyProgram('Műkorcsolya és Jégtánc Grand Prix')).toEqual({ sport: 'figureskating' });
    expect(classifyProgram('Forma-1: Abu-dzabi Nagydíj')).toEqual({ sport: 'motorsport', series: 'f1' });
    expect(classifyProgram('Labdarúgás: Premier League')).toEqual({ sport: 'soccer' }); // 2026-12-12 óta minden sportág kell
    expect(classifyProgram('Sífutóiskola')).toBeNull();
  });

  it('a mentett napi műsorból élő biatlon- és műkorcsolya-esemény lesz, ismétlésből nem', () => {
    const programs = parsePortHu(JSON.parse(fixture('porthu_day.json')));
    expect(programs.length).toBeGreaterThan(100);
    const evs = tvEvents(programs, NOW);
    expect(evs.some((e) => e.sport === 'biathlon')).toBe(true);
    expect(evs.some((e) => e.sport === 'figureskating')).toBe(true);
    const repeats = programs.filter((p) => p.repeat && classifyProgram(p.title)?.sport === 'biathlon');
    for (const r of repeats) expect(evs.some((e) => e.start === r.start && e.name.startsWith(r.title))).toBe(false);
  });

  it('a FIS a TV-műsorból is jön, a hivatalos sorozat azonosítójával', () => {
    expect(classifyProgram('Snowboard: Világkupa Cervinia')).toEqual({ sport: 'winter', tvSeries: 'fis-sb' });
    expect(classifyProgram('Síugrás: Világkupa Klingenthal')).toEqual({ sport: 'winter', tvSeries: 'fis-jp' });
    const al = prog({ id: 'a', title: "Alpesi sí: Világkupa Val d'Isere férfiak", episode: 'Óriás-műlesiklás, 1. futam', start: '2026-12-12T09:30:00.000Z' });
    const rep = prog({ id: 'r', title: 'Sífutás: Világkupa Davos', start: '2026-12-12T20:00:00.000Z', repeat: true });
    const evs = tvEvents([al, rep], NOW);
    expect(evs.map((e) => [e.sport, e.series])).toEqual([['winter', 'fis-al']]);
    expect(matchBroadcasts(evs, [al], NOW)).toHaveLength(1);
  });

  it('a MotoGP-adás nem külön esemény, hanem a naptártábla hétvégéjéhez kötődik (magyar címmel is)', async () => {
    expect(classifyProgram('MotoGP: Katari Nagydíj')).toEqual({ sport: 'motorsport', series: 'motogp' });
    const moto = prog({ id: 'm', channelId: 'tvchannel-290', channel: 'M4 Sport', title: 'MotoGP: Katari Nagydíj', episode: 'Futam', start: '2027-03-14T16:00:00.000Z' });
    expect(tvEvents([moto], NOW)).toHaveLength(0);
    const evs = await motoGp.run(fixtureCtx('2026-12-13T10:00:00Z', []));
    const bc = matchBroadcasts(evs, [moto], NOW);
    expect(bc).toHaveLength(1);
    expect(evs.find((e) => e.id === bc[0]!.eventId)!.name).toBe('Katari Nagydíj');
  });

  it('azonos cím és kezdés két csatornán egy esemény, két közvetítés', () => {
    const a = prog({ id: 'a', title: 'Biatlon: Világkupa X nők', episode: 'Sprint', start: '2026-12-12T11:00:00.000Z' });
    const b = prog({ ...a, id: 'b', channelId: 'tvchannel-37', channel: 'Eurosport 2' });
    const evs = tvEvents([a, b], NOW);
    expect(evs).toHaveLength(1);
    expect(matchBroadcasts(evs, [a, b], NOW).map((x) => x.channel).sort()).toEqual(['Eurosport 1', 'Eurosport 2']);
  });

  it('téli sportnál helyszín és nem is kell az egyezéshez (egyidejű férfi és női futam)', () => {
    const men = ev({ id: 'm', name: "Val d'Isere: férfi óriás-műlesiklás", venue: "Val d'Isere", start: '2026-12-12T09:00:00Z' });
    const women = ev({ id: 'w', name: 'St. Moritz: női szuper-G', venue: 'St. Moritz', start: '2026-12-12T09:30:00Z' });
    const p = prog({ title: "Alpesi sí: Világkupa Val d'Isere férfiak", start: '2026-12-12T08:45:00.000Z', end: '2026-12-12T10:38:00.000Z' });
    const res = matchBroadcasts([men, women], [p], NOW);
    expect(res.map((r) => r.eventId)).toEqual(['m']);
  });

  it('többnapos téli versenyhez csak a saját szakága és helyszíne adása kerül (07:49)', () => {
    const bob = dayEvent(
      { id: 'ibsf:1', sport: 'winter', series: 'ibsf', name: 'Bob, szkeleton világkupa · Innsbruck', startDate: '2026-12-07', endDate: '2026-12-13', venue: 'Innsbruck', country: null, featured: false, source: 'ibsf', sourceUrl: null, fetchedAt: NOW.toISOString() },
      NOW,
    );
    const progs = [
      prog({ id: 'a', title: 'Szánkó: Világkupa PyeongChang', episode: 'Férfi egyes, 1. futam', start: '2026-12-12T05:00:00.000Z' }),
      prog({ id: 'b', title: 'Északi összetett: Világkupa Ramsau', start: '2026-12-12T09:00:00.000Z' }),
      prog({ id: 'c', title: "Alpesi sí: Világkupa Val d'Isere férfiak", start: '2026-12-12T10:00:00.000Z' }),
      prog({ id: 'd', title: 'Szánkó: Világkupa Innsbruck', start: '2026-12-12T12:00:00.000Z' }),
      prog({ id: 'e', title: 'Szkeleton: Világkupa Innsbruck', episode: 'Férfiak', start: '2026-12-12T14:00:00.000Z' }),
    ];
    expect(matchBroadcasts([bob], progs, NOW).map((b) => b.programTitle)).toEqual(['Szkeleton: Világkupa Innsbruck – Férfiak']);
  });

  it('ismétlés nem számít közvetítésnek, és kétes esetben nincs találat', () => {
    const e = ev({ id: 'x', series: 'fis-cc', name: 'Davos: férfi sprint', venue: 'Davos', start: '2026-12-12T15:00:00Z' });
    const repeat = prog({ title: 'Sífutás: Világkupa Davos férfiak', start: '2026-12-12T15:00:00.000Z', repeat: true });
    const other = prog({ title: 'Sífutás: Világkupa Trondheim férfiak', start: '2026-12-12T15:00:00.000Z' });
    expect(matchBroadcasts([e], [repeat, other], NOW)).toEqual([]);
  });

  it('küzdősport: egyidejű ökölvívó-gála adása nem kerül a UFC-gálához (22:44)', () => {
    const ufc = ev({ id: 'u', sport: 'combat', series: 'ufc', name: 'UFC 335: Oliveira vs. Lopes', venue: 'T-Mobile Arena, Las Vegas', start: '2026-12-12T22:00:00Z' });
    const box = prog({ title: 'Ökölvívás', episode: 'Callum Simpson - Troy Williamson, Profi gála, Leeds', start: '2026-12-12T22:45:00.000Z' });
    const ok = prog({ id: 'k', title: 'UFC 335', episode: 'Oliveira - Lopes', start: '2026-12-12T22:30:00.000Z' });
    expect(matchBroadcasts([ufc], [box, ok], NOW).map((b) => b.programTitle)).toEqual(['UFC 335 – Oliveira - Lopes']);
  });

  it('többnapos teniszeseménynél csak a tornanév egyezése számít', () => {
    const ao = dayEvent({ id: 'ao', sport: 'tennis', series: 'grand-slam', name: 'Australian Open', startDate: '2027-01-10', endDate: '2027-01-31', source: 'espn-atp', fetchedAt: NOW.toISOString() }, NOW);
    const ok = prog({ title: 'Tenisz: Australian Open', episode: 'Férfi döntő', start: '2027-01-31T08:30:00.000Z' });
    const no = prog({ title: 'Tenisz: Adelaide International', start: '2027-01-12T08:30:00.000Z' });
    expect(matchBroadcasts([ao], [ok, no], NOW).map((b) => b.programTitle)).toEqual(['Tenisz: Australian Open – Férfi döntő']);
  });

  it('ismeretlen végidőnél a később kezdődő adás (pl. a döntőé) nem kerül a selejtezőhöz', () => {
    const quali = ev({ id: 'q', series: 'fis-cc', name: 'Davos: férfi sprint selejtező', venue: 'Davos', start: '2026-12-12T14:08:00Z' });
    const final = ev({ id: 'f', series: 'fis-cc', name: 'Davos: férfi sprint', venue: 'Davos', start: '2026-12-12T16:27:00Z' });
    const p = prog({ title: 'Sífutás: Világkupa Davos férfiak és nők', start: '2026-12-12T16:30:00.000Z', end: '2026-12-12T18:00:00.000Z' });
    expect(matchBroadcasts([quali, final], [p], NOW).map((b) => b.eventId)).toEqual(['f']);
  });

  it('elhalasztott vagy törölt eseményhez nem párosítunk közvetítést', () => {
    const e = { ...ev({ id: 'c', series: 'fis-cc', name: 'Davos: férfi sprint', venue: 'Davos', start: '2026-12-12T15:00:00Z' }), status: 'cancelled' as const };
    const p = prog({ title: 'Sífutás: Világkupa Davos férfiak', start: '2026-12-12T15:00:00.000Z' });
    expect(matchBroadcasts([e], [p], NOW)).toEqual([]);
  });
});

describe('Duplikátumszűrés', () => {
  it('ugyanaz az F1-futam két forrásból: a Jolpica nyer; a napra pontos hétvége kiesik', () => {
    const j = ev({ id: 'jolpica:race', sport: 'motorsport', series: 'f1', name: 'Futam', source: 'jolpica', start: '2027-03-14T15:00:00Z', dedupeKey: 'f1|race|2027-03-14' } as never);
    const e = ev({ id: 'espn:race', sport: 'motorsport', series: 'f1', name: 'Futam', source: 'espn-f1', start: '2027-03-14T15:00:00Z', dedupeKey: 'f1|race|2027-03-14' } as never);
    const wk = dayEvent({ id: 'espn:wk', sport: 'motorsport', series: 'f1', name: 'Bahreini Nagydíj', startDate: '2027-03-12', endDate: '2027-03-14', source: 'espn-f1', fetchedAt: '', dedupeKey: 'f1|weekend|2027-03-14' }, NOW);
    expect(dedupe([e, wk, j]).map((x) => x.id)).toEqual(['jolpica:race']);
  });
});

function stored(e: SportEvent, extra: Partial<StoredEvent> = {}): StoredEvent {
  return { ...e, runKey: 'fis-al', firstSeen: '2026-12-01T00:00:00Z', updatedAt: '2026-12-01T00:00:00Z', missCount: 0, ...extra };
}

describe('Változáskövetés (reconcile)', () => {
  const base = ev({ id: 'a', name: 'Davos: férfi sprint', start: '2026-12-20T15:00:00Z' });

  it('új esemény: létrehozás naplózva', () => {
    const r = reconcile({ now: NOW, existing: [], okRunKeys: new Set(['fis-al']), kept: [{ event: base, runKey: 'fis-al' }], rawIds: new Set(['a']) });
    expect(r.upserts).toHaveLength(1);
    expect(r.changes).toEqual([{ eventId: 'a', field: 'created', oldValue: null, newValue: base.start }]);
  });

  it('időpontváltozás naplózva, a természetes státuszváltás (közelgő → élő) nem', () => {
    const moved = { ...base, start: '2026-12-20T16:00:00.000Z', status: 'live' as const };
    const r = reconcile({ now: NOW, existing: [stored(base)], okRunKeys: new Set(['fis-al']), kept: [{ event: moved, runKey: 'fis-al' }], rawIds: new Set(['a']) });
    expect(r.changes.map((c) => c.field)).toEqual(['start']);
    expect(r.upserts[0]!.firstSeen).toBe('2026-12-01T00:00:00Z');
  });

  it('a forrásból eltűnt jövőbeli esemény SOSEM lesz „Elmarad” (12-19), csak a kimaradás számlálódik', () => {
    const run = (existing: StoredEvent[]) => reconcile({ now: NOW, existing, okRunKeys: new Set(['fis-al']), kept: [], rawIds: new Set() });
    const first = run([stored(base)]);
    expect(first.upserts[0]).toMatchObject({ missCount: 1, status: 'upcoming' });
    const second = run([first.upserts[0]!]);
    expect(second.upserts[0]).toMatchObject({ missCount: 2, status: 'upcoming' });
    expect(second.changes).toEqual([]);
    // A keret fölött már nem írunk újra.
    expect(run([second.upserts[0]!])).toEqual({ upserts: [], deletes: [], changes: [] });
  });

  it('a forrás saját „Elmarad” jelzése átjön, és visszavonása is', () => {
    const off = { ...base, status: 'cancelled' as const };
    const r = reconcile({ now: NOW, existing: [stored(base)], okRunKeys: new Set(['fis-al']), kept: [{ event: off, runKey: 'fis-al' }], rawIds: new Set(['a']) });
    expect(r.upserts[0]).toMatchObject({ status: 'cancelled' });
    const back = reconcile({ now: NOW, existing: [r.upserts[0]!], okRunKeys: new Set(['fis-al']), kept: [{ event: base, runKey: 'fis-al' }], rawIds: new Set(['a']) });
    expect(back.upserts[0]).toMatchObject({ status: 'upcoming' });
  });

  it('a részletes sorok (IBU-futamok) által kiváltott hétvégi sor törlődik; „x:1” nem váltódik ki „x:12”-vel', () => {
    const week = { ...base, id: 'ibu:BT2627SWRLCP04' };
    const race = { ...base, id: 'ibu:BT2627SWRLCP04SMSP' };
    const r = reconcile({ now: NOW, existing: [stored(week)], okRunKeys: new Set(['fis-al']), kept: [{ event: race, runKey: 'fis-al' }], rawIds: new Set([race.id]) });
    expect(r.deletes).toEqual([week.id]);
    const n = reconcile({ now: NOW, existing: [stored({ ...base, id: 'wsl:54' })], okRunKeys: new Set(['fis-al']), kept: [{ event: { ...base, id: 'wsl:5437' }, runKey: 'fis-al' }], rawIds: new Set(['wsl:5437']) });
    expect(n.deletes).toEqual([]);
  });

  it('hibás forrás eseményeihez nem nyúlunk (az utolsó jó adat marad)', () => {
    const r = reconcile({ now: NOW, existing: [stored(base)], okRunKeys: new Set(['jolpica']), kept: [], rawIds: new Set() });
    expect(r).toEqual({ upserts: [], deletes: [], changes: [] });
  });

  it('jobb forrás által kiváltott esemény törlődik, nem lesz „törölt” státuszú', () => {
    const r = reconcile({ now: NOW, existing: [stored(base)], okRunKeys: new Set(['fis-al']), kept: [], rawIds: new Set(['a']) });
    expect(r.deletes).toEqual(['a']);
    expect(r.changes).toEqual([]);
  });

  it('a TV-műsorból eltűnt jövőbeli adás törlődik', () => {
    const tv = stored(ev({ id: 'porthu:1', sport: 'biathlon', series: 'biathlon-tv', source: 'porthu', start: '2026-12-13T11:00:00Z' }), { runKey: 'porthu' });
    const r = reconcile({ now: NOW, existing: [tv], okRunKeys: new Set(['porthu']), kept: [], rawIds: new Set() });
    expect(r.deletes).toEqual(['porthu:1']);
  });

  it('12-13 audit: a már elkezdett TV-adás régi példánya törlődik, ha a műsor ugyanazt percekkel arrébb adja', () => {
    // Élőben: „Alpesi sí: Világkupa Val d'Isere férfiak – Műlesiklás 1. futam” 08:56 → 08:55; a régi sor a lezajlottak között kétszer látszott.
    const name = "Alpesi sí: Világkupa Val d'Isere férfiak – Műlesiklás 1. futam";
    const oldTv = stored(ev({ id: 'porthu:old', sport: 'winter', series: 'ski-tv', name, source: 'porthu', start: '2026-12-01T08:56:00Z' }), { runKey: 'porthu' });
    const newTv = ev({ id: 'porthu:new', sport: 'winter', series: 'ski-tv', name, source: 'porthu', start: '2026-12-01T08:55:00Z' });
    const r = reconcile({ now: NOW, existing: [oldTv], okRunKeys: new Set(['porthu']), kept: [{ event: newTv, runKey: 'porthu' }], rawIds: new Set(['porthu:new']) });
    expect(r.deletes).toEqual(['porthu:old']);
    // Más című vagy órákkal eltérő múltbeli adás marad.
    const other = stored(ev({ id: 'porthu:x', sport: 'winter', series: 'ski-tv', name, source: 'porthu', start: '2026-12-01T05:00:00Z' }), { runKey: 'porthu' });
    expect(reconcile({ now: NOW, existing: [other], okRunKeys: new Set(['porthu']), kept: [{ event: newTv, runKey: 'porthu' }], rawIds: new Set(['porthu:new']) }).deletes).toEqual([]);
  });

  it('12-13: a „TBD” helykitöltő eltűnéskor törlődik, nem lesz elmaradt', () => {
    const old = stored(ev({ id: 'espn:football/nfl:401', start: '2027-01-16T05:00:00Z', participants: [{ name: 'TBD' }, { name: 'TBD' }] }));
    const ph = stored(ev({ id: 'espn:football/nfl:tbd:2027-01-17:Rájátszás', start: '2027-01-17T05:00:00Z' }));
    const r = reconcile({ now: NOW, existing: [old, ph], okRunKeys: new Set(['fis-al']), kept: [], rawIds: new Set() });
    expect(r.deletes).toEqual([old.id, ph.id]);
    expect(r.upserts).toEqual([]);
  });

  it('a múltbeli, már nem listázott esemény megmarad', () => {
    const past = stored(ev({ id: 'p', start: '2026-12-01T10:00:00Z' }));
    const r = reconcile({ now: NOW, existing: [past], okRunKeys: new Set(['fis-al']), kept: [], rawIds: new Set() });
    expect(r).toEqual({ upserts: [], deletes: [], changes: [] });
  });
});

describe('Teljes adatfolyam hibatűrése', () => {
  it('egy forrás hibája nem állítja meg a többit, és a hibát rögzíti', async () => {
    const ctx = fixtureCtx('2026-12-12T08:00:00Z', [
      [/worldaquatics/, 'worldaquatics.json'],
      [/port\.hu\/tvapi/, 'porthu_day.json'],
      // a Superbike-hoz nincs mintaválasz → 503
    ]);
    const res = await runPipeline(ctx, ['worldaquatics', 'worldsbk']);
    const byKey = Object.fromEntries(res.runs.map((r) => [r.key, r.run]));
    expect(byKey.worldaquatics!.ok).toBe(true);
    expect(byKey.worldsbk!.ok).toBe(false);
    expect(byKey.worldsbk!.error).toMatch(/503/);
    expect(byKey.porthu!.ok).toBe(true);
    expect(res.events.some((e) => e.source === 'worldaquatics')).toBe(true);
    expect(res.events.some((e) => e.source === 'porthu')).toBe(true);
  });
});

describe('Hivatalos forrás a TV-műsor helyett', () => {
  it('a biatlonfutamot az IBU adja, a TV-ből készült párja eltűnik, a közvetítés a hivatalos futamhoz kerül', async () => {
    const ctx = fixtureCtx('2026-12-12T08:00:00Z', [
      [/biathlonworld\.com/, 'ibu_calendar.html'],
      [/port\.hu\/tvapi/, 'porthu_day.json'],
    ]);
    const res = await runPipeline(ctx, ['ibu']);
    expect(res.events.some((e) => e.source === 'porthu' && e.sport === 'biathlon')).toBe(false);
    const ibuIds = new Set(res.events.filter((e) => e.source === 'ibu').map((e) => e.id));
    const bio = res.broadcasts.filter((b) => ibuIds.has(b.eventId));
    expect(bio.length).toBeGreaterThan(0);
  });
});

describe('Váltott futtatás (Cloudflare lekérési korlát)', () => {
  it('a két csoport együtt minden adaptert lefed, és egyik sem lépi át a keretet', () => {
    const all = [...ADAPTER_GROUPS.flat(), ...EXTRA_SOCCER_GROUPS.flat(), ...LS_GROUPS.flat()];
    expect(new Set(all).size).toBe(ADAPTERS.length - CF_BLOCKED.size);
    for (const k of CF_BLOCKED) expect(all).not.toContain(k);
    expect(ADAPTER_GROUPS[1]!.length).toBeGreaterThan(10);
  });
  it('a most nem futó forrás mentett eseményéhez is párosul a közvetítés, és nem lesz TV-s ikerpárja', async () => {
    const first = await runPipeline(fixtureCtx('2026-12-12T08:00:00Z', [[/biathlonworld\.com/, 'ibu_calendar.html'], [/port\.hu\/tvapi/, 'porthu_day.json']]), ['ibu']);
    const stored = first.events.filter((e) => e.source === 'ibu');
    // Most csak a TV fut (üres adapterlista), az IBU-futamok a korábbi mentésből jönnek.
    const res = await runPipeline(fixtureCtx('2026-12-12T08:00:00Z', [[/port\.hu\/tvapi/, 'porthu_day.json']]), [], stored);
    expect(res.events.some((e) => e.source === 'porthu' && e.sport === 'biathlon')).toBe(false);
    expect(res.events.some((e) => e.source === 'ibu')).toBe(false);
    const ids = new Set(stored.map((e) => e.id));
    expect(res.broadcasts.some((b) => ids.has(b.eventId))).toBe(true);
  });
});

describe('TV-esemény és hivatalos futam neme (23:58)', () => {
  it('női futam mellett megmarad a férfi verseny TV-eseménye', async () => {
    const { genderOf } = await import('../shared/adapters/porthu');
    expect(genderOf('Női elit verseny')).not.toBeNull();
    expect(genderOf('Terepkerékpár világkupa-sorozat – Férfi verseny - Glasgow')).not.toBeNull();
    expect(genderOf('Női elit verseny')).not.toBe(genderOf('Terepkerékpár világkupa-sorozat – Férfi verseny - Glasgow'));
  });
});

describe('IBSF percre pontos futam és a TV (12-13)', () => {
  const race = timedEvent(
    { id: 'ibsf:race:505588', sport: 'winter', series: 'ibsf', name: 'Innsbruck: női kettesbob', start: '2026-12-13T08:00:00Z', end: null, venue: 'Innsbruck', country: 'AUT', source: 'ibsf', fetchedAt: NOW.toISOString() },
    NOW,
  );
  it('a bobfutam TV-ikerpárja eltűnik, a közvetítés a futamhoz kerül; az egyidejű szánkóadás megmarad', async () => {
    const res = await runPipeline(fixtureCtx('2026-12-13T07:00:00Z', [[/port\.hu\/tvapi/, 'porthu_bob.json']]), [], [race]);
    const tv = res.events.filter((e) => e.source === 'porthu');
    expect(tv.some((e) => e.name.startsWith('Bob:'))).toBe(false);
    expect(tv.some((e) => e.name.startsWith('Szánkó:'))).toBe(true);
    expect(res.broadcasts.filter((b) => b.eventId === race.id).map((b) => b.channel)).toEqual(['Eurosport 1']);
  });
  it('más helyszínű bobadás nem tűnik el', async () => {
    const other = { ...race, venue: 'Altenberg', name: 'Altenberg: női kettesbob' };
    const res = await runPipeline(fixtureCtx('2026-12-13T07:00:00Z', [[/port\.hu\/tvapi/, 'porthu_bob.json']]), [], [other]);
    expect(res.events.some((e) => e.source === 'porthu' && e.name.startsWith('Bob:'))).toBe(true);
  });
  it('a régi heti IBSF-sor sikeres új futás után törlődik, nem lesz „elmaradt”', () => {
    const old = { ...dayEvent({ id: 'ibsf:200950', sport: 'winter', series: 'ibsf', name: 'Bob és szkeleton világkupa · Cortina', startDate: '2026-12-14', endDate: '2026-12-20', source: 'ibsf', fetchedAt: NOW.toISOString() }, NOW), runKey: 'ibsf', firstSeen: '', updatedAt: '', missCount: 0 } as StoredEvent;
    const r = reconcile({ now: NOW, existing: [old], okRunKeys: new Set(['ibsf']), kept: [{ event: race, runKey: 'ibsf' }], rawIds: new Set([race.id]) });
    expect(r.deletes).toEqual(['ibsf:200950']);
    const failed = reconcile({ now: NOW, existing: [old], okRunKeys: new Set(), kept: [], rawIds: new Set() });
    expect(failed.deletes).toEqual([]);
  });
});

describe('IBSF régi heti sorok', () => {
  it('a lezárult régi hét múltként megmarad', () => {
    const past = { ...dayEvent({ id: 'ibsf:200911', sport: 'winter', series: 'ibsf', name: 'Bob és szkeleton világkupa · Altenberg', startDate: '2026-11-23', endDate: '2026-11-29', source: 'ibsf', fetchedAt: NOW.toISOString() }, NOW), runKey: 'ibsf', firstSeen: '', updatedAt: '', missCount: 0 } as StoredEvent;
    const r = reconcile({ now: NOW, existing: [past], okRunKeys: new Set(['ibsf']), kept: [], rawIds: new Set() });
    expect(r.deletes).toEqual([]);
    expect(r.upserts).toEqual([]);
  });
});
