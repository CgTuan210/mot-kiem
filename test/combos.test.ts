import { describe, expect, it } from 'vitest';
import { comboChain, type ComboRoute } from '../src/combos';
import { FLOOR, bossBodyBox, newGame, step, type Game, type Input, type WeaponId } from '../src/logic';
import { WEAPON_LIST, WEAPONS } from '../src/weapons';

const idle: Input = { move: 0, jump: false, dash: 0, slash: false, block: false };
const swing = (g: Game, move: Input['move'] = 0) => step(g, { ...idle, slash: true, move }, 1 / 60);
const recover = (g: Game) => {
  for (let i = 0; (g.p.slashCd > 0 || g.freeze > 0) && i < 75; i++) step(g, idle, 1 / 60);
};

function bossTrial(weapon: WeaponId) {
  const g = newGame({ weapon, stageIndex: 0, segmentIndex: 2, rng: () => 0.5 });
  g.p.x = 270;
  g.b.x = 360;
  g.b.t = 99;
  return g;
}

describe('Chuỗi ba nhịp theo vũ khí', () => {
  it.each(WEAPON_LIST)('$name plays both routes and keeps the entry input for the entire chain', ({ id }) => {
    for (const route of ['standard', 'advance'] as const) {
      const g = bossTrial(id);
      for (let beat = 1; beat <= 3; beat++) {
        const move = beat === 1 ? (route === 'advance' ? 1 : 0) : (route === 'standard' ? 1 : 0);
        const event = swing(g, move).find((entry) => entry.type === 'slash');
        expect(event).toMatchObject({ slashKind: `combo${beat}`, comboRoute: route, comboBeat: beat });
        expect(g.p.comboRoute).toBe(route);
        recover(g);
      }
      const other: ComboRoute = route === 'standard' ? 'advance' : 'standard';
      expect(swing(g, other === 'advance' ? 1 : 0).find((e) => e.type === 'slash')?.comboRoute).toBe(other);
      expect(comboChain(id, route).map((beat) => beat.name)).toHaveLength(3);
    }
  });

  it('extends the advancing sword thrust without widening the stationary cut', () => {
    const g = bossTrial('sword');
    g.b.x = g.p.x + WEAPONS.sword.range + g.b.w / 2 + 10;
    expect(bossBodyBox(g).x - g.p.x).toBeGreaterThan(WEAPONS.sword.range);
    expect(swing(g).some((event) => event.type === 'hit')).toBe(false);

    const advance = bossTrial('sword');
    advance.b.x = g.b.x;
    expect(swing(advance, 1).some((event) => event.type === 'hit')).toBe(true);
  });

  it('lets an advancing spear sweep graze a rear enemy once', () => {
    const g = newGame({ weapon: 'spear', rng: () => 0.5 });
    g.p.x = 300;
    g.enemies[0].x = 324;
    g.enemies[1].x = 278;
    g.enemies[1].y = FLOOR;
    g.enemies[2].x = 700;
    const rear = g.enemies[1];
    const before = rear.hp;
    const events = swing(g, 1);
    expect(events.find((event) => event.type === 'slash')?.comboRoute).toBe('advance');
    expect(rear.hp).toBeLessThan(before);
    expect(events.filter((event) => event.type === 'hit' && event.dir === -1)).toHaveLength(1);
  });
});
