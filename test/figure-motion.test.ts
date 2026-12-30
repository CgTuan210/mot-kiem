import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { bossMotion, enemyMotion, showMotionActor, type ActorPose } from '../src/actor-motion';
import { BOSS_LIST, getBossMove } from '../src/bosses';
import { attackMotion, attackPhase, startAttack } from '../src/combo-visuals';
import { ENEMIES } from '../src/enemies';
import { CONTACT_PHASE, weaponAngle } from '../src/figure-motion';
import type { WeaponId } from '../src/types';
import { villageActivity, sparringActivity } from '../src/village-activity';
import { VILLAGE_STOPS } from '../src/village';

describe('V5 motion', () => {
  it('assigns each weapon a distinct angle at rest', () => {
    const weapons: WeaponId[] = ['sword', 'greatsword', 'dualblades', 'spear', 'bloodblade', 'scythe', 'hammer'];
    expect(new Set(weapons.map(weapon => weaponAngle(weapon, 'idle', 0))).size).toBe(weapons.length);
  });

  it('drives cuts and rises in opposing directions and places a confirmed hit on the active frame', () => {
    const attack = startAttack('sword', 'combo2', 'standard', -1, 10, .24, true);
    expect(attackMotion(attack, 10)).toBe('rise');
    expect(attackPhase(attack, 10)).toBeCloseTo(CONTACT_PHASE);
    const tipY = (motion: 'cut' | 'rise', t: number) => Math.sin(weaponAngle('sword', motion, t) * Math.PI / 180);
    expect(tipY('cut', .7)).toBeGreaterThan(tipY('cut', .35));
    expect(tipY('rise', .7)).toBeLessThan(tipY('rise', .35));
    expect(startAttack('spear', 'skill1', 'standard', 1, 0, .24).repeats).toBe(4);
  });

  it('keeps the original sprite through both turns and combat reactions', () => {
    const timing = { phase: 'attack', t: .18, windupMax: .5, hitFlash: 0, attackHitDone: false, unblockable: false } as const;
    function assertIntact(id: string, poses: ActorPose[]) {
      const sprite = {
        texture: { key: 'initial' }, height: 144,
        setTexture(key: string) { this.texture.key = key; return this; },
        setOrigin() { return this; },
        setScale() { return this; },
        setFlipX() { return this; },
        setAngle() { return this; },
      };
      const file = id.startsWith('npc_') ? 'native_png' : 'characters';
      expect(existsSync(new URL(`../public/art/${file}/${id}.png`, import.meta.url))).toBe(true);
      for (const face of [-1, 1] as const) for (const pose of poses) {
        showMotionActor(sprite as unknown as Parameters<typeof showMotionActor>[0], id, face, pose, 62);
        expect(sprite.texture.key).toBe(id);
      }
    }
    for (const kind of Object.keys(ENEMIES) as Array<keyof typeof ENEMIES>) {
      assertIntact(`enemy-${kind}`, ['walk0', 'walk1', 'stagger',
        enemyMotion({ ...timing, kind }, false, 0),
        enemyMotion({ ...timing, kind, phase: 'windup' }, false, 0),
        enemyMotion({ ...timing, kind, hitFlash: .1 }, false, 0)]);
    }
    for (const boss of BOSS_LIST) {
      const move = getBossMove(boss.id, boss.moves[0].id);
      assertIntact(`boss-${boss.id}`, [bossMotion({ ...timing, comboLeft: 0 }, move, false, 0), 'hurt', 'stagger']);
    }
    assertIntact('npc_nguoi_khong_ten', ['cast', 'hurt', 'stagger']);
    assertIntact('villager-guard', ['walk0', 'walk1', 'cut']);
  });

  it('alternates conversation gestures and both sides of a sparring contact', () => {
    const mentor = VILLAGE_STOPS.find(stop => stop.id === 'skills')!;
    const courier = VILLAGE_STOPS.find(stop => stop.id === 'courier')!;
    expect(villageActivity(mentor, 4, 3).pose).toMatch(/^talk/);
    expect(villageActivity(courier, 4, 4).pose).toBe('idle');
    expect(villageActivity(courier, 7, 4).pose).toMatch(/^talk/);
    expect(sparringActivity(1).poses).toEqual(['cut', 'hurt']);
    expect(sparringActivity(3.6).poses).toEqual(['hurt', 'cut']);
  });
});
