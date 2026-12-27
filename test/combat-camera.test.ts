import { expect, it } from 'vitest';
import { frameCombat, MAX_COMBAT_ZOOM, MAX_VERTICAL_SHAKE } from '../src/combat-camera';
import { ACTION_BUTTON_LIST, DPAD_LEFT } from '../src/controls';
import { FLOOR } from '../src/logic';
import { gameViewport, renderViewport } from '../src/viewport';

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

it('keeps controls inside asymmetric safe insets while using the full viewport', () => {
  const view = gameViewport(844, 390, { left: 47, right: 13, top: 3, bottom: 21 });
  const { cssScale, x, y, width, height } = view;
  expect(cssScale * width).toBeCloseTo(844);
  expect(cssScale * height).toBeCloseTo(390);
  expect(x * cssScale).toBeGreaterThanOrEqual(47);
  expect((x + 800) * cssScale).toBeLessThanOrEqual(831);
  expect(y * cssScale).toBeCloseTo(3);
  expect((y + 450) * cssScale).toBeCloseTo(369);
  expect(gameViewport(390, 844).portrait).toBe(true);
  expect(gameViewport(1024, 768)).toMatchObject({ width: 800, height: 600, x: 0, y: 75 });
});

it('uses physical DPR within the 1080p pixel budget and lowers it in light effects mode', () => {
  const desktop = gameViewport(1920, 1080);
  expect(renderViewport(desktop, 1)).toEqual({ width: 1920, height: 1080, resolution: 2.4 });
  const phone = gameViewport(844, 390);
  const high = renderViewport(phone, 3);
  const low = renderViewport(phone, 3, true);
  expect(high.width / high.height).toBeCloseTo(844 / 390, 2);
  expect(high.width).toBeGreaterThan(844 * 2);
  expect(high.width * high.height).toBeLessThanOrEqual(1920 * 1080 + 2000);
  expect(low.width * low.height).toBeLessThanOrEqual(1280 * 720 + 2000);
});
