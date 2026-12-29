import { SKINS } from './skins';
import { WEAPONS } from './weapons';
import { getApiBase, getSessionToken, isOnlineConfigured } from './api-client';
import type { SkinId, WeaponId } from './types';

export type OnlineLobbyRoomId = 'room-1' | 'room-2';
export type OnlineLobbyStatus = 'offline' | 'connecting' | 'active' | 'read_only' | 'shutdown';

export interface RemoteLobbyPlayer {
  uid: string;
  name: string;
  characterId: SkinId;
  weaponId: WeaponId;
  x: number;
  targetX: number;
  face: -1 | 1;
  pose: string;
}

export interface LobbyChatMessage {
  uid: string;
  name: string;
  text: string;
  ts: number;
}

const POS_THROTTLE_MS = 250; // max 4 Hz
const MAX_CHAT_HISTORY = 5;

export class OnlineLobbyClient {
  private ws: WebSocket | null = null;
  private selfUid = '';
  private lastSentAt = 0;
  private lastSentX = -1;
  private lastSentFace: -1 | 1 = 1;
  private lastSentPose = '';

  roomId: OnlineLobbyRoomId = 'room-1';
  status: OnlineLobbyStatus = 'offline';
  readonly remotes = new Map<string, RemoteLobbyPlayer>();
  readonly messages: LobbyChatMessage[] = [];

  connect(room: OnlineLobbyRoomId, charId: SkinId, weaponId: WeaponId) {
    this.disconnect();
    this.roomId = room;
    const token = getSessionToken();
    if (!isOnlineConfigured() || !token || typeof WebSocket === 'undefined') {
      this.status = 'offline';
      return;
    }
    const base = getApiBase().replace(/^http/, 'ws');
    const url = `${base}/api/lobby/ws?room=${room}&character=${charId}&weapon=${weaponId}&token=${encodeURIComponent(token)}`;
    this.status = 'connecting';
    try {
      const ws = new WebSocket(url);
      this.ws = ws;
      ws.onmessage = (ev) => {
        if (this.ws === ws) this.handleMessage(String(ev.data ?? ''));
      };
      ws.onclose = () => {
        if (this.ws === ws) {
          this.ws = null;
          this.status = 'offline';
          this.remotes.clear();
        }
      };
      ws.onerror = () => {
        if (this.ws === ws) this.status = 'offline';
      };
    } catch {
      this.status = 'offline';
    }
  }

  disconnect() {
    if (this.ws) {
      const ws = this.ws;
      this.ws = null;
      try {
        ws.close();
      } catch {
        // Ignore close errors.
      }
    }
    this.remotes.clear();
    this.messages.length = 0;
    this.lastSentAt = 0;
    this.lastSentX = -1;
    this.lastSentFace = 1;
    this.lastSentPose = '';
    this.status = 'offline';
  }

  private handleMessage(raw: string) {
    let msg: Record<string, unknown>;
    try {
      msg = JSON.parse(raw) as Record<string, unknown>;
    } catch {
      return;
    }
    if (msg.type === 'welcome') {
      this.selfUid = String(msg.selfUid ?? '');
      this.status = msg.mode === 'read_only' ? 'read_only' : msg.mode === 'shutdown' ? 'shutdown' : 'active';
      this.remotes.clear();
      const players = Array.isArray(msg.players) ? msg.players : [];
      for (const p of players) this.upsertRemote(p as Record<string, unknown>);
    } else if (msg.type === 'join' || msg.type === 'move') {
      if (msg.player && typeof msg.player === 'object') {
        this.upsertRemote(msg.player as Record<string, unknown>);
      }
    } else if (msg.type === 'leave') {
      this.remotes.delete(String(msg.uid ?? ''));
    } else if (msg.type === 'chat' && msg.message && typeof msg.message === 'object') {
      const m = msg.message as LobbyChatMessage;
      this.messages.push({ uid: m.uid, name: m.name, text: m.text, ts: m.ts });
      if (this.messages.length > MAX_CHAT_HISTORY) this.messages.shift();
    } else if (msg.type === 'error' && msg.error === 'read_only') {
      this.status = 'read_only';
    }
  }

  private upsertRemote(p: Record<string, unknown>) {
    const uid = String(p.uid ?? '');
    if (!uid || uid === this.selfUid) return;
    const x = Number(p.x ?? 80);
    if (!Number.isFinite(x)) return;
    const face: -1 | 1 = Number(p.face) < 0 ? -1 : 1;
    const pose = typeof p.pose === 'string' && p.pose.length <= 24 ? p.pose : 'idle0';
    const characterId = typeof p.characterId === 'string' && Object.prototype.hasOwnProperty.call(SKINS, p.characterId)
      ? p.characterId as SkinId : 'knight';
    const weaponId = typeof p.weaponId === 'string' && Object.prototype.hasOwnProperty.call(WEAPONS, p.weaponId)
      ? p.weaponId as WeaponId : 'sword';
    const prev = this.remotes.get(uid);
    if (prev) {
      prev.targetX = x;
      prev.face = face;
      prev.pose = pose;
    } else {
      this.remotes.set(uid, {
        uid,
        name: String(p.name ?? 'Lữ khách'),
        characterId,
        weaponId,
        x,
        targetX: x,
        face,
        pose,
      });
    }
  }

  sendMove(x: number, face: -1 | 1, pose: string, nowMs = Date.now()): boolean {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN || this.status !== 'active') return false;
    const rx = Math.round(x);
    if (nowMs - this.lastSentAt < POS_THROTTLE_MS) return false;
    if (rx === this.lastSentX && face === this.lastSentFace && pose === this.lastSentPose) return false;
    this.lastSentAt = nowMs;
    this.lastSentX = rx;
    this.lastSentFace = face;
    this.lastSentPose = pose;
    this.ws.send(JSON.stringify({ type: 'move', x: rx, face, pose }));
    return true;
  }

  sendChat(text: string): boolean {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN || this.status !== 'active') return false;
    const clean = text.trim();
    if (!clean) return false;
    this.ws.send(JSON.stringify({ type: 'chat', text: clean }));
    return true;
  }

  sendReport(targetUid: string): boolean {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN || this.status !== 'active' || !targetUid) return false;
    this.ws.send(JSON.stringify({ type: 'report', targetUid }));
    return true;
  }
}
