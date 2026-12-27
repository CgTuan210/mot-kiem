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
  const placed = frames.map(({ key, buf }) => {
    if (x + buf.w + padding > atlasWidth) {
      x = padding;
      y += rowHeight + padding;
      rowHeight = 0;
    }
    const frame = { key, buf, x, y };
    x += buf.w + padding;
    rowHeight = Math.max(rowHeight, buf.h);
    return frame;
  });
  const height = y + rowHeight + padding;
  const texture = scene.textures.createCanvas(key, atlasWidth, height);
  if (!texture) throw new Error(`Không thể tạo atlas ${key} (${atlasWidth}×${height})`);
  const ctx = texture.getContext();
  ctx.imageSmoothingEnabled = false;
  const image = ctx.createImageData(atlasWidth, height);
  for (const frame of placed) {
    frame.buf.blitToImageData(image.data, atlasWidth, frame.x, frame.y);
    texture.add(frame.key, 0, frame.x, frame.y, frame.buf.w, frame.buf.h);
  }
  ctx.putImageData(image, 0, 0);
  texture.refresh();
}
