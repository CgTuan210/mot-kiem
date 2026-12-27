import Phaser from 'phaser';
import { ENEMY_KINDS, type EnemyKind } from './enemies';
import { SKIN_LIST, type SkinConfig } from './skins';
import type { BiomeId } from './stages';
import { WEAPON_LIST, type WeaponId } from './weapons';

export type PlayerPose =
  | 'idle0'
  | 'idle1'
  | 'run0'
  | 'run1'
  | 'run2'
  | 'run3'
  | 'jump'
  | 'fall'
  | 'dash'
  | 'slash0'
  | 'slash1'
  | 'slash2'
  | 'air'
  | 'dashThrust'
  | 'block'
  | 'parry'
  | 'hurt';

export type BossPose = 'idle0' | 'idle1' | 'windup' | 'attack' | 'stagger';
export type EnemyPose = 'idle0' | 'idle1' | 'windup' | 'attack' | 'stagger';

export const PLAYER_POSES: PlayerPose[] = [
  'idle0',
  'idle1',
  'run0',
  'run1',
  'run2',
  'run3',
  'jump',
  'fall',
  'dash',
  'slash0',
  'slash1',
  'slash2',
  'air',
  'dashThrust',
  'block',
  'parry',
  'hurt',
];

export const BOSS_POSES: BossPose[] = ['idle0', 'idle1', 'windup', 'attack', 'stagger'];
export const ENEMY_POSES: EnemyPose[] = ['idle0', 'idle1', 'windup', 'attack', 'stagger'];

export const ATLAS_KEY = 'sprites';
export const PLAYER_SCALE = 1.52;

const COLOR_CACHE = new Map<string, [number, number, number, number]>();
function parseHex(hex: string): [number, number, number, number] {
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

function shade(hex: string, factor: number): string {
  const [r, g, b] = parseHex(hex);
  const cl = (v: number) => Math.max(0, Math.min(255, Math.round(v * factor)));
  const h = (v: number) => v.toString(16).padStart(2, '0');
  return `#${h(cl(r))}${h(cl(g))}${h(cl(b))}`;
}

function mix(a: string, b: string, t: number): string {
  const [r1, g1, b1] = parseHex(a);
  const [r2, g2, b2] = parseHex(b);
  const cl = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
  const h = (v: number) => v.toString(16).padStart(2, '0');
  return `#${h(cl(r1 + (r2 - r1) * t))}${h(cl(g1 + (g2 - g1) * t))}${h(cl(b1 + (b2 - b1) * t))}`;
}

/** High-density integer pixel buffer with ImageData blitting for crisp HD-2D sprites. */
class PixelBuf {
  readonly w: number;
  readonly h: number;
  readonly data: (string | null)[];

  constructor(w: number, h: number) {
    this.w = w;
    this.h = h;
    this.data = new Array(w * h).fill(null);
  }

  px(x: number, y: number, color: string) {
    const xi = Math.round(x);
    const yi = Math.round(y);
    if (xi < 0 || yi < 0 || xi >= this.w || yi >= this.h) return;
    this.data[yi * this.w + xi] = color;
  }

  get(x: number, y: number): string | null {
    const xi = Math.round(x);
    const yi = Math.round(y);
    if (xi < 0 || yi < 0 || xi >= this.w || yi >= this.h) return null;
    return this.data[yi * this.w + xi];
  }

  rect(x: number, y: number, w: number, h: number, color: string) {
    const x0 = Math.round(x);
    const y0 = Math.round(y);
    const x1 = x0 + Math.round(w);
    const y1 = y0 + Math.round(h);
    for (let py = y0; py < y1; py++) {
      for (let px = x0; px < x1; px++) this.px(px, py, color);
    }
  }

  gradRect(x: number, y: number, w: number, h: number, cLeft: string, cMid: string, cRight: string) {
    const x0 = Math.round(x);
    const y0 = Math.round(y);
    const iw = Math.max(1, Math.round(w));
    const ih = Math.max(1, Math.round(h));
    for (let py = 0; py < ih; py++) {
      for (let px = 0; px < iw; px++) {
        const u = iw === 1 ? 0.5 : px / (iw - 1);
        const c = u < 0.45 ? mix(cLeft, cMid, u / 0.45) : mix(cMid, cRight, (u - 0.45) / 0.55);
        this.px(x0 + px, y0 + py, c);
      }
    }
  }

  ellipse(cx: number, cy: number, rx: number, ry: number, color: string) {
    for (let py = Math.floor(cy - ry); py <= Math.ceil(cy + ry); py++) {
      for (let px = Math.floor(cx - rx); px <= Math.ceil(cx + rx); px++) {
        const dx = (px - cx) / Math.max(0.5, rx);
        const dy = (py - cy) / Math.max(0.5, ry);
        if (dx * dx + dy * dy <= 1) this.px(px, py, color);
      }
    }
  }

  tri(x0: number, y0: number, x1: number, y1: number, x2: number, y2: number, color: string) {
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
        if (w0 >= 0 && w1 >= 0 && w2 >= 0) this.px(x, y, color);
      }
    }
  }

  line(x0: number, y0: number, x1: number, y1: number, color: string, thickness = 1) {
    const steps = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0)));
    const r = Math.floor(thickness / 2);
    for (let s = 0; s <= steps; s++) {
      const t = s / steps;
      const x = Math.round(x0 + (x1 - x0) * t);
      const y = Math.round(y0 + (y1 - y0) * t);
      if (thickness <= 1) this.px(x, y, color);
      else {
        for (let oy = -r; oy <= r; oy++) {
          for (let ox = -r; ox <= r; ox++) {
            if (ox * ox + oy * oy <= r * r + 1) this.px(x + ox, y + oy, color);
          }
        }
      }
    }
  }

  /** Subtle top/right rim-light on pixels adjacent to empty space (HD-2D backlight). */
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

  blitToImageData(imgData: Uint8ClampedArray, atlasW: number, ox: number, oy: number, whiteMask = false) {
    for (let y = 0; y < this.h; y++) {
      const rowOffset = ((oy + y) * atlasW + ox) * 4;
      for (let x = 0; x < this.w; x++) {
        const c = this.data[y * this.w + x];
        if (!c) continue;
        const idx = rowOffset + x * 4;
        if (whiteMask) {
          imgData[idx] = 255;
          imgData[idx + 1] = 249;
          imgData[idx + 2] = 236;
          imgData[idx + 3] = 255;
        } else {
          const [r, g, b, a] = parseHex(c);
          imgData[idx] = r;
          imgData[idx + 1] = g;
          imgData[idx + 2] = b;
          imgData[idx + 3] = a;
        }
      }
    }
  }
}

