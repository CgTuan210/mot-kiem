import { describe, expect, it } from 'vitest';
import { attackKind, attackPose, startAttack } from '../src/combo-visuals';
import { decodePracticeAttacks, encodePracticeAttack, PRACTICE_SEQUENCE_SIZE } from '../src/lobby-practice';
import { FLOOR, newGame, step, useTonic } from '../src/logic';
import { newStory } from '../src/story-progress';
import type { Input } from '../src/types';
import { WEAPON_LIST } from '../src/weapons';

const rest: Input = { move: 0, block: false, slash: false, dash: 0, jump: false };
const dt = 1 / 60;
const practice = { x: 1030, width: 1600, walkSpeed: 170, runSpeed: 272 };

describe('combat luyện tập trong làng', () => {
  it.each(WEAPON_LIST.map(({ id }) => id))('khởi động combo, kỹ năng và tuyệt kỹ với %s ở nửa phải làng', weapon => {
    const game = newGame({ weapon, practice });
    const acts = [
      { input: { slash: true }, kind: 'combo1' },
      { input: { skill1: true }, kind: 'skill1' },
      { input: { skill2: true }, kind: 'skill2' },
      { input: { ulti: true }, kind: 'ulti' },
    ] as const;
    for (const { input, kind } of acts) {
      const events = step(game, { ...rest, ...input }, dt);
      expect(events.map(attackKind)).toContain(kind);
      expect(events.every(event => !event.xp && event.type !== 'stageComplete')).toBe(true);
      for (let i = 0; i < 60; i++) step(game, rest, dt);
    }
    expect(game.p.x).toBeGreaterThan(800);
    expect(game.enemies).toHaveLength(0);
    expect(game.state).toBe('play');
  });

  it('nhảy, lướt, chặn và dùng bình thử mà không trừ kho thuốc', () => {
    const game = newGame({ practice });
    step(game, { ...rest, jump: true }, dt);
    expect(game.p.y).toBeLessThan(FLOOR);
    step(game, { ...rest, dash: 1 }, dt);
    expect(game.p.x).toBeGreaterThan(practice.x);
    for (let i = 0; i < 60; i++) step(game, rest, dt);
    step(game, { ...rest, block: true }, dt);
    expect(game.p.blocking).toBe(true);
    const story = newStory();
    game.p.hp -= 10;
    const healed = useTonic(game, story);
    expect(healed.ok && healed.story.tonic).toBe(story.tonic);
    expect(game.p.hp).toBe(game.p.maxHp);
  });

  it('giữ đủ các nhịp nhanh trong gói pose và giữ hướng của từng nhịp', () => {
    const cues = [
      { kind: 'combo1', route: 'advance', face: 1 },
      { kind: 'combo2', route: 'advance', face: -1 },
      { kind: 'skill2', route: 'standard', face: 1 },
    ] as const;
    const pose = cues.map((cue, index) => encodePracticeAttack(PRACTICE_SEQUENCE_SIZE - 3 + index, cue)).join('~');
    expect(pose.length).toBeLessThanOrEqual(24);
    expect(decodePracticeAttacks(pose)).toEqual(cues);
    expect(decodePracticeAttacks('run2')).toEqual([]);
    expect(decodePracticeAttacks('a0.z1')).toEqual([]);
  });

  it('dùng quỹ đạo riêng cho vung kiếm, hất lên và vũ khí hai tay', () => {
    const cut = startAttack('sword', 'combo1', 'standard', 1, 0, 0.18);
    const rise = startAttack('sword', 'combo2', 'advance', 1, 0, 0.18);
    expect(attackPose(cut, 0.09).blade).toBeGreaterThan(0);
    expect(attackPose(rise, 0.09).blade).toBeLessThan(0);
    const dual = attackPose(startAttack('dualblades', 'combo2', 'advance', -1, 0, 0.18), 0.09);
    expect(dual.offhand * dual.blade).toBeLessThan(0);
    expect(attackPose(cut, 1).blade).toBe(0);
  });
});
