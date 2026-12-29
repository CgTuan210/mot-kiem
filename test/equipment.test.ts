import { existsSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import {
  ARMOR_ITEMS,
  ARMOR_ITEM_LIST,
  RINGS,
  RING_LIST,
  computeEquipmentBonuses,
} from '../src/equipment';
import {
  BASE_PARRY_WINDOW,
  FLOOR,
  advanceSegment,
  newGame,
  retryStage,
  step,
  type Input,
} from '../src/logic';
import {
  buyArmorAction,
  buyRingAction,
  craftRuneAction,
  defaultProgress,
  equipArmorAction,
  equipRingAction,
  equipRuneAction,
  loadProgress,
} from '../src/progress';
import { SKINS } from '../src/skins';

const idle: Input = { move: 0, jump: false, dash: 0, slash: false, block: false };

function stubStorage() {
  const map = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => {
      map.set(k, v);
    },
    removeItem: (k: string) => {
      map.delete(k);
    },
    clear: () => map.clear(),
  });
}

describe('Milestone 6: Armor (3x3), Rings (3), Weapon-only Runes', () => {
  it('ships valid Xu prices and existing v5 native PNG icons for all 9 armor pieces and 3 rings', () => {
    expect(ARMOR_ITEM_LIST).toHaveLength(9);
    expect(RING_LIST).toHaveLength(3);
    for (const item of ARMOR_ITEM_LIST) {
      expect(item.priceXu).toBeGreaterThan(0);
      expect(existsSync(`public/art/native_png/${item.texture}.png`)).toBe(true);
    }
    for (const ring of RING_LIST) {
      expect(ring.priceXu).toBeGreaterThan(0);
      expect(existsSync(`public/art/native_png/${ring.texture}.png`)).toBe(true);
    }
  });

  it('buys, equips one per armor slot & one ring, unequips, persists, and leaves weapon runes untouched', () => {
    stubStorage();
    let prog = defaultProgress();
    prog.materials.ironShard = 20;
    prog.materials.emberCore = 10;
    prog = craftRuneAction(prog, 'fire')!;
    prog = equipRuneAction(prog, 'sword', 'fire');

    // Cannot buy or equip without sufficient Xu / ownership
    expect(buyArmorAction(prog, 'helm_epic')).toBeNull();
    expect(equipArmorAction(prog, 'helm', 'epic').equippedArmor.helm).toBeNull();
    expect(buyRingAction(prog, 'ring_bronze')).toBeNull();
    expect(equipRingAction(prog, 'ring_bronze').equippedRing).toBeNull();

    prog.xu = 200_000;
    prog = buyArmorAction(prog, 'helm_common')!;
    prog = buyArmorAction(prog, 'helm_epic')!;
    expect(buyArmorAction(prog, 'helm_epic')).toBeNull(); // duplicate rejected
    prog = equipArmorAction(prog, 'helm', 'common');
    expect(prog.equippedArmor.helm).toBe('common');
    prog = equipArmorAction(prog, 'helm', 'epic'); // replaces common in helm slot
    expect(prog.equippedArmor.helm).toBe('epic');

    prog = buyRingAction(prog, 'ring_silver')!;
    prog = equipRingAction(prog, 'ring_silver');
    expect(prog.equippedRing).toBe('ring_silver');

    // Runes remain strictly keyed to weapons and untouched
    expect(prog.unlockedRunes).toEqual(['fire']);
    expect(prog.equippedRunes.sword).toBe('fire');

    const loaded = loadProgress();
    expect(loaded.equippedArmor.helm).toBe('epic');
    expect(loaded.equippedRing).toBe('ring_silver');
    expect(loaded.equippedRunes.sword).toBe('fire');

    // Unequip cleanly
    prog = equipArmorAction(prog, 'helm', null);
    prog = equipRingAction(prog, null);
    expect(prog.equippedArmor.helm).toBeNull();
    expect(prog.equippedRing).toBeNull();
    vi.unstubAllGlobals();
  });

  it('computes combined bonuses from 3 armor slots + 1 ring with safety caps', () => {
    const bonuses = computeEquipmentBonuses(
      { helm: 'epic', body: 'epic', boots: 'epic' },
      'ring_earth_red'
    );
    expect(bonuses).toEqual({
      maxHpBonus:
        ARMOR_ITEMS.helm_epic.bonuses.maxHpBonus! +
        ARMOR_ITEMS.body_epic.bonuses.maxHpBonus! +
        ARMOR_ITEMS.boots_epic.bonuses.maxHpBonus! +
        RINGS.ring_earth_red.bonuses.maxHpBonus!,
      dmgReduceBonus: 0.18,
      blockBonus: 0,
      dmgMultBonus: 0,
      parryWindowBonus: 0.03,
      postureMultBonus: 0.18,
    });
  });

  it('applies equipment bonuses in combat across maxHp, segment/retry reset, dmg, posture, parry, block, and hurt', () => {
    const bonuses = computeEquipmentBonuses(
      { helm: 'epic', body: 'epic', boots: 'epic' },
      'ring_silver'
    );
    const base = newGame({ weapon: 'sword', skin: 'knight', stageIndex: 0, segmentIndex: 2, rng: () => 0.5 });
    const gear = newGame({
      weapon: 'sword',
      skin: 'knight',
      stageIndex: 0,
      segmentIndex: 2,
      equipmentBonuses: bonuses,
      rng: () => 0.5,
    });

    expect(gear.p.maxHp).toBe(SKINS.knight.maxHp + bonuses.maxHpBonus);
    expect(gear.p.hp).toBe(gear.p.maxHp);

    // Preserved across advanceSegment & retryStage
    advanceSegment(gear);
    expect(gear.p.maxHp).toBe(SKINS.knight.maxHp + bonuses.maxHpBonus);
    retryStage(gear);
    expect(gear.p.maxHp).toBe(SKINS.knight.maxHp + bonuses.maxHpBonus);

    // Parry window extended by helm_epic (+0.03) + ring_silver (+0.02)
    step(gear, { ...idle, block: true }, 0.001);
    expect(gear.p.parryT).toBeCloseTo(BASE_PARRY_WINDOW + bonuses.parryWindowBonus - 0.001, 3);

    // Attack dmg & posture boosted by ring_silver (+10% dmg) + boots_epic (+10% posture)
    const gA = newGame({ weapon: 'sword', skin: 'knight', stageIndex: 0, segmentIndex: 2, rng: () => 0.5 });
    const gB = newGame({
      weapon: 'sword',
      skin: 'knight',
      stageIndex: 0,
      segmentIndex: 2,
      equipmentBonuses: bonuses,
      rng: () => 0.5,
    });
    for (const g of [gA, gB]) {
      g.b.x = g.p.x + 54;
      g.b.t = 99;
      step(g, { ...idle, slash: true }, 1 / 60);
    }
    expect(gB.b.maxHp - gB.b.hp).toBeGreaterThan(gA.b.maxHp - gA.b.hp);
    expect(gB.b.posture).toBeGreaterThan(gA.b.posture);

    // Unblocked incoming dmg reduced by body_epic (-12%)
    const gHurtBase = newGame({ weapon: 'sword', skin: 'knight', stageIndex: 0, segmentIndex: 0, rng: () => 0.5 });
    const gHurtGear = newGame({
      weapon: 'sword',
      skin: 'knight',
      stageIndex: 0,
      segmentIndex: 0,
      equipmentBonuses: bonuses,
      rng: () => 0.5,
    });
    for (const g of [gHurtBase, gHurtGear]) {
      g.enemies = [];
      g.projs.push({
        id: 99,
        owner: 'boss',
        kind: 'bolt',
        x: g.p.x,
        y: FLOOR - 24,
        vx: -10,
        vy: 0,
        w: 20,
        h: 20,
        dmg: 25,
        life: 1,
        hit: false,
        reflected: false,
        hitTargetIds: [],
      });
      step(g, idle, 1 / 60);
    }
    expect(gHurtGear.p.maxHp - gHurtGear.p.hp).toBeLessThan(gHurtBase.p.maxHp - gHurtBase.p.hp);

    // Block reduction boosted by ring_bronze (+5%)
    const bronze = computeEquipmentBonuses(null, 'ring_bronze');
    const gBlkBase = newGame({ weapon: 'sword', skin: 'knight', stageIndex: 0, segmentIndex: 0, rng: () => 0.5 });
    const gBlkRing = newGame({
      weapon: 'sword',
      skin: 'knight',
      stageIndex: 0,
      segmentIndex: 0,
      equipmentBonuses: bronze,
      rng: () => 0.5,
    });
    for (const g of [gBlkBase, gBlkRing]) {
      g.enemies = [];
      g.p.blocking = true;
      g.p.blockingPrev = true;
      g.p.parryT = 0;
      g.projs.push({
        id: 100,
        owner: 'boss',
        kind: 'bolt',
        x: g.p.x,
        y: FLOOR - 24,
        vx: -10,
        vy: 0,
        w: 20,
        h: 20,
        dmg: 40,
        life: 1,
        hit: false,
        reflected: false,
        hitTargetIds: [],
      });
      step(g, { ...idle, block: true }, 1 / 60);
    }
    expect(gBlkRing.p.maxHp - gBlkRing.p.hp).toBe(Math.round(40 * (1 - (SKINS.knight.blockReduction + 0.05))));
    expect(gBlkRing.p.maxHp - gBlkRing.p.hp).toBeLessThan(gBlkBase.p.maxHp - gBlkBase.p.hp);
    void base;
  });
});
