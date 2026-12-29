import { describe, expect, it, vi } from 'vitest';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';

vi.mock('phaser', () => ({
  default: {
    Math: { Clamp: (v: number, min: number, max: number) => Math.max(min, Math.min(max, v)) },
  },
}));

import { BOSS_LIST } from '../src/bosses';
import { COMBO_ART, COMBO_MOTIONS } from '../src/combo-visuals';
import { ENEMIES } from '../src/enemies';
import { FLOOR, newGame, step, type Game } from '../src/logic';
import { SPRITE_DENSITY } from '../src/pixel-buf';
import { PIXEL_EFFECTS, PIXEL_EFFECT_IDS } from '../src/pixel-effects';
import { drawLobbyStation, drawPortalRunes } from '../src/sprites-lobby';
import type { SlashKind, WeaponId } from '../src/types';
import { resolveWeaponSkillFx, shouldOverlayCosmeticSlash } from '../src/vfx';
import { WEAPON_LIST } from '../src/weapons';

const SLASH_KINDS: SlashKind[] = [
  'combo1',
  'combo2',
  'combo3',
  'charge',
  'air',
  'air2',
  'airPlunge',
  'dashThrust',
  'skill1',
  'skill2',
  'ulti',
  'parryCounter',
  'execute',
];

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

function parseWebpSize(buf: Buffer): { width: number; height: number } {
  expect(buf.subarray(0, 4).toString('ascii')).toBe('RIFF');
  expect(buf.subarray(8, 12).toString('ascii')).toBe('WEBP');
  const chunk = buf.subarray(12, 16).toString('ascii');
  if (chunk === 'VP8X') {
    const width = 1 + (buf[24] | (buf[25] << 8) | (buf[26] << 16));
    const height = 1 + (buf[27] | (buf[28] << 8) | (buf[29] << 16));
    return { width, height };
  }
  if (chunk === 'VP8L') {
    expect(buf[20]).toBe(0x2f);
    const bits = buf.readUInt32LE(21);
    const width = (bits & 0x3fff) + 1;
    const height = ((bits >> 14) & 0x3fff) + 1;
    return { width, height };
  }
  throw new Error(`Unsupported WebP chunk: ${chunk}`);
}

function makeTestGame(): Game {
  const g = newGame({ weapon: 'sword', skin: 'knight', stageIndex: 0, mode: 'story', noHitstop: true });
  g.bossActive = false;
  g.enemies = [];
  g.projs = [];
  g.hazards = [];
  g.traps = [];
  g.p.x = 220;
  g.p.y = FLOOR;
  g.p.inv = 0;
  return g;
}

