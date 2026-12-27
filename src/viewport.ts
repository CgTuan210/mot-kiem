import { H, W } from './logic';

export function gameViewport(screenWidth: number, screenHeight: number) {
  // Bound the backing canvas on very wide desktops and while a phone rotates.
  const ratio = Math.max(4 / 3, Math.min(2.4, screenWidth / screenHeight));
  const x = Math.max(0, Math.round((H * ratio - W) / 2));
  const y = Math.max(0, Math.round((W / ratio - H) / 2));
  return { width: W + 2 * x, height: H + 2 * y, x, y };
}
