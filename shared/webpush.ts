/**
 * Web Push küldés külső csomag nélkül, WebCrypto-val (Cloudflare Workers és Node is).
 * - Titkosítás: RFC 8291 (aes128gcm, RFC 8188 egyetlen rekord).
 * - Azonosítás: VAPID, RFC 8292 (ES256 JWT).
 * A VAPID kulcspár egy JWK-ban (d, x, y) titokként tárolódik: VAPID_PRIVATE_JWK.
 */

export interface PushSubscriptionKeys {
  endpoint: string;
  p256dh: string;
  auth: string;
}

const enc = new TextEncoder();
type Bytes = Uint8Array<ArrayBuffer>;

export function b64u(bytes: ArrayBuffer | Uint8Array): string {
  const a = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  let s = '';
  for (const b of a) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function unb64u(s: string): Bytes {
  const p = s.replace(/-/g, '+').replace(/_/g, '/');
  const bin = atob(p + '='.repeat((4 - (p.length % 4)) % 4));
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

function concat(...parts: Uint8Array[]): Bytes {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let o = 0;
  for (const p of parts) {
    out.set(p, o);
    o += p.length;
  }
  return out;
}

async function hmac(key: Bytes, data: Bytes): Promise<Bytes> {
  const k = await crypto.subtle.importKey('raw', key, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return new Uint8Array(await crypto.subtle.sign('HMAC', k, data));
}

/** A JWK nyilvános fele nyers (65 bájtos, 0x04-gyel kezdődő) alakban: ezt kapja a böngésző applicationServerKey-ként. */
export function vapidPublicKey(jwk: JsonWebKey): string {
  return b64u(concat(new Uint8Array([4]), unb64u(jwk.x!), unb64u(jwk.y!)));
}

/** Tesztekhez: rögzített só és ideiglenes kulcspár adható. */
export interface EncryptOpts {
  salt?: Bytes;
  serverKeys?: CryptoKeyPair;
}

/** RFC 8291: a teljes kérés-törzs (fejléc + titkosított rekord). */
export async function encryptPayload(sub: PushSubscriptionKeys, plaintext: string, opts: EncryptOpts = {}): Promise<Bytes> {
  const uaPublic = unb64u(sub.p256dh);
  const authSecret = unb64u(sub.auth);
  const salt = opts.salt ?? crypto.getRandomValues(new Uint8Array(16));
  const as = opts.serverKeys ?? ((await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits'])) as CryptoKeyPair);
  const asPublic = new Uint8Array((await crypto.subtle.exportKey('raw', as.publicKey)) as ArrayBuffer);
  const uaKey = await crypto.subtle.importKey('raw', uaPublic, { name: 'ECDH', namedCurve: 'P-256' }, false, []);
  const ecdh = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: uaKey } as unknown as Parameters<typeof crypto.subtle.deriveBits>[0], as.privateKey, 256));

  const prkKey = await hmac(authSecret, ecdh);
  const ikm = await hmac(prkKey, concat(enc.encode('WebPush: info\0'), uaPublic, asPublic, new Uint8Array([1])));
  const prk = await hmac(salt, ikm);
  const cek = (await hmac(prk, concat(enc.encode('Content-Encoding: aes128gcm\0'), new Uint8Array([1])))).slice(0, 16);
  const nonce = (await hmac(prk, concat(enc.encode('Content-Encoding: nonce\0'), new Uint8Array([1])))).slice(0, 12);

  const key = await crypto.subtle.importKey('raw', cek, 'AES-GCM', false, ['encrypt']);
  const record = concat(enc.encode(plaintext), new Uint8Array([2]));
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce }, key, record));

  const rs = new Uint8Array(4);
  new DataView(rs.buffer).setUint32(0, 4096);
  return concat(salt, rs, new Uint8Array([asPublic.length]), asPublic, ct);
}

/** RFC 8292: „vapid t=…, k=…” fejléc az adott push-szolgáltatáshoz. */
export async function vapidAuth(endpoint: string, jwk: JsonWebKey, subject: string, now = Date.now()): Promise<string> {
  const aud = new URL(endpoint).origin;
  const header = b64u(enc.encode(JSON.stringify({ typ: 'JWT', alg: 'ES256' })));
  const claims = b64u(enc.encode(JSON.stringify({ aud, exp: Math.floor(now / 1000) + 12 * 3600, sub: subject })));
  const key = await crypto.subtle.importKey('jwk', { kty: 'EC', crv: 'P-256', d: jwk.d, x: jwk.x, y: jwk.y }, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, enc.encode(`${header}.${claims}`));
  return `vapid t=${header}.${claims}.${b64u(sig)}, k=${vapidPublicKey(jwk)}`;
}

/** Csak ismert push-szolgáltatásnak küldünk (különben a végpont-mezővel bárki tetszőleges címre küldethetne kérést). */
const PUSH_HOSTS = [/^fcm\.googleapis\.com$/, /^android\.googleapis\.com$/, /(^|\.)push\.apple\.com$/, /^updates\.push\.services\.mozilla\.com$/, /(^|\.)notify\.windows\.com$/];
export function isPushEndpoint(endpoint: string): boolean {
  try {
    const u = new URL(endpoint);
    return u.protocol === 'https:' && PUSH_HOSTS.some((r) => r.test(u.hostname));
  } catch {
    return false;
  }
}

export interface SendResult {
  status: number;
  /** 404/410: a feliratkozás megszűnt, törölni kell. */
  gone: boolean;
}

export async function sendPush(
  sub: PushSubscriptionKeys,
  payload: unknown,
  jwk: JsonWebKey,
  opts: { subject: string; ttl?: number; urgency?: 'normal' | 'high'; topic?: string; fetcher?: typeof fetch },
): Promise<SendResult> {
  const body = await encryptPayload(sub, JSON.stringify(payload));
  const headers: Record<string, string> = {
    authorization: await vapidAuth(sub.endpoint, jwk, opts.subject),
    'content-encoding': 'aes128gcm',
    'content-type': 'application/octet-stream',
    ttl: String(opts.ttl ?? 3600),
    urgency: opts.urgency ?? 'normal',
  };
  // A Topic legfeljebb 32 URL-biztos karakter: az azonos témájú, még ki nem kézbesített értesítést az újabb felülírja.
  if (opts.topic) headers.topic = opts.topic.replace(/[^A-Za-z0-9_-]/g, '').slice(0, 32);
  const r = await (opts.fetcher ?? fetch)(sub.endpoint, { method: 'POST', headers, body, signal: AbortSignal.timeout(10_000) });
  return { status: r.status, gone: r.status === 404 || r.status === 410 };
}
