import Phaser from 'phaser';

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
  | 'block'
  | 'parry'
  | 'hurt';

export type BossPose = 'idle0' | 'idle1' | 'windup' | 'attack' | 'stagger';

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
  'block',
  'parry',
  'hurt',
];

export const BOSS_POSES: BossPose[] = ['idle0', 'idle1', 'windup', 'attack', 'stagger'];

export interface TierPalette {
  blade: string;
  bladeHi: string;
  bladeGlow: string;
  scarf: string;
  scarfDark: string;
  trim: string;
  hilt: string;
}

export const TIER_PALETTES: Record<number, TierPalette> = {
  1: {
    blade: '#c6ced8',
    bladeHi: '#f4f7fb',
    bladeGlow: '#7e8896',
    scarf: '#cfc6b3',
    scarfDark: '#877f6e',
    trim: '#9e9788',
    hilt: '#524438',
  },
  2: {
    blade: '#5ed7ff',
    bladeHi: '#e6fcff',
    bladeGlow: '#1f88c9',
    scarf: '#3cb4eb',
    scarfDark: '#1b5f8c',
    trim: '#69dbff',
    hilt: '#2b475e',
  },
  3: {
    blade: '#ff6b3d',
    bladeHi: '#ffe5a3',
    bladeGlow: '#c92a2a',
    scarf: '#f03e3e',
    scarfDark: '#8c1d24',
    trim: '#ff922b',
    hilt: '#4a1d1f',
  },
  4: {
    blade: '#ffd43b',
    bladeHi: '#fff9db',
    bladeGlow: '#e67700',
    scarf: '#fab005',
    scarfDark: '#a65c00',
    trim: '#ffe066',
    hilt: '#4f3a12',
  },
  5: {
    blade: '#e599f7',
    bladeHi: '#ffffff',
    bladeGlow: '#862e9c',
    scarf: '#d0bfff',
    scarfDark: '#5f3dc4',
    trim: '#ffe066',
    hilt: '#3b1f54',
  },
};

export const ATLAS_KEY = 'sprites';

export const TIER_COLORS_NUM: Record<number, { blade: number; bladeHi: number; bladeGlow: number }> = {
  1: { blade: 0xc6ced8, bladeHi: 0xf4f7fb, bladeGlow: 0x7e8896 },
  2: { blade: 0x5ed7ff, bladeHi: 0xe6fcff, bladeGlow: 0x1f88c9 },
  3: { blade: 0xff6b3d, bladeHi: 0xffe5a3, bladeGlow: 0xc92a2a },
  4: { blade: 0xffd43b, bladeHi: 0xfff9db, bladeGlow: 0xe67700 },
  5: { blade: 0xe599f7, bladeHi: 0xffffff, bladeGlow: 0x862e9c },
};

export const BOSS_SCALES: Record<number, number> = {
  1: 2.2,
  2: 2.35,
  3: 2.5,
  4: 2.6,
  5: 2.75,
};

export const PLAYER_SCALE = 2.0;

/** Simple integer pixel buffer that bakes sharp textures with automatic 1px outlines. */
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

  rect(x: number, y: number, w: number, h: number, color: string) {
    const x0 = Math.round(x);
    const y0 = Math.round(y);
    const x1 = x0 + Math.round(w);
    const y1 = y0 + Math.round(h);
    for (let py = y0; py < y1; py++) {
      for (let px = x0; px < x1; px++) {
        this.px(px, py, color);
      }
    }
  }

  ellipse(cx: number, cy: number, rx: number, ry: number, color: string) {
    for (let py = Math.floor(cy - ry); py <= Math.ceil(cy + ry); py++) {
      for (let px = Math.floor(cx - rx); px <= Math.ceil(cx + rx); px++) {
        const dx = (px - cx) / rx;
        const dy = (py - cy) / ry;
        if (dx * dx + dy * dy <= 1) {
          this.px(px, py, color);
        }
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
      if (thickness <= 1) {
        this.px(x, y, color);
      } else {
        for (let oy = -r; oy <= r; oy++) {
          for (let ox = -r; ox <= r; ox++) {
            if (Math.abs(ox) + Math.abs(oy) <= r + 1) {
              this.px(x + ox, y + oy, color);
            }
          }
        }
      }
    }
  }

  outline(color = '#0b0a14') {
    const copy = this.data.slice();
    for (let y = 0; y < this.h; y++) {
      for (let x = 0; x < this.w; x++) {
        if (copy[y * this.w + x] !== null) continue;
        const hasN =
          (x > 0 && copy[y * this.w + (x - 1)] !== null) ||
          (x < this.w - 1 && copy[y * this.w + (x + 1)] !== null) ||
          (y > 0 && copy[(y - 1) * this.w + x] !== null) ||
          (y < this.h - 1 && copy[(y + 1) * this.w + x] !== null);
        if (hasN) {
          this.data[y * this.w + x] = color;
        }
      }
    }
  }

  blit(ctx: CanvasRenderingContext2D, ox: number, oy: number, whiteMask = false) {
    if (whiteMask) {
      ctx.fillStyle = '#fff9ec';
      for (let y = 0; y < this.h; y++) {
        for (let x = 0; x < this.w; x++) {
          if (this.data[y * this.w + x]) {
            ctx.fillRect(ox + x, oy + y, 1, 1);
          }
        }
      }
      return;
    }
    for (let y = 0; y < this.h; y++) {
      for (let x = 0; x < this.w; x++) {
        const c = this.data[y * this.w + x];
        if (c) {
          ctx.fillStyle = c;
          ctx.fillRect(ox + x, oy + y, 1, 1);
        }
      }
    }
  }
}

