import { H, W } from './logic';

export type ActionBtnId = 'slash' | 'block' | 'dash' | 'jump';

export interface TouchRect {
  x: number; // left edge
  y: number; // top edge
  w: number;
  h: number;
}

export interface TouchButtonDef extends TouchRect {
  id: ActionBtnId;
  label: string;
  fill: number;
  rim: number;
  cx: number;
  cy: number;
  r: number;
}

const makeCircleBtn = (
  id: ActionBtnId,
  label: string,
  fill: number,
  rim: number,
  cx: number,
  cy: number,
  r: number
): TouchButtonDef => ({
  id,
  label,
  fill,
  rim,
  cx,
  cy,
  r,
  x: cx - r,
  y: cy - r,
  w: r * 2,
  h: r * 2,
});

// Single source of truth for iOS/Android landscape touch layout.
// Comfortably inset from Dynamic Island/notch sides (32px+) and Home Indicator bottom (28px+).
export const DPAD_LEFT: TouchRect = { x: 34, y: H - 96, w: 74, h: 64 };
export const DPAD_RIGHT: TouchRect = { x: 118, y: H - 96, w: 74, h: 64 };
export const DPAD_MID_X = (DPAD_LEFT.x + DPAD_LEFT.w + DPAD_RIGHT.x) / 2;
export const DPAD_ZONE: TouchRect = {
  x: 0,
  y: H - 180,
  w: 256,
  h: 180,
};

// Ergonomic thumb-arc layout (bottom-right primary cluster):
// Supports both direct tap AND sliding/dragging finger across buttons.
export const ACTION_BUTTONS: Record<ActionBtnId, TouchButtonDef> = {
  slash: makeCircleBtn('slash', 'CHÉM', 0x6e1a24, 0xff5e57, W - 76, H - 72, 36),
  block: makeCircleBtn('block', 'CHẶN', 0x0f3b42, 0x5ef2ff, W - 162, H - 64, 30),
  jump: makeCircleBtn('jump', 'NHẢY', 0x162f52, 0x74c0fc, W - 64, H - 146, 24),
  dash: makeCircleBtn('dash', 'LƯỚT', 0x311952, 0xd0bfff, W - 134, H - 134, 24),
};

export const ACTION_BUTTON_LIST: TouchButtonDef[] = [
  ACTION_BUTTONS.slash,
  ACTION_BUTTONS.block,
  ACTION_BUTTONS.dash,
  ACTION_BUTTONS.jump,
];

export function pointInRect(x: number, y: number, r: TouchRect): boolean {
  return x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
}

/**
 * Resolves touch D-pad movement using the exact visual midpoint between
 * DPAD_LEFT and DPAD_RIGHT so sliding or tapping either side always matches the UI.
 */
export function resolveDpadDirection(x: number, y: number, allowZone = true): -1 | 0 | 1 {
  if (pointInRect(x, y, DPAD_LEFT)) return -1;
  if (pointInRect(x, y, DPAD_RIGHT)) return 1;
  if (allowZone && pointInRect(x, y, DPAD_ZONE)) {
    return x < DPAD_MID_X ? -1 : 1;
  }
  return 0;
}

/**
 * Resolves which right-arc action button a touch point sits over (with +8px forgiveness),
 * enabling smooth continuous finger slide/drag across CHÉM / CHẶN / LƯỚT / NHẢY.
 */
export function resolveActionButton(x: number, y: number, pad = 8): ActionBtnId | null {
  let best: ActionBtnId | null = null;
  let bestDist = Infinity;
  for (const btn of ACTION_BUTTON_LIST) {
    const d = Math.hypot(x - btn.cx, y - btn.cy);
    if (d <= btn.r + pad && d < bestDist) {
      bestDist = d;
      best = btn.id;
    }
  }
  return best;
}
