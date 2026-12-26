import { describe, it, expect } from 'vitest';
import {
  ACTION_BUTTONS,
  DPAD_LEFT,
  DPAD_MID_X,
  DPAD_RIGHT,
  resolveDpadDirection,
} from '../src/controls';
import { H, W } from '../src/logic';

describe('controls — iOS touch layout', () => {
  it('chạm giữa nút trái trả về -1, chạm giữa nút phải trả về +1', () => {
    const leftCx = DPAD_LEFT.x + DPAD_LEFT.w / 2;
    const leftCy = DPAD_LEFT.y + DPAD_LEFT.h / 2;
    const rightCx = DPAD_RIGHT.x + DPAD_RIGHT.w / 2;
    const rightCy = DPAD_RIGHT.y + DPAD_RIGHT.h / 2;

    expect(resolveDpadDirection(leftCx, leftCy)).toBe(-1);
    expect(resolveDpadDirection(rightCx, rightCy)).toBe(1);
    expect(DPAD_MID_X).toBeGreaterThan(DPAD_LEFT.x + DPAD_LEFT.w - 1);
    expect(DPAD_MID_X).toBeLessThan(DPAD_RIGHT.x + 1);
  });

  it('chạm ngoài vùng D-pad trả về 0 và mọi nút hành động nằm gọn trong safe area', () => {
    expect(resolveDpadDirection(W / 2, 120)).toBe(0);
    expect(resolveDpadDirection(W - 40, H - 50)).toBe(0);

    for (const btn of Object.values(ACTION_BUTTONS)) {
      expect(btn.x).toBeGreaterThanOrEqual(24);
      expect(btn.x + btn.w).toBeLessThanOrEqual(W - 24);
      expect(btn.y + btn.h).toBeLessThanOrEqual(H - 24);
    }
    expect(DPAD_LEFT.x).toBeGreaterThanOrEqual(24);
    expect(DPAD_LEFT.y + DPAD_LEFT.h).toBeLessThanOrEqual(H - 24);
  });
});