function drawWeapon(
  b: PixelBuf,
  weapon: WeaponId,
  x0: number,
  y0: number,
  angleRad: number,
  skin: SkinConfig,
  dualOffset = false
) {
  const dx = Math.cos(angleRad);
  const dy = Math.sin(angleRad);
  const nx = -dy;
  const ny = dx;

  if (weapon === 'sword') {
    const len = 18;
    const x1 = x0 + dx * len;
    const y1 = y0 + dy * len;
    // Steel blade body with fuller & glowing edge
    b.line(x0 + dx * 2.5, y0 + dy * 2.5, x1 - dx, y1 - dy, '#7f93ad', 3);
    b.line(x0 + dx * 3 + nx * 0.6, y0 + dy * 3 + ny * 0.6, x1, y1, '#f4f9ff', 1);
    b.line(x0 + dx * 3 - nx * 0.6, y0 + dy * 3 - ny * 0.6, x1 - dx * 2, y1 - dy * 2, '#99e9f2', 1);
    // Pointed tip
    b.px(x1 + dx * 1.2, y1 + dy * 1.2, '#ffffff');
    // Ornate golden crossguard
    b.line(x0 + dx * 2.5 - nx * 3.8, y0 + dy * 2.5 - ny * 3.8, x0 + dx * 2.5 + nx * 3.8, y0 + dy * 2.5 + ny * 3.8, '#e6c87a', 2);
    b.px(x0 + dx * 2.5 - nx * 4, y0 + dy * 2.5 - ny * 4, '#fff3bf');
    b.px(x0 + dx * 2.5 + nx * 4, y0 + dy * 2.5 + ny * 4, '#fff3bf');
    // Leather grip & pommel
    b.line(x0 - dx * 3, y0 - dy * 3, x0 + dx * 2, y0 + dy * 2, '#5c3c28', 2);
    b.px(x0 - dx * 3.5, y0 - dy * 3.5, '#ffd43b');
  } else if (weapon === 'greatsword') {
    const len = 23;
    const x1 = x0 + dx * len;
    const y1 = y0 + dy * len;
    // Heavy runic broad-cleaver blade
    b.line(x0 + dx * 3.5, y0 + dy * 3.5, x1 - dx * 1.5, y1 - dy * 1.5, '#41495c', 6);
    b.line(x0 + dx * 4, y0 + dy * 4, x1 - dx * 2, y1 - dy * 2, '#919eb5', 4);
    // Molten gold-orange rune fuller & bright sharpened bevel
    b.line(x0 + dx * 5, y0 + dy * 5, x1 - dx * 4.5, y1 - dy * 4.5, '#ff922b', 1);
    b.line(x0 + dx * 4 + nx * 1.5, y0 + dy * 4 + ny * 1.5, x1, y1, '#fff3bf', 1);
    b.line(x0 + dx * 4 - nx * 1.5, y0 + dy * 4 - ny * 1.5, x1 - dx * 2, y1 - dy * 2, '#ffa94d', 1);
    // Heavy winged crossguard
    b.line(x0 + dx * 3.2 - nx * 5, y0 + dy * 3.2 - ny * 5, x0 + dx * 3.2 + nx * 5, y0 + dy * 3.2 + ny * 5, '#b87d2e', 2);
    b.px(x0 + dx * 3.5 - nx * 5.2, y0 + dy * 3.5 - ny * 5.2, '#ffe066');
    b.px(x0 + dx * 3.5 + nx * 5.2, y0 + dy * 3.5 + ny * 5.2, '#ffe066');
    b.line(x0 - dx * 4, y0 - dy * 4, x0 + dx * 2.5, y0 + dy * 2.5, '#3b2016', 2);
    b.px(x0 - dx * 4.5, y0 - dy * 4.5, '#ffd43b');
  } else {
    // Dualblades: curved glowing scimitar-tantos
    const len = 13;
    const ox = dualOffset ? -5 : 0;
    const oy = dualOffset ? 3 : 0;
    const x1 = x0 + ox + dx * len;
    const y1 = y0 + oy + dy * len;
    const midCol = skin.id === 'ironclad' ? '#ffd43b' : '#b197fc';
    b.line(x0 + ox + dx, y0 + oy + dy, x1, y1, '#6f7c99', 2);
    b.line(x0 + ox + dx * 1.5 + nx * 0.7, y0 + oy + dy * 1.5 + ny * 0.7, x1 + nx * 0.8, y1 + ny * 0.8, midCol, 1);
    b.line(x0 + ox + dx * 2 + nx * 1.1, y0 + oy + dy * 2 + ny * 1.1, x1 + dx, y1 + dy, '#f8f9ff', 1);
    b.line(x0 + ox - dx * 2, y0 + oy - dy * 2, x0 + ox + dx, y0 + oy + dy, '#3f224d', 1);
  }
}

