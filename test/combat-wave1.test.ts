import { describe, expect, it } from 'vitest';
import { BOSS_LIST, BOSSES, BOSS_HP_MULT, computeBossRestScale, getBossMaxHp } from '../src/bosses';
import { ELITE_HP_MULT, ENEMIES, ENEMY_HP_MULT, getScaledEnemyHp } from '../src/enemies';
import { FLOOR, GATE_TRIGGER_X, newGame, step, type GameEvent, type Input } from '../src/logic';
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

describe('Đợt 1 — Chiến đấu: HP scaling, tinh anh, viện binh, mục tiêu mới & boss', () => {
  it('hằng số máu quái x1.6 và boss x1.5 áp dụng đúng', () => {
    expect(ENEMY_HP_MULT).toBe(1.6);
    expect(BOSS_HP_MULT).toBe(1.5);
    expect(getScaledEnemyHp('grunt')).toBe(Math.round(ENEMIES.grunt.hp * 1.6 * 10) / 10);
    expect(getScaledEnemyHp('grunt', { eliteAffix: 'frenzy' })).toBe(
      Math.round(ENEMIES.grunt.hp * ENEMY_HP_MULT * ELITE_HP_MULT * 10) / 10
    );
    expect(getScaledEnemyHp('grunt', { eliteAffix: 'armored' })).toBeGreaterThan(getScaledEnemyHp('grunt'));

    for (const b of BOSS_LIST) {
      expect(getBossMaxHp(b.id, false)).toBe(Math.round(BOSSES[b.id].hp * 1.5));
    }
    const gBoss = newGame({ stageIndex: 0, segmentIndex: STAGES[0].segments.length - 1, rng: () => 0 });
    expect(gBoss.b.maxHp).toBe(getBossMaxHp('rust_knight', false));
    expect(STAGES[0].bossHp).toBe(getBossMaxHp('rust_knight', false));
  });

  it('tinh anh Cuồng (frenzy): di chuyển & windup nhanh hơn quái thường cùng loại', () => {
    const gNorm = newGame({ stageIndex: 0, segmentIndex: 0, rng: () => 0 });
    const gFren = newGame({ stageIndex: 0, segmentIndex: 0, rng: () => 0 });
    const eNorm = gNorm.enemies[0];
    const eFren = gFren.enemies[0];
    eFren.eliteAffix = 'frenzy';
    eNorm.eliteAffix = undefined;
    gNorm.enemies = [eNorm];
    gFren.enemies = [eFren];
    gNorm.reinforcementsLeft = 0;
    gFren.reinforcementsLeft = 0;

    eNorm.x = 520;
    eFren.x = 520;
    eNorm.t = 99;
    eFren.t = 99;
    step(gNorm, none, 0.2);
    step(gFren, none, 0.2);
    expect(eFren.x).toBeLessThan(eNorm.x);

    eNorm.x = gNorm.p.x + 56;
    eFren.x = gFren.p.x + 56;
    eNorm.phase = 'idle';
    eFren.phase = 'idle';
    eNorm.t = 0;
    eFren.t = 0;
    step(gNorm, none, 0.016);
    step(gFren, none, 0.016);
    expect(eNorm.phase).toBe('windup');
    expect(eFren.phase).toBe('windup');
    expect(eFren.windupMax).toBeLessThan(eNorm.windupMax);
  });

  it('tinh anh Giáp (armored): giảm sát thương khi còn giáp, phá giáp gây stagger + shieldBreak', () => {
    // Stage 0 reinforcement squad 1 has an armored shield; grab an armored grunt cleanly via stage 1 seg 1 or construct via load
    const g = newGame({ stageIndex: 0, segmentIndex: 0, weapon: 'sword', rng: () => 0 });
    const e = g.enemies[0];
    e.eliteAffix = 'armored';
    e.armorMax = 8;
    e.armorHp = 8;
    e.hp = 50;
    e.maxHp = 50;
    e.t = 99;
    e.x = g.p.x + 50;
    g.enemies = [e];
    g.reinforcementsLeft = 0;

    const hp0 = e.hp;
    step(g, { ...none, slash: true }, 0.016);
    const dmgArmored = Number((hp0 - e.hp).toFixed(2));
    expect(e.armorHp).toBeLessThan(8);
    expect(dmgArmored).toBeLessThan(0.5); // 0.38x light mitigation

    // Break remaining armor with a light slash (verifies fix for finishing hit via light attack)
    g.freeze = 0;
    e.x = g.p.x + 50;
    e.armorHp = 0.2;
    g.p.slashCd = 0;
    g.p.slashT = 0;
    const evBreak = step(g, { ...none, slash: true }, 0.016);
    expect(e.armorHp).toBe(0);
    expect(e.phase).toBe('stagger');
    expect(evBreak.some((ev) => ev.type === 'shieldBreak' && ev.affix === 'armored')).toBe(true);

    // After armor breaks, light hits deal full damage
    g.freeze = 0;
    e.x = g.p.x + 50;
    g.p.slashCd = 0;
    g.p.slashT = 0;
    const hpAfterBreak = e.hp;
    step(g, { ...none, slash: true }, 0.016);
    expect(hpAfterBreak - e.hp).toBeGreaterThanOrEqual(1);
  });

  it('tinh anh Nổ (explosive): chết thả bom báo trước rồi phát nổ không thể đỡ gây sát thương', () => {
    const g = newGame({ stageIndex: 3, segmentIndex: 0, rng: () => 0 });
    const exp = g.enemies.find((x) => x.eliteAffix === 'explosive')!;
    expect(exp).toBeDefined();
    g.enemies = [exp];
    g.reinforcementsLeft = 0;
    exp.x = g.p.x + 12;
    exp.hp = 0;

    const evWarn = step(g, none, 0.016);
    expect(evWarn.some((ev) => ev.type === 'eliteExplodeWarn' && ev.affix === 'explosive')).toBe(true);
    const bomb = g.hazards.find((h) => h.kind === 'bomb');
    expect(bomb).toBeDefined();
    expect(bomb!.unblockable).toBe(true);
    expect(bomb!.delay).toBeGreaterThan(0);

    // Standing inside blast zone even while blocking takes bomb damage when detonated
    const hp0 = g.p.hp;
    const allEvs = advance(g, 60, { ...none, block: true }, 0.016);
    expect(allEvs.some((ev) => ev.type === 'eliteExplode')).toBe(true);
    expect(allEvs.some((ev) => ev.type === 'hurt' && ev.unblockable === true)).toBe(true);
    expect(g.p.hp).toBeLessThan(hp0);
  });

  it('tinh anh Hồi (leech): hút máu khi đánh trúng hoặc bị chặn, không hút khi bị parry và tuân thủ leechCd', () => {
    const g = newGame({ stageIndex: 1, segmentIndex: 0, rng: () => 0 });
    const le = g.enemies.find((x) => x.eliteAffix === 'leech')!;
    expect(le).toBeDefined();
    g.enemies = [le];
    g.reinforcementsLeft = 0;
    le.kind = 'grunt';
    le.w = ENEMIES.grunt.w;
    le.h = ENEMIES.grunt.h;
    le.hp = 10;
    le.maxHp = 40;
    le.leechCd = 0;
    le.x = g.p.x + 36;
    le.dir = -1;
    le.phase = 'attack';
    le.t = 0.25;
    le.attackHitDone = false;
    le.unblockable = false;

    // 1. Parry does NOT trigger leech
    const evParry = step(g, { ...none, block: true }, 0.016);
    expect(evParry.some((ev) => ev.type === 'parry')).toBe(true);
    expect(evParry.some((ev) => ev.type === 'enemyHeal')).toBe(false);
    expect(le.hp).toBeLessThanOrEqual(10);

    // 2. Normal hit triggers leech + enemyHeal + leechCd
    g.freeze = 0;
    g.p.inv = 0;
    g.p.blocking = false;
    g.p.parryT = 0;
    le.hp = 10;
    le.phase = 'attack';
    le.t = 0.25;
    le.attackHitDone = false;
    const evHit = step(g, none, 0.016);
    expect(evHit.some((ev) => ev.type === 'enemyHeal' && ev.affix === 'leech')).toBe(true);
    expect(le.hp).toBeGreaterThan(10);
    expect(le.leechCd).toBeGreaterThan(0);

    // 3. While leechCd > 0, blocking another hit does NOT heal again
    const hpAfterHeal = le.hp;
    g.freeze = 0;
    g.p.inv = 0;
    g.p.blocking = true;
    g.p.blockingPrev = true;
    g.p.parryT = 0;
    g.p.didParry = true;
    le.phase = 'attack';
    le.t = 0.25;
    le.attackHitDone = false;
    const evBlkNoHeal = step(g, { ...none, block: true }, 0.016);
    expect(evBlkNoHeal.some((ev) => ev.type === 'block')).toBe(true);
    expect(evBlkNoHeal.some((ev) => ev.type === 'enemyHeal')).toBe(false);
    expect(le.hp).toBe(hpAfterHeal);

    // 4. After leechCd expires, blocking DOES trigger leech
    le.leechCd = 0;
    g.freeze = 0;
    g.p.inv = 0;
    g.p.blocking = true;
    g.p.blockingPrev = true;
    g.p.parryT = 0;
    g.p.didParry = true;
    le.phase = 'attack';
    le.t = 0.25;
    le.attackHitDone = false;
    const evBlkHeal = step(g, { ...none, block: true }, 0.016);
    expect(evBlkHeal.some((ev) => ev.type === 'block')).toBe(true);
    expect(evBlkHeal.some((ev) => ev.type === 'enemyHeal')).toBe(true);
    expect(le.hp).toBeGreaterThan(hpAfterHeal);
  });

  it('viện binh 2 lượt có pendingSpawns báo trước (reinforcementWarn -> reinforcementSpawn)', () => {
    const g = newGame({ stageIndex: 0, segmentIndex: 0, rng: () => 0.1 });
    expect(g.reinforcementsLeft).toBe(2);

    g.enemies.forEach((e) => (e.hp = 0));
    const evW1 = step(g, none, 0.016);
    expect(evW1.some((e) => e.type === 'reinforcementWarn' && e.waveNum === 1)).toBe(true);
    expect(g.pendingSpawns.length).toBeGreaterThan(0);
    expect(g.state).toBe('play');

    // Wait for pending spawns to materialize
    const evSpawn1 = advance(g, 80, none, 0.02);
    expect(evSpawn1.some((e) => e.type === 'reinforcementSpawn')).toBe(true);
    expect(g.enemies.length).toBeGreaterThan(0);
    expect(g.pendingSpawns.length).toBe(0);
    expect(g.reinforcementsLeft).toBe(1);

    // Clear wave 1 -> wave 2 triggers
    g.enemies.forEach((e) => (e.hp = 0));
    const evW2 = step(g, none, 0.016);
    expect(evW2.some((e) => e.type === 'reinforcementWarn' && e.waveNum === 2)).toBe(true);
    expect(g.reinforcementsLeft).toBe(0);

    // Cannot pass gate while pending spawns remain
    g.p.x = GATE_TRIGGER_X;
    step(g, { ...none, move: 1 }, 0.016);
    expect(g.state).toBe('play');

    advance(g, 80, none, 0.02);
    g.enemies.forEach((e) => (e.hp = 0));
    const evGate = step(g, none, 0.016);
    expect(g.state).toBe('gate');
    expect(evGate.some((e) => e.type === 'gateOpen')).toBe(true);
  });

  it('mục tiêu sống sót 30s: khóa cổng khi chưa hết giờ, tự mở cổng khi objectiveTimer về 0', () => {
    const stageIdx = STAGES.findIndex((st) => st.segments.some((sg) => sg.kind === 'wave' && sg.objective === 'survive'));
    const segIdx = STAGES[stageIdx].segments.findIndex((sg) => sg.kind === 'wave' && sg.objective === 'survive');
    expect(stageIdx).toBeGreaterThanOrEqual(0);
    expect(segIdx).toBeGreaterThanOrEqual(0);

    const g = newGame({ stageIndex: stageIdx, segmentIndex: segIdx, rng: () => 0.1 });
    expect(g.waveObjective).toBe('survive');
    expect(g.objectiveDuration).toBe(30);
    expect(g.objectiveTimer).toBe(30);

    // Even killing all enemies keeps the wave active until timer expires
    g.enemies.forEach((e) => (e.hp = 0));
    step(g, none, 0.016);
    expect(g.state).toBe('play');

    // Expire timer (keep player alive)
    g.p.hp = 9999;
    g.p.maxHp = 9999;
    g.objectiveTimer = 0.05;
    advance(g, 6, none, 0.02);
    expect(g.objectiveTimer).toBe(0);
    expect(g.state === 'gate' || g.state === 'boonPick').toBe(true);
    expect(g.enemies.length).toBe(0);
  });

  it('mục tiêu phá trụ triệu hồi: nhận sát thương cận chiến & kiếm khí, gọi viện binh và mở cổng khi phá hết', () => {
    const stageIdx = STAGES.findIndex((st) => st.segments.some((sg) => sg.kind === 'wave' && sg.objective === 'destroyTotem'));
    const segIdx = STAGES[stageIdx].segments.findIndex((sg) => sg.kind === 'wave' && sg.objective === 'destroyTotem');
    expect(stageIdx).toBeGreaterThanOrEqual(0);
    expect(segIdx).toBeGreaterThanOrEqual(0);

    const g = newGame({ stageIndex: stageIdx, segmentIndex: segIdx, weapon: 'sword', rng: () => 0.1 });
    expect(g.waveObjective).toBe('destroyTotem');
    expect(g.totems.length).toBeGreaterThan(0);

    // Melee hits totem
    const tm = g.totems[0];
    g.enemies = [];
    g.p.x = tm.x - 42;
    g.p.face = 1;
    const hp0 = tm.hp;
    const evMelee = step(g, { ...none, slash: true }, 0.016);
    expect(evMelee.some((ev) => ev.type === 'totemHit')).toBe(true);
    expect(tm.hp).toBeLessThan(hp0);

    // Projectile hits totem
    g.freeze = 0;
    const hp1 = tm.hp;
    g.projs.push({
      id: 901,
      owner: 'player',
      kind: 'moonwave',
      x: tm.x - 10,
      y: FLOOR - 24,
      vx: 300,
      vy: 0,
      w: 36,
      h: 42,
      dmg: 3,
      life: 1,
      hit: false,
      reflected: false,
      hitTargetIds: [],
    });
    const evProj = step(g, none, 0.02);
    expect(evProj.some((ev) => ev.type === 'totemHit')).toBe(true);
    expect(tm.hp).toBeLessThan(hp1);

    // Totem triggers summon wave when summonT expires
    g.freeze = 0;
    tm.summonT = 0.01;
    const evSummon = step(g, none, 0.02);
    expect(evSummon.some((ev) => ev.type === 'reinforcementWarn')).toBe(true);

    // Destroy all totems -> wave clears
    g.freeze = 0;
    tm.hp = 0.5;
    g.p.slashCd = 0;
    g.p.slashT = 0;
    const evDestroy = step(g, { ...none, slash: true }, 0.016);
    expect(evDestroy.some((ev) => ev.type === 'totemDestroyed')).toBe(true);
    expect(g.totems.length).toBe(0);
    expect(g.state === 'gate' || g.state === 'boonPick').toBe(true);
  });

  it('boss: nghỉ ít dần khi tụt HP, đòn giả (feint) không gây sát thương ảo, chainTo nối đòn & rangedOnly không gây đòn cận chiến ảo', () => {
    expect(computeBossRestScale(100, 100)).toBeGreaterThan(computeBossRestScale(50, 100));
    expect(computeBossRestScale(50, 100)).toBeGreaterThan(computeBossRestScale(10, 100));

    // 1. Feint enters 'feint' phase -> emits bossFeint -> no phantom melee hit -> windup -> attack
    const gFeint = newGame({ stageIndex: 0, segmentIndex: STAGES[0].segments.length - 1, rng: () => 0 });
    const feintMove = BOSSES.rust_knight.moves.find((m) => m.feint)!;
    expect(feintMove).toBeDefined();
    gFeint.b.x = gFeint.p.x + 56;
    gFeint.b.moveId = feintMove.id;
    gFeint.b.phase = 'feint';
    gFeint.b.t = 0.25;
    gFeint.b.windupMax = 0.25;
    const pHp0 = gFeint.p.hp;
    const evDuringFeint = advance(gFeint, 8, none, 0.016);
    expect(evDuringFeint.some((e) => e.type === 'hurt')).toBe(false);
    expect(gFeint.p.hp).toBe(pHp0);

    // Finish feint -> windup
    advance(gFeint, 16, none, 0.016);
    expect(gFeint.b.phase).toBe('windup');
    expect(gFeint.b.feintDone).toBe(true);

    // Finish windup -> attack
    advance(gFeint, 50, none, 0.016);
    expect(['attack', 'recover', 'windup', 'idle']).toContain(gFeint.b.phase);

    // 2. ChainTo chains directly into follow-up move without entering recover (and respects chainDepth <= 2)
    const gChain = newGame({ stageIndex: 0, segmentIndex: STAGES[0].segments.length - 1, rng: () => 0 });
    const chainMove = BOSSES.rust_knight.moves.find((m) => m.chainTo && (!m.chainPhases || m.chainPhases.includes(1)))!;
    expect(chainMove).toBeDefined();
    gChain.b.moveId = chainMove.id;
    gChain.b.attack = chainMove.attackKind;
    gChain.b.phase = 'attack';
    gChain.b.t = 0.01;
    gChain.b.comboLeft = 0;
    gChain.b.chainDepth = 0;
    step(gChain, none, 0.02);
    expect(gChain.b.moveId).toBe(chainMove.chainTo);
    expect(gChain.b.chainDepth).toBe(1);
    expect(['windup', 'feint']).toContain(gChain.b.phase);

    // Cap at chainDepth >= 2 -> must enter recover instead of infinite chaining
    gChain.b.moveId = chainMove.id;
    gChain.b.phase = 'attack';
    gChain.b.t = 0.01;
    gChain.b.comboLeft = 0;
    gChain.b.chainDepth = 2;
    step(gChain, none, 0.02);
    expect(gChain.b.phase).toBe('recover');

    // 3. rangedOnly move creates zero phantom melee damage even right on top of player
    const gRanged = newGame({ stageIndex: 11, segmentIndex: STAGES[11].segments.length - 1, rng: () => 0 });
    const rangedMove = BOSSES.dark_lord.moves.find((m) => m.rangedOnly)!;
    expect(rangedMove).toBeDefined();
    gRanged.b.moveId = rangedMove.id;
    gRanged.b.attack = rangedMove.attackKind;
    gRanged.b.phase = 'attack';
    gRanged.b.t = 0.25;
    gRanged.b.attackHitDone = false;
    gRanged.b.x = gRanged.p.x + 20;
    gRanged.projs = [];
    gRanged.hazards = [];
    const hpR0 = gRanged.p.hp;
    const evR = step(gRanged, none, 0.016);
    expect(evR.some((e) => e.type === 'hurt')).toBe(false);
    expect(gRanged.p.hp).toBe(hpR0);
  });
});
