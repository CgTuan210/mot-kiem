import { DurableObject } from 'cloudflare:workers';
import type { CharacterId } from './economy';
import { filterProfanity } from './profanity';
import { getQuotaStatus, recordQuotaUsage, type QuotaMode } from './quota';
import type { Env } from './index';

export const VALID_LOBBY_ROOMS = ['room-1', 'room-2'] as const;
export type LobbyRoomId = (typeof VALID_LOBBY_ROOMS)[number];

export const MAX_ROOM_PLAYERS = 8;
export const POS_SYNC_INTERVAL_MS = 250; // max 4 Hz
export const CHAT_COOLDOWN_MS = 1_000; // max 1 msg / sec
export const REPORT_WINDOW_MS = 24 * 60 * 60 * 1000;
export const REPORTS_TO_MUTE = 3;
export const MUTE_DURATION_MS = 10 * 60 * 1000;
export const LOBBY_MIN_X = 0;
export const LOBBY_MAX_X = 1600;

export function isLobbyRoomId(val: unknown): val is LobbyRoomId {
  return typeof val === 'string' && (VALID_LOBBY_ROOMS as readonly string[]).includes(val);
}

export interface LobbyPlayerState {
  uid: string;
  name: string;
  characterId: CharacterId;
  weaponId: string;
  x: number;
  face: -1 | 1;
  pose: string;
  lastMoveAt: number;
  lastChatAt: number;
}

export type PublicLobbyPlayer = Pick<
  LobbyPlayerState,
  'uid' | 'name' | 'characterId' | 'weaponId' | 'x' | 'face' | 'pose'
>;

export class LobbyRoomCore {
  readonly players = new Map<string, LobbyPlayerState>();
  readonly reports = new Map<string, Map<string, number>>();
  readonly mutes = new Map<string, number>();
  private quotaMode: QuotaMode = 'active';

  setQuotaMode(mode: QuotaMode) {
    this.quotaMode = mode;
  }

  getQuotaMode(): QuotaMode {
    return this.quotaMode;
  }

  snapshot(): PublicLobbyPlayer[] {
    return Array.from(this.players.values()).map((p) => ({
      uid: p.uid,
      name: p.name,
      characterId: p.characterId,
      weaponId: p.weaponId,
      x: p.x,
      face: p.face,
      pose: p.pose,
    }));
  }

  join(
    p: { uid: string; name: string; characterId: CharacterId; weaponId?: string; x?: number },
    nowMs: number,
  ): { ok: true; player: PublicLobbyPlayer; snapshot: PublicLobbyPlayer[] } | { ok: false; error: string } {
    if (this.quotaMode === 'shutdown') return { ok: false, error: 'lobby_shutdown' };
    if (!this.players.has(p.uid) && this.players.size >= MAX_ROOM_PLAYERS) {
      return { ok: false, error: 'room_full' };
    }
    const clampedX = Math.max(LOBBY_MIN_X, Math.min(LOBBY_MAX_X, Math.round(p.x ?? 80)));
    const state: LobbyPlayerState = {
      uid: p.uid,
      name: p.name.slice(0, 32).trim() || 'Lữ khách',
      characterId: p.characterId,
      weaponId: p.weaponId ?? 'sword',
      x: clampedX,
      face: 1,
      pose: 'idle0',
      lastMoveAt: nowMs - POS_SYNC_INTERVAL_MS,
      lastChatAt: nowMs - CHAT_COOLDOWN_MS,
    };
    this.players.set(p.uid, state);
    return {
      ok: true,
      player: {
        uid: state.uid,
        name: state.name,
        characterId: state.characterId,
        weaponId: state.weaponId,
        x: state.x,
        face: state.face,
        pose: state.pose,
      },
      snapshot: this.snapshot(),
    };
  }

  leave(uid: string): boolean {
    return this.players.delete(uid);
  }

