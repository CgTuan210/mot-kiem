const enc = new TextEncoder();
const dec = new TextDecoder();

export function base64UrlEncode(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function base64UrlDecode(str: string): Uint8Array {
  const padded = str.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (str.length % 4)) % 4);
  const binary = atob(padded);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) out[i] = binary.charCodeAt(i);
  return out;
}

export function generateRandomBase64Url(bytes = 32): string {
  const buf = new Uint8Array(bytes);
  crypto.getRandomValues(buf);
  return base64UrlEncode(buf);
}

export async function computePkceChallenge(verifier: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', enc.encode(verifier));
  return base64UrlEncode(new Uint8Array(digest));
}

export interface SessionPayload {
  uid: string;
  name: string;
  exp: number;
}

async function importHmacKey(secret: string): Promise<CryptoKey> {
  return crypto.subtle.importKey(
    'raw',
    enc.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign', 'verify'],
  );
}

export async function signSessionToken(payload: SessionPayload, secret: string): Promise<string> {
  const body = base64UrlEncode(enc.encode(JSON.stringify(payload)));
  const key = await importHmacKey(secret);
  const sig = new Uint8Array(await crypto.subtle.sign('HMAC', key, enc.encode(body)));
  return `${body}.${base64UrlEncode(sig)}`;
}

export async function verifySessionToken(
  token: string,
  secret: string,
  nowSec = Math.floor(Date.now() / 1000),
): Promise<SessionPayload | null> {
  const dot = token.indexOf('.');
  if (dot <= 0 || token.indexOf('.', dot + 1) !== -1) return null;
  const body = token.slice(0, dot);
  const sigB64 = token.slice(dot + 1);
  try {
    const sig = base64UrlDecode(sigB64);
    const key = await importHmacKey(secret);
    const valid = await crypto.subtle.verify('HMAC', key, sig, enc.encode(body));
    if (!valid) return null;
    const payload = JSON.parse(dec.decode(base64UrlDecode(body))) as Partial<SessionPayload>;
    if (
      typeof payload.uid !== 'string' ||
      !payload.uid ||
      typeof payload.name !== 'string' ||
      typeof payload.exp !== 'number' ||
      payload.exp < nowSec
    ) {
      return null;
    }
    return { uid: payload.uid, name: payload.name, exp: payload.exp };
  } catch {
    return null;
  }
}

export interface VerifiedIdToken {
  sub: string;
  telegramId?: string;
  name: string;
  iss: string;
  aud: string;
  exp: number;
  nonce?: string;
}

interface JwkWithMeta extends JsonWebKey {
  kid?: string;
  alg?: string;
}

export async function verifyOidcIdToken(
  idToken: string,
  opts: {
    issuer: string;
    clientId: string;
    expectedNonce?: string;
    jwks: { keys: JwkWithMeta[] };
    nowSec?: number;
  },
): Promise<VerifiedIdToken | null> {
  const parts = idToken.split('.');
  if (parts.length !== 3) return null;
  const [headerB64, payloadB64, sigB64] = parts;
  const nowSec = opts.nowSec ?? Math.floor(Date.now() / 1000);

  try {
    const header = JSON.parse(dec.decode(base64UrlDecode(headerB64))) as { alg?: string; kid?: string };
    const alg = header.alg;
    if (alg !== 'RS256' && alg !== 'ES256') return null;

    const candidates = header.kid
      ? opts.jwks.keys.filter((k) => k.kid === header.kid)
      : opts.jwks.keys;
    if (candidates.length === 0) return null;

    const signingInput = enc.encode(`${headerB64}.${payloadB64}`);
    const sig = base64UrlDecode(sigB64);

    let verified = false;
    for (const jwk of candidates) {
      if (alg === 'RS256' && jwk.kty === 'RSA') {
        const key = await crypto.subtle.importKey(
          'jwk',
          jwk,
          { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
          false,
          ['verify'],
        );
        if (await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, sig, signingInput)) {
          verified = true;
          break;
        }
      } else if (alg === 'ES256' && jwk.kty === 'EC' && jwk.crv === 'P-256') {
        const key = await crypto.subtle.importKey(
          'jwk',
          jwk,
          { name: 'ECDSA', namedCurve: 'P-256' },
          false,
          ['verify'],
        );
        if (await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, key, sig, signingInput)) {
          verified = true;
          break;
        }
      }
    }
    if (!verified) return null;

    const claims = JSON.parse(dec.decode(base64UrlDecode(payloadB64))) as Record<string, unknown>;
    const iss = typeof claims.iss === 'string' ? claims.iss.replace(/\/$/, '') : '';
    const expectedIss = opts.issuer.replace(/\/$/, '');
    if (iss !== expectedIss) return null;

    const aud = claims.aud;
    const audOk = aud === opts.clientId || (Array.isArray(aud) && aud.includes(opts.clientId));
    if (!audOk) return null;

    const exp = typeof claims.exp === 'number' ? claims.exp : 0;
    // Allow slight clock skew because Telegram ID tokens can be short-lived (~30s).
    if (exp + 10 < nowSec) return null;

    if (opts.expectedNonce !== undefined && claims.nonce !== opts.expectedNonce) return null;

    const sub = typeof claims.sub === 'string' ? claims.sub : '';
    if (!sub) return null;

    const rawName = claims.name ?? claims.preferred_username ?? claims.first_name ?? 'Lữ khách';
    const name = String(rawName).slice(0, 32).trim() || 'Lữ khách';
    const telegramId = claims.id !== undefined ? String(claims.id) : undefined;

    return {
      sub,
      telegramId,
      name,
      iss,
      aud: opts.clientId,
      exp,
      nonce: typeof claims.nonce === 'string' ? claims.nonce : undefined,
    };
  } catch {
    return null;
  }
}

export function buildTelegramAuthorizeUrl(opts: {
  authorizationEndpoint: string;
  clientId: string;
  redirectUri: string;
  state: string;
  codeChallenge: string;
  nonce: string;
}): string {
  const url = new URL(opts.authorizationEndpoint);
  url.searchParams.set('client_id', opts.clientId);
  url.searchParams.set('redirect_uri', opts.redirectUri);
  url.searchParams.set('response_type', 'code');
  url.searchParams.set('scope', 'openid profile');
  url.searchParams.set('state', opts.state);
  url.searchParams.set('nonce', opts.nonce);
  url.searchParams.set('code_challenge', opts.codeChallenge);
  url.searchParams.set('code_challenge_method', 'S256');
  return url.toString();
}

export async function exchangeTelegramCode(opts: {
  tokenEndpoint: string;
  code: string;
  clientId: string;
  clientSecret: string;
  redirectUri: string;
  codeVerifier: string;
  fetchImpl?: typeof fetch;
}): Promise<{ id_token: string; access_token?: string } | null> {
  const doFetch = opts.fetchImpl ?? fetch;
  const body = new URLSearchParams({
    grant_type: 'authorization_code',
    code: opts.code,
    client_id: opts.clientId,
    client_secret: opts.clientSecret,
    redirect_uri: opts.redirectUri,
    code_verifier: opts.codeVerifier,
  });
  const res = await doFetch(opts.tokenEndpoint, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: body.toString(),
  });
  if (!res.ok) return null;
  const json = (await res.json()) as { id_token?: unknown };
  if (typeof json.id_token !== 'string' || !json.id_token) return null;
  return { id_token: json.id_token };
}