function drawSword(
  b: PixelBuf,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  pal: TierPalette,
  tier: number
) {
  const thick = tier >= 4 ? 2 : 1;
  if (tier >= 3) {
    b.line(x0, y0, x1, y1, pal.bladeGlow, thick + 1);
  }
  b.line(x0, y0, x1, y1, pal.blade, thick);
  // Bright edge highlight offset slightly upward/forward
  const dx = x1 - x0;
  const dy = y1 - y0;
  const len = Math.max(1, Math.hypot(dx, dy));
  const nx = -dy / len;
  const ny = dx / len;
  b.line(x0 + nx * 0.5, y0 + ny * 0.5, x1, y1, pal.bladeHi, 1);
  // Hilt & tsuba
  const tx = x0 + (dx / len) * 2;
  const ty = y0 + (dy / len) * 2;
  b.line(tx - nx * 2, ty - ny * 2, tx + nx * 2, ty + ny * 2, tier >= 4 ? '#ffe066' : pal.trim, 1);
  b.px(x0, y0, pal.hilt);
  b.px(x0 - dx / len, y0 - dy / len, pal.hilt);
  if (tier >= 5) {
    b.px(Math.round(tx + nx * 2), Math.round(ty + ny * 2), '#ffe066');
    b.px(Math.round(tx - nx * 2), Math.round(ty - ny * 2), '#ffe066');
  }
}

