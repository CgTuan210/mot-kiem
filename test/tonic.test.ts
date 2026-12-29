import { describe, expect, it } from 'vitest';
import { newGame, step, useTonic } from '../src/logic';
import { newStory } from '../src/story-progress';

const idleInput = { move: 0 as const, jump: false, slash: false, chargeRelease: false, dash: 0 as const, block: false, skill1: false, skill2: false, ulti: false };

describe('useTonic', () => {
  it('heals 20 HP clamped to maxHp, sets cooldown, and blocks while guarding/full/empty', () => {
    const g = newGame({ weapon: 'sword', stageIndex: 0, skin: 'knight', mode: 'chronicle' });
    g.p.hp = g.p.maxHp - 12;
    const story = { ...newStory(), tonic: 2 };

    expect(useTonic(g, story, true)).toEqual({ ok: false });
    const res = useTonic(g, story, false);
    expect(res).toMatchObject({ ok: true, healed: 12, story: { tonic: 1 } });
    expect(g.p.hp).toBe(g.p.maxHp);
    expect(g.tonicCd).toBeGreaterThan(0);

    g.p.hp = g.p.maxHp - 30;
    expect(useTonic(g, { ...story, tonic: 1 }, false)).toEqual({ ok: false });

    step(g, idleInput, 4);
    expect(useTonic(g, { ...story, tonic: 0 }, false)).toEqual({ ok: false });
    expect(useTonic(g, { ...story, tonic: 1 }, false)).toMatchObject({ ok: true, healed: 20, story: { tonic: 0 } });
  });

  it('does not consume tonic in training mode', () => {
    const g = newGame({ weapon: 'sword', stageIndex: 0, skin: 'knight', mode: 'training' });
    g.p.hp = g.p.maxHp - 25;
    const story = { ...newStory(), tonic: 0 };
    expect(useTonic(g, story, false)).toMatchObject({ ok: true, healed: 20, story: { tonic: 0 } });
  });
});
