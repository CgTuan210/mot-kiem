import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { bossMotion, enemyMotion } from '../src/actor-motion';
import { BOSS_LIST, getBossMove } from '../src/bosses';
import { attackMotion, attackPhase, startAttack } from '../src/combo-visuals';
import { ENEMIES } from '../src/enemies';
import { CONTACT_PHASE, figureFrame, shoulderPoints, supportingGrip } from '../src/figure-motion';
import type { WeaponId } from '../src/types';
import { villageActivity, sparringActivity } from '../src/village-activity';
import { VILLAGE_STOPS } from '../src/village';

type Atlas = { frames: Record<string, { frame: { w: number; h: number }; sourceSize: { h: number } }> };
const readAtlas = (group: string) => JSON.parse(readFileSync(new URL(`../public/art/motion/${group}-poses.json`, import.meta.url), 'utf8')) as Atlas;

describe('V5 motion', () => {
  it('assigns each weapon its own rest pose and preserves the dominant shoulder across both directions', () => {
    const weapons: WeaponId[] = ['sword', 'greatsword', 'dualblades', 'spear', 'bloodblade', 'scythe', 'hammer'];
    const holds = weapons.map(weapon => figureFrame(weapon, 'idle', 0));
    expect(new Set(holds.map(({ hand, tipAngle }) => `${hand.join('/')}/${tipAngle}`)).size).toBe(weapons.length);
    expect(shoulderPoints(1, 0).right[0] * 1).toBe(shoulderPoints(-1, 0).right[0] * -1);
    expect(shoulderPoints(1, 0).left[1]).toBe(shoulderPoints(-1, 0).left[1]);
    for (const key of ['greatsword', 'spear', 'scythe', 'hammer'] as const) expect(supportingGrip(key)).not.toBeNull();
  });

  it('drives cuts and rises in opposing directions and places a confirmed hit on the active frame', () => {
    const attack = startAttack('sword', 'combo2', 'standard', -1, 10, .24, true);
    expect(attackMotion(attack, 10)).toBe('rise');
    expect(attackPhase(attack, 10)).toBeCloseTo(CONTACT_PHASE);
    const tipY = (motion: 'cut' | 'rise', t: number) => {
      const frame = figureFrame('sword', motion, t);
      return frame.hand[1] + Math.sin(frame.tipAngle * Math.PI / 180) * 100;
    };
    expect(tipY('cut', .7)).toBeGreaterThan(tipY('cut', .35));
    expect(tipY('rise', .7)).toBeLessThan(tipY('rise', .35));
    expect(startAttack('spear', 'skill1', 'standard', 1, 0, .24).repeats).toBe(4);
  });

  it('provides aim, hit, stagger and release frames in each direction for every enemy and boss', () => {
    const enemyAtlas = readAtlas('enemy').frames;
    const bossAtlas = readAtlas('boss').frames;
    const timing = { phase: 'attack', t: .18, windupMax: .5, hitFlash: 0, attackHitDone: false, unblockable: false } as const;
    for (const kind of Object.keys(ENEMIES) as Array<keyof typeof ENEMIES>) {
      const poses = [enemyMotion({ ...timing, kind }, false, 0),
        enemyMotion({ ...timing, kind, phase: 'windup' }, false, 0),
        enemyMotion({ ...timing, kind, hitFlash: .1 }, false, 0), 'stagger'];
      for (const face of [-1, 1]) for (const pose of poses) expect(enemyAtlas[`enemy-${kind}:${face}:${pose}`]?.frame.w).toBeGreaterThan(0);
    }
    for (const boss of BOSS_LIST) {
      const move = getBossMove(boss.id, boss.moves[0].id);
      const poses = [bossMotion({ ...timing, comboLeft: 0 }, move, false, 0), 'hurt', 'stagger'];
      for (const face of [-1, 1]) for (const pose of poses) {
        expect(bossAtlas[`boss-${boss.id}:${face}:${pose}`]?.frame.w).toBeGreaterThan(0);
        expect(bossAtlas[`npc_nguoi_khong_ten:${face}:${pose}`]?.frame.w).toBeGreaterThan(0);
      }
    }
  });

  it('alternates conversation gestures and both sides of a sparring contact', () => {
    const mentor = VILLAGE_STOPS.find(stop => stop.id === 'skills')!;
    const courier = VILLAGE_STOPS.find(stop => stop.id === 'courier')!;
    expect(villageActivity(mentor, 4, 3).pose).toMatch(/^talk/);
    expect(villageActivity(courier, 4, 4).pose).toBe('idle');
    expect(villageActivity(courier, 7, 4).pose).toMatch(/^talk/);
    expect(sparringActivity(1).poses).toEqual(['cut', 'hurt']);
    expect(sparringActivity(3.6).poses).toEqual(['hurt', 'cut']);
    const frames = readAtlas('village').frames;
    for (const { art } of VILLAGE_STOPS.filter(stop => stop.art !== 'none' && stop.art !== 'codex')) {
      for (const face of [-1, 1]) for (const pose of ['idle', 'walk0', 'walk1', 'talk0', 'work1']) {
        expect(frames[`${art}:${face}:${pose}`]?.frame.w).toBeGreaterThan(0);
      }
    }
  });
});