  move(
    uid: string,
    x: number,
    face: -1 | 1,
    pose: string,
    nowMs: number,
  ):
    | { ok: true; broadcast: false }
    | { ok: true; broadcast: true; state: PublicLobbyPlayer }
    | { ok: false; error: string } {
    if (this.quotaMode !== 'active') return { ok: false, error: 'read_only' };
    const p = this.players.get(uid);
    if (!p) return { ok: false, error: 'not_in_room' };
    if (!Number.isFinite(x)) return { ok: false, error: 'invalid_position' };
    const safeFace: -1 | 1 = face < 0 ? -1 : 1;
    const safePose = (typeof pose === 'string' && pose.length <= 24 ? pose : 'idle0');
    const roundedX = Math.max(LOBBY_MIN_X, Math.min(LOBBY_MAX_X, Math.round(x)));
    if (nowMs - p.lastMoveAt < POS_SYNC_INTERVAL_MS) return { ok: true, broadcast: false };
    if (roundedX === p.x && safeFace === p.face && safePose === p.pose) return { ok: true, broadcast: false };
    p.x = roundedX;
    p.face = safeFace;
    p.pose = safePose;
    p.lastMoveAt = nowMs;
    return {
      ok: true,
      broadcast: true,
      state: {
        uid: p.uid,
        name: p.name,
        characterId: p.characterId,
        weaponId: p.weaponId,
        x: p.x,
        face: p.face,
        pose: p.pose,
      },
    };
  }

  chat(
    uid: string,
    rawText: string,
    nowMs: number,
  ):
    | { ok: true; message: { uid: string; name: string; text: string; ts: number }; censored: boolean }
    | { ok: false; error: string; mutedUntil?: number } {
    if (this.quotaMode !== 'active') return { ok: false, error: 'read_only' };
    const p = this.players.get(uid);
    if (!p) return { ok: false, error: 'not_in_room' };
    const mutedUntil = this.mutes.get(uid) ?? 0;
    if (mutedUntil > nowMs) return { ok: false, error: 'muted', mutedUntil };
    if (mutedUntil > 0) this.mutes.delete(uid);
    if (nowMs - p.lastChatAt < CHAT_COOLDOWN_MS) return { ok: false, error: 'rate_limited' };
    const filtered = filterProfanity(typeof rawText === 'string' ? rawText : '');
    if (!filtered.text) return { ok: false, error: 'empty_message' };
    p.lastChatAt = nowMs;
    return {
      ok: true,
      censored: filtered.censored,
      message: { uid: p.uid, name: p.name, text: filtered.text, ts: nowMs },
    };
  }

  report(
    reporterUid: string,
    targetUid: string,
    nowMs: number,
  ): { ok: true; reportCount: number; muted: boolean; mutedUntil?: number } | { ok: false; error: string } {
    if (this.quotaMode !== 'active') return { ok: false, error: 'read_only' };
    if (!reporterUid || !targetUid) return { ok: false, error: 'invalid_target' };
    if (reporterUid === targetUid) return { ok: false, error: 'self_report' };
    let bucket = this.reports.get(targetUid);
    if (!bucket) {
      bucket = new Map();
      this.reports.set(targetUid, bucket);
    }
    const cutoff = nowMs - REPORT_WINDOW_MS;
    for (const [rep, ts] of bucket.entries()) {
      if (ts < cutoff) bucket.delete(rep);
    }
    bucket.set(reporterUid, nowMs);
    const count = bucket.size;
    if (count >= REPORTS_TO_MUTE) {
      const mutedUntil = nowMs + MUTE_DURATION_MS;
      this.mutes.set(targetUid, mutedUntil);
      this.reports.delete(targetUid);
      return { ok: true, reportCount: count, muted: true, mutedUntil };
    }
    return { ok: true, reportCount: count, muted: false };
  }
}