function drawPlayerPose(tier: number, pose: PlayerPose): PixelBuf {
  const pal = TIER_PALETTES[tier] ?? TIER_PALETTES[1];
  const b = new PixelBuf(36, 36);

  // Anchor: center x=16, foot y=33
  const bob =
    pose === 'idle1' ? 1 : pose === 'run1' || pose === 'run3' ? -1 : pose === 'hurt' ? 1 : 0;
  const lean =
    pose === 'dash'
      ? 4
      : pose === 'run0' || pose === 'run2'
        ? 2
        : pose === 'slash0' || pose === 'parry'
          ? 2
          : pose === 'slash1'
            ? 3
            : pose === 'hurt'
              ? -2
              : pose === 'block'
                ? -1
                : 0;

  const cx = 16 + lean;
  const footY = 33;
  const hipY = 24 + bob;
  const shY = 16 + bob;
  const headY = 11 + bob;

  // Flowing scarf behind shoulders (drawn first so body sits in front)
  const scarfWave =
    pose === 'dash'
      ? { len: 12, drop: 0 }
      : pose === 'run0' || pose === 'run2'
        ? { len: 10, drop: 1 }
        : pose === 'run1' || pose === 'run3'
          ? { len: 9, drop: 3 }
          : pose === 'idle1' || pose === 'block'
            ? { len: 6, drop: 5 }
            : pose === 'slash0' || pose === 'parry'
              ? { len: 11, drop: -1 }
              : { len: 7, drop: 3 };

  b.line(cx - 2, shY + 1, cx - 2 - scarfWave.len, shY + 1 + scarfWave.drop, pal.scarf, 2);
  b.line(
    cx - 3,
    shY + 3,
    cx - 2 - scarfWave.len + 2,
    shY + 3 + scarfWave.drop + 1,
    pal.scarfDark,
    1
  );

  // Legs / Hakama stance
  const coatDark = '#171d36';
  const coatMid = '#263357';
  const coatLight = '#3c4f82';
  const skin = '#f2d3b1';
  const sandal = '#d9cfb8';

  if (pose === 'run0') {
    b.line(cx - 1, hipY, cx - 6, footY - 1, coatDark, 2);
    b.line(cx + 1, hipY, cx + 6, footY, coatMid, 2);
  } else if (pose === 'run1') {
    b.line(cx, hipY, cx - 3, footY, coatDark, 2);
    b.line(cx + 1, hipY, cx + 2, footY - 1, coatMid, 2);
  } else if (pose === 'run2') {
    b.line(cx - 1, hipY, cx + 5, footY, coatDark, 2);
    b.line(cx, hipY, cx - 5, footY - 1, coatMid, 2);
  } else if (pose === 'run3') {
    b.line(cx, hipY, cx + 3, footY, coatMid, 2);
    b.line(cx - 1, hipY, cx - 2, footY - 1, coatDark, 2);
  } else if (pose === 'jump') {
    b.line(cx - 1, hipY, cx - 4, footY - 4, coatDark, 2);
    b.line(cx + 1, hipY, cx + 5, footY - 3, coatMid, 2);
  } else if (pose === 'fall') {
    b.line(cx - 1, hipY, cx - 3, footY - 1, coatDark, 2);
    b.line(cx + 2, hipY, cx + 4, footY - 4, coatMid, 2);
  } else if (pose === 'dash') {
    b.line(cx - 2, hipY, cx - 9, footY - 2, coatDark, 2);
    b.line(cx + 1, hipY, cx + 5, footY - 1, coatMid, 2);
  } else if (pose === 'slash0' || pose === 'slash1' || pose === 'parry') {
    b.line(cx - 2, hipY, cx - 6, footY, coatDark, 2);
    b.line(cx + 2, hipY, cx + 6, footY, coatMid, 2);
  } else if (pose === 'block') {
    b.line(cx - 1, hipY, cx - 5, footY, coatDark, 2);
    b.line(cx + 1, hipY, cx + 4, footY, coatMid, 2);
  } else {
    b.line(cx - 2, hipY, cx - 4, footY, coatDark, 2);
    b.line(cx + 2, hipY, cx + 4, footY, coatMid, 2);
  }

  // Foot wraps
  if (pose !== 'jump' && pose !== 'fall' && pose !== 'dash') {
    b.px(cx - 4, footY, sandal);
    b.px(cx + 4, footY, sandal);
  }

  // Haori torso coat
  b.rect(cx - 4, shY, 8, 9, coatMid);
  b.rect(cx - 4, shY, 2, 9, coatDark);
  b.rect(cx + 2, shY + 1, 2, 6, coatLight);
  // Flowing coat skirt
  b.rect(cx - 5, hipY - 1, 10, 4, coatMid);
  b.rect(cx - 5, hipY + 2, 10, 1, pal.trim);
  // Obi sash & neck scarf wrap
  b.rect(cx - 4, hipY - 2, 8, 2, '#6b2833');
  b.rect(cx - 3, shY - 1, 6, 2, pal.scarf);
  b.rect(cx - 3, shY, 4, 1, pal.scarfDark);

  // Head & shadowed face
  b.rect(cx - 3, headY, 6, 5, '#1a1826');
  b.rect(cx, headY + 1, 3, 3, skin);
  b.rect(cx - 1, headY + 2, 4, 2, '#1f1c2e'); // lower face mask
  // Sharp glowing eye glint
  b.px(cx + 2, headY + 1, tier >= 4 ? '#fff3a1' : pal.bladeHi);

  // Wide bamboo ronin kasa hat
  const hatY = headY;
  b.line(cx - 8, hatY, cx + 8, hatY, '#3d3026', 1);
  b.line(cx - 7, hatY - 1, cx + 7, hatY - 1, '#544334', 1);
  b.line(cx - 5, hatY - 2, cx + 5, hatY - 2, '#6e5844', 1);
  b.line(cx - 3, hatY - 3, cx + 3, hatY - 3, '#826952', 1);
  b.px(cx, hatY - 4, '#967c63');
  // Tier band accent on kasa hat
  b.line(cx - 4, hatY - 1, cx + 4, hatY - 1, pal.trim, 1);

  // Sword arm & Katana by pose (length grows subtly with stage tier!)
  const reach = 10 + tier * 1.4;
  if (pose === 'idle0' || pose === 'idle1') {
    b.rect(cx + 1, shY + 2, 3, 3, coatLight);
    b.px(cx + 3, shY + 4, skin);
    drawSword(b, cx + 3, shY + 5, cx + 3 - reach * 0.85, shY + 10, pal, tier);
  } else if (pose === 'run0' || pose === 'run1' || pose === 'run2' || pose === 'run3') {
    b.rect(cx, shY + 2, 3, 3, coatLight);
    drawSword(b, cx + 1, shY + 5, cx - reach * 0.9, shY + 1, pal, tier);
  } else if (pose === 'dash') {
    b.rect(cx + 2, shY + 2, 3, 2, coatLight);
    drawSword(b, cx + 4, shY + 3, cx - reach * 1.0, shY + 3, pal, tier);
  } else if (pose === 'jump') {
    drawSword(b, cx + 2, shY + 2, cx - reach * 0.7, shY - 5, pal, tier);
  } else if (pose === 'fall') {
    drawSword(b, cx + 2, shY + 2, cx - reach * 0.75, shY + 7, pal, tier);
  } else if (pose === 'slash0') {
    // High-to-low cleave follow-through forward
    b.rect(cx + 3, shY + 2, 3, 3, coatLight);
    b.px(cx + 5, shY + 3, skin);
    drawSword(b, cx + 5, shY + 3, cx + 5 + Math.min(13, reach), shY + 7, pal, tier);
  } else if (pose === 'slash1') {
    // Rising upward diagonal slash
    b.rect(cx + 3, shY, 3, 3, coatLight);
    b.px(cx + 5, shY + 1, skin);
    drawSword(b, cx + 5, shY + 1, cx + 5 + Math.min(13, reach), shY - 9, pal, tier);
  } else if (pose === 'block') {
    // Upright defensive guard stance right in front of body
    b.rect(cx + 3, shY + 1, 3, 4, coatLight);
    b.px(cx + 5, shY + 2, skin);
    drawSword(b, cx + 6, shY + 7, cx + 8, shY - 9, pal, tier);
    // Gleaming guard ward edge
    b.line(cx + 9, shY - 7, cx + 9, shY + 6, '#b8fff9', 1);
  } else if (pose === 'parry') {
    // Dramatic radiant riposte thrust
    b.rect(cx + 3, shY + 1, 4, 3, coatLight);
    b.px(cx + 6, shY + 2, skin);
    drawSword(b, cx + 6, shY + 2, cx + 6 + Math.min(14, reach + 2), shY - 3, pal, Math.max(4, tier));
  } else if (pose === 'hurt') {
    drawSword(b, cx + 1, shY + 4, cx + 8, shY + 11, pal, tier);
  }

  b.outline('#0c0b16');
  return b;
}

