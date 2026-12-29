import type Phaser from 'phaser';
import { DPAD_LEFT, DPAD_RIGHT } from '../controls';

export function drawRoundButton(
  gfx: Phaser.GameObjects.Graphics, cx: number, cy: number, r: number,
  fill: number, rim: number, alpha: number,
  pressed = false, dimmed = false, glow = 0, rimWidth = 2,
) {
  if (glow > 0 || pressed) {
    gfx.fillStyle(rim, pressed ? 0.34 : glow * 0.48).fillCircle(cx, cy, r + 6);
  }
  gfx.fillStyle(0x080b16, 0.72 * alpha).fillCircle(cx, cy + 3, r + 2);
  gfx.fillStyle(fill, (pressed ? 0.92 : dimmed ? 0.38 : 0.84) * alpha).fillCircle(cx, cy, r - 1);
  gfx.lineStyle(2, 0x070912, 0.9 * alpha).strokeCircle(cx, cy, r + 1);
  gfx.lineStyle(rimWidth, rim, dimmed ? 0.35 : pressed ? 1 : 0.85).strokeCircle(cx, cy, r - 1);
}

export function drawTouchDirections(gfx: Phaser.GameObjects.Graphics, direction: -1 | 0 | 1, alpha: number) {
  for (const dir of [-1, 1] as const) {
    const { x, y, w, h } = dir === -1 ? DPAD_LEFT : DPAD_RIGHT;
    const cx = x + w / 2;
    const cy = y + h / 2;
    const pressed = direction === dir;
    drawRoundButton(gfx, cx, cy, h / 2, pressed ? 0x28514d : 0x202d37, pressed ? 0x9ce0cc : 0xb89a70, alpha, pressed);
    gfx.lineStyle(4, pressed ? 0xffffff : 0xfff3df, 0.95).beginPath();
    gfx.moveTo(cx - dir * 5, cy - 10).lineTo(cx + dir * 6, cy).lineTo(cx - dir * 5, cy + 10);
    gfx.strokePath();
  }
}
