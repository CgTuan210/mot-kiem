import { describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';

vi.mock('phaser', () => ({
  default: {
    Math: { Clamp: (v: number, min: number, max: number) => Math.max(min, Math.min(max, v)) },
  },
}));

import { DEFAULT_HUD_SETTINGS } from '../src/controls';
import { ENEMIES, ENEMY_KINDS } from '../src/enemies';
import { FLOOR, newGame, parryBox, playerBodyBox, step, type Game } from '../src/logic';
import { defaultProgress, loadProgress, updateHudSettingsAction } from '../src/progress';
import { GAME_FONT } from '../src/ui/typeface';
import { VfxManager } from '../src/vfx';

const idle = {
  move: 0 as const,
  jump: false,
  slash: false,
  chargeRelease: false,
  dash: 0 as const,
  block: false,
  skill1: false,
  skill2: false,
  ulti: false,
};

function setupWaveGame(noHitstop = false): Game {
  const g = newGame({ weapon: 'sword', skin: 'knight', stageIndex: 0, mode: 'story', noHitstop });
  g.bossActive = false;
  g.enemies = [];
  g.projs = [];
  g.hazards = [];
  g.traps = [];
  g.p.x = 300;
  g.p.y = FLOOR;
  g.p.face = 1;
  g.p.hp = g.p.maxHp;
  g.p.inv = 0;
  g.p.blockCd = 0;
  g.p.blocking = false;
  g.p.blockingPrev = false;
  return g;
}

describe('parryBox and outer-arc parry behavior', () => {
  it('extends forward along p.face for both left and right facing', () => {
    const g = setupWaveGame();
    g.p.face = 1;
    expect(parryBox(g)).toEqual({ x: 288, y: FLOOR - 54, w: 53, h: 54 });
    g.p.face = -1;
    expect(parryBox(g)).toEqual({ x: 259, y: FLOOR - 54, w: 53, h: 54 });
  });

  it('parries a blockable projectile hitting the golden arc outside playerBodyBox without phantom chip on expired block', () => {
    const g = setupWaveGame();
    const pBody = playerBodyBox(g);
    expect(pBody.x + pBody.w).toBe(312);

    // Projectile sits at x = 336 (outside playerBodyBox right edge 312, inside parryBox right edge 341)
    g.projs.push({
      id: 1, owner: 'boss', kind: 'bolt', x: 336, y: FLOOR - 24,
      vx: -10, vy: 0, w: 12, h: 12, dmg: 12, life: 1, hit: false, reflected: false, hitTargetIds: [],
    });
    const evParry = step(g, { ...idle, block: true }, 0.016);
    expect(evParry.some((e) => e.type === 'parry')).toBe(true);
    expect(g.p.hp).toBe(g.p.maxHp);

    // Expired block at same outer position must NOT cause phantom chip damage
    const g2 = setupWaveGame();
    g2.p.blocking = true;
    g2.p.blockingPrev = true;
    g2.p.parryT = 0;
    g2.projs.push({
      id: 2, owner: 'boss', kind: 'bolt', x: 336, y: FLOOR - 24,
      vx: -10, vy: 0, w: 12, h: 12, dmg: 12, life: 1, hit: false, reflected: false, hitTargetIds: [],
    });
    const evBlock = step(g2, { ...idle, block: true }, 0.016);
    expect(evBlock.some((e) => e.type === 'block' || e.type === 'hurt' || e.type === 'parry')).toBe(false);
    expect(g2.p.hp).toBe(g2.p.maxHp);
  });

  it('blocks and parries every EnemyKind attack when unblockable is false', () => {
    const ranged = new Set(['archer', 'mage', 'warden', 'iceSeer']);
    for (const kind of ENEMY_KINDS) {
      const cfg = ENEMIES[kind];

      // Test parry
      const gp = setupWaveGame(true);
      if (ranged.has(kind)) {
        gp.projs.push({
          id: 10, owner: 'boss', kind: kind === 'archer' || kind === 'iceSeer' ? 'bolt' : 'darkorb',
          x: gp.p.x + 28, y: FLOOR - 24, vx: -10, vy: 0, w: 18, h: 18, dmg: cfg.dmg,
          life: 1, hit: false, reflected: false, hitTargetIds: [],
        });
      } else {
        gp.enemies.push({
          id: 10, kind, x: gp.p.x + 42, y: FLOOR, baseY: FLOOR, hp: 50, maxHp: 50,
          armorHp: 0, armorMax: 0, leechCd: 0, posture: 0, maxPosture: cfg.maxPosture,
          postureDecayT: 0, canExecute: false, w: cfg.w, h: cfg.h, dir: -1,
          phase: 'attack', t: 0.4, windupMax: 0.4, hitFlash: 0, recoilVx: 0,
          shieldBrokenT: 0, attackHitDone: false, glareEmitted: true, unblockable: false,
          aimY: FLOOR - 24, marks: 0, burnStacks: 0, burnT: 0, burnTickT: 0,
          poisonT: 0, poisonTickT: 0, poisonTicksLeft: 0,
          chillT: 0, chillIcd: 0, shieldedByWarden: false, stealthT: 0,
        });
      }
      const evP = step(gp, { ...idle, block: true }, 0.016);
      expect(evP.some((e) => e.type === 'parry'), `parry failed for ${kind}`).toBe(true);
      expect(gp.p.hp, `parry should take 0 dmg for ${kind}`).toBe(gp.p.maxHp);
      expect(gp.freeze, `noHitstop should keep freeze at 0 for ${kind}`).toBe(0);

      // Test block
      const gb = setupWaveGame(true);
      gb.p.blocking = true;
      gb.p.blockingPrev = true;
      gb.p.parryT = 0;
      if (ranged.has(kind)) {
        gb.projs.push({
          id: 20, owner: 'boss', kind: kind === 'archer' || kind === 'iceSeer' ? 'bolt' : 'darkorb',
          x: gb.p.x + 4, y: FLOOR - 24, vx: -10, vy: 0, w: 18, h: 18, dmg: cfg.dmg,
          life: 1, hit: false, reflected: false, hitTargetIds: [],
        });
      } else {
        gb.enemies.push({
          id: 20, kind, x: gb.p.x + 30, y: FLOOR, baseY: FLOOR, hp: 50, maxHp: 50,
          armorHp: 0, armorMax: 0, leechCd: 0, posture: 0, maxPosture: cfg.maxPosture,
          postureDecayT: 0, canExecute: false, w: cfg.w, h: cfg.h, dir: -1,
          phase: 'attack', t: 0.4, windupMax: 0.4, hitFlash: 0, recoilVx: 0,
          shieldBrokenT: 0, attackHitDone: false, glareEmitted: true, unblockable: false,
          aimY: FLOOR - 24, marks: 0, burnStacks: 0, burnT: 0, burnTickT: 0,
          poisonT: 0, poisonTickT: 0, poisonTicksLeft: 0,
          chillT: 0, chillIcd: 0, shieldedByWarden: false, stealthT: 0,
        });
      }
      const evB = step(gb, { ...idle, block: true }, 0.016);
      expect(evB.some((e) => e.type === 'block'), `block failed for ${kind}`).toBe(true);
      expect(gb.p.hp, `block should reduce dmg for ${kind}`).toBeGreaterThan(gb.p.maxHp - cfg.dmg);
    }
  });
});

describe('motion accessibility settings and Chakra Petch font', () => {
  it('defaults, sanitizes, and persists noShake/noHitstop/noFlash', () => {
    expect(DEFAULT_HUD_SETTINGS).toMatchObject({ noShake: false, noHitstop: false, noFlash: false });
    const prevStorage = (globalThis as any).localStorage;
    const store = new Map<string, string>();
    (globalThis as any).localStorage = {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => { store.set(k, v); },
      removeItem: (k: string) => { store.delete(k); },
    };
    try {
      store.set('motkiem_progress_v7', JSON.stringify({ hudSettings: { noShake: 1, noHitstop: 'yes', noFlash: false } }));
      const sanitized = loadProgress();
      expect(sanitized.hudSettings).toMatchObject({ noShake: true, noHitstop: true, noFlash: false });

      const base = defaultProgress();
      const updated = updateHudSettingsAction(base, { noShake: true, noHitstop: true, noFlash: true });
      expect(updated.hudSettings).toMatchObject({ noShake: true, noHitstop: true, noFlash: true });
      expect(loadProgress().hudSettings).toMatchObject({ noShake: true, noHitstop: true, noFlash: true });
    } finally {
      (globalThis as any).localStorage = prevStorage;
    }
  });

  it('suppresses shake and flash in VfxManager when disabled', () => {
    const manager = Object.create(VfxManager.prototype);
    const setVisible = vi.fn();
    Object.assign(manager, {
      noShake: false,
      noFlash: false,
      punchX: 0,
      punchY: 0,
      shakeTrauma: 0,
      zoomPulse: 0,
      flashAlpha: 0,
      flashColor: 0xffffff,
      flashRect: { setVisible },
    });

    manager.setMotionSettings({ noShake: true, noFlash: true });
    manager.addCameraPunch(10, -5, 0.8, 0.05);
    manager.flashScreen(0xffffff, 0.5);

    expect(manager.shakeTrauma).toBe(0);
    expect(manager.punchX).toBe(0);
    expect(manager.punchY).toBe(0);
    expect(manager.zoomPulse).toBe(0);
    expect(manager.flashAlpha).toBe(0);
    expect(setVisible).toHaveBeenCalledWith(false);
  });

  it('bundles valid WOFF2 Chakra Petch fonts and configures GAME_FONT', () => {
    expect(GAME_FONT).toContain('Chakra Petch');
    for (const file of [
      'public/fonts/chakra-petch-500-vietnamese.woff2',
      'public/fonts/chakra-petch-500-latin.woff2',
      'public/fonts/chakra-petch-700-vietnamese.woff2',
      'public/fonts/chakra-petch-700-latin.woff2',
    ]) {
      const buf = readFileSync(file);
      expect(buf.subarray(0, 4).toString('ascii')).toBe('wOF2');
      expect(buf.byteLength).toBeGreaterThan(2000);
    }
  });
});