function drawPlayerPose(skin: SkinConfig, weapon: WeaponId, pose: PlayerPose): PixelBuf {
  // HD-2D 52x52 hero canvas, feet at y=48
  const b = new PixelBuf(52, 52);
  const bob =
    pose === 'idle1' ? 1 : pose === 'run1' || pose === 'run3' ? -1 : pose === 'hurt' ? 1 : 0;
  const lean =
    pose === 'dash' || pose === 'dashThrust'
      ? 5
      : pose === 'run0' || pose === 'run2'
        ? 2
        : pose === 'slash0' || pose === 'slash2' || pose === 'parry'
          ? 3
          : pose === 'slash1'
            ? 2
            : pose === 'hurt'
              ? -2
              : pose === 'block'
                ? -1
                : 0;

  const cx = 24 + lean;
  const footY = 48;
  const hipY = 34 + bob;
  const shY = 23 + bob;
  const headY = 14 + bob;

  const armorDeep = shade(skin.armorDark, 0.72);
  const armorSpec = mix(skin.armorLight, '#ffffff', 0.45);
  const capeFold = shade(skin.capeDark, 0.7);
  const capeHi = mix(skin.capeLight, '#ffffff', 0.25);

  // Multi-fold flowing cape/scarf behind torso
  const capeLen =
    pose === 'dash' || pose === 'dashThrust'
      ? 18
      : pose === 'run0' || pose === 'run2' || pose === 'slash2'
        ? 15
        : pose === 'air' || pose === 'jump'
          ? 12
          : 10;
  const capeDrop = pose === 'dash' || pose === 'dashThrust' ? 2 : pose === 'jump' ? 7 : pose === 'idle1' ? 13 : 11;
  b.tri(cx - 2, shY + 1, cx - 3 - capeLen, shY + capeDrop + 1, cx - 5 - capeLen * 0.55, shY + capeDrop + 11, capeFold);
  b.tri(cx - 2, shY + 1, cx - 2 - capeLen, shY + capeDrop - 1, cx - 4 - capeLen * 0.4, shY + capeDrop + 7, skin.capeDark);
  b.tri(cx - 1, shY, cx - 1 - capeLen * 0.85, shY + capeDrop - 2, cx - 2 - capeLen * 0.3, shY + capeDrop + 4, skin.capeLight);
  b.line(cx - 2, shY, cx - 1 - capeLen * 0.75, shY + capeDrop - 2, capeHi, 1);

  // Off-hand dual blade behind body
  if (weapon === 'dualblades' && pose !== 'block') {
    const offAng =
      pose === 'dashThrust'
        ? 0.05
        : pose === 'slash0'
          ? -2.3
          : pose === 'slash1'
            ? 0.35
            : pose === 'slash2' || pose === 'parry'
              ? -0.25
              : 2.55;
    drawWeapon(b, weapon, cx - 3, shY + 5, offAng, skin, true);
  }

  // Greaves & Articulated Legs with kneepads and steel boots
  const drawLeg = (x1: number, y1: number, x2: number, y2: number, col: string, hi: string) => {
    b.line(x1, y1, x2, y2, armorDeep, 5);
    b.line(x1 + 0.6, y1, x2 + 0.6, y2, col, 3);
    // Knee plate
    const mx = (x1 + x2) * 0.5;
    const my = (y1 + y2) * 0.5;
    b.rect(mx - 1, my - 1, 3, 2, hi);
    // Boot
    b.rect(x2 - 2, y2 - 2, 5, 2, hi);
  };

  if (pose === 'run0') {
    drawLeg(cx - 1, hipY, cx - 8, footY - 1, skin.armorDark, skin.armorMid);
    drawLeg(cx + 1, hipY, cx + 9, footY, skin.armorMid, skin.armorLight);
  } else if (pose === 'run1') {
    drawLeg(cx, hipY, cx - 4, footY, skin.armorDark, skin.armorMid);
    drawLeg(cx + 1, hipY, cx + 4, footY - 3, skin.armorMid, skin.armorLight);
  } else if (pose === 'run2') {
    drawLeg(cx - 1, hipY, cx + 8, footY, skin.armorDark, skin.armorMid);
    drawLeg(cx, hipY, cx - 7, footY - 1, skin.armorMid, skin.armorLight);
  } else if (pose === 'run3') {
    drawLeg(cx, hipY, cx + 5, footY, skin.armorMid, skin.armorLight);
    drawLeg(cx - 1, hipY, cx - 4, footY - 1, skin.armorDark, skin.armorMid);
  } else if (pose === 'jump' || pose === 'air') {
    drawLeg(cx - 1, hipY, cx - 6, footY - 6, skin.armorDark, skin.armorMid);
    drawLeg(cx + 2, hipY, cx + 7, footY - 5, skin.armorMid, skin.armorLight);
  } else if (pose === 'fall') {
    drawLeg(cx - 1, hipY, cx - 5, footY - 1, skin.armorDark, skin.armorMid);
    drawLeg(cx + 2, hipY, cx + 6, footY - 6, skin.armorMid, skin.armorLight);
  } else if (pose === 'dash' || pose === 'dashThrust') {
    drawLeg(cx - 2, hipY, cx - 12, footY - 2, skin.armorDark, skin.armorMid);
    drawLeg(cx + 1, hipY, cx + 7, footY - 1, skin.armorMid, skin.armorLight);
  } else if (pose === 'slash0' || pose === 'slash1' || pose === 'slash2' || pose === 'parry') {
    drawLeg(cx - 2, hipY, cx - 8, footY, skin.armorDark, skin.armorMid);
    drawLeg(cx + 2, hipY, cx + 8, footY, skin.armorMid, skin.armorLight);
  } else if (pose === 'block') {
    drawLeg(cx - 1, hipY, cx - 6, footY, skin.armorDark, skin.armorMid);
    drawLeg(cx + 1, hipY, cx + 6, footY, skin.armorMid, skin.armorLight);
  } else {
    drawLeg(cx - 2, hipY, cx - 5, footY, skin.armorDark, skin.armorMid);
    drawLeg(cx + 2, hipY, cx + 5, footY, skin.armorMid, skin.armorLight);
  }

  // Layered 4-tone Cuirass, Waist Sash & Embossed Tassets
  b.gradRect(cx - 6, shY, 12, 11, skin.armorDark, skin.armorMid, skin.armorLight);
  // Specular chest ridge + rivets
  b.line(cx + 1, shY + 1, cx + 1, shY + 8, armorSpec, 1);
  b.px(cx - 4, shY + 2, armorSpec);
  b.px(cx + 4, shY + 2, armorSpec);
  b.px(cx - 4, shY + 7, '#22283a');
  b.px(cx + 4, shY + 7, '#22283a');
  // Sash & gold buckle
  b.rect(cx - 6, hipY - 2, 12, 3, skin.capeDark);
  b.rect(cx - 2, hipY - 2, 4, 3, '#ffe066');
  b.px(cx - 1, hipY - 1, '#fff9db');
  // Armored Tassets (skirt plates)
  b.rect(cx - 6, hipY + 1, 5, 5, skin.armorDark);
  b.rect(cx + 1, hipY + 1, 5, 5, skin.armorMid);
  b.px(cx + 4, hipY + 2, skin.armorLight);

  // Layered Pauldrons w/ specular arc & trim rivets
  b.rect(cx - 9, shY - 1, 5, 6, skin.armorDark);
  b.rect(cx + 4, shY - 1, 5, 6, skin.armorMid);
  b.rect(cx + 5, shY, 3, 4, skin.armorLight);
  b.px(cx + 6, shY, '#ffffff');
  b.px(cx - 8, shY + 3, '#e6c87a');
  b.px(cx + 7, shY + 3, '#e6c87a');
  if (skin.id === 'ironclad') {
    b.rect(cx - 9, shY + 4, 5, 1, skin.crest);
    b.rect(cx + 4, shY + 4, 5, 1, skin.crest);
  }

  // Head & Skin-Distinct Detailed Helmet / Hood
  b.gradRect(cx - 5, headY, 10, 9, skin.armorDark, skin.armorMid, skin.armorLight);
  if (skin.id === 'knight') {
    b.rect(cx - 4, headY + 1, 9, 7, skin.armorMid);
    b.rect(cx + 1, headY + 1, 4, 6, skin.armorLight);
    b.rect(cx + 2, headY + 1, 2, 2, '#ffffff');
    // T-Visor slit & glowing eyes
    b.rect(cx, headY + 4, 5, 2, '#0e1320');
    b.px(cx + 2, headY + 4, skin.visorGlow);
    b.px(cx + 4, headY + 4, skin.visorGlow);
    // Silver crown bar & flowing sapphire crest plume
    b.line(cx - 1, headY, cx + 4, headY, '#e6c87a', 1);
    b.line(cx - 1, headY - 1, cx - 7, headY - 5, skin.crest, 3);
    b.line(cx + 1, headY - 1, cx - 5, headY - 4, '#a5f3fc', 1);
  } else if (skin.id === 'rogue') {
    // Pointed shadow hood + scarf mask + glowing amethyst eyes
    b.tri(cx - 6, headY + 6, cx + 5, headY + 3, cx - 8, headY - 6, skin.armorDark);
    b.tri(cx - 4, headY + 5, cx + 4, headY + 2, cx - 6, headY - 3, skin.armorMid);
    b.rect(cx - 2, headY + 2, 7, 6, '#0f101a');
    b.rect(cx - 1, headY + 5, 6, 3, skin.capeDark);
    b.px(cx + 2, headY + 3, skin.visorGlow);
    b.px(cx + 4, headY + 3, skin.visorGlow);
    b.line(cx - 5, headY + 1, cx + 3, headY + 1, skin.crest, 1);
  } else {
    // Ironclad horned bronze helm + flowing golden lion mane
    b.line(cx - 3, headY + 1, cx - 9, headY + 6, skin.capeDark, 4);
    b.line(cx - 2, headY, cx - 8, headY + 4, skin.capeLight, 2);
    b.line(cx - 1, headY - 1, cx - 6, headY + 2, '#fff3bf', 1);
    b.gradRect(cx - 5, headY, 10, 9, skin.armorDark, skin.armorMid, skin.armorLight);
    b.rect(cx, headY + 4, 5, 1, '#0e0a08');
    b.px(cx + 2, headY + 4, skin.visorGlow);
    b.px(cx + 4, headY + 4, skin.visorGlow);
    // Curved gilded bronze horns
    b.line(cx - 4, headY, cx - 8, headY - 6, '#ffe066', 2);
    b.line(cx + 3, headY, cx + 7, headY - 6, '#ffe066', 2);
    b.px(cx - 8, headY - 6, '#fff9db');
    b.px(cx + 7, headY - 6, '#fff9db');
  }

  // Primary Weapon Hand & Exact Angle Matching Slash Arc!
  if (pose === 'idle0' || pose === 'idle1') {
    b.rect(cx + 3, shY + 3, 3, 3, skin.armorLight);
    drawWeapon(b, weapon, cx + 4, shY + 7, weapon === 'greatsword' ? 2.48 : 2.32, skin);
  } else if (pose === 'run0' || pose === 'run1' || pose === 'run2' || pose === 'run3') {
    drawWeapon(b, weapon, cx + 3, shY + 6, -2.85, skin);
  } else if (pose === 'dash') {
    drawWeapon(b, weapon, cx + 5, shY + 5, Math.PI, skin);
  } else if (pose === 'dashThrust') {
    b.rect(cx + 6, shY + 3, 3, 3, skin.armorLight);
    drawWeapon(b, weapon, cx + 8, shY + 4, 0.0, skin);
  } else if (pose === 'jump') {
    drawWeapon(b, weapon, cx + 4, shY + 3, -2.1, skin);
  } else if (pose === 'fall') {
    drawWeapon(b, weapon, cx + 4, shY + 4, 2.05, skin);
  } else if (pose === 'slash0') {
    b.rect(cx + 5, shY + 2, 3, 3, skin.armorLight);
    drawWeapon(b, weapon, cx + 8, shY + 4, 0.25, skin);
  } else if (pose === 'slash1') {
    b.rect(cx + 5, shY, 3, 3, skin.armorLight);
    drawWeapon(b, weapon, cx + 7, shY + 1, -0.82, skin);
  } else if (pose === 'slash2') {
    b.rect(cx + 5, shY + 3, 3, 3, skin.armorLight);
    drawWeapon(b, weapon, cx + 7, shY + 5, 0.58, skin);
  } else if (pose === 'air') {
    drawWeapon(b, weapon, cx + 5, shY + 2, 0.92, skin);
  } else if (pose === 'block') {
    b.rect(cx + 5, shY + 2, 3, 3, skin.armorLight);
    drawWeapon(b, weapon, cx + 8, shY + 10, -1.48, skin);
    b.line(cx + 12, shY - 7, cx + 12, shY + 10, '#a5f3fc', 2);
  } else if (pose === 'parry') {
    b.rect(cx + 5, shY + 1, 4, 3, skin.armorLight);
    drawWeapon(b, weapon, cx + 8, shY + 2, -0.22, skin);
  } else if (pose === 'hurt') {
    drawWeapon(b, weapon, cx + 3, shY + 7, 1.15, skin);
  }

  b.rimLight(skin.visorGlow, 0.22);
  b.outline('#07070f');
  return b;
}

