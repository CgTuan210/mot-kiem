import { expect, it } from 'vitest';
import { frameCombat, MAX_COMBAT_ZOOM, MAX_VERTICAL_SHAKE } from '../src/combat-camera';
import { ACTION_BUTTON_LIST, DPAD_LEFT } from '../src/controls';
import { FLOOR } from '../src/logic';
import { gameViewport } from '../src/viewport';

it('zooms in for a close fight and out for distant enemies or an airborne boss', () => {
  const close = frameCombat(205, 345, FLOOR - 90);
  expect(close.x).toBe(275);
  expect(close.zoom).toBeGreaterThan(1.2);
  expect(frameCombat(50, 750, FLOOR - 90).zoom).toBe(1);
  expect(frameCombat(205, 345, FLOOR - 310).zoom).toBeLessThan(1);
});

it('keeps the ground and grounded character feet above the touch controls', () => {
  const lowestScreenFoot = FLOOR + (MAX_VERTICAL_SHAKE + 2) * MAX_COMBAT_ZOOM;
  expect(lowestScreenFoot).toBeLessThan(Math.min(DPAD_LEFT.y, ...ACTION_BUTTON_LIST.map(btn => btn.y)));
});

it('extends the arena around the original HUD on wide phones and tablets', () => {
  const phone = gameViewport(844, 390);
  expect(phone).toEqual({ width: 974, height: 450, x: 87, y: 0 });
  expect(gameViewport(1024, 768)).toEqual({ width: 800, height: 600, x: 0, y: 75 });
});