describe('PixelFX V5 pack and portal integrity', () => {
  it('validates every PIXEL_EFFECTS sheet, dimensions, pivots, and total pack budget', () => {
    const dir = path.resolve('src/assets/pixelfx');
    const files = readdirSync(dir).filter((f) => f.endsWith('.webp'));
    expect(files.length).toBe(PIXEL_EFFECT_IDS.length);

    let totalBytes = 0;
    for (const id of PIXEL_EFFECT_IDS) {
      const def = PIXEL_EFFECTS[id];
      const filePath = path.join(dir, `${id}.webp`);
      const stat = statSync(filePath);
      totalBytes += stat.size;

      const size = parseWebpSize(readFileSync(filePath));
      expect(size.width % def.width, `${id} width ${size.width} % ${def.width}`).toBe(0);
      expect(size.height % def.height, `${id} height ${size.height} % ${def.height}`).toBe(0);
      const cols = size.width / def.width;
      const rows = size.height / def.height;
      expect(cols * rows, `${id} grid cells`).toBeGreaterThanOrEqual(def.frames);

      expect(def.x, `${id} pivot x`).toBeGreaterThanOrEqual(0);
      expect(def.x, `${id} pivot x`).toBeLessThanOrEqual(def.width);
      expect(def.y, `${id} pivot y`).toBeGreaterThanOrEqual(0);
      expect(def.y, `${id} pivot y`).toBeLessThanOrEqual(def.height);
    }

    expect(totalBytes).toBeLessThan(4.5 * 1024 * 1024);
  });

  it('maps every combo motion, boss move, and weapon skill to valid PixelEffectIds', () => {
    const valid = new Set<string>(PIXEL_EFFECT_IDS);

    for (const motion of COMBO_MOTIONS) {
      expect(valid.has(COMBO_ART[motion].effect), `combo ${motion}`).toBe(true);
    }

    let moveCount = 0;
    for (const boss of BOSS_LIST) {
      for (const mv of boss.moves) {
        moveCount++;
        expect(mv.fxId && valid.has(mv.fxId), `boss ${boss.id}.${mv.id} fxId=${mv.fxId}`).toBe(true);
      }
    }
    expect(moveCount).toBe(49);

    for (const w of WEAPON_LIST) {
      for (const kind of SLASH_KINDS) {
        const fx = resolveWeaponSkillFx(w.id as WeaponId, kind);
        expect(valid.has(fx), `${w.id}.${kind} -> ${fx}`).toBe(true);
      }
    }
  });

  it('gates v5-slash cosmetic overlays only onto normal and aerial combo slashes', () => {
    for (const kind of ['combo1', 'combo2', 'combo3', 'air', 'air2'] as SlashKind[]) {
      expect(shouldOverlayCosmeticSlash(kind), kind).toBe(true);
    }
    for (const kind of ['skill1', 'skill2', 'ulti', 'charge', 'execute', 'parryCounter', 'airPlunge', 'dashThrust'] as SlashKind[]) {
      expect(shouldOverlayCosmeticSlash(kind), kind).toBe(false);
    }
  });

  it('draws Thạch Môn portal and rune overlay at 96x116 logical with hollow center', () => {
    const arch = drawLobbyStation('portal');
    const runes = drawPortalRunes();
    const w = 96 * SPRITE_DENSITY;
    const h = 116 * SPRITE_DENSITY;
    expect(arch.w).toBe(w);
    expect(arch.h).toBe(h);
    expect(runes.w).toBe(w);
    expect(runes.h).toBe(h);

    const cx = 48 * SPRITE_DENSITY;
    const cy = 72 * SPRITE_DENSITY;
    expect(arch.data[cy * w + cx]).toBeNull();
    expect(runes.data[cy * w + cx]).toBeNull();
  });

  it('emits presentation-only enemyAttack, enemyBlink, and hazardErupt events', () => {
    const gAtk = makeTestGame();
    const gruntCfg = ENEMIES.grunt;
    gAtk.enemies.push({
      id: 1, kind: 'grunt', x: 260, y: FLOOR, baseY: FLOOR, hp: 50, maxHp: 50,
      armorHp: 0, armorMax: 0, leechCd: 0, posture: 0, maxPosture: gruntCfg.maxPosture,
      postureDecayT: 0, canExecute: false, w: gruntCfg.w, h: gruntCfg.h, dir: -1,
      phase: 'windup', t: 0.01, windupMax: 0.4, hitFlash: 0, recoilVx: 0,
      shieldBrokenT: 0, attackHitDone: false, glareEmitted: true, unblockable: false,
      aimY: FLOOR - 24, marks: 0, burnStacks: 0, burnT: 0, burnTickT: 0,
      poisonT: 0, poisonTickT: 0, poisonTicksLeft: 0, chillT: 0, chillIcd: 0,
      shieldedByWarden: false, stealthT: 0,
    });
    const evAtk = step(gAtk, idle, 0.02);
    expect(evAtk.some((e) => e.type === 'enemyAttack' && e.source === 'grunt')).toBe(true);

    const gBlink = makeTestGame();
    const assCfg = ENEMIES.assassin;
    gBlink.enemies.push({
      id: 2, kind: 'assassin', x: 540, y: FLOOR, baseY: FLOOR, hp: 50, maxHp: 50,
      armorHp: 0, armorMax: 0, leechCd: 0, posture: 0, maxPosture: assCfg.maxPosture,
      postureDecayT: 0, canExecute: false, w: assCfg.w, h: assCfg.h, dir: -1,
      phase: 'idle', t: 0.01, windupMax: 0.4, hitFlash: 0, recoilVx: 0,
      shieldBrokenT: 0, attackHitDone: false, glareEmitted: false, unblockable: false,
      aimY: FLOOR - 24, marks: 0, burnStacks: 0, burnT: 0, burnTickT: 0,
      poisonT: 0, poisonTickT: 0, poisonTicksLeft: 0, chillT: 0, chillIcd: 0,
      shieldedByWarden: false, stealthT: 0.01,
    });
    let sawBlink = false;
    for (let i = 0; i < 60 && !sawBlink; i++) {
      const ev = step(gBlink, idle, 0.02);
      if (ev.filter((e) => e.type === 'enemyBlink').length >= 2) sawBlink = true;
    }
    expect(sawBlink).toBe(true);

    const gHz = makeTestGame();
    gHz.hazards.push({
      id: 3, kind: 'pillar', owner: 'boss', x: 620, y: FLOOR, w: 60, h: 120,
      life: 1.0, maxLife: 1.0, delay: 0.01, dmg: 15, tickCd: 0, unblockable: false,
    });
    const evHz = step(gHz, idle, 0.02);
    expect(evHz.some((e) => e.type === 'hazardErupt' && e.label === 'pillar')).toBe(true);
    expect(gHz.p.hp).toBe(gHz.p.maxHp);
  });

  it('includes MIT attribution in public/licenses/pixelfx.txt', () => {
    const license = readFileSync('public/licenses/pixelfx.txt', 'utf8');
    expect(license).toContain('MIT');
    expect(license).toContain('pixelfx');
  });
});