// ---- 5 Distinct HD-2D Regular Enemies ----
function drawEnemyGrunt(pose: EnemyPose): PixelBuf {
  const b = new PixelBuf(46, 48);
  const bob = pose === 'idle1' ? 1 : pose === 'stagger' ? 2 : 0;
  const cx = pose === 'attack' ? 25 : pose === 'stagger' ? 19 : 22;
  const footY = 44;
  const hipY = 31 + bob;
  const shY = 21 + bob;

  // Torn dark-red scarf
  b.tri(cx - 2, shY + 1, cx - 12, shY + 7, cx - 8, shY + 14, '#6e1d27');
  // Legs
  b.line(cx - 2, hipY, cx - 5, footY, '#333b4a', 4);
  b.line(cx + 2, hipY, cx + 5, footY, '#495469', 4);
  // Cuirass
  b.gradRect(cx - 5, shY, 10, 11, '#3b4252', '#5e6b82', '#8191ab');
  b.rect(cx - 5, hipY - 2, 10, 2, '#5c3b28');
  b.px(cx, hipY - 2, '#e6c87a');
  // Shoulder guards
  b.rect(cx - 8, shY, 4, 4, '#3b4252');
  b.rect(cx + 4, shY, 4, 4, '#707e99');
  // Visor footman helm
  b.gradRect(cx - 4, shY - 8, 8, 8, '#3b4252', '#68768f', '#97a6bf');
  b.rect(cx + 1, shY - 4, 4, 2, '#0e111a');
  b.px(cx + 2, shY - 4, pose === 'windup' ? '#ffe066' : '#ff8787');
  // Iron sword
  if (pose === 'windup') b.line(cx - 1, shY + 2, cx - 11, shY - 12, '#cfd8e6', 2);
  else if (pose === 'attack') b.line(cx + 6, shY + 3, cx + 21, shY + 5, '#f0f5fc', 3);
  else if (pose === 'stagger') b.line(cx - 4, shY + 5, cx - 13, footY - 4, '#7c8594', 2);
  else b.line(cx + 5, shY + 6, cx + 16, shY - 6, '#b8c4d9', 2);
  b.rimLight('#b8c4d9', 0.25);
  b.outline('#090912');
  return b;
}

function drawEnemyArcher(pose: EnemyPose): PixelBuf {
  const b = new PixelBuf(46, 48);
  const bob = pose === 'idle1' ? 1 : pose === 'stagger' ? 2 : 0;
  const cx = pose === 'stagger' ? 19 : 22;
  const footY = 44;
  const hipY = 31 + bob;
  const shY = 20 + bob;

  // Quiver with fletched arrows on back
  b.rect(cx - 9, shY - 3, 5, 11, '#523424');
  b.px(cx - 8, shY - 5, '#ff8787');
  b.px(cx - 6, shY - 6, '#ffe066');
  // Ranger cloak & boots
  b.tri(cx - 6, shY + 1, cx + 6, shY + 1, cx - 9, footY - 4, '#1b3d34');
  b.line(cx - 2, hipY, cx - 4, footY, '#262b26', 3);
  b.line(cx + 2, hipY, cx + 4, footY, '#394039', 3);
  // Tunic
  b.gradRect(cx - 5, shY, 10, 11, '#1b3d34', '#2d6354', '#408a74');
  b.line(cx - 4, shY + 1, cx + 4, hipY - 1, '#6e4c32', 2);
  // Hooded head + glowing amber eyes
  b.tri(cx - 6, shY + 1, cx + 5, shY, cx - 5, shY - 10, '#18362e');
  b.rect(cx - 2, shY - 6, 6, 6, '#101417');
  b.px(cx + 1, shY - 3, pose === 'windup' ? '#ffe066' : '#a9e34b');
  b.px(cx + 3, shY - 3, pose === 'windup' ? '#ffe066' : '#a9e34b');
  // Curved Composite Bow + String + Glowing Energy Arrow!
  const bx = cx + (pose === 'attack' ? 11 : 9);
  b.line(bx - 1, shY - 8, bx + 3, shY + 2, '#9e6b3b', 2);
  b.line(bx + 3, shY + 2, bx - 1, shY + 12, '#9e6b3b', 2);
  const pull = pose === 'windup' ? -5 : 0;
  b.line(bx - 1, shY - 8, bx + pull, shY + 2, '#dce4eb', 1);
  b.line(bx - 1, shY + 12, bx + pull, shY + 2, '#dce4eb', 1);
  if (pose === 'windup') {
    // Charged fiery bolt knocked
    b.line(bx - 5, shY + 2, bx + 11, shY + 2, '#ff922b', 2);
    b.px(bx + 12, shY + 2, '#fff9db');
    b.ellipse(bx + 10, shY + 2, 2, 2, '#ffe066');
  }
  b.rimLight('#a9e34b', 0.2);
  b.outline('#090912');
  return b;
}

