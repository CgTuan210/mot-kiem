const COLOR_CACHE = new Map<string, [number, number, number, number]>();

export function parseHex(hex: string): [number, number, number, number] {
  const cached = COLOR_CACHE.get(hex);
  if (cached) return cached;
  const clean = hex.replace('#', '');
  const r = parseInt(clean.slice(0, 2), 16) || 0;
  const g = parseInt(clean.slice(2, 4), 16) || 0;
  const b = parseInt(clean.slice(4, 6), 16) || 0;
  const a = clean.length >= 8 ? parseInt(clean.slice(6, 8), 16) : 255;
  const res: [number, number, number, number] = [r, g, b, a];
  COLOR_CACHE.set(hex, res);
  return res;
}

export function shade(hex: string, factor: number): string {
  const [r, g, b] = parseHex(hex);
  const cl = (v: number) => Math.max(0, Math.min(255, Math.round(v * factor)));
  const h = (v: number) => v.toString(16).padStart(2, '0');
  return `#${h(cl(r))}${h(cl(g))}${h(cl(b))}`;
}

export function mix(a: string, b: string, t: number): string {
  const [r1, g1, b1] = parseHex(a);
  const [r2, g2, b2] = parseHex(b);
  const cl = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
  const h = (v: number) => v.toString(16).padStart(2, '0');
  return `#${h(cl(r1 + (r2 - r1) * t))}${h(cl(g1 + (g2 - g1) * t))}${h(cl(b1 + (b2 - b1) * t))}`;
}

/** High-density integer pixel buffer with ImageData blitting for crisp HD-2D sprites. */
export const SPRITE_DENSITY = 2;

export class PixelBuf {
  readonly w: number;
  readonly h: number;
  readonly data: (string | null)[];

  constructor(w: number, h: number, private density = SPRITE_DENSITY) {
    this.w = w * density;
    this.h = h * density;
    this.data = new Array(this.w * this.h).fill(null);
  }

  px(x: number, y: number, color: string) {
    this.rect(x, y, 1, 1, color);
  }

  private setPixel(x: number, y: number, color: string) {
    const xi = Math.round(x);
    const yi = Math.round(y);
    if (xi < 0 || yi < 0 || xi >= this.w || yi >= this.h) return;
    this.data[yi * this.w + xi] = color;
  }

  rect(x: number, y: number, w: number, h: number, color: string) {
    const x0 = Math.round(x * this.density);
    const y0 = Math.round(y * this.density);
    const x1 = x0 + Math.max(1, Math.round(w * this.density));
    const y1 = y0 + Math.max(1, Math.round(h * this.density));
    for (let py = y0; py < y1; py++) {
      for (let px = x0; px < x1; px++) this.setPixel(px, py, color);
    }
  }

  gradRect(x: number, y: number, w: number, h: number, cLeft: string, cMid: string, cRight: string) {
    const x0 = Math.round(x * this.density);
    const y0 = Math.round(y * this.density);
    const iw = Math.max(1, Math.round(w * this.density));
    const ih = Math.max(1, Math.round(h * this.density));
    for (let px = 0; px < iw; px++) {
      const u = iw === 1 ? 0.5 : px / (iw - 1);
      const color = u < 0.45 ? mix(cLeft, cMid, u / 0.45) : mix(cMid, cRight, (u - 0.45) / 0.55);
      for (let py = 0; py < ih; py++) this.setPixel(x0 + px, y0 + py, color);
    }
  }

  ellipse(cx: number, cy: number, rx: number, ry: number, color: string) {
    cx *= this.density;
    cy *= this.density;
    rx *= this.density;
    ry *= this.density;
    for (let py = Math.floor(cy - ry); py <= Math.ceil(cy + ry); py++) {
      for (let px = Math.floor(cx - rx); px <= Math.ceil(cx + rx); px++) {
        const dx = (px - cx) / Math.max(0.5, rx);
        const dy = (py - cy) / Math.max(0.5, ry);
        if (dx * dx + dy * dy <= 1) this.setPixel(px, py, color);
      }
    }
  }

