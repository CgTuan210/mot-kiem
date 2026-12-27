import { H, W } from './logic';

export interface SafeInsets {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

const ZERO_INSETS: SafeInsets = { top: 0, right: 0, bottom: 0, left: 0 };
const FULL_HD_PIXELS = 1920 * 1080;
const LOW_FX_PIXELS = 1280 * 720;

export function gameViewport(screenWidth: number, screenHeight: number, insets = ZERO_INSETS) {
  const safeWidth = Math.max(1, screenWidth - insets.left - insets.right);
  const safeHeight = Math.max(1, screenHeight - insets.top - insets.bottom);
  const cssScale = Math.min(safeWidth / W, safeHeight / H);
  const width = screenWidth / cssScale;
  const height = screenHeight / cssScale;
  const x = (width - W + (insets.left - insets.right) / cssScale) / 2;
  const y = (height - H + (insets.top - insets.bottom) / cssScale) / 2;
  return { width, height, x, y, cssScale, portrait: safeWidth < safeHeight };
}

export type GameViewport = ReturnType<typeof gameViewport>;

export function renderViewport(view: GameViewport, devicePixelRatio: number, lowFx = false) {
  const cssPixels = view.width * view.height * view.cssScale ** 2;
  const dpr = Number.isFinite(devicePixelRatio) ? Math.max(1, devicePixelRatio) : 1;
  const limit = lowFx ? LOW_FX_PIXELS : FULL_HD_PIXELS;
  const resolution = Math.min(dpr, Math.sqrt(limit / cssPixels)) * view.cssScale;
  return {
    resolution,
    width: Math.max(1, Math.round(view.width * resolution)),
    height: Math.max(1, Math.round(view.height * resolution)),
  };
}