export class LobbyRoom extends DurableObject<Env> {
  private readonly core = new LobbyRoomCore();
  private pendingWsDelta = 0;

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    this.ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));
  }

  private broadcast(payload: unknown, excludeUid?: string) {
    const encoded = JSON.stringify(payload);
    for (const ws of this.ctx.getWebSockets()) {
      const tags = this.ctx.getTags(ws);
      if (excludeUid && tags[0] === excludeUid) continue;
      try {
        ws.send(encoded);
      } catch {
        // Closed socket cleanup happens in webSocketClose.
      }
    }
  }

  private async syncQuota(nowMs: number, deltaHttp: number, deltaWs: number): Promise<QuotaMode> {
    if (deltaHttp > 0 || deltaWs > 0) {
      const status = await recordQuotaUsage(this.env.DB, nowMs, deltaHttp, deltaWs);
      this.core.setQuotaMode(status.mode);
      return status.mode;
    }
    const status = await getQuotaStatus(this.env.DB, nowMs);
    this.core.setQuotaMode(status.mode);
    return status.mode;
  }

  async fetch(request: Request): Promise<Response> {
    if (request.headers.get('upgrade')?.toLowerCase() !== 'websocket') {
      return Response.json({ ok: true, count: this.core.players.size, mode: this.core.getQuotaMode() });
    }
    const uid = request.headers.get('x-uid') ?? '';
    const name = decodeURIComponent(request.headers.get('x-name') ?? 'Lữ khách');
    const characterId = (request.headers.get('x-character') ?? 'knight') as CharacterId;
    const weaponId = request.headers.get('x-weapon') ?? 'sword';
    const mode = (request.headers.get('x-quota-mode') ?? 'active') as QuotaMode;
    this.core.setQuotaMode(mode);

    const nowMs = Date.now();
    const joined = this.core.join({ uid, name, characterId, weaponId }, nowMs);
    if (!joined.ok) {
      return Response.json(joined, { status: joined.error === 'room_full' ? 429 : 503 });
    }

    const pair = new WebSocketPair();
    const [client, server] = Object.values(pair);
    this.ctx.acceptWebSocket(server, [uid]);
    server.send(JSON.stringify({ type: 'welcome', selfUid: uid, mode, players: joined.snapshot }));
    this.broadcast({ type: 'join', player: joined.player }, uid);
    return new Response(null, { status: 101, webSocket: client });
  }

  async webSocketMessage(ws: WebSocket, message: string | ArrayBuffer) {
    if (typeof message !== 'string') return;
    const uid = this.ctx.getTags(ws)[0];
    if (!uid) return;
    const nowMs = Date.now();
    this.pendingWsDelta += 1;
    if (this.pendingWsDelta >= 20) {
      const batch = this.pendingWsDelta;
      this.pendingWsDelta = 0;
      await this.syncQuota(nowMs, 0, batch);
    }

    let data: Record<string, unknown>;
    try {
      data = JSON.parse(message) as Record<string, unknown>;
    } catch {
      ws.send(JSON.stringify({ type: 'error', error: 'invalid_json' }));
      return;
    }

    if (data.type === 'move') {
      const res = this.core.move(uid, Number(data.x), Number(data.face) < 0 ? -1 : 1, String(data.pose ?? 'idle0'), nowMs);
      if (!res.ok) ws.send(JSON.stringify({ type: 'error', error: res.error }));
      else if (res.broadcast) this.broadcast({ type: 'move', player: res.state }, uid);
      return;
    }

    if (data.type === 'chat') {
      const res = this.core.chat(uid, String(data.text ?? ''), nowMs);
      if (!res.ok) ws.send(JSON.stringify({ type: 'error', error: res.error, mutedUntil: res.mutedUntil }));
      else this.broadcast({ type: 'chat', message: res.message });
      return;
    }

    if (data.type === 'report') {
      const res = this.core.report(uid, String(data.targetUid ?? ''), nowMs);
      if (!res.ok) ws.send(JSON.stringify({ type: 'error', error: res.error }));
      else {
        ws.send(JSON.stringify({ type: 'report_ack', ...res }));
        if (res.muted) {
          this.broadcast({ type: 'muted', targetUid: String(data.targetUid), mutedUntil: res.mutedUntil });
        }
      }
    }
  }

  async webSocketClose(ws: WebSocket) {
    const uid = this.ctx.getTags(ws)[0];
    if (uid && this.core.leave(uid)) {
      this.broadcast({ type: 'leave', uid });
    }
    if (this.pendingWsDelta > 0) {
      const batch = this.pendingWsDelta;
      this.pendingWsDelta = 0;
      await this.syncQuota(Date.now(), 0, batch);
    }
  }

  async webSocketError(ws: WebSocket) {
    await this.webSocketClose(ws);
  }
}