  tri(x0: number, y0: number, x1: number, y1: number, x2: number, y2: number, color: string) {
    x0 *= this.density;
    x1 *= this.density;
    x2 *= this.density;
    y0 *= this.density;
    y1 *= this.density;
    y2 *= this.density;
    const minX = Math.floor(Math.min(x0, x1, x2));
    const maxX = Math.ceil(Math.max(x0, x1, x2));
    const minY = Math.floor(Math.min(y0, y1, y2));
    const maxY = Math.ceil(Math.max(y0, y1, y2));
    const area = (x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0);
    if (Math.abs(area) < 0.001) return;
    const s = area > 0 ? 1 : -1;
    for (let y = minY; y <= maxY; y++) {
      for (let x = minX; x <= maxX; x++) {
        const w0 = ((x1 - x0) * (y - y0) - (x - x0) * (y1 - y0)) * s;
        const w1 = ((x2 - x1) * (y - y1) - (x - x1) * (y2 - y1)) * s;
        const w2 = ((x0 - x2) * (y - y2) - (x - x2) * (y0 - y2)) * s;
        if (w0 >= 0 && w1 >= 0 && w2 >= 0) this.setPixel(x, y, color);
      }
    }
  }

  line(x0: number, y0: number, x1: number, y1: number, color: string, thickness = 1) {
    x0 *= this.density;
    x1 *= this.density;
    y0 *= this.density;
    y1 *= this.density;
    thickness *= this.density;
    const steps = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0)));
    const r = Math.floor((thickness - 1) / 2);
    for (let s = 0; s <= steps; s++) {
      const t = s / steps;
      const x = Math.round(x0 + (x1 - x0) * t);
      const y = Math.round(y0 + (y1 - y0) * t);
      for (let oy = -r; oy <= r; oy++) {
        for (let ox = -r; ox <= r; ox++) {
          if (ox * ox + oy * oy <= r * r + 1) this.setPixel(x + ox, y + oy, color);
        }
      }
    }
  }

  rimLight(rimHex: string, strength = 0.36) {
    const copy = this.data.slice();
    for (let y = 1; y < this.h - 1; y++) {
      for (let x = 1; x < this.w - 1; x++) {
        const c = copy[y * this.w + x];
        if (!c) continue;
        const emptyTop = copy[(y - 1) * this.w + x] === null;
        const emptyLeft = copy[y * this.w + (x - 1)] === null;
        if (emptyTop || (emptyLeft && y < this.h * 0.6)) {
          this.data[y * this.w + x] = mix(c, rimHex, strength);
        }
      }
    }
  }

  outline(color = '#090912') {
    const copy = this.data.slice();
    for (let y = 0; y < this.h; y++) {
      for (let x = 0; x < this.w; x++) {
        if (copy[y * this.w + x] !== null) continue;
        const hasN =
          (x > 0 && copy[y * this.w + (x - 1)] !== null) ||
          (x < this.w - 1 && copy[y * this.w + (x + 1)] !== null) ||
          (y > 0 && copy[(y - 1) * this.w + x] !== null) ||
          (y < this.h - 1 && copy[(y + 1) * this.w + x] !== null);
        if (hasN) this.data[y * this.w + x] = color;
      }
    }
  }

  opaqueBounds() {
    let left = this.w, top = this.h, right = -1, bottom = -1;
    for (let y = 0; y < this.h; y++) {
      const row = y * this.w;
      for (let x = 0; x < this.w; x++) {
        if (!this.data[row + x]) continue;
        left = Math.min(left, x);
        top = Math.min(top, y);
        right = Math.max(right, x);
        bottom = Math.max(bottom, y);
      }
    }
    return right < 0
      ? { left: 0, top: 0, width: 1, height: 1 }
      : { left, top, width: right - left + 1, height: bottom - top + 1 };
  }

  blitToImageData(
    imgData: Uint8ClampedArray, atlasW: number, ox: number, oy: number,
    crop: ReturnType<PixelBuf['opaqueBounds']>,
  ) {
    for (let y = 0; y < crop.height; y++) {
      const rowOffset = ((oy + y) * atlasW + ox) * 4;
      const sourceOffset = (crop.top + y) * this.w + crop.left;
      for (let x = 0; x < crop.width; x++) {
        const c = this.data[sourceOffset + x];
        if (!c) continue;
        const idx = rowOffset + x * 4;
        const [r, g, b, a] = parseHex(c);
        imgData[idx] = r;
        imgData[idx + 1] = g;
        imgData[idx + 2] = b;
        imgData[idx + 3] = a;
      }
    }
  }
}