function drawBoss1(pose: BossPose): PixelBuf {
  // Lãng Nhân Hắc Thiết (44x46, foot y=43)
  const b = new PixelBuf(44, 46);
  const bob = pose === 'idle1' ? 1 : pose === 'stagger' ? 2 : 0;
  const cx = pose === 'attack' ? 23 : pose === 'stagger' ? 16 : 20;
  const footY = 43;
  const hipY = 30 + bob;
  const shY = 18 + bob;

  // Tattered dark cloak
  b.rect(cx - 10, shY + 2, 12, 22, '#22232f');
  b.line(cx - 9, shY + 3, cx - 14, footY - 4, '#2d2f3f', 3);
  b.rect(cx - 13, footY - 6, 4, 3, '#1a1b26');

  // Heavy legs
  b.line(cx - 3, hipY, cx - 6, footY, '#2b2d3c', 4);
  b.line(cx + 3, hipY, cx + 6, footY, '#3a3d52', 4);
  b.rect(cx - 8, footY - 3, 5, 3, '#535870');
  b.rect(cx + 4, footY - 3, 5, 3, '#686e8a');

  // Iron chest armor & tattered sash
  b.rect(cx - 7, shY, 14, 13, '#3b4054');
  b.rect(cx - 5, shY + 1, 10, 4, '#555c78');
  b.rect(cx - 7, hipY - 2, 14, 3, '#6e2328');
  // Iron pauldrons
  b.rect(cx - 10, shY, 5, 6, '#505670');
  b.rect(cx + 5, shY, 5, 6, '#646b8a');

  // Head & dark conical iron kasa hat with crimson crack
  const hy = shY - 6;
  b.rect(cx - 4, hy + 1, 8, 6, '#15151f');
  b.rect(cx - 10, hy + 1, 20, 2, '#3d4257');
  b.line(cx - 8, hy, cx + 8, hy, '#555c78', 1);
  b.line(cx - 5, hy - 1, cx + 5, hy - 1, '#6d7596', 1);
  b.line(cx - 2, hy - 2, cx + 2, hy - 2, '#868fb3', 1);
  // Glowing crimson eye slit
  b.rect(cx + 1, hy + 4, 3, 1, pose === 'windup' ? '#ffda66' : '#ff4040');

  // Heavy iron nodachi blade
  const bladeColor = pose === 'windup' ? '#ffae42' : '#9aa3b8';
  const bladeHi = pose === 'windup' ? '#fff3bf' : '#d8dfe9';
  if (pose === 'windup') {
    b.line(cx - 2, shY + 2, cx - 12, shY - 14, bladeColor, 3);
    b.line(cx - 1, shY + 1, cx - 11, shY - 14, bladeHi, 1);
  } else if (pose === 'attack') {
    b.line(cx + 5, shY + 4, cx + 20, shY + 10, '#ff5940', 3);
    b.line(cx + 5, shY + 3, cx + 20, shY + 9, '#fff3bf', 1);
  } else if (pose === 'stagger') {
    b.line(cx - 4, shY + 4, cx - 14, footY - 2, bladeColor, 2);
  } else {
    b.line(cx + 4, shY + 6, cx + 17, shY - 3, bladeColor, 2);
    b.line(cx + 4, shY + 5, cx + 17, shY - 4, bladeHi, 1);
  }

  b.outline('#090912');
  return b;
}

