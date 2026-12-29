import { describe, it, expect } from 'vitest';
import { BOSS_LIST, BOSSES } from '../src/bosses';
import { newGame, step, type GameEvent, type Input } from '../src/logic';
import { STAGES } from '../src/stages';

const none: Input = { move: 0, jump: false, dash: 0, slash: false, block: false };

const advance = (g: ReturnType<typeof newGame>, frames: number, input: Input = none, dt = 0.016): GameEvent[] => {
  const all: GameEvent[] = [];
  for (let i = 0; i < frames; i++) {
    g.freeze = 0;
    all.push(...step(g, input, dt));
  }
  return all;
};

describe('7 boss thiết kế lại — AI, telegraph, phase & khả năng hạ bằng kiếm +0', () => {
  it('cả 7 boss đều có >= 5 chiêu thức, không kẹt trạng thái trong 1000 frame và có báo đòn trước active', () => {
    expect(BOSS_LIST.length).toBe(7);

    for (let s = 0; s < STAGES.length; s++) {
      const cfg = BOSSES[STAGES[s].bossId];
      expect(cfg.moves.length).toBeGreaterThanOrEqual(5);
      const bossSeg = STAGES[s].segments.length - 1;
      let seed = 0.13 + s * 0.09;
      const g = newGame({
        stageIndex: s,
        segmentIndex: bossSeg,
        weapon: 'sword',
        rng: () => {
          seed = (seed * 9301 + 49297) % 233280;
          return seed / 233280;
        },
      });
      g.p.hp = 99999;
      g.p.maxHp = 99999;

      let seenWindup = false;
      let seenActive = false;
      let windupBeforeFirstActive = false;

      for (let f = 0; f < 1000; f++) {
        g.freeze = 0;
        g.p.x = 240 + Math.sin(f * 0.03) * 140;
        const evs = step(g, none, 0.016);
        if (evs.some((e) => e.type === 'bossWindup' || e.type === 'unblockableWarn')) {
          seenWindup = true;
        }
        if (g.b.phase === 'attack') {
          if (!seenActive) windupBeforeFirstActive = seenWindup;
          seenActive = true;
        }
        expect(Number.isFinite(g.b.x)).toBe(true);
        expect(Number.isFinite(g.b.y)).toBe(true);
        expect(g.b.x).toBeGreaterThanOrEqual(0);
        expect(g.b.x).toBeLessThanOrEqual(800);
      }

      expect(seenWindup).toBe(true);
      expect(seenActive).toBe(true);
      expect(windupBeforeFirstActive).toBe(true);
    }
  });

  it('cơ chế riêng: Kiếm Hồn phân thân, Đao Phủ Đỏ unblockable/fire, Cự Thần giáp đá, Ảnh Vương phản thế, Chúa Tể 3 GĐ', () => {
    // 1. Rust Knight shield stance reduces frontal light attack
    const g1 = newGame({ stageIndex: 0, segmentIndex: STAGES[0].segments.length - 1, weapon: 'sword', rng: () => 0 });
    g1.b.t = 99;
    g1.b.shieldStanceT = 2.0;
    g1.b.dir = -1;
    g1.b.x = g1.p.x + 56;
    const h1 = g1.b.hp;
    const e1 = step(g1, { ...none, slash: true }, 0.016);
    expect(e1.some((e) => e.type === 'shieldBlocked')).toBe(true);
    expect(g1.b.hp).toBeGreaterThan(h1 - 1);

    // 2. Sword Spirit decoys destroyed on melee hit
    const g2 = newGame({ stageIndex: 1, segmentIndex: STAGES[1].segments.length - 1, weapon: 'sword', rng: () => 0 });
    g2.b.t = 99;
    g2.b.x = 700;
    g2.bossClones.push({
      id: 99,
      x: g2.p.x + 48,
      y: g2.p.y,
      hp: 1,
      isReal: false,
      dir: -1,
      phase: 'idle',
      t: 2,
      hitFlash: 0,
      attack: '',
      alpha: 0.45,
    });
    const ec = step(g2, { ...none, slash: true }, 0.016);
    expect(g2.bossClones.length).toBe(0);
    expect(ec.some((e) => e.type === 'enemyDead')).toBe(true);

    // 3. Red Executioner has unblockable cleave & flame zone moves
    expect(BOSSES.red_executioner.moves.some((m) => m.unblockable === true)).toBe(true);
    expect(BOSSES.red_executioner.moves.some((m) => m.id === 'flame_zone')).toBe(true);

    // 4. Lava Colossus armor mitigates light attacks (0.55x) until broken
    const g4 = newGame({ stageIndex: 4, segmentIndex: STAGES[4].segments.length - 1, weapon: 'sword', rng: () => 0 });
    expect(g4.b.armorMax).toBeGreaterThan(0);
    const startArmor = g4.b.armorHp;
    const startHp4 = g4.b.hp;
    g4.b.t = 99;
    g4.b.x = g4.p.x + 56;
    step(g4, { ...none, slash: true }, 0.016);
    expect(g4.b.armorHp).toBeLessThan(startArmor);
    expect(startHp4 - g4.b.hp).toBeCloseTo(0.55, 2); // mitigated while armored

    g4.b.armorHp = 0;
    advance(g4, 35);
    g4.b.t = 99;
    g4.b.x = g4.p.x + 56;
    const postArmorHp = g4.b.hp;
    step(g4, { ...none, slash: true }, 0.016);
    expect(postArmorHp - g4.b.hp).toBeGreaterThanOrEqual(1); // full damage without armor

    // 5. Shadow King counter stance counters spam light attacks
    const g5 = newGame({ stageIndex: 9, segmentIndex: STAGES[9].segments.length - 1, weapon: 'sword', rng: () => 0 });
    g5.b.t = 99;
    g5.b.counterStanceT = 2.0;
    g5.b.x = g5.p.x + 56;
    const e5 = step(g5, { ...none, slash: true }, 0.016);
    expect(e5.some((e) => e.type === 'bossCounter')).toBe(true);

    // 6. Dark Lord has 3 distinct phases (1 -> 2 at <=67%, 2 -> 3 at <=34%)
    const g6 = newGame({ stageIndex: 11, segmentIndex: STAGES[11].segments.length - 1, weapon: 'sword', rng: () => 0 });
    expect(g6.b.phaseIdx).toBe(1);
    g6.b.hp = Math.floor(g6.b.maxHp * 0.65);
    const evP2 = step(g6, none, 0.016);
    expect(g6.b.phaseIdx).toBe(2);
    expect(evP2.some((e) => e.type === 'bossPhaseChange' && e.phaseIdx === 2)).toBe(true);

    g6.b.hp = Math.floor(g6.b.maxHp * 0.3);
    const evP3 = step(g6, none, 0.016);
    expect(g6.b.phaseIdx).toBe(3);
    expect(evP3.some((e) => e.type === 'bossPhaseChange' && e.phaseIdx === 3)).toBe(true);
  });

  it('cả 7 boss đều có thể bị gây sát thương và hạ gục bằng Trường Kiếm +0 cơ bản', () => {
    for (let s = 0; s < STAGES.length; s++) {
      const g = newGame({
        stageIndex: s,
        segmentIndex: STAGES[s].segments.length - 1,
        weapon: 'sword',
        weaponLevel: 0,
        unlockedSkills: [],
        equippedRune: null,
        rng: () => 0.4,
      });
      g.p.hp = 99999;
      g.p.maxHp = 99999;
      let defeated = false;
      for (let f = 0; f < 4000; f++) {
        g.freeze = 0;
        g.b.x = g.p.x + 56;
        g.b.shieldStanceT = 0;
        g.b.counterStanceT = 0;
        g.b.t = 99;
        step(g, { ...none, slash: f % 20 === 0 }, 0.016);
        if (g.state === 'stageClear' || g.state === 'won') {
          defeated = true;
          break;
        }
      }
      expect(defeated).toBe(true);
    }
  });

  it('tinh linh triệu hồi (wisp) của Chúa Tể Hắc Ám có thể bị chém/bắn hạ trong lúc bossActive', () => {
    // 1. Melee kills wisp
    const gm = newGame({ stageIndex: 11, segmentIndex: STAGES[11].segments.length - 1, weapon: 'sword', rng: () => 0 });
    gm.b.t = 99;
    gm.b.x = 740;
    gm.p.x = 200;
    gm.enemies.push({
      id: 777,
      kind: 'flyer',
      x: 248,
      y: gm.p.y - 20,
      baseY: gm.p.y - 20,
      w: 36,
      h: 36,
      hp: 1,
      maxHp: 1,
      armorHp: 0,
      armorMax: 0,
      leechCd: 0,
      posture: 0,
      maxPosture: 20,
      postureDecayT: 0,
      canExecute: false,
      dir: -1,
      phase: 'idle',
      t: 2,
      windupMax: 0.5,
      glareEmitted: false,
      attackHitDone: false,
      hitFlash: 0,
      shieldBrokenT: 0,
      aimY: gm.p.y - 20,
      recoilVx: 0,
      unblockable: false,
      stealthT: 0,
      shieldedByWarden: false,
      marks: 0,
      burnStacks: 0,
      burnT: 0,
      burnTickT: 0,
      poisonT: 0,
      poisonTickT: 0,
      poisonTicksLeft: 0,
      chillT: 0,
      chillIcd: 0,
      isMiniBoss: false,
    });
    const evM = step(gm, { ...none, slash: true }, 0.016);
    step(gm, none, 0.016);
    expect(gm.enemies.length).toBe(0);
    expect(evM.some((e) => e.type === 'hit')).toBe(true);

    // 2. Player projectile kills wisp
    const gp = newGame({ stageIndex: 11, segmentIndex: STAGES[11].segments.length - 1, weapon: 'sword', rng: () => 0 });
    gp.b.t = 99;
    gp.b.x = 740;
    gp.p.x = 120;
    gp.enemies.push({
      id: 778,
      kind: 'flyer',
      x: 260,
      y: 230,
      baseY: 230,
      w: 36,
      h: 36,
      hp: 2,
      maxHp: 2,
      armorHp: 0,
      armorMax: 0,
      leechCd: 0,
      posture: 0,
      maxPosture: 20,
      postureDecayT: 0,
      canExecute: false,
      dir: -1,
      phase: 'idle',
      t: 2,
      windupMax: 0.5,
      glareEmitted: false,
      attackHitDone: false,
      hitFlash: 0,
      shieldBrokenT: 0,
      aimY: 230,
      recoilVx: 0,
      unblockable: false,
      stealthT: 0,
      shieldedByWarden: false,
      marks: 0,
      burnStacks: 0,
      burnT: 0,
      burnTickT: 0,
      poisonT: 0,
      poisonTickT: 0,
      poisonTicksLeft: 0,
      chillT: 0,
      chillIcd: 0,
      isMiniBoss: false,
    });
    gp.projs = [
      {
        id: 301,
        owner: 'player',
        kind: 'kiwave',
        x: 255,
        y: 240,
        vx: 400,
        vy: 0,
        w: 44,
        h: 64,
        dmg: 4,
        life: 1,
        hit: false,
        reflected: false,
        pierce: true,
        hitTargetIds: [],
      },
    ];
    step(gp, none, 0.016);
    step(gp, none, 0.016);
    expect(gp.enemies.length).toBe(0);
  });

  it('parry vùng lửa trên sàn (hazard) không được phản sát thương hoặc làm choáng boss ở xa', () => {
    const g = newGame({ stageIndex: 3, segmentIndex: STAGES[3].segments.length - 1, weapon: 'sword', rng: () => 0 });
    g.b.t = 99;
    g.b.x = 700;
    g.p.x = 200;
    const bossHpBefore = g.b.hp;
    g.hazards.push({
      id: 901,
      kind: 'fire',
      owner: 'boss',
      x: 200,
      y: g.p.y,
      w: 120,
      h: 28,
      life: 4,
      maxLife: 4,
      delay: 0,
      dmg: 10,
      tickCd: 0,
      unblockable: false,
    });
    const ev = step(g, { ...none, block: true }, 0.016);
    expect(ev.some((e) => e.type === 'parry')).toBe(true);
    expect(g.b.hp).toBe(bossHpBefore);
    expect(g.b.phase).not.toBe('stagger');
    expect(g.hazards[0].tickCd).toBeGreaterThan(0);
  });

  it('mỗi boss đều có đủ 12 pose hợp lệ, chiêu giả (feint), chiêu nối (chainTo) & kiểm soát sân', () => {
    const VALID_POSES = new Set([
      'idle0',
      'idle1',
      'windup_high',
      'windup_low',
      'windup_cast',
      'windup_feint',
      'attack_slash',
      'attack_heavy',
      'attack_dash',
      'attack_cast',
      'special',
      'stagger',
    ]);
    for (const cfg of BOSS_LIST) {
      for (const mv of cfg.moves) {
        expect(VALID_POSES.has(mv.windupPose)).toBe(true);
        expect(VALID_POSES.has(mv.attackPose)).toBe(true);
        if (mv.chainTo) {
          expect(cfg.moves.some((m) => m.id === mv.chainTo)).toBe(true);
        }
      }
      expect(cfg.moves.some((m) => Boolean(m.feint))).toBe(true);
      expect(cfg.moves.some((m) => Boolean(m.chainTo))).toBe(true);
      expect(
        cfg.moves.some(
          (m) =>
            m.telegraph === 'pillars' ||
            m.telegraph === 'ring' ||
            m.telegraph === 'clone' ||
            m.telegraph === 'radial'
        )
      ).toBe(true);
    }
  });
});

