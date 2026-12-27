import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { rollBoonChoices } from '../src/boons';
import { getMasteryLevel, getWeaponVisualTier } from '../src/forge';
import {
  FLOOR,
  GATE_TRIGGER_X,
  advanceStage,
  newGame,
  pickBoon,
  retryStage,
  step,
  type Input,
} from '../src/logic';
import {
  craftRuneAction,
  craftWeaponAction,
  defaultProgress,
  equipRuneAction,
  loadProgress,
  migrateV4Progress,
  recordBossRushClear,
  recordStageClear,
  saveProgress,
  upgradeWeaponAction,
} from '../src/progress';
import { STAGES, buildBossRushSegments, findStageIndex } from '../src/stages';

const none: Input = { move: 0, jump: false, dash: 0, slash: false, block: false };

describe('tiến trình v6, migration v4 và v5, lò rèn, boon, chế độ chơi & chống double-hit', () => {
  let prevStorage: Storage;
  let store: Record<string, string>;

  beforeEach(() => {
    prevStorage = globalThis.localStorage;
    store = {};
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      value: {
        getItem: (k: string) => store[k] ?? null,
        setItem: (k: string, v: string) => {
          store[k] = v;
        },
        removeItem: (k: string) => {
          delete store[k];
        },
      },
    });
  });

  afterEach(() => {
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      value: prevStorage,
    });
  });

  it('migration v4 -> v6 giữ nguyên ải đã mở, kỷ lục, checkpoint và cấp điểm võ học + nguyên liệu', () => {
    const v4 = {
      unlockedStage: 3,
      records: {
        0: { stars: 3, bestTime: 48.2 },
        1: { stars: 2, bestTime: 72.5 },
        2: { stars: 3, bestTime: 65.1 },
      },
      checkpoint: {
        stageIndex: 2,
        segmentIndex: 1,
        x: 180,
        weaponId: 'greatsword',
        skinId: 'ironclad',
      },
    };
    store['motkiem_progress_v4'] = JSON.stringify(v4);
    const loaded = loadProgress();
    expect(loaded.version).toBe(6);
    expect(loaded.unlockedStage).toBe(4);
    expect(loaded.records[0]).toEqual({ stars: 3, bestTime: 48.2 });
    expect(loaded.records[3]).toEqual({ stars: 3, bestTime: 65.1 });
    expect(loaded.checkpoint?.weaponId).toBe('greatsword');
    expect(loaded.skillPointsEarned).toBeGreaterThanOrEqual(5);
    expect(loaded.materials.ironShard).toBeGreaterThan(4);
    expect(loaded.challenges.bossesCleared.length).toBe(3);

    // Direct migrateV4Progress on invalid input falls back safely
    expect(migrateV4Progress(null).version).toBe(6);
  });

  it('remaps every V5 chapter reference, retains other progress, and persists stage IDs', () => {
    const v5 = {
      ...defaultProgress(), version: 5, unlockedStage: 5,
      records: { 2: { stars: 1, bestTime: 61 }, 4: { stars: 2, bestTime: 88 }, 5: { stars: 3, bestTime: 99 } },
      challenges: { noHitStages: [4], basicWeaponStages: [2, 5], bossesCleared: ['dark_lord'], achievements: ['first_clear'] },
      checkpoint: { stageIndex: 4, segmentIndex: 1, x: 255, weaponId: 'sword', skinId: 'knight', runBoons: ['wind'] },
      weaponLevels: { ...defaultProgress().weaponLevels, sword: 4 },
      materials: { ironShard: 19, emberCore: 10, voidEssence: 4, bloodJade: 5 },
    };
    store.motkiem_progress_v5 = JSON.stringify(v5);
    const data = loadProgress();
    const last = findStageIndex('citadel-2');
    const citadel = findStageIndex('citadel-1');
    const temple = findStageIndex('temple-1');
    expect(data.unlockedStage).toBe(last);
    expect(data.ngPlusUnlocked).toBe(true);
    expect(data.records[citadel]).toEqual(v5.records[4]);
    expect(data.records[findStageIndex('snow-1')]).toBeUndefined();
    expect(data.challenges.noHitStages).toEqual([citadel]);
    expect(data.challenges.basicWeaponStages).toEqual([temple, last]);
    expect(data.checkpoint).toMatchObject({ stageIndex: citadel, segmentIndex: 1, x: 255 });
    expect(data.weaponLevels.sword).toBe(4);
    expect(data.materials).toEqual({ ...v5.materials, iceCrystal: 0 });
    const saved = JSON.parse(store.motkiem_progress_v6);
    expect(saved.unlockedStageId).toBe('citadel-2');
    expect(saved.records['citadel-1']).toEqual(v5.records[4]);
    expect(saved.checkpoint.stageId).toBe('citadel-1');
    expect(loadProgress()).toEqual(data);
  });

  it('resumes an old boss-rush final checkpoint at Dark Lord after inserting the snow boss', () => {
    store.motkiem_progress_v5 = JSON.stringify({
      checkpoint: { stageIndex: 0, segmentIndex: 5, mode: 'bossRush', x: 200, weaponId: 'sword', skinId: 'knight' },
    });
    const checkpoint = loadProgress().checkpoint;
    const game = newGame({ mode: 'bossRush', checkpoint });
    expect(game.b.id).toBe('dark_lord');
    expect(JSON.parse(store.motkiem_progress_v6).checkpoint.bossId).toBe('dark_lord');
  });

  it('lò rèn: chế tạo Trường Thương/Huyết Kiếm, nâng cấp +0..+5, visual tier, thông thạo & phù văn', () => {
    let prog = {
      ...defaultProgress(),
      materials: { iceCrystal: 0, ironShard: 40, emberCore: 20, voidEssence: 10, bloodJade: 5 },
    };
    saveProgress(prog);

    // Craft spear
    expect(prog.unlockedWeapons.indexOf('spear')).toBe(-1);
    const ironBefore = prog.materials.ironShard;
    prog = craftWeaponAction(prog, 'spear')!;
    expect(prog).not.toBeNull();
    expect(prog.unlockedWeapons.indexOf('spear')).not.toBe(-1);
    expect(prog.materials.ironShard).toBeLessThan(ironBefore);

    // Upgrade sword +0 -> +5
    for (let lv = 0; lv < 5; lv++) {
      prog = upgradeWeaponAction(prog, 'sword')!;
      expect(prog.weaponLevels.sword).toBe(lv + 1);
    }
    expect(upgradeWeaponAction(prog, 'sword')).toBeNull(); // max +5
    expect(getWeaponVisualTier(0)).toBe(0);
    expect(getWeaponVisualTier(2)).toBe(1);
    expect(getWeaponVisualTier(4)).toBe(2);

    // Mastery levels
    expect(getMasteryLevel(0)).toBe(0);
    expect(getMasteryLevel(3)).toBe(1);
    expect(getMasteryLevel(8)).toBe(2);
    expect(getMasteryLevel(16)).toBe(3);

    // Craft & equip/unequip rune
    prog = craftRuneAction(prog, 'fire')!;
    expect(prog.unlockedRunes).toContain('fire');
    prog = equipRuneAction(prog, 'sword', 'fire');
    expect(prog.equippedRunes.sword).toBe('fire');
    prog = equipRuneAction(prog, 'sword', null);
    expect(prog.equippedRunes.sword).toBeNull();
  });

  it('cường hóa tạm thời (boon): quay 3 lựa chọn, lưu checkpoint, xóa khi retryStage/advanceStage', () => {
    const c = rollBoonChoices([], () => 0.1, 3);
    expect(c.length).toBe(3);
    expect(new Set(c.map((x) => x.id)).size).toBe(3);

    const g = newGame({ stageIndex: 0, segmentIndex: 1, rng: () => 0.2 });
    g.checkpoint = {
      stageIndex: 0,
      segmentIndex: 1,
      x: 180,
      weaponId: 'sword',
      skinId: 'knight',
      mode: 'story',
      runBoons: [],
    };
    for (let iter = 0; iter < 40 && g.state === 'play'; iter++) {
      g.enemies.forEach((e) => {
        e.hp = 0;
        e.t = 99;
      });
      step(g, none, 0.25);
      g.enemies.forEach((e) => (e.t = 99));
    }
    expect(g.state).toBe('boonPick');
    const chosen = g.boonChoices[0].id;
    expect(pickBoon(g, chosen)).toBe(true);
    expect(g.runBoons).toContain(chosen);
    expect(g.checkpoint.runBoons).toContain(chosen);

    retryStage(g);
    expect(g.runBoons.length).toBe(0);

    g.runBoons.push('speed_flow');
    advanceStage(g);
    expect(g.runBoons.length).toBe(0);
  });

  it('Boss Rush (7 boss), NG+, Training Room & ghi nhận thử thách No-Hit / Kiếm +0', () => {
    expect(buildBossRushSegments().length).toBe(7);

    const rush = newGame({ mode: 'bossRush', rng: () => 0 });
    expect(rush.bossActive).toBe(true);
    rush.b.hp = 0;
    const ev = step(rush, none, 0.016);
    expect(rush.state).toBe('gate');
    expect(ev.some((e) => e.type === 'gateOpen')).toBe(true);
    rush.p.x = GATE_TRIGGER_X;
    step(rush, { ...none, move: 1 }, 0.016);
    expect(rush.segmentIndex).toBe(1);
    expect(rush.state).toBe('boonPick'); // boon pick between Boss Rush bosses

    const afterRush = recordBossRushClear(142.3, 'sword');
    expect(afterRush.bossRushBest).toBe(142.3);
    expect(afterRush.challenges.achievements).toContain('boss_rush_clear');

    // Stage clear records No-Hit + Basic +0 Sword + NG+ unlock on stage 5
    const res = recordStageClear(11, 95, 0, STAGES[11].parTime, 11, {
      weaponId: 'sword',
      noHit: true,
    });
    expect(res.data.ngPlusUnlocked).toBe(true);
    expect(res.rewards.noHit).toBe(true);
    expect(res.rewards.basicWeaponClear).toBe(true);
    expect(res.data.challenges.noHitStages).toContain(11);
    expect(res.data.challenges.basicWeaponStages).toContain(11);

    // NG+ scales boss HP higher than story
    const gStory = newGame({ mode: 'story', stageIndex: 0, segmentIndex: 2 });
    const gNg = newGame({ mode: 'ngPlus', stageIndex: 0, segmentIndex: 2 });
    expect(gNg.b.maxHp).toBeGreaterThan(gStory.b.maxHp);

    // Training dummy never dies
    const gTr = newGame({ mode: 'training', rng: () => 0 });
    expect(gTr.enemies.length).toBe(1);
    gTr.enemies[0].hp = 1;
    gTr.enemies[0].x = gTr.p.x + 56;
    step(gTr, { ...none, slash: true }, 0.016);
    expect(gTr.enemies[0].hp).toBeGreaterThanOrEqual(1);
  });

  it('bẫy chu kỳ, rương thưởng, và projectile hitTargetIds không gây sát thương lặp lên cùng mục tiêu', () => {
    const g = newGame({ stageIndex: 0, segmentIndex: 0, rng: () => 0 });
    expect(g.chests.length).toBeGreaterThanOrEqual(1);
    const ch = g.chests[0];
    g.p.x = ch.x;
    const evChest = step(g, none, 0.016);
    expect(ch.opened).toBe(true);
    expect(evChest.some((e) => e.type === 'chestOpen')).toBe(true);

    // Trap activates on cycle and hits player at its centered hitbox tr.x
    const gTrap = newGame({ stageIndex: 3, segmentIndex: 0, rng: () => 0 });
    expect(gTrap.traps.length).toBeGreaterThanOrEqual(1);
    const tr = gTrap.traps[0];
    tr.phaseT = tr.cycle - 0.1;
    gTrap.enemies.forEach((e) => (e.t = 99));
    gTrap.p.x = tr.x;
    const hpBeforeTrap = gTrap.p.hp;
    step(gTrap, none, 0.016);
    expect(tr.active).toBe(true);
    expect(gTrap.p.hp).toBeLessThan(hpBeforeTrap);

    // Trap cycle <= 0 must not yield NaN
    tr.cycle = 0;
    tr.phaseT = 0;
    step(gTrap, none, 0.016);
    expect(Number.isFinite(tr.phaseT)).toBe(true);

    // Boss Rush checkpoint at boss 6 (segmentIndex 5) must NOT clamp down to story stage length
    const cpData = defaultProgress();
    cpData.checkpoint = {
      stageIndex: 0,
      segmentIndex: 5,
      x: 180,
      weaponId: 'sword',
      skinId: 'knight',
      mode: 'bossRush',
      runBoons: [],
    };
    saveProgress(cpData);
    expect(loadProgress().checkpoint?.segmentIndex).toBe(5);

    // Player firing moonwave while standing on an elevated platform spawns at player's y
    const gPlat = newGame({ stageIndex: 0, segmentIndex: 1, weapon: 'sword', rng: () => 0 });
    gPlat.p.x = 400;
    gPlat.p.y = 184;
    gPlat.p.onPlatform = true;
    step(gPlat, { ...none, skill1: true }, 0.016);
    const mw = gPlat.projs.find((pr) => pr.kind === 'moonwave');
    expect(mw).toBeDefined();
    expect(mw!.y).toBe(184);

    // Piercing projectile hits boss ONCE thanks to hitTargetIds
    const gp = newGame({ stageIndex: 0, segmentIndex: 2, rng: () => 0 });
    gp.b.t = 99;
    gp.b.x = 300;
    const startHp = gp.b.hp;
    gp.projs = [
      {
        id: 201,
        owner: 'player',
        kind: 'kiwave',
        x: 295,
        y: FLOOR,
        vx: 100,
        vy: 0,
        w: 48,
        h: 64,
        dmg: 4,
        life: 1,
        hit: false,
        reflected: false,
        pierce: true,
        hitTargetIds: [],
      },
    ];
    for (let i = 0; i < 6; i++) {
      gp.freeze = 0;
      step(gp, none, 0.016);
    }
    expect(gp.b.hp).toBe(startHp - 4);
  });
});