function drawBoss2(pose: BossPose): PixelBuf {
  // Hộ Vệ Huyết Giáp (50x52, foot y=49)
  const b = new PixelBuf(50, 52);
  const bob = pose === 'idle1' ? 1 : pose === 'stagger' ? 2 : 0;
  const cx = pose === 'attack' ? 26 : pose === 'stagger' ? 19 : 23;
  const footY = 49;
  const hipY = 34 + bob;
  const shY = 20 + bob;

  // Crimson cape
  b.rect(cx - 12, shY + 2, 14, 24, '#5e141f');
  b.rect(cx - 14, hipY - 2, 5, 13, '#821c2a');

  // Heavy greaves
  b.line(cx - 4, hipY, cx - 7, footY, '#3a1118', 5);
  b.line(cx + 4, hipY, cx + 7, footY, '#5e1923', 5);
  b.rect(cx - 9, footY - 4, 6, 4, '#b8860b');
  b.rect(cx + 4, footY - 4, 6, 4, '#e6b830');

  // Armored chest & layered crimson plates
  b.rect(cx - 9, shY, 18, 15, '#781d2a');
  b.rect(cx - 7, shY + 2, 14, 5, '#9e2636');
  b.rect(cx - 9, shY + 7, 18, 2, '#d4a024');
  b.rect(cx - 9, hipY - 2, 18, 4, '#361217');
  // Sode shoulder armor
  b.rect(cx - 13, shY - 1, 6, 9, '#942232');
  b.rect(cx - 13, shY - 1, 6, 2, '#e6b830');
  b.rect(cx + 7, shY - 1, 6, 9, '#b52b3e');
  b.rect(cx + 7, shY - 1, 6, 2, '#ffd43b');

  // Kabuto helmet & twin golden horns
  const hy = shY - 8;
  b.rect(cx - 6, hy, 12, 8, '#361217');
  b.rect(cx - 7, hy + 2, 14, 3, '#781d2a');
  b.line(cx - 5, hy, cx - 10, hy - 8, '#ffd43b', 2);
  b.line(cx + 5, hy, cx + 10, hy - 8, '#ffd43b', 2);
  b.px(cx, hy - 3, '#ffe066');
  b.rect(cx + 1, hy + 4, 4, 2, pose === 'windup' ? '#fff3bf' : '#ffaa33');

  // Broad halberd / naginata
  if (pose === 'windup') {
    b.line(cx - 3, shY + 6, cx - 14, shY - 14, '#8c6930', 2);
    b.rect(cx - 18, shY - 18, 6, 9, '#ff6b35');
    b.line(cx - 18, shY - 18, cx - 13, shY - 9, '#fff3bf', 1);
  } else if (pose === 'attack') {
    b.line(cx + 2, shY + 6, cx + 22, shY + 4, '#8c6930', 2);
    b.rect(cx + 18, shY - 2, 6, 12, '#ff4d4d');
    b.line(cx + 23, shY - 2, cx + 23, shY + 10, '#ffe066', 1);
  } else if (pose === 'stagger') {
    b.line(cx - 4, shY + 6, cx - 16, footY - 4, '#8c6930', 2);
  } else {
    b.line(cx + 4, shY + 12, cx + 18, shY - 10, '#8c6930', 2);
    b.rect(cx + 15, shY - 15, 5, 10, '#d8dee9');
    b.line(cx + 19, shY - 15, cx + 19, shY - 5, '#ff8787', 1);
  }

  b.outline('#0c070c');
  return b;
}

