import { describe, it, expect } from 'vitest';
import { ENEMIES } from '../src/enemies';
import {
  BASE_PARRY_WINDOW,
  FLOOR,
  GATE_TRIGGER_X,
  SAVEPOINT_X,
  bossBodyBox,
  newGame,
  pickBoon,
  step,
  swipeBox,
  type GameEvent,
  type Input,
} from '../src/logic';
import { computeStars } from '../src/progress';
import { SKINS } from '../src/skins';
import { STAGES } from '../src/stages';
import { WEAPONS } from '../src/weapons';

const none: Input = { move: 0, jump: false, dash: 0, slash: false, block: false };

const advanceFrames = (
  g: ReturnType<typeof newGame>,
  count: number,
  input: Input = none,
  dt = 0.016
): GameEvent[] => {
  const all: GameEvent[] = [];
  for (let i = 0; i < count; i++) {
    g.freeze = 0;
    all.push(...step(g, input, dt));
  }
  return all;
};

describe('một kiếm — vũ khí, skin, quái theo đợt, savepoint & world map', () => {
  it('thông số 5 vũ khí: dmg, tốc độ chạy, dash cd, range, hitstop', () => {
    expect(WEAPONS.sword.comboDmg).toEqual([1, 1, 2]);
    expect(WEAPONS.sword.slashCd).toBe(0.27);
    expect(WEAPONS.sword.range).toBe(72);
    expect(WEAPONS.sword.hitstop).toBe(0.05);
    expect(WEAPONS.sword.moveSpeed).toBe(260);
    expect(WEAPONS.sword.dashCd).toBe(0.45);

    expect(WEAPONS.greatsword.comboDmg).toEqual([2, 2, 4]);
    expect(WEAPONS.greatsword.slashCd).toBe(0.48);
    expect(WEAPONS.greatsword.range).toBe(98);
    expect(WEAPONS.greatsword.hitstop).toBe(0.11);
    expect(WEAPONS.greatsword.moveSpeed).toBe(210);
    expect(WEAPONS.greatsword.dashCd).toBe(0.65);
    expect(WEAPONS.greatsword.hit3HyperArmor).toBe(0.35);

    expect(WEAPONS.dualblades.comboDmg).toEqual([0.6, 0.6, 1.2]);
    expect(WEAPONS.dualblades.slashCd).toBe(0.15);
    expect(WEAPONS.dualblades.range).toBe(54);
    expect(WEAPONS.dualblades.hitstop).toBe(0.025);
    expect(WEAPONS.dualblades.moveSpeed).toBe(305);
    expect(WEAPONS.dualblades.dashCd).toBe(0.3);

    expect(WEAPONS.spear.range).toBe(108);
    expect(WEAPONS.spear.sweetSpotMin).toBe(58);
    expect(WEAPONS.bloodblade.comboDmg).toEqual([1.3, 1.4, 2.6]);
  });

  it('combo 3 nhịp Trường Kiếm (1 -> 1 -> 2), phát đủ sự kiện VFX & bộ đếm xN HIT', () => {
    const g = newGame({ weapon: 'sword', skin: 'knight', stageIndex: 0, segmentIndex: 2, rng: () => 0 });
    g.b.t = 99;
    g.b.x = g.p.x + 56;
    const startHp = g.b.hp;

    const e1 = step(g, { ...none, slash: true }, 0.016);
    expect(e1.some((e) => e.type === 'slash' && e.slashKind === 'combo1' && e.weaponId === 'sword')).toBe(true);
    expect(g.b.hp).toBe(startHp - 1);
    expect(g.comboHits).toBe(1);

    advanceFrames(g, 20);
    const e2 = step(g, { ...none, slash: true }, 0.016);
    expect(e2.some((e) => e.type === 'slash' && e.slashKind === 'combo2')).toBe(true);
    expect(g.b.hp).toBe(startHp - 2);
    expect(g.comboHits).toBe(2);

    advanceFrames(g, 20);
    const e3 = step(g, { ...none, slash: true }, 0.016);
    expect(e3.some((e) => e.type === 'slash' && e.slashKind === 'combo3')).toBe(true);
    expect(g.b.hp).toBe(startHp - 4);
    expect(g.comboHits).toBe(3);
  });

  it('Đại Đao nhát 3 có hyper-armor giảm 35% sát thương nhận vào', () => {
    const g = newGame({ weapon: 'greatsword', skin: 'knight', stageIndex: 0, segmentIndex: 2, rng: () => 0 });
    g.p.x = 300;
    g.p.slashT = 0.2;
    g.p.slashKind = 'combo3';
    g.b.phase = 'attack';
    g.b.attack = 'swipe';
    g.b.moveId = 'horizontal_slash';
    g.b.dir = -1;
    g.b.t = 0.2;
    const sb = swipeBox(g);
    g.p.x = sb.x + sb.w / 2;

    const raw = STAGES[0].atkDmg.swipe;
    const ev = step(g, none, 0.016);
    expect(g.p.hp).toBe(SKINS.knight.maxHp - Math.round(raw * 0.65));
    expect(ev.some((e) => e.type === 'hurt' && e.hyperArmor)).toBe(true);
  });

  it('Song Đao nhát 3 đánh đòn kép (+2 combo)', () => {
    const g = newGame({ weapon: 'dualblades', skin: 'rogue', stageIndex: 0, segmentIndex: 2, rng: () => 0 });
    g.b.t = 99;
    g.b.x = g.p.x + 42;
    const startHp = g.b.hp;

    g.p.comboStep = 2;
    g.p.comboWindowT = 0.5;
    step(g, { ...none, slash: true }, 0.016);
    expect(g.b.hp).toBe(Number((startHp - 1.2).toFixed(2)));
    expect(g.comboHits).toBe(2);
  });

  it('tách riêng Tuyệt Kỹ (i.ulti) khỏi Chém thường (i.slash) ở 3/3 nội tại', () => {
    // Pressing slash at 3/3 charge must NOT trigger ulti or spend charge!
    const gs = newGame({ weapon: 'sword', stageIndex: 0, segmentIndex: 2, rng: () => 0 });
    gs.b.t = 99;
    gs.b.x = gs.p.x + 150;
    gs.p.charge = 3;
    const eSlash = step(gs, { ...none, slash: true }, 0.016);
    expect(eSlash.some((e) => e.type === 'ulti')).toBe(false);
    expect(gs.p.charge).toBe(3);

    // Triggering i.ulti fires Thiên Nguyệt Kiếm Trận (3 moonwaves totaling 9 dmg)
    advanceFrames(gs, 25);
    const hs = gs.b.hp;
    const es = step(gs, { ...none, ulti: true }, 0.016);
    expect(es.some((e) => e.type === 'ulti' && e.slashKind === 'ulti')).toBe(true);
    expect(gs.p.charge).toBe(0);
    expect(gs.projs.filter((p) => p.kind === 'moonwave').length).toBe(3);
    advanceFrames(gs, 35);
    expect(gs.b.hp).toBe(hs - 9);

    // Greatsword ulti: twin earth pillars sharing castId (12 dmg total)
    const gg = newGame({ weapon: 'greatsword', stageIndex: 0, segmentIndex: 2, rng: () => 0 });
    gg.b.t = 99;
    gg.b.x = gg.p.x + 90;
    gg.p.charge = 3;
    const hg = gg.b.hp;
    const eg = step(gg, { ...none, ulti: true }, 0.016);
    expect(eg.some((e) => e.type === 'ulti' && e.weaponId === 'greatsword')).toBe(true);
    expect(gg.projs.filter((p) => p.kind === 'quake').length).toBe(2);
    advanceFrames(gg, 25);
    expect(gg.b.hp).toBe(hg - 12);

    // Dualblades ulti: 4 shadow slashes (4 x 1.5 = 6.0 dmg + invulnerable)
    const gd = newGame({ weapon: 'dualblades', stageIndex: 0, segmentIndex: 2, rng: () => 0 });
    gd.b.t = 99;
    gd.b.x = gd.p.x + 120;
    gd.p.charge = 3;
    const hd = gd.b.hp;
    const ed = step(gd, { ...none, ulti: true }, 0.016);
    expect(ed.some((e) => e.type === 'ulti' && e.weaponId === 'dualblades')).toBe(true);
    expect(gd.p.inv).toBeGreaterThan(0);
    advanceFrames(gd, 25);
    expect(gd.b.hp).toBe(Number((hd - 6).toFixed(2)));
    expect(gd.comboHits).toBe(4);
  });

  it('đòn tụ lực (slashHold -> chargeRelease), phá thế (postureBreak) & kết liễu (execute)', () => {
    const g = newGame({ weapon: 'greatsword', stageIndex: 0, segmentIndex: 2, rng: () => 0 });
    g.b.t = 99;
    g.b.x = g.p.x + 70;
    const startHp = g.b.hp;

    const holdEvs = advanceFrames(g, 35, { ...none, slashHold: true }, 0.016);
    expect(holdEvs.some((e) => e.type === 'chargeStart')).toBe(true);
    expect(holdEvs.some((e) => e.type === 'chargeReady')).toBe(true);

    const relEvs = step(g, { ...none, chargeRelease: true }, 0.016);
    expect(relEvs.some((e) => e.type === 'slash' && e.slashKind === 'charge')).toBe(true);
    expect(g.b.hp).toBe(startHp - WEAPONS.greatsword.chargeDmg);
    expect(g.b.posture).toBeGreaterThan(0);

    // Push posture over max to trigger postureBreak -> canExecute -> execute finisher
    g.freeze = 0;
    g.b.posture = g.b.maxPosture - 5;
    advanceFrames(g, 35);
    g.b.t = 99;
    g.b.x = g.p.x + 70;
    const brkEv = step(g, { ...none, slash: true }, 0.016);
    expect(brkEv.some((e) => e.type === 'postureBreak')).toBe(true);
    expect(g.b.canExecute).toBe(true);
    expect(g.postureBreaks).toBe(1);

    const preExecHp = g.b.hp;
    advanceFrames(g, 40);
    g.b.canExecute = true;
    g.b.x = g.p.x + 70;
    const execEv = step(g, { ...none, slash: true }, 0.016);
    expect(execEv.some((e) => e.type === 'execute')).toBe(true);
    expect(g.executions).toBe(1);
    expect(g.b.hp).toBeLessThan(preExecHp - 10);
  });

  it('đòn không thể đỡ (unblockable) xuyên qua block/parry & animation cancel có kiểm soát', () => {
    const g = newGame({ weapon: 'sword', skin: 'ironclad', stageIndex: 3, segmentIndex: 2, rng: () => 0 });
    g.b.t = 99;
    g.p.x = 300;
    g.projs = [
      {
        id: 50,
        owner: 'boss',
        kind: 'lavawave',
        x: g.p.x,
        y: FLOOR,
        vx: -260,
        vy: 0,
        w: 30,
        h: 40,
        dmg: 20,
        life: 1,
        hit: false,
        reflected: false,
        unblockable: true,
        hitTargetIds: [],
      },
    ];
    const ev = step(g, { ...none, block: true }, 0.016);
    expect(ev.some((e) => e.type === 'parry')).toBe(false);
    expect(ev.some((e) => e.type === 'guardBreak')).toBe(true);
    expect(ev.some((e) => e.type === 'hurt' && e.unblockable === true)).toBe(true);
    expect(g.p.hp).toBe(SKINS.ironclad.maxHp - 20);

    // Controlled animation cancel: cannot cancel during attackLockT, can cancel in cancelWindowT
    const gc = newGame({ weapon: 'sword', stageIndex: 0, segmentIndex: 2, rng: () => 0 });
    gc.b.t = 99;
    gc.p.slashT = 0.15;
    gc.p.attackLockT = 0.08;
    gc.p.cancelWindowT = 0.1;
    step(gc, { ...none, dash: 1 }, 0.016);
    expect(gc.p.dashT).toBe(0);

    gc.p.attackLockT = 0;
    gc.p.cancelWindowT = 0.1;
    step(gc, { ...none, dash: 1 }, 0.016);
    expect(gc.p.dashT).toBeGreaterThan(0);
  });

  it('air slash hãm rơi trên không và dash thrust tăng tầm khi đang lướt (+ VFX events)', () => {
    const g = newGame({ weapon: 'sword', segmentIndex: 2, rng: () => 0 });
    g.b.t = 99;
    g.p.y = FLOOR - 55;
    g.p.vy = 220;
    const ea = step(g, { ...none, slash: true }, 0.016);
    expect(g.p.slashKind).toBe('air');
    expect(ea.some((e) => e.type === 'slash' && e.slashKind === 'air')).toBe(true);
    expect(g.p.vy).toBeLessThan(0);

    const g2 = newGame({ weapon: 'sword', segmentIndex: 2, rng: () => 0 });
    g2.b.t = 99;
    g2.b.x = g2.p.x + 88;
    g2.p.dashT = 0.1;
    const h2 = g2.b.hp;
    const ed = step(g2, { ...none, slash: true }, 0.016);
    expect(g2.p.slashKind).toBe('dashThrust');
    expect(ed.some((e) => e.type === 'slash' && e.slashKind === 'dashThrust')).toBe(true);
    expect(g2.b.hp).toBe(h2 - WEAPONS.sword.dashThrustDmg);
  });

  it('chặn thường giảm 70% sát thương (82% với skin ironclad) & parry đúng cửa sổ phản dame', () => {
    const raw = STAGES[0].atkDmg.proj;

    const gk = newGame({ skin: 'knight', stageIndex: 0, segmentIndex: 2, rng: () => 0 });
    gk.b.t = 99;
    step(gk, { ...none, block: true }, 0.016);
    advanceFrames(gk, 18, { ...none, block: true });
    expect(gk.p.parryT).toBe(0);
    gk.projs = [{ id: 1, owner: 'boss', kind: 'ironwave', x: gk.p.x, y: FLOOR, vx: -300, vy: 0, w: 26, h: 30, dmg: raw, life: 1, hit: false, reflected: false, hitTargetIds: [] }];
    step(gk, { ...none, block: true }, 0.016);
    expect(gk.p.hp).toBe(SKINS.knight.maxHp - Math.max(1, Math.round(raw * 0.3)));

    const gi = newGame({ skin: 'ironclad', stageIndex: 0, segmentIndex: 2, rng: () => 0 });
    gi.b.t = 99;
    step(gi, { ...none, block: true }, 0.016);
    advanceFrames(gi, 22, { ...none, block: true });
    gi.projs = [{ id: 2, owner: 'boss', kind: 'ironwave', x: gi.p.x, y: FLOOR, vx: -300, vy: 0, w: 26, h: 30, dmg: raw, life: 1, hit: false, reflected: false, hitTargetIds: [] }];
    step(gi, { ...none, block: true }, 0.016);
    expect(gi.p.hp).toBe(SKINS.ironclad.maxHp - Math.max(1, Math.round(raw * 0.18)));

    const gBase = newGame({ weapon: 'sword', skin: 'knight', stageIndex: 0, segmentIndex: 2, rng: () => 0 });
    gBase.b.t = 99;
    step(gBase, { ...none, block: true }, 0.001);
    expect(gBase.p.parryT).toBeCloseTo(BASE_PARRY_WINDOW, 2);

    const gWide = newGame({ weapon: 'greatsword', skin: 'ironclad', stageIndex: 0, segmentIndex: 2, rng: () => 0 });
    gWide.b.t = 99;
    step(gWide, { ...none, block: true }, 0.001);
    expect(gWide.p.parryT).toBeGreaterThan(BASE_PARRY_WINDOW + 0.08);

    const g = newGame({ weapon: 'dualblades', skin: 'knight', stageIndex: 0, segmentIndex: 2, rng: () => 0 });
    g.b.phase = 'attack';
    g.b.attack = 'swipe';
    g.b.dir = -1;
    g.b.t = 0.2;
    const sb = swipeBox(g);
    g.p.x = sb.x + sb.w / 2;
    const bHp = g.b.hp;

    const ev = step(g, { ...none, block: true }, 0.016);
    expect(ev.some((e) => e.type === 'parry')).toBe(true);
    expect(g.p.hp).toBe(SKINS.knight.maxHp);
    expect(g.b.hp).toBe(bHp - STAGES[0].reflectDmg);
    expect(g.b.phase).toBe('stagger');
    expect(g.p.charge).toBe(1);
    expect(g.p.riposteT).toBeGreaterThan(0);

    g.freeze = 0;
    const evC = step(g, { ...none, slash: true }, 0.016);
    expect(evC.some((e) => e.type === 'parryCounter' && e.dmg === 2.5)).toBe(true);
    expect(g.p.charge).toBe(2);
    expect(g.b.hp).toBe(Number((bHp - STAGES[0].reflectDmg - 2.5).toFixed(2)));
  });

  const clearCurrentWave = (g: ReturnType<typeof newGame>) => {
    for (let iter = 0; iter < 60 && g.state === 'play' && !g.bossActive; iter++) {
      g.enemies.forEach((e) => {
        e.hp = 0;
        e.t = 99;
      });
      g.totems.forEach((tm) => {
        tm.hp = 0;
      });
      if (g.waveObjective === 'survive' && g.objectiveTimer > 0) {
        g.objectiveTimer = 0;
      }
      step(g, none, 0.016);
      if (g.state !== 'play') break;
      if (g.pendingSpawns.length > 0 || g.reinforcementsLeft > 0) {
        g.p.hp = Math.max(g.p.hp, 100);
        step(g, none, 0.25);
        g.enemies.forEach((e) => (e.t = 99));
      }
    }
  };

  it('khóa cổng khi còn quái hoặc viện binh trong đợt, dọn hết mới mở cổng qua phân đoạn tiếp theo', () => {
    const g = newGame({ weapon: 'sword', skin: 'knight', stageIndex: 0, segmentIndex: 0, rng: () => 0 });
    expect(g.bossActive).toBe(false);
    expect(g.enemies.length).toBe(3);
    expect(g.reinforcementsLeft).toBe(2);

    g.p.x = GATE_TRIGGER_X;
    step(g, { ...none, move: 1 }, 0.016);
    expect(g.state).toBe('play');
    expect(g.segmentIndex).toBe(0);

    // Clearing only the initial squad should trigger reinforcement wave 1 and keep gate locked
    for (const e of g.enemies) {
      e.hp = 0;
      e.t = 99;
    }
    const evReinf1 = step(g, none, 0.016);
    expect(g.state).toBe('play');
    expect(evReinf1.some((e) => e.type === 'reinforcementWarn')).toBe(true);
    expect(g.pendingSpawns.length).toBeGreaterThan(0);
    expect(g.reinforcementsLeft).toBe(1);

    // Clear remaining reinforcement waves cleanly
    let sawGateOpen = false;
    for (let iter = 0; iter < 40 && g.state === 'play'; iter++) {
      g.enemies.forEach((e) => {
        e.hp = 0;
        e.t = 99;
      });
      const ev = step(g, none, 0.2);
      if (ev.some((e) => e.type === 'gateOpen')) sawGateOpen = true;
      g.enemies.forEach((e) => (e.t = 99));
    }
    expect(g.state).toBe('gate');
    expect(sawGateOpen).toBe(true);
    expect(g.reinforcementsSpawned).toBe(2);

    g.p.x = GATE_TRIGGER_X - 2;
    const evSeg = step(g, { ...none, move: 1 }, 0.016);
    expect(evSeg.some((e) => e.type === 'segmentTransition')).toBe(true);
    expect(g.segmentIndex).toBe(1);
    expect(g.state).toBe('play');
  });

  it('quái shield: giảm 75% dame trước mặt, đủ dame sau lưng, và phá giáp bằng Đại Đao', () => {
    const gFront = newGame({ weapon: 'sword', stageIndex: 0, segmentIndex: 1, rng: () => 0 });
    const sh = gFront.enemies.find((e) => e.kind === 'shield')!;
    gFront.enemies = [sh];
    sh.t = 99;
    sh.dir = -1;
    sh.x = 300;
    gFront.p.x = sh.x - 45;
    const startHp = sh.hp;

    const evBlock = step(gFront, { ...none, slash: true }, 0.016);
    expect(evBlock.some((e) => e.type === 'shieldBlocked')).toBe(true);
    expect(sh.hp).toBe(Number((startHp - 0.25).toFixed(2)));

    const gBack = newGame({ weapon: 'sword', stageIndex: 0, segmentIndex: 1, rng: () => 0 });
    const shB = gBack.enemies.find((e) => e.kind === 'shield')!;
    gBack.enemies = [shB];
    shB.t = 99;
    shB.dir = -1;
    shB.x = 300;
    gBack.p.x = shB.x + 45;
    const hpB = shB.hp;

    const evBack = step(gBack, { ...none, slash: true }, 0.016);
    expect(evBack.some((e) => e.type === 'hit' && e.backstab === true)).toBe(true);
    expect(shB.hp).toBe(Number((hpB - 1.15).toFixed(2)));

    const gHeavy = newGame({ weapon: 'greatsword', stageIndex: 0, segmentIndex: 1, rng: () => 0 });
    const shH = gHeavy.enemies.find((e) => e.kind === 'shield')!;
    gHeavy.enemies = [shH];
    shH.t = 99;
    shH.dir = -1;
    shH.x = 300;
    gHeavy.p.x = shH.x - 60;
    const hpH = shH.hp;

    const evBreak = step(gHeavy, { ...none, slash: true }, 0.016);
    expect(evBreak.some((e) => e.type === 'shieldBreak')).toBe(true);
    expect(shH.shieldBrokenT).toBeGreaterThan(0);
    expect(shH.phase).toBe('stagger');
    expect(shH.hp).toBe(hpH - WEAPONS.greatsword.comboDmg[0]);
  });

  it('quái archer bắn bolt & parry phản lại, dasher lao nhanh, brute vượt trội chỉ số', () => {
    expect(ENEMIES.brute.hp).toBeGreaterThan(ENEMIES.grunt.hp);
    expect(ENEMIES.brute.dmg).toBeGreaterThan(ENEMIES.grunt.dmg);

    const g = newGame({ weapon: 'sword', stageIndex: 0, segmentIndex: 1, rng: () => 0 });
    const ar = g.enemies.find((e) => e.kind === 'archer')!;
    g.enemies = [ar];
    ar.x = 420;
    ar.dir = -1;
    ar.phase = 'windup';
    ar.t = 0.01;
    g.p.x = 120;

    const evShot = step(g, none, 0.016);
    expect(evShot.some((e) => e.type === 'boltShot')).toBe(true);
    expect(g.projs.some((p) => p.kind === 'bolt' && p.owner === 'boss')).toBe(true);

    const bolt = g.projs[0];
    bolt.x = g.p.x;
    const evParry = step(g, { ...none, block: true }, 0.016);
    expect(evParry.some((e) => e.type === 'parry')).toBe(true);
    expect(bolt.owner).toBe('player');
    expect(bolt.reflected).toBe(true);

    const gd = newGame({ weapon: 'sword', stageIndex: 0, segmentIndex: 0, rng: () => 0 });
    const ds = gd.enemies.find((e) => e.kind === 'dasher')!;
    gd.enemies = [ds];
    ds.x = 500;
    ds.dir = -1;
    ds.phase = 'attack';
    ds.t = 0.3;
    step(gd, none, 0.05);
    expect(ds.x).toBeLessThan(480);
  });

  it('savepoint kích hoạt checkpoint + hồi 30% HP; chết tự hồi sinh tại savepoint thay vì reset về segment 0', () => {
    const g = newGame({ weapon: 'sword', skin: 'knight', stageIndex: 0, segmentIndex: 1, rng: () => 0 });
    expect(g.savepoint).not.toBeNull();
    expect(g.savepoint!.activated).toBe(false);
    g.enemies.forEach((e) => (e.t = 99));
    g.p.hp = 40;
    g.p.x = SAVEPOINT_X - 10;

    const evCp = step(g, { ...none, move: 1 }, 0.016);
    expect(evCp.some((e) => e.type === 'checkpoint')).toBe(true);
    expect(g.savepoint!.activated).toBe(true);
    expect(g.p.hp).toBe(40 + Math.round(SKINS.knight.maxHp * 0.3));
    expect(g.checkpoint?.segmentIndex).toBe(1);
    expect(g.checkpoint?.x).toBe(SAVEPOINT_X);

    g.projs = [
      { id: 9, owner: 'boss', kind: 'bolt', x: g.p.x, y: FLOOR - 24, vx: -100, vy: 0, w: 20, h: 12, dmg: 999, life: 1, hit: false, reflected: false, hitTargetIds: [] },
    ];
    const evDie = step(g, none, 0.016);
    expect(evDie.some((e) => e.type === 'respawnStart')).toBe(true);
    expect(g.state).toBe('respawn');
    expect(g.deaths).toBe(1);

    const evRespawn = advanceFrames(g, 55);
    expect(evRespawn.some((e) => e.type === 'respawned')).toBe(true);
    expect(g.state).toBe('play');
    expect(g.segmentIndex).toBe(1);
    expect(g.p.x).toBe(SAVEPOINT_X);
    expect(g.p.hp).toBe(SKINS.knight.maxHp);
    expect(g.savepoint?.activated).toBe(true);
  });

  it('luồng đầy đủ wave -> boonPick -> wave -> boss -> stageClear -> chuyển ải tiếp & hạ boss cuối (ải 6) thắng', () => {
    const g = newGame({ skin: 'knight', weapon: 'sword', stageIndex: 0, segmentIndex: 0, rng: () => 0 });
    clearCurrentWave(g);
    expect(g.state).toBe('gate');
    g.p.x = GATE_TRIGGER_X - 2;
    step(g, { ...none, move: 1 }, 0.016);
    expect(g.segmentIndex).toBe(1);

    let sawBoonReady = false;
    for (let iter = 0; iter < 60 && g.state === 'play'; iter++) {
      g.enemies.forEach((e) => {
        e.hp = 0;
        e.t = 99;
      });
      const ev = step(g, none, 0.25);
      if (ev.some((e) => e.type === 'boonReady')) sawBoonReady = true;
      g.enemies.forEach((e) => (e.t = 99));
    }
    expect(g.state).toBe('boonPick');
    expect(sawBoonReady).toBe(true);
    expect(pickBoon(g, g.boonChoices[0].id)).toBe(true);
    expect(g.state).toBe('gate');

    g.p.x = GATE_TRIGGER_X - 2;
    step(g, { ...none, move: 1 }, 0.016);
    expect(g.segmentIndex).toBe(2);
    expect(g.bossActive).toBe(true);

    g.b.t = 99;
    g.b.x = g.p.x + 56;
    g.b.hp = 1;
    g.p.hp = 40;
    const evClear = step(g, { ...none, slash: true }, 0.016);
    expect(g.state).toBe('stageClear');
    expect(evClear.some((e) => e.type === 'stageComplete')).toBe(true);
    expect(evClear.some((e) => e.type === 'gateOpen')).toBe(true);

    advanceFrames(g, 5);
    g.p.x = GATE_TRIGGER_X - 2;
    const evNext = step(g, { ...none, move: 1 }, 0.016);
    expect(evNext.some((e) => e.type === 'stageTransition')).toBe(true);
    expect(g.stageIndex).toBe(1);
    expect(g.segmentIndex).toBe(0);
    expect(g.p.hp).toBe(40 + SKINS.knight.healOnStage);

    const lastSeg = STAGES[11].segments.length - 1;
    expect(lastSeg).toBe(2);
    const gEnd = newGame({ skin: 'rogue', weapon: 'greatsword', stageIndex: 11, segmentIndex: lastSeg, rng: () => 0 });
    gEnd.b.t = 99;
    gEnd.b.x = gEnd.p.x + 70;
    gEnd.b.hp = 1;
    const evWin = step(gEnd, { ...none, slash: true }, 0.016);
    expect(gEnd.state).toBe('won');
    expect(evWin.some((e) => e.type === 'won')).toBe(true);

    expect(computeStars(40, 60, 0)).toBe(3);
    expect(computeStars(70, 60, 1)).toBe(2);
    expect(computeStars(120, 60, 2)).toBe(1);
  });

  it('cân bằng nhảy: đứng yên nhảy qua được hitbox húc của boss cả 6 ải và không bay quá cao', () => {
    for (let s = 0; s < STAGES.length; s++) {
      const bossSeg = STAGES[s].segments.length - 1;
      const g = newGame({ stageIndex: s, segmentIndex: bossSeg, rng: () => 0 });
      g.b.t = 99;
      g.b.phase = 'attack';
      g.b.attack = 'charge';
      const chargeTop = bossBodyBox(g).y;

      let minY = FLOOR;
      step(g, { ...none, jump: true }, 0.016);
      for (let i = 0; i < 60; i++) {
        step(g, none, 0.016);
        if (g.p.y < minY) minY = g.p.y;
      }
      expect(FLOOR - minY).toBeLessThan(170);
      expect(minY).toBeLessThan(chargeTop);
    }
  });

  it('chống crash từ dữ liệu lưu hỏng, tham số newGame sai, dt NaN/âm & phản ember bay thẳng', async () => {
    const { loadProgress } = await import('../src/progress');
    const prevStorage = globalThis.localStorage;
    try {
      const fakeStore: Record<string, string> = {
        motkiem_progress_v4: JSON.stringify({
          unlockedStage: 99,
          records: {
            0: { stars: Number.POSITIVE_INFINITY, bestTime: 'bad' },
            1: { stars: 9, bestTime: 45.23 },
            9: { stars: 3, bestTime: 10 },
          },
          checkpoint: {
            stageIndex: 99,
            segmentIndex: -5,
            x: 9999,
            weaponId: 'deleted_weapon',
            skinId: 'deleted_skin',
          },
        }),
      };
      Object.defineProperty(globalThis, 'localStorage', {
        configurable: true,
        value: {
          getItem: (k: string) => fakeStore[k] ?? null,
          setItem: (k: string, v: string) => {
            fakeStore[k] = v;
          },
          removeItem: (k: string) => {
            delete fakeStore[k];
          },
        },
      });
      const prog = loadProgress();
      expect(prog.unlockedStage).toBe(STAGES.length - 1);
      expect(prog.checkpoint).toBeNull();
      expect(prog.records[0]).toBeUndefined();
      expect(prog.records[9]).toBeUndefined();
      expect(prog.records[1]).toEqual({ stars: 3, bestTime: 45.2 });
    } finally {
      Object.defineProperty(globalThis, 'localStorage', {
        configurable: true,
        value: prevStorage,
      });
    }

    const badGame = newGame({
      weapon: 'invalid' as never,
      skin: 'invalid' as never,
      stageIndex: Number.NaN,
      checkpoint: {
        stageIndex: 3,
        segmentIndex: 99,
        x: Number.POSITIVE_INFINITY,
        weaponId: 'invalid' as never,
        skinId: 'invalid' as never,
      },
    });
    expect(badGame.weaponId).toBe('sword');
    expect(badGame.skinId).toBe('knight');
    expect(badGame.p.x).toBe(110);

    const beforeX = badGame.p.x;
    const beforeT = badGame.time;
    step(badGame, { ...none, move: 1 }, Number.NaN);
    step(badGame, { ...none, move: 1 }, -0.1);
    expect(badGame.p.x).toBe(beforeX);
    expect(badGame.time).toBe(beforeT);

    const ge = newGame({ stageIndex: 3, segmentIndex: 2, rng: () => 0 });
    ge.b.t = 99;
    ge.b.x = 650;
    ge.projs = [
      {
        id: 77,
        owner: 'player',
        kind: 'ember',
        x: 200,
        y: FLOOR - 28,
        vx: 640,
        vy: 0,
        w: 22,
        h: 22,
        dmg: 2.5,
        life: 1.6,
        hit: false,
        reflected: true,
        hitTargetIds: [],
      },
    ];
    advanceFrames(ge, 10);
    expect(ge.projs[0].y).toBe(FLOOR - 28);
  });
});