function drawEnemyShield(pose: EnemyPose): PixelBuf {
  const b = new PixelBuf(50, 50);
  const bob = pose === 'idle1' ? 1 : pose === 'stagger' ? 2 : 0;
  const cx = pose === 'attack' ? 25 : pose === 'stagger' ? 18 : 21;
  const footY = 46;
  const hipY = 32 + bob;
  const shY = 20 + bob;

  // Heavy bronze-iron sentinel body
  b.line(cx - 2, hipY, cx - 5, footY, '#2e3440', 4);
  b.line(cx + 2, hipY, cx + 5, footY, '#444c5c', 4);
  b.gradRect(cx - 6, shY, 12, 13, '#3c4352', '#5f6b82', '#8291ab');
  b.rect(cx - 9, shY - 1, 5, 6, '#3c4352');
  b.rect(cx + 4, shY - 1, 5, 6, '#7585a1');
  // T-slit iron greathelm
  b.gradRect(cx - 5, shY - 9, 10, 9, '#373e4d', '#5c6980', '#8fa0bd');
  b.rect(cx + 1, shY - 5, 4, 2, '#10141e');
  b.px(cx + 2, shY - 5, '#74c0fc');
  // Spear behind / thrusting
  if (pose === 'attack') b.line(cx + 2, shY + 5, cx + 25, shY + 5, '#dce4eb', 2);
  else b.line(cx - 4, shY + 14, cx - 4, shY - 14, '#7d889c', 2);

  // Massive Towering Iron Kite Shield with gold rim & cross emblem!
  if (pose === 'stagger') {
    // Shield lowered / knocked aside during shieldBreak!
    b.rect(cx + 2, shY + 10, 10, 14, '#364054');
    b.line(cx + 2, shY + 10, cx + 12, shY + 10, '#e6c87a', 1);
  } else {
    const sx = cx + (pose === 'attack' ? 8 : 6);
    b.rect(sx, shY - 2, 10, 22, '#2d374a');
    b.rect(sx + 1, shY - 1, 8, 20, '#4f5d78');
    b.rect(sx + 2, shY, 3, 18, '#7a8cb0');
    // Gold border & glowing central emblem
    b.rect(sx, shY - 2, 10, 2, '#e6c87a');
    b.rect(sx, shY + 18, 10, 2, '#e6c87a');
    b.rect(sx + 8, shY - 2, 2, 22, '#e6c87a');
    b.line(sx + 4, shY + 2, sx + 4, shY + 14, '#ffe066', 1);
    b.line(sx + 1, shY + 7, sx + 7, shY + 7, '#ffe066', 1);
  }

  b.rimLight('#99e9f2', 0.24);
  b.outline('#090912');
  return b;
}

function drawEnemyDasher(pose: EnemyPose): PixelBuf {
  const b = new PixelBuf(46, 46);
  const crouch = pose === 'windup' ? 4 : pose === 'attack' ? 3 : 0;
  const cx = pose === 'attack' ? 27 : pose === 'windup' ? 19 : 22;
  const footY = 43;
  const hipY = 31 + crouch;
  const shY = 21 + crouch;

  // Streaming crimson assassin scarf
  b.tri(cx - 2, shY, cx - 18, shY + (pose === 'attack' ? -2 : 4), cx - 13, shY + 11, '#c92a2a');
  b.line(cx - 2, shY, cx - 17, shY + (pose === 'attack' ? -2 : 3), '#ff8787', 1);
  // Agile dark legs
  if (pose === 'attack') {
    b.line(cx - 2, hipY, cx - 12, footY - 2, '#1f1629', 3);
    b.line(cx + 2, hipY, cx + 8, footY, '#352245', 3);
  } else {
    b.line(cx - 2, hipY, cx - 6, footY, '#1f1629', 3);
    b.line(cx + 2, hipY, cx + 7, footY, '#352245', 3);
  }
  // Sleek assassin torso
  b.gradRect(cx - 4, shY, 9, 10, '#181121', '#2f203d', '#4c3463');
  // Pointed cowl + blazing crimson slit eyes
  b.tri(cx - 5, shY + 1, cx + 4, shY, cx - 5, shY - 8, '#1a1224');
  b.rect(cx - 1, shY - 5, 6, 5, '#0b0812');
  b.px(cx + 2, shY - 3, pose === 'windup' ? '#ffffff' : '#ff4d4f');
  b.px(cx + 4, shY - 3, pose === 'windup' ? '#ffffff' : '#ff4d4f');
  // Curved forward assassin dagger
  if (pose === 'windup') {
    b.line(cx + 2, shY + 5, cx - 10, shY + 8, '#ff8787', 2);
  } else if (pose === 'attack') {
    b.line(cx + 4, shY + 3, cx + 19, shY + 1, '#fff3bf', 2);
    b.line(cx + 4, shY + 4, cx + 18, shY + 2, '#ff4d4f', 1);
  } else {
    b.line(cx + 4, shY + 5, cx + 14, shY + 8, '#c2c8d6', 2);
  }
  b.rimLight('#ff8787', 0.22);
  b.outline('#09050f');
  return b;
}

function drawEnemyBrute(pose: EnemyPose): PixelBuf {
  const b = new PixelBuf(62, 64);
  const bob = pose === 'idle1' ? 1 : pose === 'stagger' ? 2 : 0;
  const cx = pose === 'attack' ? 33 : pose === 'stagger' ? 24 : 29;
  const footY = 60;
  const hipY = 42 + bob;
  const shY = 23 + bob;

  // Heavy dark war-cloak
  b.tri(cx - 8, shY + 2, cx - 20, footY - 8, cx - 4, footY - 8, '#2b181c');
  // Hulking greaves
  b.line(cx - 5, hipY, cx - 9, footY, '#2c2224', 6);
  b.line(cx + 5, hipY, cx + 9, footY, '#473638', 6);
  b.rect(cx - 13, footY - 5, 9, 5, '#594842');
  b.rect(cx + 5, footY - 5, 9, 5, '#786055');
  // Massive broad chestplate & glowing furnace core
  b.gradRect(cx - 13, shY, 26, 20, '#362728', '#5e403d', '#875c54');
  b.ellipse(cx, shY + 10, 4, 4, '#ff6b35');
  b.ellipse(cx, shY + 10, 2, 2, '#fff3bf');
  b.rect(cx - 13, hipY - 3, 26, 4, '#241b1a');
  // Spiked massive pauldrons
  b.rect(cx - 19, shY - 2, 9, 10, '#362728');
  b.rect(cx + 10, shY - 2, 9, 10, '#78524a');
  b.line(cx - 15, shY - 2, cx - 20, shY - 10, '#dce4eb', 2);
  b.line(cx + 15, shY - 2, cx + 20, shY - 10, '#dce4eb', 2);
  // Horned Skull Helm
  const hy = shY - 11;
  b.gradRect(cx - 7, hy, 14, 11, '#2d2324', '#4f3e3b', '#755c56');
  b.line(cx - 6, hy + 1, cx - 12, hy - 6, '#e6c87a', 2);
  b.line(cx + 6, hy + 1, cx + 12, hy - 6, '#e6c87a', 2);
  b.rect(cx - 2, hy + 5, 7, 2, '#120a0a');
  b.px(cx + 1, hy + 5, pose === 'windup' ? '#ffffff' : '#ff922b');
  b.px(cx + 4, hy + 5, pose === 'windup' ? '#ffffff' : '#ff922b');
  // Colossal Spiked War-Maul
  const drawMaul = (hx: number, hy0: number, tx: number, ty: number) => {
    b.line(hx, hy0, tx, ty, '#4a352a', 3);
    b.rect(tx - 6, ty - 5, 12, 10, '#4f5766');
    b.rect(tx - 5, ty - 4, 10, 4, '#8894ab');
    b.line(tx - 6, ty, tx - 9, ty, '#ff922b', 2);
    b.line(tx + 6, ty, tx + 9, ty, '#ff922b', 2);
  };
  if (pose === 'windup') drawMaul(cx - 2, shY + 6, cx - 16, shY - 14);
  else if (pose === 'attack') drawMaul(cx + 4, shY + 6, cx + 24, shY + 14);
  else if (pose === 'stagger') drawMaul(cx - 4, shY + 10, cx - 18, footY - 8);
  else drawMaul(cx + 6, shY + 14, cx + 20, shY - 8);
  b.rimLight('#ff922b', 0.2);
  b.outline('#0b0708');
  return b;
}

