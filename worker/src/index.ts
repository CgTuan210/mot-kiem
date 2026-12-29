import {
  buildTelegramAuthorizeUrl,
  computePkceChallenge,
  exchangeTelegramCode,
  generateRandomBase64Url,
  signSessionToken,
  verifyOidcIdToken,
  verifySessionToken,
} from './auth';
import {
  buyCosmeticSkin,
  buyEquipment,
  buyScythe,
  claimStageClear,
  ensureUserRows,
  getPlayerProfile,
  saveCloudProgress,
  selectStarterCharacter,
  unlockCharacter,
} from './shop';

import { getQuotaStatus, recordQuotaUsage } from './quota';
import { isLobbyRoomId, VALID_LOBBY_ROOMS } from './lobby-room';
export { LobbyRoom } from './lobby-room';

export interface Env {
  DB: D1Database;
  LOBBY_ROOM: DurableObjectNamespace;
  APP_ORIGIN: string;
  TELEGRAM_OIDC_ISSUER: string;
  TELEGRAM_CLIENT_ID?: string;
  TELEGRAM_CLIENT_SECRET?: string;
  SESSION_SECRET?: string;
}

const SESSION_COOKIE = 'motkiem_session';
const SESSION_TTL_SEC = 60 * 60 * 24 * 7;
export const POTION_HEAL_PRICE = 1_500;
const MAX_POTION_HEAL = 10;

interface DiscoveryDoc {
  authorization_endpoint: string;
  token_endpoint: string;
  jwks_uri: string;
}

const IOS_OAUTH_REDIRECT = 'motkiem://auth';
const EXTRA_ALLOWED_ORIGINS = [
  'https://mot-kiem.motkiem.workers.dev',
  'capacitor://localhost',
  'https://localhost',
  'http://localhost:5173',
];

function corsHeaders(env: Env, request?: Request): Record<string, string> {
  const reqOrigin = request?.headers.get('origin') ?? '';
  const allowed = reqOrigin && (reqOrigin === env.APP_ORIGIN || EXTRA_ALLOWED_ORIGINS.includes(reqOrigin))
    ? reqOrigin
    : env.APP_ORIGIN;
  return {
    'access-control-allow-origin': allowed,
    'access-control-allow-credentials': 'true',
    'access-control-allow-headers': 'content-type, authorization',
    'access-control-allow-methods': 'GET, POST, PUT, OPTIONS',
    vary: 'Origin',
  };
}

function json(env: Env, body: unknown, status = 200, request?: Request): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', ...corsHeaders(env, request) },
  });
}

function extractToken(request: Request): string | null {
  const auth = request.headers.get('authorization');
  if (auth?.startsWith('Bearer ')) return auth.slice(7).trim() || null;
  const cookie = request.headers.get('cookie');
  if (!cookie) return null;
  for (const part of cookie.split(';')) {
    const [k, ...rest] = part.trim().split('=');
    if (k === SESSION_COOKIE) return decodeURIComponent(rest.join('=')) || null;
  }
  return null;
}

async function fetchDiscovery(issuer: string): Promise<DiscoveryDoc> {
  const url = `${issuer.replace(/\/$/, '')}/.well-known/openid-configuration`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`oidc_discovery_failed:${res.status}`);
  return (await res.json()) as DiscoveryDoc;
}

