import type Phaser from 'phaser';
import type { PixelBuf } from './pixel-buf';

export interface SpriteFrame {
  key: string;
  buf: PixelBuf;
}

export function createSpriteAtlas(scene: Phaser.Scene, key: string, frames: SpriteFrame[]) {
  const atlasWidth = 2048;
  const padding = 2;
  let x = padding;
  let y = padding;
  let rowHeight = 0;
  // Pack only visible pixels and keep the original sprite origin in frame metadata.
  const trimmed = frames.map(({ key, buf }) => ({ key, buf, crop: buf.opaqueBounds() }));
  trimmed.sort((a, b) => b.crop.height - a.crop.height);
  const placed = trimmed.map(({ key, buf, crop }) => {
    if (x + crop.width + padding > atlasWidth) {
      x = padding;
      y += rowHeight + padding;
      rowHeight = 0;
    }
    const frame = { key, buf, crop, x, y };
    x += crop.width + padding;
    rowHeight = Math.max(rowHeight, crop.height);
    return frame;
  });
  const height = y + rowHeight + padding;
  const texture = scene.textures.createCanvas(key, atlasWidth, height);
  if (!texture) throw new Error(`Không thể tạo atlas ${key} (${atlasWidth}×${height})`);
  const ctx = texture.getContext();
  ctx.imageSmoothingEnabled = false;
  const image = ctx.createImageData(atlasWidth, height);
  for (const frame of placed) {
    const { buf, crop, key, x, y } = frame;
    buf.blitToImageData(image.data, atlasWidth, x, y, crop);
    texture.add(key, 0, x, y, crop.width, crop.height)
      ?.setTrim(buf.w, buf.h, crop.left, crop.top, crop.width, crop.height);
  }
  ctx.putImageData(image, 0, 0);
  texture.refresh();
}