// ---- 3 Enhanced HD-2D Bosses ----
function drawBossForest(pose: BossPose): PixelBuf {
  const b = new PixelBuf(76, 76);
  const bob = pose === 'idle1' ? 1 : pose === 'stagger' ? 2 : 0;
  const cx = pose === 'attack' ? 41 : pose === 'stagger' ? 29 : 36;
  const footY = 72;
  const hipY = 50 + bob;
  const shY = 27 + bob;

  // Tattered mossy forest mantle
  b.tri(cx - 10, shY + 1, cx - 26, footY - 10, cx - 4, footY - 12, '#1f2924');
  b.tri(cx - 8, shY + 3, cx - 22, footY - 14, cx - 2, footY - 15, '#2f3d35');
  // Heavy rusted greaves
  b.line(cx - 6, hipY, cx - 11, footY, '#382a23', 7);
  b.line(cx + 6, hipY, cx + 11, footY, '#593e31', 7);
  b.rect(cx - 15, footY - 6, 10, 6, '#6e5647');
  b.rect(cx + 6, footY - 6, 10, 6, '#876754');
  // Wide rusted iron chestplate with rivets & moss tufts
  b.gradRect(cx - 15, shY, 30, 23, '#3b2e29', '#5c4942', '#82675a');
  b.rect(cx - 15, shY + 11, 30, 3, '#2b221e');
  b.rect(cx - 15, hipY - 3, 30, 4, '#241c1a');
  b.px(cx - 10, shY + 3, '#e6c87a');
  b.px(cx + 10, shY + 3, '#e6c87a');
  // Moss growth clusters
  b.rect(cx - 11, shY + 2, 7, 4, '#4b7a40');
  b.rect(cx + 5, shY + 14, 7, 3, '#5c8f4f');
  b.px(cx - 9, shY + 2, '#8ce99a');
  // Giant asymmetrical shoulder plates
  b.rect(cx - 22, shY - 3, 11, 13, '#423632');
  b.rect(cx - 22, shY - 3, 10, 4, '#5c8f4f');
  b.rect(cx + 11, shY - 2, 11, 13, '#785e52');
  b.rect(cx + 11, shY - 2, 11, 3, '#a68572');
  // Dented Knight Greathelm with glowing crack slit
  const hy = shY - 14;
  b.gradRect(cx - 8, hy, 16, 14, '#38302d', '#5c4e48', '#826e64');
  b.rect(cx + 1, hy + 6, 6, 2, '#100f14');
  b.rect(cx + 2, hy + 6, 4, 1, pose === 'windup' ? '#ffe066' : '#7ce8ff');
  b.line(cx - 5, hy + 2, cx - 2, hy + 6, '#1a1516', 1);
  // Cracked colossal greatsword
  const drawBlade = (x0: number, y0: number, x1: number, y1: number) => {
    b.line(x0, y0, x1, y1, '#5d6773', 6);
    b.line(x0, y0, x1, y1, '#9aa5b5', 3);
    b.line(x0, y0 - 1, x1, y1 - 1, pose === 'windup' ? '#ffe066' : '#e6f4ff', 1);
  };
  if (pose === 'windup') drawBlade(cx - 6, shY + 5, cx - 25, shY - 22);
  else if (pose === 'attack') drawBlade(cx + 10, shY + 9, cx + 32, shY + 15);
  else if (pose === 'stagger') drawBlade(cx - 7, shY + 9, cx - 23, footY - 4);
  else drawBlade(cx + 10, shY + 12, cx + 28, shY - 15);

  b.rimLight('#a5f3fc', 0.2);
  b.outline('#09080f');
  return b;
}

function drawBossTemple(pose: BossPose): PixelBuf {
  const b = new PixelBuf(82, 82);
  const bob = pose === 'idle1' ? 1 : pose === 'stagger' ? 2 : 0;
  const cx = pose === 'attack' ? 44 : pose === 'stagger' ? 31 : 39;
  const footY = 78;
  const hipY = 53 + bob;
  const shY = 28 + bob;

  // Crimson tabard
  b.rect(cx - 18, shY + 4, 22, 34, '#4d0f17');
  b.rect(cx - 16, footY - 20, 13, 13, '#8a1c24');
  // Boots
  b.line(cx - 7, hipY, cx - 12, footY, '#261414', 8);
  b.line(cx + 7, hipY, cx + 12, footY, '#421e1e', 8);
  b.rect(cx - 17, footY - 6, 11, 6, '#5c524f');
  b.rect(cx + 7, footY - 6, 11, 6, '#7a6c67');
  // Torso & furnace core belt
  b.gradRect(cx - 17, shY, 34, 26, '#361a1d', '#632026', '#912d36');
  b.rect(cx - 17, hipY - 4, 34, 5, '#241819');
  b.rect(cx - 5, hipY - 4, 10, 5, '#ff6b35');
  b.rect(cx - 2, hipY - 3, 4, 3, '#fff3bf');
  // Crossed iron chains
  b.line(cx - 13, shY + 2, cx + 13, hipY - 5, '#96a0b0', 2);
  b.line(cx + 13, shY + 2, cx - 13, hipY - 5, '#646e7d', 2);
  // Spiked pauldrons
  b.rect(cx - 24, shY - 2, 11, 13, '#6e1923');
  b.rect(cx + 13, shY - 2, 11, 13, '#b02835');
  b.line(cx - 20, shY - 2, cx - 25, shY - 12, '#e6edf5', 2);
  b.line(cx + 18, shY - 2, cx + 24, shY - 12, '#e6edf5', 2);
  // Hood
  const hy = shY - 15;
  b.tri(cx - 11, hy + 15, cx + 11, hy + 15, cx - 4, hy - 8, '#7a1620');
  b.tri(cx - 2, hy + 15, cx + 10, hy + 15, cx - 2, hy - 5, '#c22937');
  b.rect(cx - 5, hy + 6, 12, 7, '#120a0d');
  b.rect(cx + 1, hy + 8, 4, 2, pose === 'windup' ? '#ffffff' : '#ff922b');
  b.rect(cx - 3, hy + 8, 3, 2, pose === 'windup' ? '#ffffff' : '#ff922b');
  // Blazing twin-bladed greataxe
  const drawAxe = (hx: number, hy0: number, tx: number, ty: number) => {
    b.line(hx, hy0, tx, ty, '#4a3022', 4);
    const dx = tx - hx;
    const dy = ty - hy0;
    const len = Math.max(1, Math.hypot(dx, dy));
    const nx = -dy / len;
    const ny = dx / len;
    b.tri(tx, ty, tx + nx * 13 - dx * 0.22, ty + ny * 13 - dy * 0.22, tx + nx * 13 + dx * 0.16, ty + ny * 13 + dy * 0.16, '#ff6b35');
    b.tri(tx, ty, tx - nx * 13 - dx * 0.22, ty - ny * 13 - dy * 0.22, tx - nx * 13 + dx * 0.16, ty - ny * 13 + dy * 0.16, '#ff6b35');
    b.line(tx + nx * 13 - dx * 0.15, ty + ny * 13 - dy * 0.15, tx + nx * 13 + dx * 0.15, ty + ny * 13 + dy * 0.15, '#fff3bf', 2);
    b.line(tx - nx * 13 - dx * 0.15, ty - ny * 13 - dy * 0.15, tx - nx * 13 + dx * 0.15, ty - ny * 13 + dy * 0.15, '#fff3bf', 2);
  };
  if (pose === 'windup') drawAxe(cx - 3, shY + 9, cx - 20, shY - 14);
  else if (pose === 'attack') drawAxe(cx + 3, shY + 8, cx + 27, shY + 14);
  else if (pose === 'stagger') drawAxe(cx - 5, shY + 9, cx - 21, footY - 12);
  else drawAxe(cx + 6, shY + 18, cx + 24, shY - 8);

  b.rimLight('#ff922b', 0.26);
  b.outline('#0c0506');
  return b;
}

