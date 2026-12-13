import { describe, expect, it } from 'vitest';
import { createECDH, randomBytes } from 'node:crypto';
import { createRequire } from 'node:module';
import { DEFAULT_PUSH, budapestHour, cleanPrefs, planPushes, type PlanInput } from '../shared/notify';
import { b64u, encryptPayload, isPushEndpoint, unb64u, vapidAuth, vapidPublicKey } from '../shared/webpush';
import type { Broadcast, SportEvent } from '../shared/types';

const ev = (o: Partial<SportEvent> & { id: string; start: string }): SportEvent => ({
  sport: 'soccer',
  series: 'ucl',
  name: 'Ferencváros – Real Madrid',
  end: null,
  allDay: false,
  startDate: o.start.slice(0, 10),
  endDate: o.start.slice(0, 10),
  venue: 'Groupama Aréna',
  country: 'HU',
  participants: [{ name: 'Ferencváros' }, { name: 'Real Madrid' }],
  status: 'upcoming',
  featured: false,
  source: 'espn',
  sourceUrl: null,
  fetchedAt: '2026-12-14T00:00:00Z',
  dedupeKey: o.id,
  ...o,
});
const tv = (eventId: string, start: string, channel = 'M4 Sport'): Broadcast => ({ eventId, channel, kind: 'tv', start, end: null, live: true, link: null, programTitle: 'Foci', source: 'porthu', checkedAt: start });

// 2026-12-15 kedd; Budapest = UTC+1. A meccs 19:00 helyi = 18:00Z.
const M = ev({ id: 'm1', start: '2026-12-15T18:00:00Z' });
const base = (o: Partial<PlanInput>): PlanInput => ({
  now: new Date('2026-12-15T17:00:00Z'),
  prefs: DEFAULT_PUSH,
  follow: { items: ['soccer'], leagues: {} },
  favs: ['m1'],
  favEvents: [M],
  todayEvents: [],
  broadcasts: [tv('m1', '2026-12-15T17:55:00Z')],
  known: new Set(),
  ...o,
});