function drawBoss3(pose: BossPose): PixelBuf {
  // Dạ Xoa Lôi Trụ (56x58, foot y=55)
  const b = new PixelBuf(56, 58);
  const bob = pose === 'idle1' ? 1 : pose === 'stagger' ? 2 : 0;
  const cx = pose === 'attack' ? 30 : pose === 'stagger' ? 22 : 26;
  const footY = 55;
  const hipY = 38 + bob;
  const shY = 21 + bob;

  // Floating thunder drums ring behind shoulders
  const drums: [number, number][] = [
    [cx - 16, shY - 4],
    [cx - 10, shY - 11],
    [cx, shY - 13],
    [cx + 10, shY - 11],
    [cx + 16, shY - 4],
  ];
  for (const [dx, dy] of drums) {
    b.ellipse(dx, dy, 2.5, 2.5, '#ffd43b');
    b.px(dx, dy, '#4dabf7');
  }

  // Thick oni legs
  b.line(cx - 6, hipY, cx - 10, footY, '#23204a', 6);
  b.line(cx + 6, hipY, cx + 10, footY, '#332f6b', 6);
  b.rect(cx - 13, footY - 4, 8, 4, '#ffd43b');
  b.rect(cx + 6, footY - 4, 8, 4, '#ffd43b');

  // Hulking indigo oni torso
  b.rect(cx - 12, shY, 24, 18, '#363270');
  b.rect(cx - 10, shY + 2, 20, 7, '#4c4699');
  b.rect(cx - 12, hipY - 3, 24, 4, '#c99418');
  b.rect(cx - 5, shY + 8, 10, 4, '#4dabf7'); // thunder core stripe
  // Spiked shoulder plates
  b.rect(cx - 17, shY - 2, 7, 10, '#2a2657');
  b.rect(cx + 10, shY - 2, 7, 10, '#4c4699');
  b.line(cx - 15, shY - 2, cx - 19, shY - 8, '#ffe066', 2);
  b.line(cx + 14, shY - 2, cx + 19, shY - 8, '#ffe066', 2);

  // Oni demon head & huge curved gold horns
  const hy = shY - 9;
  b.rect(cx - 7, hy, 14, 9, '#2b2859');
  b.rect(cx - 5, hy + 2, 10, 5, '#433d87');
  b.line(cx - 6, hy + 1, cx - 13, hy - 8, '#ffe066', 2);
  b.line(cx + 6, hy + 1, cx + 13, hy - 8, '#ffe066', 2);
  b.rect(cx - 3, hy + 4, 3, 2, '#74c0fc');
  b.rect(cx + 2, hy + 4, 4, 2, pose === 'windup' ? '#ffffff' : '#ffe066');
  b.rect(cx + 1, hy + 7, 5, 1, '#fff3bf'); // tusks

  // Giant electric kanabo / thunder greatsword
  if (pose === 'windup') {
    b.line(cx - 6, shY + 4, cx - 18, shY - 14, '#74c0fc', 4);
    b.line(cx - 6, shY + 3, cx - 18, shY - 14, '#ffffff', 2);
  } else if (pose === 'attack') {
    b.line(cx + 6, shY + 6, cx + 25, shY + 12, '#4dabf7', 5);
    b.line(cx + 6, shY + 5, cx + 25, shY + 11, '#fff9db', 2);
  } else if (pose === 'stagger') {
    b.line(cx - 6, shY + 8, cx - 20, footY - 4, '#339af0', 4);
  } else {
    b.line(cx + 8, shY + 10, cx + 22, shY - 8, '#4dabf7', 4);
    b.line(cx + 8, shY + 9, cx + 22, shY - 9, '#e7f5ff', 1);
  }

  b.outline('#090814');
  return b;
}

