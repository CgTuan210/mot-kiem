import { describe, it, expect } from 'vitest';
import {
  ACTION_BUTTONS,
  DPAD_LEFT,
  DPAD_MID_X,
  DPAD_RIGHT,
  resolveActionButton,
  resolveDpadDirection,
  tonicHudState,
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

  it('trượt ngón tay giữa tất cả 8 nút hành động vòng cung góc phải', () => {
    expect(resolveActionButton(ACTION_BUTTONS.block.cx, ACTION_BUTTONS.block.cy)).toBe('block');
    expect(resolveActionButton(ACTION_BUTTONS.slash.cx, ACTION_BUTTONS.slash.cy)).toBe('slash');
    expect(resolveActionButton(ACTION_BUTTONS.dash.cx, ACTION_BUTTONS.dash.cy)).toBe('dash');
    expect(resolveActionButton(ACTION_BUTTONS.jump.cx, ACTION_BUTTONS.jump.cy)).toBe('jump');
    expect(resolveActionButton(ACTION_BUTTONS.skill1.cx, ACTION_BUTTONS.skill1.cy)).toBe('skill1');
    expect(resolveActionButton(ACTION_BUTTONS.skill2.cx, ACTION_BUTTONS.skill2.cy)).toBe('skill2');
    expect(resolveActionButton(ACTION_BUTTONS.ulti.cx, ACTION_BUTTONS.ulti.cy)).toBe('ulti');
    expect(resolveActionButton(ACTION_BUTTONS.tonic.cx, ACTION_BUTTONS.tonic.cy)).toBe('tonic');
    expect(resolveActionButton(W / 2, H / 2)).toBeNull();
  });

  it('8 nút hành động không chồng lấn và viền nút vẫn nhận đúng thao tác khi có padding', () => {
    const all = Object.values(ACTION_BUTTONS);
    expect(all.length).toBe(8);
    for (const button of all) {
      for (const neighbor of all) {
        if (neighbor === button) continue;
        const dx = neighbor.cx - button.cx;
        const dy = neighbor.cy - button.cy;
        const dist = Math.hypot(dx, dy);
        expect(dist).toBeGreaterThanOrEqual(button.r + neighbor.r);
        const rim = (button.r - 1) / dist;
        expect(resolveActionButton(button.cx + dx * rim, button.cy + dy * rim, 10)).toBe(button.id);
      }
    }
  });

  it('ô thuốc cùng cỡ Kỹ 1, ở phía trái và không chồng nút khác ở scale 120%', () => {
    const { tonic, skill1, block } = ACTION_BUTTONS;
    expect(tonic.r).toBe(skill1.r);
    expect(tonic.cx).toBeLessThan(skill1.cx);
    expect(skill1.cx).toBeLessThan(block.cx);
    for (const other of Object.values(ACTION_BUTTONS)) {
      if (other === tonic) continue;
      expect(Math.hypot(tonic.cx - other.cx, tonic.cy - other.cy)).toBeGreaterThanOrEqual((tonic.r + other.r) * 1.2);
    }
    expect(tonic.cy + tonic.r * 1.2).toBeLessThanOrEqual(H - 24);
  });

  it('HUD hiển thị x3, x0 mờ và tiến trình hồi chiêu thuốc', () => {
    expect(tonicHudState(3, 0, false)).toEqual({ label: 'THUỐC\nx3', dimmed: false, cooldownFraction: 0 });
    expect(tonicHudState(0, 0, false)).toEqual({ label: 'THUỐC\nx0', dimmed: true, cooldownFraction: 0 });
    expect(tonicHudState(2, 0.75, false).cooldownFraction).toBe(0.5);
    expect(tonicHudState(3, 0, true).dimmed).toBe(true);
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