async function readJsonBody(request: Request): Promise<Record<string, unknown> | null> {
  const len = Number(request.headers.get('content-length') ?? '0');
  if (len > 128 * 1024) return null;
  try {
    const parsed = await request.json();
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    const reply = (body: unknown, status = 200) => json(env, body, status, request);
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: corsHeaders(env, request) });
    }

    try {
      if (url.pathname === '/api/health' && request.method === 'GET') {
        return reply( { ok: true, service: 'mot-kiem-api' });
      }

      if (url.pathname === '/api/auth/telegram/start' && request.method === 'GET') {
        if (!env.TELEGRAM_CLIENT_ID || !env.SESSION_SECRET) {
          return reply( { ok: false, error: 'oauth_not_configured' }, 503);
        }
        const discovery = await fetchDiscovery(env.TELEGRAM_OIDC_ISSUER);
        const state = generateRandomBase64Url(24);
        const codeVerifier = generateRandomBase64Url(32);
        const nonce = generateRandomBase64Url(16);
        const codeChallenge = await computePkceChallenge(codeVerifier);
        const redirectUri = `${url.origin}/api/auth/telegram/callback`;
        const redirectTo = url.searchParams.get('app') === 'ios' ? IOS_OAUTH_REDIRECT : env.APP_ORIGIN;
        const expiresAt = Date.now() + 10 * 60 * 1000;

        await env.DB.prepare(
          'INSERT INTO oauth_states (state, code_verifier, nonce, redirect_to, expires_at) VALUES (?, ?, ?, ?, ?)',
        )
          .bind(state, codeVerifier, nonce, redirectTo, expiresAt)
          .run();

        const authorizeUrl = buildTelegramAuthorizeUrl({
          authorizationEndpoint: discovery.authorization_endpoint,
          clientId: env.TELEGRAM_CLIENT_ID,
          redirectUri,
          state,
          codeChallenge,
          nonce,
        });
        return Response.redirect(authorizeUrl, 302);
      }

      if (url.pathname === '/api/auth/telegram/callback' && request.method === 'GET') {
        if (!env.TELEGRAM_CLIENT_ID || !env.TELEGRAM_CLIENT_SECRET || !env.SESSION_SECRET) {
          return reply( { ok: false, error: 'oauth_not_configured' }, 503);
        }
        const code = url.searchParams.get('code') ?? '';
        const state = url.searchParams.get('state') ?? '';
        if (!code || !state) return reply( { ok: false, error: 'missing_oauth_params' }, 400);

        const row = await env.DB.prepare(
          'SELECT code_verifier, nonce, redirect_to, expires_at FROM oauth_states WHERE state = ?',
        )
          .bind(state)
          .first<{ code_verifier: string; nonce: string; redirect_to: string; expires_at: number }>();
        await env.DB.prepare('DELETE FROM oauth_states WHERE state = ?').bind(state).run();

        if (!row || row.expires_at < Date.now()) {
          return reply( { ok: false, error: 'invalid_oauth_state' }, 400);
        }

        const discovery = await fetchDiscovery(env.TELEGRAM_OIDC_ISSUER);
        const redirectUri = `${url.origin}/api/auth/telegram/callback`;
        const tokens = await exchangeTelegramCode({
          tokenEndpoint: discovery.token_endpoint,
          code,
          clientId: env.TELEGRAM_CLIENT_ID,
          clientSecret: env.TELEGRAM_CLIENT_SECRET,
          redirectUri,
          codeVerifier: row.code_verifier,
        });
        if (!tokens) return reply( { ok: false, error: 'token_exchange_failed' }, 401);

        const jwksRes = await fetch(discovery.jwks_uri);
        if (!jwksRes.ok) return reply( { ok: false, error: 'jwks_fetch_failed' }, 502);
        const jwks = (await jwksRes.json()) as { keys: JsonWebKey[] };

        const verified = await verifyOidcIdToken(tokens.id_token, {
          issuer: env.TELEGRAM_OIDC_ISSUER,
          clientId: env.TELEGRAM_CLIENT_ID,
          expectedNonce: row.nonce,
          jwks,
        });
        if (!verified) return reply( { ok: false, error: 'invalid_id_token' }, 401);

        const nowMs = Date.now();
        let user = await env.DB.prepare('SELECT id, display_name FROM users WHERE telegram_sub = ?')
          .bind(verified.sub)
          .first<{ id: string; display_name: string }>();
        if (!user) {
          const newId = crypto.randomUUID();
          await env.DB.prepare(
            'INSERT INTO users (id, telegram_sub, telegram_id, display_name, created_at) VALUES (?, ?, ?, ?, ?)',
          )
            .bind(newId, verified.sub, verified.telegramId ?? null, verified.name, nowMs)
            .run();
          user = { id: newId, display_name: verified.name };
        }
        await ensureUserRows(env.DB, user.id, nowMs);

        const sessionToken = await signSessionToken(
          { uid: user.id, name: user.display_name, exp: Math.floor(nowMs / 1000) + SESSION_TTL_SEC },
          env.SESSION_SECRET,
        );

        const targetBase = row.redirect_to === IOS_OAUTH_REDIRECT ? IOS_OAUTH_REDIRECT : env.APP_ORIGIN;
        const dest = new URL(targetBase);
        dest.hash = `session=${encodeURIComponent(sessionToken)}`;
        return new Response(null, {
          status: 302,
          headers: {
            location: dest.toString(),
            'set-cookie': `${SESSION_COOKIE}=${encodeURIComponent(sessionToken)}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${SESSION_TTL_SEC}`,
          },
        });
      }

      // Public lobby status (tracks quota mode without exposing private user data).
      if (url.pathname === '/api/lobby/status' && request.method === 'GET') {
        const quota = await getQuotaStatus(env.DB, Date.now());
        return reply( { ok: true, mode: quota.mode, effectiveRequests: quota.effectiveRequests, rooms: VALID_LOBBY_ROOMS });
      }

      // All remaining routes require a valid session token.
      if (!env.SESSION_SECRET) {
        return reply( { ok: false, error: 'session_secret_missing' }, 503);
      }
      const wsToken = url.pathname === '/api/lobby/ws' ? url.searchParams.get('token') : null;
      const token = extractToken(request) ?? wsToken;
      const session = token ? await verifySessionToken(token, env.SESSION_SECRET) : null;
      if (!session) return reply( { ok: false, error: 'unauthorized' }, 401);

      const nowMs = Date.now();

      if (url.pathname === '/api/lobby/ws' && request.method === 'GET') {
        const room = url.searchParams.get('room') ?? 'room-1';
        if (!isLobbyRoomId(room)) return reply( { ok: false, error: 'invalid_room' }, 400);
        const quota = await recordQuotaUsage(env.DB, nowMs, 1, 0);
        if (quota.mode === 'shutdown') return reply( { ok: false, error: 'lobby_shutdown' }, 503);
        const profile = await getPlayerProfile(env.DB, session.uid);
        if (!profile) return reply( { ok: false, error: 'user_not_found' }, 404);
        const requestedChar = url.searchParams.get('character') ?? profile.starterCharacter ?? 'knight';
        const verifiedChar = profile.unlockedCharacters.includes(requestedChar as never)
          ? requestedChar
          : (profile.starterCharacter ?? 'knight');
        const requestedWeapon = url.searchParams.get('weapon') ?? 'sword';
        const fwdHeaders = new Headers(request.headers);
        fwdHeaders.set('x-uid', session.uid);
        fwdHeaders.set('x-name', encodeURIComponent(profile.displayName));
        fwdHeaders.set('x-character', verifiedChar);
        fwdHeaders.set('x-weapon', requestedWeapon);
        fwdHeaders.set('x-quota-mode', quota.mode);
        const stub = env.LOBBY_ROOM.getByName(room);
        return stub.fetch(new Request(request.url, { method: 'GET', headers: fwdHeaders }));
      }

      if (url.pathname === '/api/shop/potion' && request.method === 'POST') {
        const quota = await getQuotaStatus(env.DB, nowMs);
        if (quota.mode === 'shutdown') return reply( { ok: false, error: 'lobby_shutdown' }, 503);
        const existing = await env.DB.prepare(
          "SELECT quantity FROM inventory WHERE user_id = ? AND item_type = 'potion' AND item_id = 'heal'",
        )
          .bind(session.uid)
          .first<{ quantity: number }>();
        const curQty = existing?.quantity ?? 0;
        if (curQty >= MAX_POTION_HEAL) return reply( { ok: false, error: 'inventory_full' }, 409);
        const debit = await env.DB.prepare('UPDATE wallets SET xu = xu - ?, updated_at = ? WHERE user_id = ? AND xu >= ?')
          .bind(POTION_HEAL_PRICE, nowMs, session.uid, POTION_HEAL_PRICE)
          .run();
        if (debit.meta.changes === 0) return reply( { ok: false, error: 'insufficient_xu' }, 402);
        await env.DB.prepare(
          "INSERT INTO inventory (user_id, item_type, item_id, quantity, acquired_at) VALUES (?, 'potion', 'heal', 1, ?) ON CONFLICT(user_id, item_type, item_id) DO UPDATE SET quantity = quantity + 1",
        )
          .bind(session.uid, nowMs)
          .run();
        const wallet = await env.DB.prepare('SELECT xu FROM wallets WHERE user_id = ?').bind(session.uid).first<{ xu: number }>();
        return reply( { ok: true, xu: wallet?.xu ?? 0, quantity: curQty + 1 });
      }

      if (url.pathname === '/api/shop/scythe' && request.method === 'POST') {
        const result = await buyScythe(env.DB, session.uid, nowMs);
        if (!result.ok) return reply( { ok: false, error: result.error }, result.status);
        return reply( result);
      }

      if (url.pathname === '/api/shop/cosmetic' && request.method === 'POST') {
        const body = await readJsonBody(request);
        if (!body) return reply( { ok: false, error: 'invalid_body' }, 400);
        const result = await buyCosmeticSkin(env.DB, session.uid, body.cosmeticId, nowMs);
        if (!result.ok) return reply( { ok: false, error: result.error }, result.status);
        return reply( result);
      }

      if (url.pathname === '/api/shop/equipment' && request.method === 'POST') {
        const body = await readJsonBody(request);
        if (!body) return reply( { ok: false, error: 'invalid_body' }, 400);
        const result = await buyEquipment(env.DB, session.uid, body.kind, body.itemId, nowMs);
        if (!result.ok) return reply( { ok: false, error: result.error }, result.status);
        return reply( result);
      }

      if (url.pathname === '/api/me' && request.method === 'GET') {
        const profile = await getPlayerProfile(env.DB, session.uid);
        if (!profile) return reply( { ok: false, error: 'user_not_found' }, 404);
        return reply( { ok: true, profile });
      }

      if (url.pathname === '/api/save' && request.method === 'GET') {
        const profile = await getPlayerProfile(env.DB, session.uid);
        if (!profile) return reply( { ok: false, error: 'user_not_found' }, 404);
        return reply( {
          ok: true,
          version: profile.saveVersion,
          dataJson: profile.dataJson,
          xu: profile.xu,
          starterCharacter: profile.starterCharacter,
          unlockedCharacters: profile.unlockedCharacters,
        });
      }

      if (url.pathname === '/api/save' && request.method === 'PUT') {
        const body = await readJsonBody(request);
        if (!body) return reply( { ok: false, error: 'invalid_body' }, 400);
        const result = await saveCloudProgress(env.DB, session.uid, body.dataJson, body.version, nowMs);
        if (!result.ok) return reply( { ok: false, error: result.error }, result.status);
        return reply( result);
      }

      if (url.pathname === '/api/stage-clear' && request.method === 'POST') {
        const body = await readJsonBody(request);
        if (!body) return reply({ ok: false, error: 'invalid_body' }, 400);
        const runId = body.runId;
        if (runId !== undefined && (typeof runId !== 'string' || !/^[a-f0-9-]{36}$/.test(runId))) {
          return reply({ ok: false, error: 'invalid_run_id' }, 400);
        }
        const result = await claimStageClear(env.DB, session.uid, body.stageIndex, nowMs, undefined, runId);
        if (!result.ok) return reply({ ok: false, error: result.error }, result.status);
        return reply(result);
      }

      if (url.pathname === '/api/character/starter' && request.method === 'POST') {
        const body = await readJsonBody(request);
        if (!body) return reply( { ok: false, error: 'invalid_body' }, 400);
        const result = await selectStarterCharacter(env.DB, session.uid, body.characterId, nowMs);
        if (!result.ok) return reply( { ok: false, error: result.error }, result.status);
        return reply( result);
      }

      if (url.pathname === '/api/character/unlock' && request.method === 'POST') {
        const body = await readJsonBody(request);
        if (!body) return reply( { ok: false, error: 'invalid_body' }, 400);
        const result = await unlockCharacter(env.DB, session.uid, body.characterId, nowMs);
        if (!result.ok) return reply( { ok: false, error: result.error }, result.status);
        return reply( result);
      }

      return reply( { ok: false, error: 'not_found' }, 404);
    } catch (err) {
      console.error(JSON.stringify({ event: 'worker_error', path: url.pathname, message: err instanceof Error ? err.message : String(err) }));
      return reply( { ok: false, error: 'internal_error' }, 500);
    }
  },
};
