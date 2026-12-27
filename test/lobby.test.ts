import { describe, expect, it } from 'vitest';
import { BOSS_DIALOGUE, LOBBY_SPAWN_X, LOBBY_STATIONS, lobbyDialogue, moveInLobby, nearbyLobbyStation } from '../src/lobby';
import { BOSS_LIST } from '../src/bosses';

describe('Sảnh kiếm và câu chuyện', () => {
  it('lets players reach each station and requires close range to interact', () => {
    expect(nearbyLobbyStation(LOBBY_SPAWN_X)).toBeUndefined();
    let x = LOBBY_SPAWN_X;
    const visited = new Set();
    for (let i = 0; i < 300; i++) {
      x = moveInLobby(x, 1, 1 / 60);
      const station = nearbyLobbyStation(x);
      if (station) visited.add(station.id);
    }
    expect([...visited]).toEqual(LOBBY_STATIONS.map((station) => station.id));
    expect(moveInLobby(x, 1, 10)).toBe(770);
    expect(moveInLobby(x, -1, 10)).toBe(30);
  });

  it('gives all story bosses unique dialogue and updates NPC lines after each victory', () => {
    const lines = BOSS_LIST.map((boss) => BOSS_DIALOGUE[boss.id]);
    expect(new Set(lines.map((entry) => entry.before)).size).toBe(BOSS_LIST.length);
    expect(new Set(lines.map((entry) => entry.after)).size).toBe(BOSS_LIST.length);
    for (const station of ['forge', 'skills', 'codex'] as const) {
      expect(new Set(BOSS_LIST.map((boss) => lobbyDialogue(station, boss.id))).size).toBe(BOSS_LIST.length);
    }
  });
});
