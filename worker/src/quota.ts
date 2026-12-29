import type { DbLike } from './shop';

export const QUOTA_READ_ONLY = 80_000;
export const QUOTA_SHUTDOWN = 95_000;
export const WS_BILLING_DIVISOR = 20;

export type QuotaMode = 'active' | 'read_only' | 'shutdown';

// Cloudflare Free Tier counts HTTP & WS upgrade requests 1:1, incoming DO WebSocket
// messages at 20:1, and setWebSocketAutoResponse('ping', 'pong') at 0.
export function computeEffectiveRequests(httpRequests: number, wsMessages: number): number {
  const http = Math.max(0, Math.floor(httpRequests));
  const ws = Math.max(0, Math.floor(wsMessages));
  return http + Math.ceil(ws / WS_BILLING_DIVISOR);
}

export function evaluateQuotaMode(httpRequests: number, wsMessages: number): QuotaMode {
  const effective = computeEffectiveRequests(httpRequests, wsMessages);
  if (effective >= QUOTA_SHUTDOWN) return 'shutdown';
  if (effective >= QUOTA_READ_ONLY) return 'read_only';
  return 'active';
}

export function utcDayKey(nowMs: number): string {
  return new Date(nowMs).toISOString().slice(0, 10);
}

export async function getQuotaStatus(db: DbLike, nowMs: number) {
  const day = utcDayKey(nowMs);
  const row = await db
    .prepare('SELECT http_requests, ws_messages FROM daily_quota WHERE day = ?')
    .bind(day)
    .first<{ http_requests: number; ws_messages: number }>();
  const httpRequests = row?.http_requests ?? 0;
  const wsMessages = row?.ws_messages ?? 0;
  return {
    day,
    httpRequests,
    wsMessages,
    effectiveRequests: computeEffectiveRequests(httpRequests, wsMessages),
    mode: evaluateQuotaMode(httpRequests, wsMessages),
  };
}

export async function recordQuotaUsage(
  db: DbLike,
  nowMs: number,
  deltaHttp: number,
  deltaWs: number,
) {
  const day = utcDayKey(nowMs);
  const dHttp = Math.max(0, Math.floor(deltaHttp));
  const dWs = Math.max(0, Math.floor(deltaWs));
  await db
    .prepare(
      'INSERT INTO daily_quota (day, http_requests, ws_messages) VALUES (?, ?, ?) ON CONFLICT(day) DO UPDATE SET http_requests = http_requests + ?, ws_messages = ws_messages + ?',
    )
    .bind(day, dHttp, dWs, dHttp, dWs)
    .run();
  return getQuotaStatus(db, nowMs);
}
