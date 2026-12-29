import { describe, expect, it, vi } from 'vitest';
vi.mock('cloudflare:workers', () => ({ DurableObject: class {} }));
import { filterProfanity, MAX_CHAT_LENGTH, sanitizeChatText } from '../src/profanity';
import { computeEffectiveRequests, evaluateQuotaMode, QUOTA_READ_ONLY, QUOTA_SHUTDOWN } from '../src/quota';
import {
  CHAT_COOLDOWN_MS,
  LOBBY_MAX_X,
  LOBBY_MIN_X,
  LobbyRoomCore,
  MAX_ROOM_PLAYERS,
  MUTE_DURATION_MS,
  POS_SYNC_INTERVAL_MS,
  REPORT_WINDOW_MS,
} from '../src/lobby-room';

describe('profanity filter and chat sanitizer', () => {
  it('strips control chars, clamps length to 120, and censors Vietnamese/English profanity', () => {
    expect(sanitizeChatText('  xin\x00\x07  chào  ')).toBe('xin chào');
    expect(sanitizeChatText('a'.repeat(200)).length).toBe(MAX_CHAT_LENGTH);
    expect(filterProfanity('fuck this game')).toMatchObject({ censored: true, text: '*** this game' });
    expect(filterProfanity('địt mẹ vcl')).toMatchObject({ censored: true });
    expect(filterProfanity('Chào bạn đồng hành')).toEqual({ censored: false, text: 'Chào bạn đồng hành' });
  });
});

describe('quota guard thresholds and 20:1 WebSocket billing ratio', () => {
  it('evaluates active/read_only/shutdown thresholds accurately', () => {
    expect(computeEffectiveRequests(100, 40)).toBe(102);
    expect(evaluateQuotaMode(QUOTA_READ_ONLY - 1, 0)).toBe('active');
    expect(evaluateQuotaMode(QUOTA_READ_ONLY, 0)).toBe('read_only');
    expect(evaluateQuotaMode(0, QUOTA_READ_ONLY * 20)).toBe('read_only');
    expect(evaluateQuotaMode(QUOTA_SHUTDOWN, 0)).toBe('shutdown');
  });
});

describe('LobbyRoomCore (2x8, 4Hz sync, chat cooldown, report mute, quota modes)', () => {
  it('enforces max 8 players per room while allowing existing player reconnect', () => {
    const room = new LobbyRoomCore();
    for (let i = 1; i <= MAX_ROOM_PLAYERS; i++) {
      expect(room.join({ uid: `u${i}`, name: `P${i}`, characterId: 'knight' }, 1000).ok).toBe(true);
    }
    expect(room.join({ uid: 'u9', name: 'P9', characterId: 'rogue' }, 1000)).toEqual({ ok: false, error: 'room_full' });
    expect(room.join({ uid: 'u1', name: 'P1', characterId: 'knight' }, 1001).ok).toBe(true);
    expect(room.leave('u1')).toBe(true);
    expect(room.join({ uid: 'u9', name: 'P9', characterId: 'rogue' }, 1002).ok).toBe(true);
  });

  it('throttles moves to 4Hz, drops unchanged moves, and clamps bounds', () => {
    const room = new LobbyRoomCore();
    room.join({ uid: 'u1', name: 'An', characterId: 'knight', x: 100 }, 1000);
    expect(room.move('u1', 150, 1, 'run0', 1000)).toMatchObject({ ok: true, broadcast: true, state: { x: 150 } });
    expect(room.move('u1', 200, 1, 'run1', 1000 + POS_SYNC_INTERVAL_MS - 1)).toEqual({ ok: true, broadcast: false });
    expect(room.move('u1', 150, 1, 'run0', 1000 + POS_SYNC_INTERVAL_MS)).toEqual({ ok: true, broadcast: false });
    expect(room.move('u1', 9999, 1, 'run0', 1000 + POS_SYNC_INTERVAL_MS)).toMatchObject({ ok: true, broadcast: true, state: { x: LOBBY_MAX_X } });
    expect(room.move('u1', -50, -1, 'run0', 1000 + POS_SYNC_INTERVAL_MS * 2)).toMatchObject({ ok: true, broadcast: true, state: { x: LOBBY_MIN_X } });
  });

  it('enforces 1 msg/sec chat cooldown, 3 distinct reports in 24h -> 10m mute, and read_only/shutdown modes', () => {
    const room = new LobbyRoomCore();
    room.join({ uid: 'u1', name: 'A', characterId: 'knight' }, 1000);
    room.join({ uid: 'u2', name: 'B', characterId: 'rogue' }, 1000);
    room.join({ uid: 'u3', name: 'C', characterId: 'ironclad' }, 1000);
    room.join({ uid: 'u4', name: 'D', characterId: 'knight' }, 1000);

    expect(room.chat('u1', 'hello', 2000).ok).toBe(true);
    expect(room.chat('u1', 'spam', 2000 + CHAT_COOLDOWN_MS - 1)).toEqual({ ok: false, error: 'rate_limited' });

    // Self report blocked; duplicate reporter does not double-count
    expect(room.report('u1', 'u1', 3000)).toEqual({ ok: false, error: 'self_report' });
    expect(room.report('u2', 'u1', 3000)).toMatchObject({ ok: true, reportCount: 1, muted: false });
    expect(room.report('u2', 'u1', 4000)).toMatchObject({ ok: true, reportCount: 1, muted: false });
    expect(room.report('u3', 'u1', 5000)).toMatchObject({ ok: true, reportCount: 2, muted: false });

    // Expire old reports (> 24h) before testing fresh 3-report mute
    const t2 = 5000 + REPORT_WINDOW_MS + 1;
    expect(room.report('u2', 'u1', t2)).toMatchObject({ ok: true, reportCount: 1, muted: false });
    expect(room.report('u3', 'u1', t2 + 10)).toMatchObject({ ok: true, reportCount: 2, muted: false });
    const muteRes = room.report('u4', 'u1', t2 + 20);
    expect(muteRes).toMatchObject({ ok: true, reportCount: 3, muted: true });

    expect(room.chat('u1', 'hi', t2 + 2000)).toMatchObject({ ok: false, error: 'muted' });
    expect(room.chat('u1', 'back', t2 + 20 + MUTE_DURATION_MS + 10)).toMatchObject({ ok: true });

    room.setQuotaMode('read_only');
    expect(room.move('u1', 220, 1, 'run0', t2 + 20 + MUTE_DURATION_MS + 500)).toEqual({ ok: false, error: 'read_only' });
    expect(room.chat('u1', 'blocked', t2 + 20 + MUTE_DURATION_MS + 2000)).toEqual({ ok: false, error: 'read_only' });

    room.setQuotaMode('shutdown');
    expect(room.join({ uid: 'u5', name: 'E', characterId: 'knight' }, t2 + 20 + MUTE_DURATION_MS + 3000)).toEqual({ ok: false, error: 'lobby_shutdown' });
  });
});