function drawBoss4(pose: BossPose): PixelBuf {
  // Hỏa Ngục Tướng Quân (62x64, foot y=61)
  const b = new PixelBuf(62, 64);
  const bob = pose === 'idle1' ? 1 : pose === 'stagger' ? 2 : 0;
  const cx = pose === 'attack' ? 34 : pose === 'stagger' ? 24 : 29;
  const footY = 61;
  const hipY = 42 + bob;
  const shY = 23 + bob;

  // Blazing flame cape behind back
  b.rect(cx - 18, shY + 2, 18, 28, '#8a1c14');
  b.line(cx - 15, shY + 4, cx - 23, footY - 8, '#e8590c', 5);
  b.line(cx - 19, footY - 12, cx - 25, footY - 2, '#ffd43b', 2);
  b.line(cx - 12, shY - 2, cx - 16, shY - 12, '#ff6b35', 2);

  // Armored molten legs
  b.line(cx - 6, hipY, cx - 10, footY, '#241414', 6);
  b.line(cx + 6, hipY, cx + 10, footY, '#3d1f1f', 6);
  b.rect(cx - 14, footY - 5, 9, 5, '#592929');
  b.rect(cx + 6, footY - 5, 9, 5, '#e8590c');

  // Towering shogun armor
  b.rect(cx - 13, shY, 26, 20, '#361b1b');
  b.rect(cx - 10, shY + 3, 20, 8, '#542626');
  b.rect(cx - 4, shY + 5, 8, 8, '#ff6b35'); // furnace chest core
  b.rect(cx - 2, shY + 7, 4, 4, '#fff3bf');
  b.rect(cx - 13, hipY - 3, 26, 4, '#ffd43b');

  // Brazier pauldrons
  b.rect(cx - 19, shY - 2, 8, 11, '#4a2121');
  b.rect(cx - 18, shY - 6, 5, 5, '#ff6b35');
  b.rect(cx + 11, shY - 2, 8, 11, '#632c2c');
  b.rect(cx + 12, shY - 6, 5, 5, '#ff922b');
  b.px(cx + 14, shY - 8, '#ffe066');

  // Horned demon mask shogun helm
  const hy = shY - 11;
  b.rect(cx - 8, hy, 16, 11, '#291212');
  b.rect(cx - 9, hy + 3, 18, 4, '#592323');
  b.line(cx - 7, hy + 1, cx - 15, hy - 10, '#ff922b', 3);
  b.line(cx + 7, hy + 1, cx + 15, hy - 10, '#ff922b', 3);
  b.line(cx, hy, cx, hy - 9, '#ffd43b', 2);
  b.rect(cx + 1, hy + 5, 6, 2, pose === 'windup' ? '#ffffff' : '#ffdd57');

  // Colossal molten greatsword
  if (pose === 'windup') {
    b.line(cx - 4, shY + 4, cx - 22, shY - 18, '#ff6b35', 5);
    b.line(cx - 4, shY + 3, cx - 22, shY - 18, '#fff3bf', 2);
  } else if (pose === 'attack') {
    b.line(cx + 8, shY + 6, cx + 27, shY + 12, '#ff4d2e', 6);
    b.line(cx + 8, shY + 5, cx + 27, shY + 11, '#fff9db', 2);
  } else if (pose === 'stagger') {
    b.line(cx - 8, shY + 10, cx - 22, footY - 3, '#c92a2a', 5);
  } else {
    b.line(cx + 8, shY + 12, cx + 26, shY - 12, '#ff6b35', 5);
    b.line(cx + 8, shY + 11, cx + 26, shY - 13, '#ffe066', 2);
  }

  b.outline('#0c0606');
  return b;
}

