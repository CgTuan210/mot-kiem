import { describe, it, expect } from 'vitest';
import {
  FLOOR,
  PLAYER_MAX_HP,
  STAGES,
  getStageConfig,
  newGame,
  nextStage,
  step,
  swipeBox,
  type Input,
} from '../src/logic';

const none: Input = { move: 0, jump: false, dash: 0, slash: false, block: false };

const withWave = (stage = 1) => {
  const g = newGame(() => 0, stage);
  g.b.t = 99;
  g.waves = [
    {
      x: g.p.x,
      dir: -1,
      dmg: getStageConfig(stage).atkDmg.wave,
      speed: 360,
      reflected: false,
    },
  ];
  return g;
};

describe('một kiếm — combat & progression', () => {
  it('đứng yên trúng sóng thì mất đúng sát thương theo màn', () => {
    const g = withWave(1);
    const dmg = getStageConfig(1).atkDmg.wave;
    step(g, none, 0.016);
    expect(g.p.hp).toBe(PLAYER_MAX_HP - dmg);
  });

  it('lướt xuyên đòn thì không mất máu và được nạp chiêu', () => {
    const g = withWave(1);
    const ev = step(g, { ...none, dash: 1 }, 0.016);
    expect(g.p.hp).toBe(PLAYER_MAX_HP);
    expect(g.p.charge).toBe(1);
    expect(ev.some((e) => e.type === 'perfect')).toBe(true);
  });

  it('đỡ thường (giữ qua cửa sổ perfect block) giảm 75% sát thương và tụt thế thủ', () => {
    const g = newGame(() => 0, 1);
    g.b.t = 99;
    // Start holding block and advance past 0.22s perfect-block window
    step(g, { ...none, block: true }, 0.016);
    for (let k = 0; k < 16; k++) step(g, { ...none, block: true }, 0.016);
    expect(g.p.blocking).toBe(true);
    expect(g.p.perfectBlockT).toBe(0);

    const waveDmg = getStageConfig(1).atkDmg.wave;
    g.waves = [{ x: g.p.x, dir: -1, dmg: waveDmg, speed: 360, reflected: false }];
    const ev = step(g, { ...none, block: true }, 0.016);

    const expectedChip = Math.max(1, Math.round(waveDmg * 0.25));
    expect(g.p.hp).toBe(PLAYER_MAX_HP - expectedChip);
    expect(g.p.guard).toBeLessThan(100);
    expect(ev.some((e) => e.type === 'block' && e.dmg === expectedChip)).toBe(true);
  });

  it('perfect block đòn cận chiến: 0 dmg nhận, phản 100% dmg thẳng vào boss và làm choáng', () => {
    const g = newGame(() => 0, 2);
    const cfg = getStageConfig(2);
    // Position boss mid-swipe overlapping player
    g.b.phase = 'attack';
    g.b.attack = 'swipe';
    g.b.dir = -1;
    g.b.t = 0.2;
    g.b.x = 300;
    const sb = swipeBox(g);
    g.p.x = sb.x + sb.w / 2;
    g.p.y = FLOOR;

    const initialBossHp = g.b.hp;
    const ev = step(g, { ...none, block: true }, 0.016);

    expect(g.p.hp).toBe(PLAYER_MAX_HP);
    expect(g.b.hp).toBe(initialBossHp - cfg.atkDmg.swipe);
    expect(g.b.phase).toBe('stagger');
    expect(g.p.charge).toBe(1);
    expect(g.p.riposteT).toBeGreaterThan(0);
    expect(g.perfectBlocks).toBe(1);
    expect(ev.some((e) => e.type === 'perfectBlock' && e.dmg === cfg.atkDmg.swipe)).toBe(true);
  });

  it('perfect block sóng năng lượng: 0 dmg nhận, sóng đảo chiều phản 100% dmg trúng boss', () => {
    const g = withWave(3);
    const cfg = getStageConfig(3);
    g.p.x = 400;
    g.b.x = 520;
    g.waves = [{ x: 400, dir: -1, dmg: cfg.atkDmg.wave, speed: 360, reflected: false }];
    const initialBossHp = g.b.hp;

    const ev1 = step(g, { ...none, block: true }, 0.016);
    expect(g.p.hp).toBe(PLAYER_MAX_HP);
    expect(g.waves[0].reflected).toBe(true);
    expect(g.waves[0].dir).toBe(1);
    expect(ev1.some((e) => e.type === 'perfectBlock')).toBe(true);

    // Clear hitstop freeze and advance until reflected wave strikes boss
    g.freeze = 0;
    let reflected = false;
    for (let k = 0; k < 40; k++) {
      const ev = step(g, none, 0.016);
      if (ev.some((e) => e.type === 'reflectHit' && e.dmg === cfg.atkDmg.wave)) {
        reflected = true;
        break;
      }
    }
    expect(reflected).toBe(true);
    expect(g.b.hp).toBe(initialBossHp - cfg.atkDmg.wave);
  });

  it('parry riposte sau perfect block gây 2.5x sát thương, tăng bộ đếm parry và giữ nguyên charge', () => {
    const g = newGame(() => 0, 2);
    const cfg = getStageConfig(2);
    g.b.t = 99;
    g.b.x = g.p.x + 80;
    g.p.charge = 2;
    g.p.riposteT = 0.6;
    const initialBossHp = g.b.hp;

    const ev = step(g, { ...none, slash: true }, 0.016);
    expect(g.b.hp).toBe(initialBossHp - Math.round(cfg.playerDmg * 2.5));
    expect(g.parries).toBe(1);
    expect(g.p.charge).toBe(2);
    expect(ev.some((e) => e.type === 'parry')).toBe(true);
  });

  it('đủ 3 nạp thì chém tuyệt chiêu gây 4x sát thương và reset nạp về 0', () => {
    const g = newGame(() => 0, 1);
    const cfg = getStageConfig(1);
    g.b.t = 99;
    g.b.x = g.p.x + 60;
    g.p.charge = 3;

    const ev = step(g, { ...none, slash: true }, 0.016);
    expect(g.b.hp).toBe(cfg.bossHp - cfg.playerDmg * 4);
    expect(g.p.charge).toBe(0);
    expect(ev.some((e) => e.type === 'big')).toBe(true);
  });

  it('tiến trình 5 màn: lực đánh người chơi và sức mạnh/kích thước boss tăng dần mỗi màn', () => {
    for (let i = 0; i < STAGES.length - 1; i++) {
      const a = STAGES[i];
      const b = STAGES[i + 1];
      expect(b.playerDmg).toBeGreaterThan(a.playerDmg);
      expect(b.playerRange).toBeGreaterThan(a.playerRange);
      expect(b.hitstop).toBeGreaterThan(a.hitstop);
      expect(b.bossHp).toBeGreaterThan(a.bossHp);
      expect(b.bossW * b.bossH).toBeGreaterThan(a.bossW * a.bossH);
      expect(b.atkDmg.swipe).toBeGreaterThan(a.atkDmg.swipe);
      expect(b.atkDmg.slam).toBeGreaterThan(a.atkDmg.slam);
    }

    // Hạ boss màn 1 -> stageClear, nextStage -> màn 2, hạ boss màn 5 -> won
    const g = newGame(() => 0, 1);
    g.b.t = 99;
    g.b.x = g.p.x + 56;
    g.b.hp = 1;
    const evClear = step(g, { ...none, slash: true }, 0.016);
    expect(g.state).toBe('stageClear');
    expect(evClear.some((e) => e.type === 'stageClear')).toBe(true);

    nextStage(g);
    expect(g.stage).toBe(2);
    expect(g.state).toBe('play');
    expect(g.b.hp).toBe(getStageConfig(2).bossHp);

    const gFinal = newGame(() => 0, 5);
    gFinal.b.t = 99;
    gFinal.b.x = gFinal.p.x + 65;
    gFinal.b.hp = 1;
    const evWon = step(gFinal, { ...none, slash: true }, 0.016);
    expect(gFinal.state).toBe('won');
    expect(evWon.some((e) => e.type === 'won')).toBe(true);
  });

  it('bug #1: chain perfect block được ngay sau khi nhả đỡ nếu đòn trước là perfect block', () => {
    const g = newGame(() => 0, 1);
    g.b.t = 99;
    g.b.x = 620;
    g.p.x = 220;
    const dmg = getStageConfig(1).atkDmg.wave;
    g.waves = [{ x: 220, dir: -1, dmg, speed: 360, reflected: false }];

    // Wave #1: Perfect Block
    const ev1 = step(g, { ...none, block: true }, 0.016);
    expect(ev1.some((e) => e.type === 'perfectBlock')).toBe(true);
    expect(g.perfectBlocks).toBe(1);
    expect(g.p.hp).toBe(PLAYER_MAX_HP);

    // Clear hitstop and release block for 1 frame
    g.freeze = 0;
    step(g, none, 0.016);
    expect(g.p.blockCd).toBe(0);

    // Wave #2 arrives 0.05s later -> must chain Perfect Block cleanly
    step(g, none, 0.016);
    step(g, none, 0.016);
    g.p.inv = 0;
    g.waves = [{ x: 220, dir: -1, dmg, speed: 360, reflected: false }];
    const ev2 = step(g, { ...none, block: true }, 0.016);
    expect(ev2.some((e) => e.type === 'perfectBlock')).toBe(true);
    expect(g.perfectBlocks).toBe(2);
    expect(g.p.hp).toBe(PLAYER_MAX_HP);
  });

  it('bug #3a: perfect block cùng lúc phản toàn bộ sóng đang chồng lên người chơi', () => {
    const g = newGame(() => 0, 3);
    g.b.t = 99;
    g.b.x = 620;
    g.p.x = 300;
    const dmg = getStageConfig(3).atkDmg.wave;
    g.waves = [
      { x: 298, dir: -1, dmg, speed: 360, reflected: false },
      { x: 304, dir: -1, dmg, speed: 280, reflected: false },
    ];

    const ev = step(g, { ...none, block: true }, 0.016);
    expect(ev.some((e) => e.type === 'perfectBlock' && e.dmg === dmg * 2)).toBe(true);
    expect(g.p.hp).toBe(PLAYER_MAX_HP);
    expect(g.waves.length).toBe(2);
    expect(g.waves.every((w) => w.reflected && w.dir === 1)).toBe(true);
    // Reflected waves should NOT teleport +24px forward before sweeping
    expect(g.waves[0].x).toBeLessThan(304);
  });

  it('bug #3b: sóng phản tốc độ cao ở dt=1/30 không bị xuyên qua boss (anti-tunneling)', () => {
    const g = newGame(() => 0, 1);
    const dmg = getStageConfig(1).atkDmg.wave;
    g.b.t = 99;
    g.b.x = 400;
    g.b.w = 16; // thin boss hitbox to force tunneling without swept check
    const initialBossHp = g.b.hp;
    g.waves = [{ x: 370, dir: 1, dmg, speed: 1800, reflected: true }];

    const ev = step(g, none, 1 / 30);
    expect(ev.some((e) => e.type === 'reflectHit' && e.dmg === dmg)).toBe(true);
    expect(g.b.hp).toBe(initialBossHp - dmg);
    expect(g.waves.length).toBe(0);
  });

  it('bug #4: boss màn 5 ở sát mép phải húc sang trái không bị hủy đòn ngay frame 1', () => {
    const g = newGame(() => 0, 5);
    g.p.x = 120;
    g.b.x = 800 - 56; // inside old non-directional edge pad (58)
    g.b.dir = -1;
    g.b.phase = 'attack';
    g.b.attack = 'charge';
    g.b.t = 1.9;

    const startX = g.b.x;
    step(g, none, 0.002);
    expect(g.b.phase).toBe('attack');
    expect(g.b.x).toBeLessThan(startX);
  });
});