describe('Értesítések: tervezés', () => {
  it('csillagozáskor csak alapállapot íródik, értesítés nem megy', () => {
    const r = planPushes(base({}));
    expect(r.send).toEqual([]);
    expect(r.baseline).toEqual(['s:m1:2026-12-15T18:00:00Z', 'tv:m1:M4 Sport:2026-12-15T17:55:00Z']);
  });

  it('kezdés előtt 15 perccel emlékeztet, csatornával, egyszer', () => {
    const known = new Set(['s:m1:2026-12-15T18:00:00Z', 'tv:m1:M4 Sport:2026-12-15T17:55:00Z']);
    expect(planPushes(base({ now: new Date('2026-12-15T17:44:00Z'), known })).send).toEqual([]);
    const r = planPushes(base({ now: new Date('2026-12-15T17:46:00Z'), known }));
    expect(r.send.map((s) => [s.key, s.payload.title, s.payload.body])).toEqual([['r:m1', '14 perc múlva: Ferencváros – Real Madrid', '19:00 · M4 Sport']]);
    known.add('r:m1');
    expect(planPushes(base({ now: new Date('2026-12-15T17:51:00Z'), known })).send).toEqual([]);
  });

  it('a kezdés előtt 10 perccel csillagozott meccsre is jön emlékeztető', () => {
    const r = planPushes(base({ now: new Date('2026-12-15T17:50:00Z') }));
    expect(r.send.map((s) => s.key)).toEqual(['r:m1']);
  });

  it('a választott előidőt használja (1 óra)', () => {
    const known = new Set(['s:m1:2026-12-15T18:00:00Z', 'tv:m1:M4 Sport:2026-12-15T17:55:00Z']);
    const r = planPushes(base({ now: new Date('2026-12-15T17:01:00Z'), prefs: { ...DEFAULT_PUSH, lead: 60 }, known }));
    expect(r.send[0]?.payload.title).toBe('59 perc múlva: Ferencváros – Real Madrid');
  });

  it('új időpontról és új közvetítésről szól; a percnyi TV-csúszásról nem', () => {
    const known = new Set(['s:m1:2026-12-15T18:00:00Z', 'tv:m1:M4 Sport:2026-12-15T17:55:00Z']);
    const moved = { ...M, start: '2026-12-15T19:00:00Z' };
    const r = planPushes(base({ now: new Date('2026-12-15T10:00:00Z'), favEvents: [moved], known, broadcasts: [tv('m1', '2026-12-15T17:56:00Z'), tv('m1', '2026-12-15T18:55:00Z', 'M4 Sport+')] }));
    expect(r.send.map((s) => [s.key, s.payload.title, s.payload.body])).toEqual([
      ['s:m1:2026-12-15T19:00:00Z', 'Új időpont: Ferencváros – Real Madrid', 'ma 20:00'],
      ['tv:m1:M4 Sport+:2026-12-15T18:55:00Z', 'Közvetítés: Ferencváros – Real Madrid', 'M4 Sport+ · ma 19:55, élőben'],
    ]);
    expect(r.baseline).toEqual(['tv:m1:M4 Sport:2026-12-15T17:56:00Z']);
  });

  it('elmaradásról egyszer szól, emlékeztető nem jön', () => {
    const known = new Set(['s:m1:2026-12-15T18:00:00Z', 'tv:m1:M4 Sport:2026-12-15T17:55:00Z']);
    const r = planPushes(base({ now: new Date('2026-12-15T17:50:00Z'), favEvents: [{ ...M, status: 'cancelled' }], known }));
    expect(r.send.map((s) => s.key)).toEqual(['st:m1:cancelled']);
  });

  it('csendes éjszaka: semmi nem megy ki, a változás 7 órakor kimegy', () => {
    const late = ev({ id: 'm2', start: '2026-12-16T01:30:00Z' }); // 02:30 helyi
    const known = new Set(['s:m2:2026-12-16T01:00:00Z']);
    const night = planPushes(base({ now: new Date('2026-12-16T01:20:00Z'), favs: ['m2'], favEvents: [late], known, broadcasts: [] }));
    expect(night.send).toEqual([]);
    const later = { ...late, start: '2026-12-16T09:00:00Z' };
    const morning = planPushes(base({ now: new Date('2026-12-16T06:00:00Z'), favs: ['m2'], favEvents: [later], known, broadcasts: [] }));
    expect(morning.send.map((s) => s.key)).toEqual(['s:m2:2026-12-16T09:00:00Z']);
    const off = planPushes(base({ now: new Date('2026-12-16T01:20:00Z'), prefs: { ...DEFAULT_PUSH, quiet: false }, favs: ['m2'], favEvents: [{ ...late, start: '2026-12-16T01:30:00Z' }], known: new Set(['s:m2:2026-12-16T01:30:00Z']), broadcasts: [] }));
    expect(off.send.map((s) => s.key)).toEqual(['r:m2']);
  });

  it('kikapcsolt kezdés-értesítésnél nincs emlékeztető', () => {
    const known = new Set(['s:m1:2026-12-15T18:00:00Z', 'tv:m1:M4 Sport:2026-12-15T17:55:00Z']);
    expect(planPushes(base({ now: new Date('2026-12-15T17:50:00Z'), prefs: { ...DEFAULT_PUSH, favStart: false }, known })).send).toEqual([]);
  });

  describe('reggeli összefoglaló', () => {
    const at8 = new Date('2026-12-15T07:02:00Z');
    const day = [
      ev({ id: 'a', start: '2026-12-15T11:30:00Z', name: 'Kézi', sport: 'handball', series: 'ehf', participants: [{ name: 'Veszprém' }, { name: 'Kielce' }] }),
      M,
      ev({ id: 'b', start: '2026-12-15T19:45:00Z', participants: [{ name: 'Bayern' }, { name: 'PSG' }], featured: true }),
      ev({ id: 'c', start: '2026-12-15T13:00:00Z', participants: [{ name: 'X' }, { name: 'Y' }] }),
      ev({ id: 'bi', start: '2026-12-15T00:00:00Z', allDay: true, sport: 'biathlon', series: 'ibu-wc', name: 'Biatlon Vk, Hochfilzen', participants: [] }),
      ev({ id: 'old', start: '2026-12-15T06:00:00Z' }),
    ];
    const known = new Set(['s:m1:2026-12-15T18:00:00Z']);

    it('a kedvenc, a TV-ben élő és a kiemelt kerül előre, a többi szám', () => {
      const r = planPushes(base({ now: at8, todayEvents: day, follow: { items: ['soccer', 'biathlon'], leagues: {} }, known }));
      const d = r.send.find((s) => s.key === 'd:2026-12-15')!;
      expect(d.payload.title).toBe('Ma a SportRadarban');
      expect(d.payload.body).toBe('19:00 Ferencváros – Real Madrid (M4 Sport)\n20:45 Bayern – PSG\nBiatlon Vk, Hochfilzen\n+ még 1 esemény a követett sportágaidban');
    });

    it('csak a követett sportágakból, 8 órakor egyszer; üres napon nincs', () => {
      const r = planPushes(base({ now: at8, todayEvents: day, favs: [], favEvents: [], follow: { items: ['handball'], leagues: {} } }));
      expect(r.send.map((s) => s.payload.body)).toEqual(['12:30 Veszprém – Kielce']);
      expect(planPushes(base({ now: at8, todayEvents: day, favs: [], favEvents: [], follow: { items: ['handball'], leagues: {} }, known: new Set(['d:2026-12-15']) })).send).toEqual([]);
      expect(planPushes(base({ now: at8, todayEvents: day, favs: [], favEvents: [], follow: { items: ['tennis'], leagues: {} } })).send).toEqual([]);
      expect(planPushes(base({ now: new Date('2026-12-15T08:02:00Z'), todayEvents: day, favs: [], favEvents: [], follow: { items: ['handball'], leagues: {} } })).send).toEqual([]);
    });

    it('a mai egész napos kedvenc az összefoglalóban szerepel, összefoglaló nélkül külön jön', () => {
      const bi = day[4]!;
      const k = new Set(['s:bi:2026-12-15T00:00:00Z']);
      const withD = planPushes(base({ now: at8, favs: ['bi'], favEvents: [bi], todayEvents: [], known: k, broadcasts: [] }));
      expect(withD.send.map((s) => [s.key, s.alsoKeys])).toEqual([['d:2026-12-15', ['r:bi']]]);
      const noD = planPushes(base({ now: at8, prefs: { ...DEFAULT_PUSH, digest: false }, favs: ['bi'], favEvents: [bi], known: k, broadcasts: [] }));
      expect(noD.send.map((s) => s.payload.title)).toEqual(['Ma kezdődik: Biatlon Vk, Hochfilzen']);
    });
  });

  it('beállítások tisztítása: hibás érték helyett alapérték', () => {
    expect(cleanPrefs({ lead: 7 as never, quiet: false, digest: 'x' as never })).toEqual({ ...DEFAULT_PUSH, quiet: false });
    expect(cleanPrefs(null)).toEqual(DEFAULT_PUSH);
  });

  it('budapesti óra télen és nyáron', () => {
    expect(budapestHour(new Date('2026-12-15T07:00:00Z'))).toBe(8);
    expect(budapestHour(new Date('2026-07-15T06:00:00Z'))).toBe(8);
    expect(budapestHour(new Date('2026-12-15T23:30:00Z'))).toBe(0);
  });
});