function drawBossCitadel(pose: BossPose): PixelBuf {
  const b = new PixelBuf(92, 86);
  const bob = pose === 'idle1' ? 1 : pose === 'stagger' ? 2 : 0;
  const cx = pose === 'attack' ? 49 : pose === 'stagger' ? 37 : 44;
  const footY = 82;
  const shY = 31 + bob;

  // Articulated flapping gothic bat wings with crimson bone rims
  const wingLift =
    pose === 'idle0' ? -17 : pose === 'idle1' ? 2 : pose === 'windup' ? -24 : pose === 'attack' ? -7 : 7;
  const wingSpread = pose === 'windup' ? 36 : pose === 'attack' ? 33 : 31;
  b.tri(cx - 8, shY + 5, cx - wingSpread, shY + wingLift, cx - wingSpread + 5, shY + 20, '#1a0c2c');
  b.tri(cx - 10, shY + 7, cx - wingSpread + 5, shY + wingLift + 3, cx - 21, shY + 22, '#3c1861');
  b.line(cx - 8, shY + 5, cx - wingSpread, shY + wingLift, '#e03131', 2);
  b.tri(cx + 8, shY + 5, cx + wingSpread, shY + wingLift, cx + wingSpread - 5, shY + 20, '#1a0c2c');
  b.tri(cx + 10, shY + 7, cx + wingSpread - 5, shY + wingLift + 3, cx + 21, shY + 22, '#3c1861');
  b.line(cx + 8, shY + 5, cx + wingSpread, shY + wingLift, '#e03131', 2);

  // Flowing Gothic Obsidian Robes & crimson mantle
  b.tri(cx - 14, shY + 2, cx + 14, shY + 2, cx - 20, footY, '#140b24');
  b.tri(cx - 12, shY + 2, cx + 12, shY + 2, cx + 19, footY, '#251340');
  b.rect(cx - 6, shY + 2, 12, 46, '#591028');
  b.gradRect(cx - 14, shY + 2, 28, 24, '#1a102e', '#2c194a', '#442670');
  b.rect(cx - 14, shY + 1, 28, 3, '#c92a2a');
  // Glowing violet chest sigil
  b.ellipse(cx, shY + 13, 5, 6, '#ae3ec9');
  b.ellipse(cx, shY + 13, 2, 3, '#f3d9fa');

  // Winged pauldrons
  b.rect(cx - 20, shY - 2, 9, 12, '#2e1d4d');
  b.rect(cx + 11, shY - 2, 9, 12, '#472a75');
  b.line(cx - 18, shY - 2, cx - 24, shY - 10, '#ffe066', 2);
  b.line(cx + 17, shY - 2, cx + 23, shY - 10, '#ffe066', 2);

  // Horned Crown & Dark Skull Visage
  const hy = shY - 14;
  b.rect(cx - 7, hy, 14, 13, '#0e071a');
  b.rect(cx - 9, hy + 1, 18, 3, '#e599f7');
  b.line(cx - 7, hy + 1, cx - 16, hy - 14, '#ffe066', 2);
  b.line(cx + 7, hy + 1, cx + 16, hy - 14, '#ffe066', 2);
  b.line(cx, hy, cx, hy - 10, '#e599f7', 2);
  b.rect(cx - 4, hy + 6, 3, 2, pose === 'windup' ? '#ffffff' : '#ff4d6d');
  b.rect(cx + 2, hy + 6, 3, 2, pose === 'windup' ? '#ffffff' : '#ff4d6d');

  // Wicked Curved Death Scythe
  const drawScythe = (hx: number, hy0: number, tx: number, ty: number, dir: number) => {
    b.line(hx, hy0, tx, ty, '#525963', 3);
    b.line(tx, ty, tx + dir * 15, ty + 4, '#da77f2', 4);
    b.line(tx + dir * 15, ty + 4, tx + dir * 22, ty + 18, '#ae3ec9', 3);
    b.line(tx, ty, tx + dir * 16, ty + 3, '#f8f0ff', 1);
    b.line(tx + dir * 16, ty + 3, tx + dir * 22, ty + 17, '#f8f0ff', 1);
  };
  if (pose === 'windup') drawScythe(cx - 5, shY + 15, cx - 19, shY - 16, 1);
  else if (pose === 'attack') drawScythe(cx + 3, shY + 10, cx + 26, shY + 14, 1);
  else if (pose === 'stagger') drawScythe(cx - 7, shY + 12, cx - 25, footY - 10, -1);
  else drawScythe(cx + 7, shY + 30, cx + 24, shY - 14, 1);

  b.rimLight('#da77f2', 0.22);
  b.outline('#07040d');
  return b;
}

// ---- Savepoint Shrine (Cột Lửa / Bia Hồi Sinh) ----
function drawSavepoint(lit: boolean): PixelBuf {
  const b = new PixelBuf(36, 56);
  // Base pedestal
  b.gradRect(4, 46, 28, 7, '#222838', '#3c455c', '#576482');
  b.gradRect(8, 40, 20, 6, '#282f42', '#47516b', '#627091');
  // Carved obelisk pillar
  b.gradRect(11, 16, 14, 24, '#242938', '#424b63', '#5c6a8a');
  b.tri(11, 16, 25, 16, 18, 7, lit ? '#8ce99a' : '#3d4559');
  // Carved vertical rune strip
  if (lit) {
    b.line(18, 12, 18, 37, '#5ef2ff', 2);
    b.px(15, 22, '#ffe066');
    b.px(21, 22, '#ffe066');
    b.px(15, 30, '#ffe066');
    b.px(21, 30, '#ffe066');
    // Roaring golden-cyan spirit flame brazier atop shrine
    b.ellipse(18, 11, 8, 9, '#ff922b');
    b.ellipse(18, 10, 6, 7, '#ffe066');
    b.ellipse(18, 9, 3, 5, '#e6fcf5');
    b.px(18, 5, '#ffffff');
    b.rect(10, 18, 16, 3, '#e6c87a');
  } else {
    b.line(18, 14, 18, 36, '#1a1e2b', 2);
    b.rect(10, 18, 16, 3, '#2d3447');
  }
  b.rimLight(lit ? '#ffe066' : '#7484a3', lit ? 0.42 : 0.18);
  b.outline('#090912');
  return b;
}

