import { expect, it } from 'vitest';
import { FLOOR, newGame, step, type Input } from '../src/logic';
import { STAGES, findStageIndex, trapWarning } from '../src/stages';
import { getStageRewardMaterials } from '../src/forge';

const idle: Input = { move: 0, dash: 0, jump: false, slash: false, block: false };

it('has twelve distinct layouts and reinforcement tables across four three-stage regions', () => {
  expect(STAGES).toHaveLength(12);
  expect(new Set(STAGES.map(stage => stage.id)).size).toBe(12);
  expect(STAGES.map(stage => stage.biome)).toEqual([
    'forest', 'forest', 'forest', 'temple', 'temple', 'temple',
    'snow', 'snow', 'snow', 'citadel', 'citadel', 'citadel',
  ]);
  for (const stage of STAGES) {
    expect(stage.segments.some(segment => segment.kind === 'wave' && segment.traps?.length)).toBe(true);
    expect(stage.reinforcementPool.length).toBeGreaterThanOrEqual(2);
  }
  expect(new Set(STAGES.map(s => JSON.stringify(s.reinforcementPool))).size).toBe(12);
  const snow = STAGES.slice(6, 9);
  const snowKinds = snow.flatMap(s => s.segments.flatMap(seg => seg.kind === 'wave' ? seg.spawns.map(e => e.kind) : []));
  expect(snowKinds).toEqual(expect.arrayContaining(['frostWolf', 'iceSeer']));
  expect(snow[2].bossId).toBe('frost_regent');
  expect(STAGES[11].bossId).toBe('dark_lord');
});

it('warns before an ice vent rises, then damages a grounded player in the lane', () => {
  const game = newGame({ stageIndex: findStageIndex('snow-1'), rng: () => 0 });
  const ice = game.traps[0];
  game.p.x = ice.x;
  game.p.y = FLOOR;
  const start = ice.cycle - ice.activeDur;
  ice.phaseT = start - 0.05;
  expect(trapWarning(ice)).toBe(true);
  const hp = game.p.hp;
  step(game, idle, 0.025);
  expect(game.p.hp).toBe(hp);
  const activation = step(game, idle, 0.03);
  expect(activation.some(ev => ev.type === 'iceVent')).toBe(true);
  expect(game.p.hp).toBeLessThan(hp);
  expect(trapWarning(ice)).toBe(false);
});

it('drops regional materials and gives an elite one extra item', () => {
  const game = newGame({ stageIndex: findStageIndex('snow-1'), rng: () => 0 });
  game.enemies[0].hp = 0;
  game.enemies[1].hp = 0;
  game.enemies[1].eliteAffix = 'armored';
  const drops = step(game, idle, 0.016).filter(ev => ev.material);
  expect(drops.map(drop => [drop.material, drop.quantity])).toEqual([['iceCrystal', 1], ['iceCrystal', 2]]);
  expect(game.chestBonusMaterials.iceCrystal).toBe(3);
  expect(getStageRewardMaterials(8, true, false)).toMatchObject({ iceCrystal: 5, emberCore: 0, ironShard: 0 });
  expect(getStageRewardMaterials(11, true, false)).toMatchObject({ voidEssence: 5, bloodJade: 2, iceCrystal: 0 });
});
