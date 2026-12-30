import { advanceGroundWindup, groundWindupPose } from '../src/attack-windup';
import { newGame, step } from '../src/logic';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { bossMotion, enemyMotion } from '../src/actor-motion';
import { BOSS_LIST, getBossMove } from '../src/bosses';
import { heroFrame } from '../src/character-frames';
import data from '../src/character-motion-data.json';
import { attackMotion, attackPhase, startAttack } from '../src/combo-visuals';
import { ENEMIES } from '../src/enemies';
import { CONTACT_PHASE, weaponAngle } from '../src/figure-motion';
import type { Input, SkinId, WeaponId } from '../src/types';
import { villageActivity, sparringActivity } from '../src/village-activity';
import { VILLAGE_STOPS } from '../src/village';

const rest: Input = {move:0,jump:false,dash:0,slash:false,block:false};

const weapons: WeaponId[] = ['sword', 'greatsword', 'dualblades', 'spear', 'bloodblade', 'scythe', 'hammer'];
const heroes: SkinId[] = ['knight', 'rogue', 'ironclad'];

describe('V5 motion', () => {
  it('bakes separate carry frames and tracks each striking wrist from windup to release', () => {
    expect(new Set(weapons.map(weapon => weaponAngle(weapon, 'idle', 0))).size).toBe(weapons.length);
    for (const hero of heroes) {
      const captures = [-1, 1].map(value => {
        const face = value as -1 | 1;
        const wind = heroFrame(hero, 'sword', face, 'cut', .28);
        const hit = heroFrame(hero, 'sword', face, 'cut', CONTACT_PHASE);
        expect(hit.main).not.toEqual(wind.main);
        expect(hit.key).toMatch(/\/cut\/2$/);
        for (const weapon of weapons) {
          expect(heroFrame(hero, weapon, face, 'walk', .5).key).toContain(weapon);
        }
        return hit.main;
      });
      expect(captures[0]).not.toEqual(captures[1]);
    }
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

  it('holds the windup before damage and releases a single confirmed strike', () => {
    const g = newGame({ mode: 'training', weapon: 'hammer', skin: 'ironclad' });
    const target = g.enemies[0];
    target.x = g.p.x + 50;
    const originalHp = target.hp;
    let input = { ...rest, slash: true };
    expect(advanceGroundWindup(g,input,1 / 60)).toBe(false);
    expect(groundWindupPose(g)?.motion).toBe('cleave');
    expect(step(g,input,1 / 60).some(e => e.type === 'slash')).toBe(false);
    expect(target.hp).toBe(originalHp);
    let count = 0;
    for (let frame = 0; frame < 24; frame++) {
      input = { ...rest };
      if (g.freeze <= 0) advanceGroundWindup(g,input,1 / 60);
      count += step(g,input,1 / 60).filter(e => e.type === 'slash').length;
    }
    expect(count).toBe(1);
    expect(target.hp).toBeLessThan(originalHp);
    expect(groundWindupPose(g)).toBeUndefined();
  });

  it('cancels an unfinished slash when the player blocks', () => {
    const g = newGame({ mode: 'training', weapon: 'sword', skin: 'knight' });
    const input = { ...rest, slash: true };
    advanceGroundWindup(g,input,1 / 60);
    const defense = { ...rest, block: true, slash: true };
    advanceGroundWindup(g,defense,1 / 60);
    expect(groundWindupPose(g)).toBeUndefined();
    expect(defense.slash).toBe(false);
    expect(step(g,defense,1 / 60).some(e => e.type === 'slash')).toBe(false);
  });

  it('resolves every roster pose to a complete packed frame', () => {
    type Atlas = { frames: Record<string, { frame: { w: number; h: number } }> };
    const atlases = Object.fromEntries(data.pages.map(page => [page, JSON.parse(readFileSync(
      new URL(`../public/art/character-motion/${page}.json`, import.meta.url), 'utf8')) as Atlas]));
    const actors = data.actors as Record<string, { frames: Record<string, string | (string | number[])[]> }>;
    const timing = { phase: 'attack', t: .18, windupMax: .5, hitFlash: 0, attackHitDone: false, unblockable: false } as const;
    const assertPoses = (id: string, poses: string[]) => {
      const entry = actors[id];
      expect(entry).toBeDefined();
      for (const pose of poses) {
        const spec = entry.frames[pose];
        const page = typeof spec === 'string' ? spec : String(spec?.[0]);
        expect(atlases[page]?.frames[`${id}/${pose}`]?.frame.w).toBeGreaterThan(0);
      }
    };
    for (const kind of Object.keys(ENEMIES) as Array<keyof typeof ENEMIES>) {
      assertPoses(`enemy-${kind}`, ['walk0','walk5','stagger','hurt2',
        enemyMotion({ ...timing, kind }, false, 0),
        enemyMotion({ ...timing, kind, phase: 'windup' }, false, 0),
        enemyMotion({ ...timing, kind, hitFlash: .12 }, false, 0)]);
      for (const affix of ['frenzy','armored','explosive','leech']) {
        assertPoses(`elite-${affix}-enemy-${kind}`, ['idle','walk3','cut','hurt0']);
      }
    }
    for (const boss of BOSS_LIST) {
      const move = getBossMove(boss.id, boss.moves[0].id);
      assertPoses(`boss-${boss.id}`, [bossMotion({ ...timing, comboLeft: 0 }, move, false, 0), 'hurt0', 'stagger']);
    }
    for (const stop of VILLAGE_STOPS) {
      if (stop.art.startsWith('villager-') || stop.art.startsWith('npc_')) assertPoses(stop.art, ['idle','walk2','hurt0']);
    }
    for (const [id, actor] of Object.entries(actors)) assertPoses(id, Object.keys(actor.frames));
  });

  it('alternates conversation gestures and both sides of a sparring contact', () => {
    const mentor = VILLAGE_STOPS.find(stop => stop.id === 'skills')!;
    const courier = VILLAGE_STOPS.find(stop => stop.id === 'courier')!;
    expect(villageActivity(mentor, 4, 3).pose).toMatch(/^talk/);
    expect(villageActivity(courier, 4, 4).pose).toBe('idle');
    expect(villageActivity(courier, 7, 4).pose).toMatch(/^talk/);
    expect(sparringActivity(1).poses).toEqual(['cut', 'hurt0']);
    expect(sparringActivity(3.6).poses).toEqual(['hurt0', 'cut']);
  });
});