function drawBoss5(pose: BossPose): PixelBuf {
  // Thiên Ma Kiếm Đế (68x70, foot y=67)
  const b = new PixelBuf(68, 70);
  const bob = pose === 'idle1' ? 1 : pose === 'stagger' ? 3 : 0;
  const cx = pose === 'attack' ? 37 : pose === 'stagger' ? 27 : 32;
  const footY = 67;
  const hipY = 46 + bob;
  const shY = 26 + bob;

  // Radiant broken celestial halo behind head
  const haloY = shY - 10;
  for (let a = 0; a < 360; a += 12) {
    if (a > 245 && a < 295) continue; // broken top gap!
    const rad = (a * Math.PI) / 180;
    b.px(cx + Math.cos(rad) * 18, haloY + Math.sin(rad) * 15, a % 24 === 0 ? '#fff3bf' : '#ffd43b');
  }

  // Sweeping violet-gold energy wings & orbiting phantom blades
  b.line(cx - 10, shY + 4, cx - 28, shY - 12, '#7048e8', 5);
  b.line(cx - 14, shY + 8, cx - 26, shY + 2, '#9c36b5', 3);
  b.line(cx + 10, shY + 4, cx + 28, shY - 12, '#7048e8', 5);
  b.line(cx + 14, shY + 8, cx + 26, shY + 2, '#9c36b5', 3);
  // Phantom floating swords
  b.line(cx - 23, shY - 16, cx - 23, shY - 3, '#e599f7', 1);
  b.line(cx + 23, shY - 16, cx + 23, shY - 3, '#e599f7', 1);
  b.line(cx - 27, shY + 2, cx - 21, shY + 14, '#ffe066', 1);

  // Obsidian imperial legs
  b.line(cx - 7, hipY, cx - 12, footY, '#140e24', 6);
  b.line(cx + 7, hipY, cx + 12, footY, '#23173d', 6);
  b.rect(cx - 15, footY - 5, 10, 5, '#ffd43b');
  b.rect(cx + 6, footY - 5, 10, 5, '#ffd43b');

  // Imperial obsidian-gold torso & abyssal core crystal
  b.rect(cx - 14, shY, 28, 22, '#1d1533');
  b.rect(cx - 12, shY + 2, 24, 9, '#312154');
  b.rect(cx - 14, shY, 28, 2, '#ffd43b');
  b.rect(cx - 14, hipY - 3, 28, 4, '#e599f7');
  b.ellipse(cx, shY + 11, 5, 6, '#ae3ec9');
  b.ellipse(cx, shY + 11, 2.5, 3.5, '#fff9db');

  // Winged pauldrons
  b.rect(cx - 20, shY - 2, 8, 12, '#2d1e4f');
  b.rect(cx - 20, shY - 2, 8, 2, '#ffe066');
  b.rect(cx + 12, shY - 2, 8, 12, '#3d286b');
  b.rect(cx + 12, shY - 2, 8, 2, '#ffe066');

  // Crowned Demon Emperor head
  const hy = shY - 12;
  b.rect(cx - 8, hy, 16, 12, '#171029');
  b.line(cx - 9, hy + 1, cx - 14, hy - 12, '#ffe066', 2);
  b.line(cx + 9, hy + 1, cx + 14, hy - 12, '#ffe066', 2);
  b.line(cx - 4, hy, cx - 6, hy - 9, '#fff3bf', 2);
  b.line(cx + 4, hy, cx + 6, hy - 9, '#fff3bf', 2);
  b.rect(cx - 4, hy + 5, 10, 2, pose === 'windup' ? '#ffffff' : '#ff85f5');

  // Monumental divine-demon greatsword
  if (pose === 'windup') {
    b.line(cx - 5, shY + 5, cx - 26, shY - 20, '#cc5de8', 5);
    b.line(cx - 5, shY + 4, cx - 26, shY - 20, '#ffffff', 2);
  } else if (pose === 'attack') {
    b.line(cx + 8, shY + 6, cx + 30, shY + 14, '#e599f7', 6);
    b.line(cx + 8, shY + 5, cx + 30, shY + 13, '#ffffff', 2);
  } else if (pose === 'stagger') {
    b.line(cx - 8, shY + 10, cx - 25, footY - 4, '#9c36b5', 5);
  } else {
    b.line(cx + 8, shY + 14, cx + 29, shY - 14, '#da77f2', 5);
    b.line(cx + 8, shY + 13, cx + 29, shY - 15, '#fff9db', 2);
  }

  b.outline('#07040d');
  return b;
}

function drawWave(reflected: boolean): PixelBuf {
  const b = new PixelBuf(22, 22);
  const outer = reflected ? '#3bc9db' : '#d9480f';
  const mid = reflected ? '#99e9f2' : '#ff922b';
  const core = reflected ? '#ffffff' : '#fff3bf';

  // Curved ground energy blade crescent facing right (+1)
  b.line(4, 20, 12, 12, outer, 4);
  b.line(12, 12, 10, 2, outer, 3);
  b.line(6, 20, 14, 12, mid, 3);
  b.line(14, 12, 12, 3, mid, 2);
  b.line(8, 20, 15, 12, core, 1);
  b.line(15, 12, 13, 4, core, 1);
  b.outline('#0b0a14');
  return b;
}

export function generateAllSprites(scene: Phaser.Scene) {
  if (scene.textures.exists(ATLAS_KEY)) return;

  type Entry = { key: string; buf: PixelBuf; white: boolean };
  const entries: Entry[] = [];

  for (let tier = 1; tier <= 5; tier++) {
    for (const pose of PLAYER_POSES) {
      const buf = drawPlayerPose(tier, pose);
      const key = `p_t${tier}_${pose}`;
      entries.push({ key, buf, white: false });
      entries.push({ key: `${key}_w`, buf, white: true });
    }
  }

  const drawers = [drawBoss1, drawBoss2, drawBoss3, drawBoss4, drawBoss5];
  for (let s = 1; s <= 5; s++) {
    const fn = drawers[s - 1];
    for (const pose of BOSS_POSES) {
      const buf = fn(pose);
      const key = `boss_${s}_${pose}`;
      entries.push({ key, buf, white: false });
      entries.push({ key: `${key}_w`, buf, white: true });
    }
  }

  entries.push({ key: 'wave_enemy', buf: drawWave(false), white: false });
  entries.push({ key: 'wave_reflect', buf: drawWave(true), white: false });

  // Shelf-pack with 1px padding so GPU filtering never bleeds adjacent frames
  const atlasW = 1024;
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
  if (!tex) return;
  const ctx = tex.getContext();
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, atlasW, atlasH);

  for (const p of placed) {
    p.entry.buf.blit(ctx, p.x, p.y, p.entry.white);
    tex.add(p.entry.key, 0, p.x, p.y, p.entry.buf.w, p.entry.buf.h);
  }
  tex.refresh();
}
