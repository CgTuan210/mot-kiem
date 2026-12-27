import { FLOOR } from './logic';

export const MAX_COMBAT_ZOOM = 1.27;
export const MAX_VERTICAL_SHAKE = 3;

export function frameCombat(left: number, right: number, top: number) {
  const spread = Math.min(1, Math.max(0, (right - left - 150) / 490));
  const horizontalZoom = 1.24 - 0.24 * spread;
  // Leave room above a leaping boss while keeping the floor anchored.
  const verticalZoom = (FLOOR - 32) / Math.max(1, FLOOR - top);
  return { x: (left + right) / 2, zoom: Math.min(horizontalZoom, verticalZoom) };
}
