import { describe, expect, it, vi } from 'vitest';
import {
  SCYTHE_POISON_DPS,
  SCYTHE_POISON_DUR,
  SCYTHE_POISON_ICD,
  newGame,
  step,
  type Input,
} from '../src/logic';
import {
  SCYTHE_PRICE_XU,
  buyCosmeticSkinAction,
  buyScytheAction,
  canBuyScythe,
  craftWeaponAction,
  defaultProgress,
  equipCosmeticSkinAction,
  loadProgress,
} from '../src/progress';
import {
  CHARACTERS,
  COSMETIC_SKINS,
  COSMETIC_SKIN_LIST,
  SKINS,
} from '../src/skins';
import { WEAPONS } from '../src/weapons';
import { STORY_BEATS } from '../src/story-data';

const idle: Input = { move: 0, jump: false, dash: 0, slash: false, block: false };

function stubStorage() {
  const map = new Map<string, string>();
  const mock = {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => {
      map.set(k, v);
    },
    removeItem: (k: string) => {
      map.delete(k);
    },
    clear: () => map.clear(),
  };
  vi.stubGlobal('localStorage', mock);
  return mock;
}

describe('Milestone 5: Scythe, Hammer & Cosmetic Skins', () => {
  it('Scythe poison deals 2 HP/s for 5s ignoring full armor and enforces 25s ICD', () => {
    const g = newGame({ weapon: 'scythe', stageIndex: 0, segmentIndex: 0, rng: () => 0.5 });
    const target = g.enemies[0];
    target.x = g.p.x + 42;
    target.hp = 100;
    target.maxHp = 100;
    target.armorHp = 50;
    target.armorMax = 50;
    target.shieldedByWarden = true;
    target.t = 99;
    // Keep other enemies away so they don't interfere.
    for (let i = 1; i < g.enemies.length; i++) g.enemies[i].x = 760;

    step(g, { ...idle, slash: true }, 1 / 60);
    expect(target.poisonTicksLeft).toBe(SCYTHE_POISON_DUR);
    expect(g.p.poisonIcd).toBeCloseTo(SCYTHE_POISON_ICD, 2);

    const hpAfterHit = target.hp;
    const armorAfterHit = target.armorHp;
    // Advance 6 seconds in 0.1s steps with freeze cleared.
    for (let i = 0; i < 60; i++) {
      g.freeze = 0;
      target.t = 99;
      step(g, idle, 0.1);
    }
    expect(target.hp).toBeCloseTo(hpAfterHit - SCYTHE_POISON_DPS * SCYTHE_POISON_DUR, 2);
    expect(target.armorHp).toBe(armorAfterHit);
    expect(target.poisonTicksLeft).toBe(0);

    // Within 25s ICD, hitting again does NOT re-apply poison.
    expect(g.p.poisonIcd).toBeGreaterThan(15);
    target.x = g.p.x + 42;
    step(g, { ...idle, slash: true }, 1 / 60);
    expect(target.poisonTicksLeft).toBe(0);

    // After ICD expires, hitting re-applies poison.
    g.freeze = 0;
    g.p.poisonIcd = 0;
    g.p.slashCd = 0;
    target.x = g.p.x + 42;
    step(g, { ...idle, slash: true }, 1 / 60);
    expect(target.poisonTicksLeft).toBe(SCYTHE_POISON_DUR);
  });

  it('Scythe requires Chapter 1 clear + 200.000 Xu and cannot be crafted with materials', () => {
    stubStorage();
    const prog = defaultProgress();
    prog.materials.ironShard = 999;
    prog.materials.emberCore = 999;
    prog.materials.voidEssence = 999;
    prog.materials.bloodJade = 999;
    expect(craftWeaponAction(prog, 'scythe')).toBeNull();
    expect(WEAPONS.scythe.xuPrice).toBe(200_000);
    expect(canBuyScythe(prog)).toBe(false);

    // Only 2 of 3 Chapter 1 beats cleared -> still blocked.
    prog.chronicle.cleared = STORY_BEATS.slice(0, 2).map((b) => b.id);
    prog.xu = SCYTHE_PRICE_XU;
    expect(canBuyScythe(prog)).toBe(false);
    expect(buyScytheAction(prog)).toBeNull();

    // All 3 Chapter 1 beats cleared, insufficient Xu -> blocked.
    prog.chronicle.cleared = STORY_BEATS.slice(0, 3).map((b) => b.id);
    prog.xu = SCYTHE_PRICE_XU - 1;
    expect(canBuyScythe(prog)).toBe(true);
    expect(buyScytheAction(prog)).toBeNull();

    // Exact 200.000 Xu -> succeeds and persists.
    prog.xu = SCYTHE_PRICE_XU;
    const bought = buyScytheAction(prog);
    expect(bought).not.toBeNull();
    expect(bought!.xu).toBe(0);
    expect(bought!.unlockedWeapons).toContain('scythe');
    expect(canBuyScythe(bought!)).toBe(false);
    expect(loadProgress().unlockedWeapons).toContain('scythe');
    vi.unstubAllGlobals();
  });

  it('Hammer breaks enemy armor and frontal shield faster than Sword', () => {
    const gHammer = newGame({ weapon: 'hammer', stageIndex: 0, segmentIndex: 0, rng: () => 0.5 });
    const gSword = newGame({ weapon: 'sword', stageIndex: 0, segmentIndex: 0, rng: () => 0.5 });

    for (const g of [gHammer, gSword]) {
      const e = g.enemies[0];
      e.x = g.p.x + 48;
      e.armorHp = 80;
      e.armorMax = 80;
      e.hp = 200;
      e.t = 99;
      for (let i = 1; i < g.enemies.length; i++) g.enemies[i].x = 760;
      step(g, { ...idle, slash: true }, 1 / 60);
    }

    const hammerArmorLost = 80 - gHammer.enemies[0].armorHp;
    const swordArmorLost = 80 - gSword.enemies[0].armorHp;
    expect(hammerArmorLost).toBeGreaterThan(swordArmorLost * 2);

    // Hammer breaks frontal shield on a normal hit.
    const gShield = newGame({ weapon: 'hammer', stageIndex: 0, segmentIndex: 0, rng: () => 0.5 });
    const sh = gShield.enemies[0];
    sh.kind = 'shield';
    sh.dir = -1;
    sh.x = gShield.p.x + 48;
    sh.shieldBrokenT = 0;
    sh.armorHp = 0;
    sh.t = 99;
    for (let i = 1; i < gShield.enemies.length; i++) gShield.enemies[i].x = 760;
    const ev = step(gShield, { ...idle, slash: true }, 1 / 60);
    expect(ev.some((e) => e.type === 'shieldBreak')).toBe(true);
    expect(sh.shieldBrokenT).toBeGreaterThan(0);
  });

  it('CHARACTERS alias SKINS while COSMETIC_SKINS are priced 8k/25k/60k/180k with zero stat fields', () => {
    stubStorage();
    expect(CHARACTERS).toBe(SKINS);
    expect(COSMETIC_SKIN_LIST.map((s) => s.priceXu)).toEqual([8_000, 25_000, 60_000, 180_000]);
    for (const skin of COSMETIC_SKIN_LIST) {
      expect('maxHp' in skin).toBe(false);
      expect('blockReduction' in skin).toBe(false);
      expect('parryWindowBonus' in skin).toBe(false);
      expect('dashSpeedMult' in skin).toBe(false);
    }

    let prog = defaultProgress();
    prog.xu = COSMETIC_SKINS.legendary.priceXu - 1;
    expect(buyCosmeticSkinAction(prog, 'legendary')).toBeNull();
    expect(equipCosmeticSkinAction(prog, 'legendary').equippedCosmetic).toBeNull();

    prog.xu = COSMETIC_SKINS.legendary.priceXu + COSMETIC_SKINS.common.priceXu;
    const afterLeg = buyCosmeticSkinAction(prog, 'legendary')!;
    expect(afterLeg.xu).toBe(COSMETIC_SKINS.common.priceXu);
    expect(buyCosmeticSkinAction(afterLeg, 'legendary')).toBeNull();
    const equipped = equipCosmeticSkinAction(afterLeg, 'legendary');
    expect(equipped.equippedCosmetic).toBe('legendary');
    expect(loadProgress().equippedCosmetic).toBe('legendary');
    vi.unstubAllGlobals();
  });
});
