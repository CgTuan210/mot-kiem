import { describe, it, expect } from 'vitest';
import { FLOOR, newGame, step, type GameEvent, type Input } from '../src/logic';
import { canUnlockSkill, computeSkillModifiers, SKILL_LIST } from '../src/skills';
import {
  defaultProgress,
  getAvailableSkillPoints,
  resetSkillsAction,
  unlockSkillAction,
} from '../src/progress';
import { RUNES } from '../src/forge';
import { WEAPONS } from '../src/weapons';

const none: Input = { move: 0, jump: false, dash: 0, slash: false, block: false };

const advance = (g: ReturnType<typeof newGame>, frames: number, input: Input = none, dt = 0.016): GameEvent[] => {
  const all: GameEvent[] = [];
  for (let i = 0; i < frames; i++) {
    g.freeze = 0;
    all.push(...step(g, input, dt));
  }
  return all;
};

describe('vũ khí (5), cây võ học (12 node) & phù văn (5)', () => {
  it('Trường Thương: sweet-spot (>=58px) +25% dmg, áp sát (<34px) -25% dmg, skill1/skill2/ulti', () => {
    const gSweet = newGame({ weapon: 'spear', stageIndex: 0, segmentIndex: 2, rng: () => 0 });
    gSweet.b.t = 99;
    gSweet.b.x = gSweet.p.x + 80; // >= 58px
    const hSweet = gSweet.b.hp;
    step(gSweet, { ...none, slash: true }, 0.016);
    const dmgSweet = hSweet - gSweet.b.hp;
    expect(dmgSweet).toBeCloseTo(WEAPONS.spear.comboDmg[0] * 1.25, 1);

    const gClose = newGame({ weapon: 'spear', stageIndex: 0, segmentIndex: 2, rng: () => 0 });
    gClose.b.t = 99;
    gClose.b.x = gClose.p.x + 20; // < 34px
    const hClose = gClose.b.hp;
    step(gClose, { ...none, slash: true }, 0.016);
    const dmgClose = hClose - gClose.b.hp;
    expect(dmgClose).toBeCloseTo(WEAPONS.spear.comboDmg[0] * 0.75, 1);

    // Skill1 (Liên Hoàn Thứ 4 hit) & Skill2 (Hoành Tảo wide sweep) & Ulti (kiwave)
    advance(gSweet, 30);
    gSweet.b.x = gSweet.p.x + 85;
    const e1 = step(gSweet, { ...none, skill1: true }, 0.016);
    expect(e1.some((e) => e.type === 'skill1' && e.weaponId === 'spear')).toBe(true);
    expect(gSweet.comboHits).toBeGreaterThanOrEqual(4);

    advance(gSweet, 30);
    gSweet.b.x = gSweet.p.x - 60; // behind player, sweep hits both sides!
    const hSw = gSweet.b.hp;
    step(gSweet, { ...none, skill2: true }, 0.016);
    expect(gSweet.b.hp).toBeLessThan(hSw);

    advance(gSweet, 30);
    gSweet.p.charge = 3;
    gSweet.b.x = gSweet.p.x + 200;
    const hUlt = gSweet.b.hp;
    const eu = step(gSweet, { ...none, ulti: true }, 0.016);
    expect(eu.some((e) => e.type === 'ulti' && e.weaponId === 'spear')).toBe(true);
    expect(gSweet.projs.some((p) => p.kind === 'kiwave')).toBe(true);
    advance(gSweet, 30);
    expect(gSweet.b.hp).toBeLessThan(hUlt);
  });

  it('Song Đao: tích Hắc Ấn tối đa 5 & Skill2 kích nổ toàn bộ ấn', () => {
    const g = newGame({ weapon: 'dualblades', stageIndex: 0, segmentIndex: 2, rng: () => 0 });
    g.b.t = 99;
    g.b.x = g.p.x + 40;
    g.b.marks = 5;

    // Adding more marks caps at 5
    step(g, { ...none, slash: true }, 0.016);
    expect(g.b.marks).toBeLessThanOrEqual(5);

    // Skill1 dashes through with invincibility
    advance(g, 20);
    const e1 = step(g, { ...none, skill1: true }, 0.016);
    expect(e1.some((e) => e.type === 'skill1' && e.weaponId === 'dualblades')).toBe(true);
    expect(g.p.inv).toBeGreaterThan(0);

    // Skill2 detonates marks
    advance(g, 25);
    g.b.marks = 5;
    g.b.x = g.p.x + 45;
    const hDet = g.b.hp;
    const e2 = step(g, { ...none, skill2: true }, 0.016);
    expect(e2.some((e) => e.type === 'markDetonate' && e.marks === 5)).toBe(true);
    expect(g.b.marks).toBe(0);
    expect(g.b.hp).toBeLessThan(hDet - 5);
  });

  it('Huyết Kiếm: Huyết Tế không bao giờ giết người chơi (floor 1 HP), hồi máu bị chặn bởi trần phân đoạn', () => {
    const g = newGame({ weapon: 'bloodblade', skin: 'knight', stageIndex: 0, segmentIndex: 2, rng: () => 0 });
    g.b.t = 99;
    g.p.hp = 5;
    const e1 = step(g, { ...none, skill1: true }, 0.016);
    expect(e1.some((e) => e.type === 'skill1' && e.weaponId === 'bloodblade')).toBe(true);
    expect(g.p.hp).toBe(1); // floor 1 HP!
    expect(g.p.bloodBuffT).toBeGreaterThan(0);
    expect(g.p.bloodSeals).toBe(2);

    // Skill2 consumes bloodSeals and heals within segmentHealCap (cannot loop forever)
    g.b.x = g.p.x + 56;
    g.p.segmentHealed = g.p.segmentHealCap - 4;
    const hpBefore = g.p.hp;
    step(g, { ...none, skill2: true }, 0.016);
    expect(g.p.bloodSeals).toBe(0);
    expect(g.p.hp - hpBefore).toBeLessThanOrEqual(4);
    expect(g.p.segmentHealed).toBe(g.p.segmentHealCap);

    // Subsequent heal attempt must heal 0 HP once cap reached
    advance(g, 400);
    g.p.bloodSeals = 5;
    const hpCapped = g.p.hp;
    step(g, { ...none, skill2: true }, 0.016);
    expect(g.p.hp).toBe(hpCapped);

    // Ulti grants 2 seals & shoots bloodwave
    advance(g, 20);
    g.p.charge = 3;
    g.b.x = g.p.x + 120;
    const eu = step(g, { ...none, ulti: true }, 0.016);
    expect(eu.some((e) => e.type === 'ulti' && e.weaponId === 'bloodblade')).toBe(true);
    expect(g.p.bloodSeals).toBeGreaterThanOrEqual(2);
    expect(g.projs.some((p) => p.kind === 'bloodwave')).toBe(true);
  });

  it('Cây Võ Học: đủ 12 node, kiểm tra điều kiện tiên quyết, đặt lại điểm & hiệu ứng thực chiến', () => {
    expect(SKILL_LIST.length).toBe(12);
    let prog = { ...defaultProgress(), skillPointsEarned: 6 };

    // Cannot skip tier 1 prerequisite
    expect(canUnlockSkill('kd_charge', prog.unlockedSkills, getAvailableSkillPoints(prog))).toBe(false);
    expect(unlockSkillAction(prog, 'kd_charge')).toBeNull();

    // Unlock tier 1 -> 2 -> 3
    prog = unlockSkillAction(prog, 'kd_finisher')!;
    expect(prog).not.toBeNull();
    prog = unlockSkillAction(prog, 'kd_charge')!;
    expect(prog).not.toBeNull();
    prog = unlockSkillAction(prog, 'kd_wave')!;
    expect(prog).not.toBeNull();
    expect(getAvailableSkillPoints(prog)).toBe(2);

    const mods = computeSkillModifiers(prog.unlockedSkills);
    expect(mods.chargeTimeOverride).toBe(0.28);
    expect(mods.chargeWave).toBe(true);

    // Verify kd_charge & kd_wave mechanical effect in logic.ts
    const g = newGame({ weapon: 'sword', unlockedSkills: prog.unlockedSkills, stageIndex: 0, segmentIndex: 2, rng: () => 0 });
    g.b.t = 99;
    g.b.x = g.p.x + 120;
    const evs = advance(g, 20, { ...none, slashHold: true }, 0.016); // ~0.32s >= 0.28s!
    expect(evs.some((e) => e.type === 'chargeReady')).toBe(true);
    step(g, { ...none, chargeRelease: true }, 0.016);
    expect(g.projs.some((p) => p.kind === 'kiwave')).toBe(true);

    // Verify ad_air double air combo & air plunge
    const gAir = newGame({ weapon: 'sword', unlockedSkills: ['ad_dash', 'ad_pdodge', 'ad_air'], stageIndex: 0, segmentIndex: 2, rng: () => 0 });
    gAir.b.t = 99;
    gAir.p.y = FLOOR - 90;
    gAir.p.vy = 50;
    step(gAir, { ...none, slash: true }, 0.016);
    expect(gAir.p.slashKind).toBe('air');
    advance(gAir, 20);
    gAir.p.y = FLOOR - 90;
    step(gAir, { ...none, slash: true }, 0.016);
    expect(gAir.p.slashKind).toBe('air2');
    advance(gAir, 20);
    gAir.p.y = FLOOR - 90;
    step(gAir, { ...none, slash: true }, 0.016);
    expect(gAir.p.slashKind).toBe('airPlunge');
    expect(gAir.p.vy).toBe(520);

    // Verify ad_dash early dash cancel + td_parry_focus/td_riposte/td_execute
    const tdMods = computeSkillModifiers(['td_guard', 'td_parry_focus', 'td_riposte', 'td_execute']);
    expect(tdMods.parryPostureMult).toBe(1.35);
    expect(tdMods.riposteWindow).toBe(1.2);
    expect(tdMods.executeChargeGain).toBe(1);

    // Reset skills refunds all spent points
    prog = resetSkillsAction(prog);
    expect(prog.unlockedSkills.length).toBe(0);
    expect(getAvailableSkillPoints(prog)).toBe(6);
  });

  it('5 Phù Văn: Hỏa cap 3 tầng, Băng ICD 6s, Lôi 3 hit/riposte + ICD 1.8s, Huyết cap, Phong dash CD', () => {
    expect(Object.keys(RUNES).length).toBe(5);

    // Fire rune: cap 3 burn stacks
    const gf = newGame({ weapon: 'sword', equippedRune: 'fire', stageIndex: 0, segmentIndex: 2, rng: () => 0 });
    gf.b.t = 99;
    gf.b.x = gf.p.x + 56;
    for (let i = 0; i < 5; i++) {
      step(gf, { ...none, slash: true }, 0.016);
      advance(gf, 20);
    }
    expect(gf.b.burnStacks).toBe(3);

    // Ice rune: triggers on melee heavy/skill, enforces 6s ICD
    const gi = newGame({ weapon: 'sword', equippedRune: 'ice', stageIndex: 0, segmentIndex: 2, rng: () => 0 });
    gi.b.t = 99;
    gi.b.x = gi.p.x + 80;
    step(gi, { ...none, skill2: true }, 0.016);
    expect(gi.b.chillT).toBeGreaterThan(0);
    expect(gi.b.chillIcd).toBeGreaterThan(5);
    gi.b.chillT = 0;
    gi.p.skill2Cd = 0;
    gi.b.x = gi.p.x + 80;
    step(gi, { ...none, skill2: true }, 0.016);
    expect(gi.b.chillT).toBe(0); // blocked by ICD

    // Lightning rune: 3rd hit triggers bonus & sets 1.8s ICD
    const gl = newGame({ weapon: 'sword', equippedRune: 'lightning', stageIndex: 0, segmentIndex: 2, rng: () => 0 });
    gl.b.t = 99;
    gl.b.x = gl.p.x + 56;
    let lProcs = 0;
    for (let i = 0; i < 3; i++) {
      lProcs += step(gl, { ...none, slash: true }, 0.016).filter((e) => e.type === 'runeProc' && e.runeId === 'lightning').length;
      advance(gl, 20);
    }
    expect(lProcs).toBe(1);
    expect(gl.p.lightningIcd).toBeGreaterThan(0);

    // Wind rune: reduces dash CD by 12%
    const gwBase = newGame({ weapon: 'sword', stageIndex: 0, segmentIndex: 2, rng: () => 0 });
    const gwRune = newGame({ weapon: 'sword', equippedRune: 'wind', stageIndex: 0, segmentIndex: 2, rng: () => 0 });
    step(gwBase, { ...none, dash: 1 }, 0.016);
    step(gwRune, { ...none, dash: 1 }, 0.016);
    expect(gwRune.p.dashCd).toBeLessThan(gwBase.p.dashCd);
    expect(gwRune.p.windBonusT).toBeGreaterThan(0);

    // Blood rune: heals on execution, capped by segmentHealCap
    const gb = newGame({ weapon: 'sword', equippedRune: 'blood', stageIndex: 0, segmentIndex: 2, rng: () => 0 });
    gb.b.t = 99;
    gb.b.x = gb.p.x + 60;
    gb.b.canExecute = true;
    gb.p.hp = 50;
    step(gb, { ...none, slash: true }, 0.016);
    expect(gb.p.hp).toBe(55);
  });
});
