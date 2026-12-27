import { describe, it, expect } from 'vitest';
import {
  ACTION_BUTTONS,
  DPAD_LEFT,
  DPAD_MID_X,
  DPAD_RIGHT,
  resolveActionButton,
  resolveDpadDirection,
} from '../src/controls';
import { H, W } from '../src/logic';

describe('controls — touch layout & slide/drag', () => {
  it('D-pad hỗ trợ chạm & trượt trái/phải liên tục khớp chính xác vị trí hình ảnh', () => {
    const leftCx = DPAD_LEFT.x + DPAD_LEFT.w / 2;
    const leftCy = DPAD_LEFT.y + DPAD_LEFT.h / 2;
    const rightCx = DPAD_RIGHT.x + DPAD_RIGHT.w / 2;
    const rightCy = DPAD_RIGHT.y + DPAD_RIGHT.h / 2;

    expect(resolveDpadDirection(leftCx, leftCy)).toBe(-1);
    expect(resolveDpadDirection(rightCx, rightCy)).toBe(1);
    expect(resolveDpadDirection(DPAD_MID_X - 2, leftCy)).toBe(-1);
    expect(resolveDpadDirection(DPAD_MID_X + 2, rightCy)).toBe(1);
  });

  it('trượt ngón tay giữa các nút hành động vòng cung góc phải (CHẶN -> CHÉM / LƯỚT / NHẢY)', () => {
    expect(resolveActionButton(ACTION_BUTTONS.block.cx, ACTION_BUTTONS.block.cy)).toBe('block');
    expect(resolveActionButton(ACTION_BUTTONS.slash.cx, ACTION_BUTTONS.slash.cy)).toBe('slash');
    expect(resolveActionButton(ACTION_BUTTONS.dash.cx, ACTION_BUTTONS.dash.cy)).toBe('dash');
    expect(resolveActionButton(ACTION_BUTTONS.jump.cx, ACTION_BUTTONS.jump.cy)).toBe('jump');
    expect(resolveActionButton(W / 2, H / 2)).toBeNull();
  });

  it('viền nút hành động vẫn nhận đúng thao tác khi có vùng chạm mở rộng', () => {
    for (const button of Object.values(ACTION_BUTTONS)) {
      for (const neighbor of Object.values(ACTION_BUTTONS)) {
        if (neighbor === button) continue;
        const dx = neighbor.cx - button.cx;
        const dy = neighbor.cy - button.cy;
        const rim = (button.r - 1) / Math.hypot(dx, dy);
        expect(resolveActionButton(button.cx + dx * rim, button.cy + dy * rim, 10)).toBe(button.id);
      }
    }
  });

  it('mọi nút nằm trong vùng an toàn safe-area màn hình ngang', () => {
    for (const btn of Object.values(ACTION_BUTTONS)) {
      expect(btn.x).toBeGreaterThanOrEqual(24);
      expect(btn.x + btn.w).toBeLessThanOrEqual(W - 24);
      expect(btn.y + btn.h).toBeLessThanOrEqual(H - 24);
    }
    expect(DPAD_LEFT.x).toBeGreaterThanOrEqual(24);
    expect(DPAD_LEFT.y + DPAD_LEFT.h).toBeLessThanOrEqual(H - 24);
  });
});
