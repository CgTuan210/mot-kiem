import { H, TONIC_CD, W } from './logic';
import type { HudSettings } from './types';

export type ActionBtnId = 'slash' | 'block' | 'dash' | 'jump' | 'skill1' | 'skill2' | 'ulti' | 'tonic';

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

export const DEFAULT_HUD_SETTINGS: HudSettings = {
  btnScale: 1.0,
  btnAlpha: 0.72,
  lowFx: false,
  noShake: false,
  noHitstop: false,
  noFlash: false,
};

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
// Every control sits strictly below FLOOR + shake*zoom (y >= 280) and inside 24px safe-area.
export const DPAD_LEFT: TouchRect = { x: 30, y: H - 110, w: 92, h: 66 };
export const DPAD_RIGHT: TouchRect = { x: 132, y: H - 110, w: 92, h: 66 };
export const DPAD_MID_X = (DPAD_LEFT.x + DPAD_LEFT.w + DPAD_RIGHT.x) / 2;
export const DPAD_ZONE: TouchRect = {
  x: 0,
  y: H - 148,
  w: 244,
  h: 148,
};

// Non-overlapping ergonomic right-hand cluster: core 4 + Skill 1 / Skill 2 / Ulti / Tonic.
export const ACTION_BUTTONS: Record<ActionBtnId, TouchButtonDef> = {
  slash: makeCircleBtn('slash', 'CHÉM', 0x6e2436, 0xff8c79, W - 76, H - 64, 36),
  block: makeCircleBtn('block', 'CHẶN', 0x184b4d, 0x7ef2db, W - 166, H - 58, 30),
  jump: makeCircleBtn('jump', 'NHẢY', 0x203b61, 0x9edaff, W - 64, H - 144, 24),
  dash: makeCircleBtn('dash', 'LƯỚT', 0x403065, 0xd0bfff, W - 144, H - 138, 24),
  skill1: makeCircleBtn('skill1', 'KỸ 1', 0x1b3a4b, 0x66d9e8, W - 234, H - 62, 22),
  skill2: makeCircleBtn('skill2', 'KỸ 2', 0x3b2c4a, 0xe599f7, W - 216, H - 126, 22),
  ulti: makeCircleBtn('ulti', 'TUYỆT', 0x5c3b16, 0xffd43b, W - 288, H - 94, 23),
  tonic: makeCircleBtn('tonic', 'THUỐC', 0x1d4a35, 0x69db7c, W - 288, H - 146, 21),
};

export const ACTION_BUTTON_LIST: TouchButtonDef[] = [
  ACTION_BUTTONS.slash,
  ACTION_BUTTONS.block,
  ACTION_BUTTONS.dash,
  ACTION_BUTTONS.jump,
  ACTION_BUTTONS.skill1,
  ACTION_BUTTONS.skill2,
  ACTION_BUTTONS.ulti,
  ACTION_BUTTONS.tonic,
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
export function resolveActionButton(x: number, y: number, pad = 8, scale = 1): ActionBtnId | null {
  let best: ActionBtnId | null = null;
  let bestDist = Infinity;
  for (const btn of ACTION_BUTTON_LIST) {
    const d = Math.hypot(x - btn.cx, y - btn.cy);
    if (d <= btn.r * scale + pad && d < bestDist) {
      bestDist = d;
      best = btn.id;
    }
  }
  return best;
}

export function tonicHudState(count: number, cooldown: number, training: boolean) {
  const cooldownFraction = cooldown > 0 ? Math.min(1, cooldown / TONIC_CD) : 0;
  const dimmed = cooldown > 0 || (!training && count <= 0);
  const label = training ? '∞' : `x${count}`;
  return { label, dimmed, cooldownFraction };
}

const KEY_ACTIONS: Readonly<Partial<Record<string, ActionBtnId>>> = {
  Space: 'jump', KeyW: 'jump', ArrowUp: 'jump',
  KeyJ: 'slash', KeyZ: 'slash',
  KeyK: 'dash', KeyX: 'dash',
  KeyL: 'block', KeyS: 'block', ArrowDown: 'block',
  KeyU: 'skill1', KeyQ: 'skill1',
  KeyI: 'skill2', KeyE: 'skill2',
  KeyO: 'ulti', KeyF: 'ulti',
  KeyC: 'tonic',
};

export function keyboardCombatAction(code: string, lobby: boolean): ActionBtnId | undefined {
  if (code === 'ShiftLeft' || code === 'ShiftRight') return lobby ? undefined : 'block';
  return KEY_ACTIONS[code];
}