describe('Web Push titkosítás és VAPID', () => {
  it('a titkosított törzset egy független megvalósítás (http_ece) is visszafejti, ha telepítve van', async () => {
    const ua = createECDH('prime256v1');
    ua.generateKeys();
    const auth = randomBytes(16);
    const body = await encryptPayload({ endpoint: 'https://fcm.googleapis.com/x', p256dh: b64u(ua.getPublicKey()), auth: b64u(auth) }, '{"title":"Próba"}');
    // Fejléc: só (16) | rekordméret 4096 | kulcshossz 65 | kulcs
    expect(new DataView(body.buffer, body.byteOffset).getUint32(16)).toBe(4096);
    expect(body[20]).toBe(65);
    let ece: { decrypt: (b: Buffer, o: object) => Buffer } | null = null;
    try {
      ece = createRequire(import.meta.url)('http_ece');
    } catch {
      /* nem függőség: csak kézi ellenőrzéskor (npm i --no-save http_ece) */
    }
    if (ece) expect(ece.decrypt(Buffer.from(body), { version: 'aes128gcm', privateKey: ua, authSecret: auth }).toString()).toBe('{"title":"Próba"}');
  });

  it('a VAPID-aláírás a nyilvános kulccsal ellenőrizhető', async () => {
    const k = (await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify'])) as CryptoKeyPair;
    const jwk = await crypto.subtle.exportKey('jwk', k.privateKey);
    const h = await vapidAuth('https://web.push.apple.com/abc', jwk, 'https://sportradar.example');
    const t = /t=([^,]+)/.exec(h)![1]!;
    const [a, b, c] = t.split('.') as [string, string, string];
    expect(await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, k.publicKey, unb64u(c), new TextEncoder().encode(`${a}.${b}`))).toBe(true);
    expect(JSON.parse(new TextDecoder().decode(unb64u(b))).aud).toBe('https://web.push.apple.com');
    expect(h.endsWith(`k=${vapidPublicKey(jwk)}`)).toBe(true);
    expect(unb64u(vapidPublicKey(jwk)).length).toBe(65);
  });

  it('csak ismert push-szolgáltatásnak küld', () => {
    expect(isPushEndpoint('https://fcm.googleapis.com/fcm/send/abc')).toBe(true);
    expect(isPushEndpoint('https://web.push.apple.com/QF')).toBe(true);
    expect(isPushEndpoint('https://updates.push.services.mozilla.com/wpush/v2/x')).toBe(true);
    expect(isPushEndpoint('https://evil.example/fcm.googleapis.com')).toBe(false);
    expect(isPushEndpoint('http://fcm.googleapis.com/x')).toBe(false);
    expect(isPushEndpoint('nem url')).toBe(false);
  });
});
