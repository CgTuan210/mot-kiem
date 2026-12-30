import { describe, expect, it } from 'vitest';
import { MAX_CHARACTER_LEVEL, xpForLevel } from '../src/character-progress';
import { emptyMaterials } from '../src/forge';
import { buildStageResults, computeStageRank, computeStageScore, xpBarStateAt } from '../src/stage-results';

describe('stage-results', () => {
  it('computes score with combo, parry, posture, execute, time, no-hit, and death penalty', () => {
    const res = computeStageScore({
      stageIndex: 1,
      stageTime: 40,
      parTime: 60,
      maxCombo: 10,
      parries: 3,
      postureBreaks: 2,
      executions: 1,
      deaths: 0,
      noHit: true,
    });
    expect(res.breakdown.clear).toBe(1200);
    expect(res.breakdown.combo).toBe(600);
    expect(res.breakdown.parry).toBe(450);
    expect(res.breakdown.posture).toBe(240);
    expect(res.breakdown.execute).toBe(200);
    expect(res.breakdown.time).toBe(300);
    expect(res.breakdown.noHit).toBe(1000);
    expect(res.total).toBe(3990);

    const low = computeStageScore({
      stageIndex: 0,
      stageTime: 999,
      parTime: 60,
      maxCombo: 0,
      parries: 0,
      postureBreaks: 0,
      executions: 0,
      deaths: 10,
      noHit: false,
    });
    expect(low.total).toBe(100);
  });

  it('computes S/A/B/C rank correctly', () => {
    expect(computeStageRank(3, true, 0, 0, 0)).toBe('S');
    expect(computeStageRank(3, false, 0, 2, 0)).toBe('S');
    expect(computeStageRank(3, false, 0, 0, 12)).toBe('S');
    expect(computeStageRank(3, false, 1, 0, 0)).toBe('A');
    expect(computeStageRank(2, false, 0, 0, 0)).toBe('A');
    expect(computeStageRank(2, false, 1, 0, 0)).toBe('B');
    expect(computeStageRank(1, false, 3, 0, 0)).toBe('C');
  });

  it('computes xpBarStateAt across level boundaries and max level', () => {
    const lv1Start = xpBarStateAt(0);
    expect(lv1Start.level).toBe(1);
    expect(lv1Start.curXp).toBe(0);
    expect(lv1Start.needXp).toBe(35);
    expect(lv1Start.ratio).toBe(0);

    const lv2Mid = xpBarStateAt(35 + 21);
    expect(lv2Mid.level).toBe(2);
    expect(lv2Mid.curXp).toBe(21);
    expect(lv2Mid.needXp).toBe(43);
    expect(lv2Mid.ratio).toBeCloseTo(21 / 43, 4);

    const max = xpBarStateAt(xpForLevel(MAX_CHARACTER_LEVEL) + 999);
    expect(max.level).toBe(MAX_CHARACTER_LEVEL);
    expect(max.isMax).toBe(true);
    expect(max.ratio).toBe(1);
  });

  it('builds stage results with multi-level-up and material delta', () => {
    const before = emptyMaterials();
    const after = { ...before, ironShard: 4, emberCore: 1 };
    const r = buildStageResults({
      title: 'HOÀN THÀNH ẢI!',
      stageLabel: 'Ải 1 · Rừng Cổ',
      stageIndex: 0,
      stageTime: 45,
      parTime: 65,
      stars: 3,
      maxCombo: 12,
      parries: 4,
      postureBreaks: 2,
      executions: 1,
      deaths: 0,
      noHit: true,
      storyCoinsGained: 4,
      storyCoinsTotal: 12,
      materialsBefore: before,
      materialsAfter: after,
      masteryXpGained: 2,
      badges: ['VÔ KHUYẾT'],
      xpStart: 10,
      xpEnd: 95,
      skillPointsGained: 1,
      buttonLabel: 'TIẾP TỤC ▶',
    });
    expect(r.rank).toBe('S');
    expect(r.xpGained).toBe(85);
    expect(r.levelStart).toBe(1);
    expect(r.levelEnd).toBe(3);
    expect(r.skillPointsGained).toBe(1);
    expect(r.materialsText).toContain('+4');
    expect(r.materialsText).toContain('+2 Thuần thục');
  });
});