function drawProj(kind: string): PixelBuf {
  if (kind === 'moonwave') {
    const b = new PixelBuf(36, 42);
    b.line(6, 38, 22, 21, '#1c7ed6', 7);
    b.line(22, 21, 14, 4, '#1c7ed6', 6);
    b.line(10, 37, 25, 21, '#74c0fc', 4);
    b.line(25, 21, 17, 5, '#74c0fc', 4);
    b.line(15, 35, 29, 21, '#ffffff', 2);
    b.line(29, 21, 20, 7, '#ffffff', 2);
    b.outline('#090d1a');
    return b;
  }
  if (kind === 'quake') {
    const b = new PixelBuf(34, 48);
    b.tri(4, 46, 30, 46, 17, 4, '#5c3c2a');
    b.tri(9, 46, 27, 46, 17, 10, '#c47533');
    b.tri(13, 46, 22, 46, 17, 6, '#ff922b');
    b.line(17, 8, 17, 44, '#fff3bf', 2);
    b.outline('#1a0e0a');
    return b;
  }
  if (kind === 'bolt') {
    const b = new PixelBuf(24, 12);
    b.line(2, 6, 19, 6, '#ff6b35', 4);
    b.line(4, 6, 20, 6, '#ffe066', 2);
    b.tri(16, 2, 23, 6, 16, 10, '#fff9db');
    b.outline('#1a0806');
    return b;
  }
  if (kind === 'ember') {
    const b = new PixelBuf(20, 20);
    b.ellipse(10, 10, 7, 7, '#d9480f');
    b.ellipse(10, 10, 4.5, 4.5, '#ff922b');
    b.ellipse(10, 10, 2.5, 2.5, '#fff3bf');
    b.outline('#1a0806');
    return b;
  }
  if (kind === 'lavawave') {
    const b = new PixelBuf(26, 26);
    b.line(4, 24, 15, 13, '#c92a2a', 5);
    b.line(15, 13, 13, 3, '#e8590c', 4);
    b.line(8, 24, 17, 13, '#ff922b', 3);
    b.line(10, 22, 19, 13, '#fff3bf', 1);
    b.outline('#140606');
    return b;
  }
  if (kind === 'purplewave') {
    const b = new PixelBuf(28, 32);
    b.line(4, 30, 17, 15, '#5f3dc4', 6);
    b.line(17, 15, 15, 3, '#9c36b5', 4);
    b.line(8, 28, 19, 15, '#da77f2', 3);
    b.line(12, 26, 22, 15, '#ffffff', 1);
    b.outline('#0c0514');
    return b;
  }
  const b = new PixelBuf(24, 24);
  b.line(4, 22, 14, 12, '#5a6270', 4);
  b.line(14, 12, 12, 3, '#8d96a6', 3);
  b.line(8, 22, 16, 12, '#dce4eb', 2);
  b.outline('#0b0a14');
  return b;
}

export function generateAllSprites(scene: Phaser.Scene) {
  if (scene.textures.exists(ATLAS_KEY)) return;

  type Entry = { key: string; buf: PixelBuf; white: boolean };
  const entries: Entry[] = [];

  for (const skin of SKIN_LIST) {
    for (const weapon of WEAPON_LIST) {
      for (const pose of PLAYER_POSES) {
        const buf = drawPlayerPose(skin, weapon.id, pose);
        const key = `p_${skin.id}_${weapon.id}_${pose}`;
        entries.push({ key, buf, white: false });
        entries.push({ key: `${key}_w`, buf, white: true });
      }
    }
  }

  const enemyFns: Record<EnemyKind, (p: EnemyPose) => PixelBuf> = {
    grunt: drawEnemyGrunt,
    archer: drawEnemyArcher,
    shield: drawEnemyShield,
    dasher: drawEnemyDasher,
    brute: drawEnemyBrute,
  };
  for (const kind of ENEMY_KINDS) {
    const fn = enemyFns[kind];
    for (const pose of ENEMY_POSES) {
      const buf = fn(pose);
      const key = `enemy_${kind}_${pose}`;
      entries.push({ key, buf, white: false });
      entries.push({ key: `${key}_w`, buf, white: true });
    }
  }

  const bosses: [BiomeId, (p: BossPose) => PixelBuf][] = [
    ['forest', drawBossForest],
    ['temple', drawBossTemple],
    ['citadel', drawBossCitadel],
  ];
  for (const [id, fn] of bosses) {
    for (const pose of BOSS_POSES) {
      const buf = fn(pose);
      const key = `boss_${id}_${pose}`;
      entries.push({ key, buf, white: false });
      entries.push({ key: `${key}_w`, buf, white: true });
    }
  }

  entries.push({ key: 'savepoint_off', buf: drawSavepoint(false), white: false });
  entries.push({ key: 'savepoint_on', buf: drawSavepoint(true), white: false });

  for (const k of ['moonwave', 'quake', 'ember', 'ironwave', 'lavawave', 'purplewave', 'bolt']) {
    entries.push({ key: `proj_${k}`, buf: drawProj(k), white: false });
  }

  // Shelf-pack with 1px padding inside 2048px wide atlas (~840px tall, safe on mobile GPUs)
  const atlasW = 2048;
  const pad = 1;
  let cx = pad;
  let cy = pad;
  let rowH = 0;

  const placed: { entry: Entry; x: number; y: number }[] = [];
  for (const entry of entries) {
    const fw = entry.buf.w;
    const fh = entry.buf.h;
    if (cx + fw + pad > atlasW) {
      cx = pad;
      cy += rowH + pad;
      rowH = 0;
    }
    placed.push({ entry, x: cx, y: cy });
    cx += fw + pad;
    if (fh > rowH) rowH = fh;
  }

  const atlasH = Math.max(64, cy + rowH + pad);
  const tex = scene.textures.createCanvas(ATLAS_KEY, atlasW, atlasH);
  if (!tex) {
    throw new Error(`Không thể tạo texture atlas (${atlasW}x${atlasH})`);
  }
  const ctx = tex.getContext();
  if (!ctx) {
    throw new Error(`Không thể lấy context 2D cho texture atlas (${atlasW}x${atlasH})`);
  }
  ctx.imageSmoothingEnabled = false;
  const img = ctx.createImageData(atlasW, atlasH);
  const buf = img.data;

  for (const p of placed) {
    p.entry.buf.blitToImageData(buf, atlasW, p.x, p.y, p.entry.white);
    tex.add(p.entry.key, 0, p.x, p.y, p.entry.buf.w, p.entry.buf.h);
  }
  ctx.putImageData(img, 0, 0);
  tex.refresh();
}
