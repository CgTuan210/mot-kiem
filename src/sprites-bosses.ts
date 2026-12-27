import Phaser from 'phaser';
import { PixelBuf } from './pixel-buf';
import type { BossId } from './types';

export type BossPose = 'idle0' | 'idle1' | 'windup' | 'attack' | 'stagger' | 'special';
export const BOSS_POSES: BossPose[] = ['idle0', 'idle1', 'windup', 'attack', 'stagger', 'special'];
export const BOSS_ATLAS_KEY = 'sprites_bosses';

function drawRustKnight(pose: BossPose): PixelBuf {
  const b = new PixelBuf(76, 78);
  const bob = pose === 'idle1' ? 1 : pose === 'stagger' ? 2 : 0;
  const cx = pose === 'attack' ? 41 : pose === 'stagger' ? 29 : 36;
  const footY = 74;
  const hipY = 51 + bob;
  const shY = 28 + bob;
  b.tri(cx - 10, shY + 1, cx - 26, footY - 10, cx - 4, footY - 12, '#1f2924');
  b.tri(cx - 8, shY + 3, cx - 22, footY - 14, cx - 2, footY - 15, '#2f3d35');
  b.line(cx - 6, hipY, cx - 11, footY, '#382a23', 7);
  b.line(cx + 6, hipY, cx + 11, footY, '#593e31', 7);
  b.rect(cx - 15, footY - 6, 10, 6, '#6e5647');
  b.rect(cx + 6, footY - 6, 10, 6, '#876754');
  b.gradRect(cx - 15, shY, 30, 23, '#3b2e29', '#5c4942', '#82675a');
  b.rect(cx - 15, shY + 11, 30, 3, '#2b221e');
  b.rect(cx - 15, hipY - 3, 30, 4, '#241c1a');
  b.rect(cx - 11, shY + 2, 7, 4, '#4b7a40');
  b.rect(cx + 5, shY + 14, 7, 3, '#5c8f4f');
  b.rect(cx - 22, shY - 3, 11, 13, '#423632');
  b.rect(cx + 11, shY - 2, 11, 13, '#785e52');
  const hy = shY - 14;
  b.gradRect(cx - 8, hy, 16, 14, '#38302d', '#5c4e48', '#826e64');
  b.rect(cx + 1, hy + 6, 6, 2, '#100f14');
  b.rect(cx + 2, hy + 6, 4, 1, pose === 'windup' ? '#ffe066' : '#7ce8ff');
  if (pose === 'special') {
    // Shield stance raised tall
    b.rect(cx + 8, shY - 6, 13, 34, '#3d4759');
    b.rect(cx + 10, shY - 4, 9, 30, '#6a7a96');
    b.rect(cx + 8, shY - 6, 13, 3, '#e6c87a');
    b.rect(cx + 8, shY + 25, 13, 3, '#e6c87a');
    b.line(cx + 14, shY, cx + 14, shY + 22, '#ffe066', 2);
  } else {
    const drawBlade = (x0: number, y0: number, x1: number, y1: number) => {
      b.line(x0, y0, x1, y1, '#5d6773', 6);
      b.line(x0, y0, x1, y1, '#9aa5b5', 3);
      b.line(x0, y0 - 1, x1, y1 - 1, pose === 'windup' ? '#ffe066' : '#e6f4ff', 1);
    };
    if (pose === 'windup') drawBlade(cx - 6, shY + 5, cx - 25, shY - 22);
    else if (pose === 'attack') drawBlade(cx + 10, shY + 9, cx + 32, shY + 15);
    else if (pose === 'stagger') drawBlade(cx - 7, shY + 9, cx - 23, footY - 4);
    else drawBlade(cx + 10, shY + 12, cx + 28, shY - 15);
  }
  b.rimLight('#a5f3fc', 0.22);
  b.outline('#09080f');
  return b;
}

function drawSwordSpirit(pose: BossPose): PixelBuf {
  const b = new PixelBuf(78, 82);
  const hover = pose === 'idle1' ? -2 : pose === 'stagger' ? 3 : 0;
  const cx = pose === 'attack' ? 43 : pose === 'stagger' ? 32 : 39;
  const shY = 26 + hover;
  // Floating spectral jade-cyan sword aura behind back
  const angles = [-1.9, -1.1, -0.5, 0.2];
  for (const ang of angles) {
    const ox = Math.cos(ang) * 20;
    const oy = Math.sin(ang) * 20;
    b.line(cx + ox * 0.4, shY + 10 + oy * 0.4, cx + ox * 1.45, shY + 10 + oy * 1.45, '#3bc9db', 2);
    b.px(cx + ox * 1.5, shY + 10 + oy * 1.5, '#ffffff');
  }
  // Tattered levitating Eastern Taoist-swordsman robes
  b.tri(cx - 12, shY + 2, cx + 12, shY + 2, cx - 18, 76 + hover, '#103b45');
  b.tri(cx - 9, shY + 2, cx + 10, shY + 2, cx + 17, 74 + hover, '#1e5e69');
  b.rect(cx - 4, shY + 2, 8, 36, '#66d9e8');
  b.rect(cx - 11, shY + 16, 22, 4, '#e6c87a');
  // Floating ribbon sashes
  b.line(cx - 8, shY + 3, cx - 26, shY - 6 + hover, '#a5f3fc', 2);
  b.line(cx + 8, shY + 3, cx + 22, shY + 16 + hover, '#63e6be', 2);
  // Straw-hatted spectral sage head
  const hy = shY - 12;
  b.gradRect(cx - 6, hy + 2, 12, 11, '#121821', '#212d3d', '#3a4e69');
  b.px(cx + 1, hy + 7, pose === 'windup' ? '#ffe066' : '#66d9e8');
  b.px(cx + 4, hy + 7, pose === 'windup' ? '#ffe066' : '#66d9e8');
  // Wide conical Eastern bamboo hat
  b.tri(cx - 22, hy + 2, cx + 22, hy + 2, cx, hy - 12, '#3a4f59');
  b.tri(cx - 18, hy + 2, cx + 18, hy + 2, cx, hy - 9, '#6a8b99');
  // Spirit Jian Blade
  if (pose === 'windup') b.line(cx - 4, shY + 6, cx - 26, shY - 18, '#e6fcf5', 3);
  else if (pose === 'attack' || pose === 'special') {
    b.line(cx + 6, shY + 6, cx + 34, shY + 6, '#ffffff', 3);
    b.line(cx + 4, shY + 7, cx + 32, shY + 7, '#66d9e8', 2);
  } else if (pose === 'stagger') b.line(cx - 5, shY + 12, cx - 22, 66, '#74c0fc', 2);
  else b.line(cx + 8, shY + 10, cx + 28, shY - 14, '#c5f6fa', 2);
  b.rimLight('#99e9f2', 0.34);
  b.outline('#07131a');
  return b;
}

function drawRedExecutioner(pose: BossPose): PixelBuf {
  const b = new PixelBuf(82, 82);
  const bob = pose === 'idle1' ? 1 : pose === 'stagger' ? 2 : 0;
  const cx = pose === 'attack' ? 44 : pose === 'stagger' ? 31 : 39;
  const footY = 78;
  const hipY = 53 + bob;
  const shY = 28 + bob;
  b.rect(cx - 18, shY + 4, 22, 34, '#4d0f17');
  b.rect(cx - 16, footY - 20, 13, 13, '#8a1c24');
  b.line(cx - 7, hipY, cx - 12, footY, '#261414', 8);
  b.line(cx + 7, hipY, cx + 12, footY, '#421e1e', 8);
  b.rect(cx - 17, footY - 6, 11, 6, '#5c524f');
  b.rect(cx + 7, footY - 6, 11, 6, '#7a6c67');
  b.gradRect(cx - 17, shY, 34, 26, '#361a1d', '#632026', '#912d36');
  b.rect(cx - 17, hipY - 4, 34, 5, '#241819');
  b.rect(cx - 5, hipY - 4, 10, 5, '#ff6b35');
  b.rect(cx - 2, hipY - 3, 4, 3, '#fff3bf');
  b.line(cx - 13, shY + 2, cx + 13, hipY - 5, '#96a0b0', 2);
  b.line(cx + 13, shY + 2, cx - 13, hipY - 5, '#646e7d', 2);
  b.rect(cx - 24, shY - 2, 11, 13, '#6e1923');
  b.rect(cx + 13, shY - 2, 11, 13, '#b02835');
  const hy = shY - 15;
  b.tri(cx - 11, hy + 15, cx + 11, hy + 15, cx - 4, hy - 8, '#7a1620');
  b.tri(cx - 2, hy + 15, cx + 10, hy + 15, cx - 2, hy - 5, '#c22937');
  b.rect(cx - 5, hy + 6, 12, 7, '#120a0d');
  b.rect(cx + 1, hy + 8, 4, 2, pose === 'windup' ? '#ffffff' : '#ff922b');
  b.rect(cx - 3, hy + 8, 3, 2, pose === 'windup' ? '#ffffff' : '#ff922b');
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
  if (pose === 'windup' || pose === 'special') drawAxe(cx - 3, shY + 9, cx - 20, shY - 14);
  else if (pose === 'attack') drawAxe(cx + 3, shY + 8, cx + 27, shY + 14);
  else if (pose === 'stagger') drawAxe(cx - 5, shY + 9, cx - 21, footY - 12);
  else drawAxe(cx + 6, shY + 18, cx + 24, shY - 8);
  b.rimLight('#ff922b', 0.26);
  b.outline('#0c0506');
  return b;
}

function drawLavaColossus(pose: BossPose): PixelBuf {
  const b = new PixelBuf(88, 84);
  const bob = pose === 'idle1' ? 1 : pose === 'stagger' ? 3 : 0;
  const cx = pose === 'attack' ? 46 : pose === 'stagger' ? 38 : 42;
  const footY = 80;
  const shY = 24 + bob;
  // Massive stone pillar legs with lava seams
  b.gradRect(cx - 22, 52 + bob, 16, 26, '#211c1c', '#3b302e', '#52403b');
  b.gradRect(cx + 6, 52 + bob, 16, 26, '#211c1c', '#3b302e', '#52403b');
  b.line(cx - 14, 58, cx - 12, 74, '#ff6b35', 2);
  b.line(cx + 14, 58, cx + 16, 74, '#ff6b35', 2);
  // Broad obsidian hull with glowing molten furnace core
  b.gradRect(cx - 25, shY, 50, 32, '#1f1818', '#382a28', '#59423d');
  b.ellipse(cx, shY + 16, 9, 9, pose === 'special' || pose === 'stagger' ? '#fff3bf' : '#ff6b35');
  b.ellipse(cx, shY + 16, 5, 5, '#fff9db');
  // Jagged volcanic shoulder crags
  b.tri(cx - 32, shY + 8, cx - 14, shY + 2, cx - 26, shY - 12, '#473632');
  b.tri(cx + 32, shY + 8, cx + 14, shY + 2, cx + 26, shY - 12, '#59413b');
  // Cracked magma-visor head embedded low between shoulders
  b.gradRect(cx - 10, shY - 11, 20, 14, '#241b1b', '#40302e', '#614842');
  b.rect(cx - 6, shY - 5, 12, 3, '#ff922b');
  b.rect(cx - 4, shY - 5, 8, 2, pose === 'windup' ? '#ffffff' : '#fff3bf');
  // Enormous boulder fists
  if (pose === 'windup') {
    b.rect(cx - 36, shY - 14, 16, 18, '#3d2c28');
    b.rect(cx + 20, shY - 14, 16, 18, '#543c35');
  } else if (pose === 'attack') {
    b.rect(cx + 16, footY - 22, 22, 20, '#593e36');
    b.line(cx + 18, footY - 14, cx + 36, footY - 14, '#ff922b', 3);
  } else {
    b.rect(cx - 38, shY + 16, 16, 22, '#302322');
    b.rect(cx + 22, shY + 16, 16, 22, '#4d3832');
  }
  b.rimLight('#ff922b', 0.25);
  b.outline('#0c0606');
  return b;
}

function drawShadowKing(pose: BossPose): PixelBuf {
  const b = new PixelBuf(82, 82);
  const bob = pose === 'idle1' ? 1 : pose === 'stagger' ? 2 : 0;
  const cx = pose === 'attack' ? 45 : pose === 'stagger' ? 32 : 39;
  const footY = 78;
  const shY = 26 + bob;
  // Trailing ink-shadow tendrils
  b.tri(cx - 4, shY + 2, cx - 32, shY + 10, cx - 22, footY - 12, '#0d0917');
  b.tri(cx - 4, shY + 2, cx - 26, shY + 20, cx - 14, footY - 4, '#21133b');
  b.line(cx - 6, shY + 4, cx - 32, shY + 10, '#da77f2', 1);
  // Agile obsidian samurai silhouette
  b.line(cx - 5, 50 + bob, cx - 10, footY, '#140f21', 6);
  b.line(cx + 5, 50 + bob, cx + 10, footY, '#261c3d', 6);
  b.gradRect(cx - 11, shY, 22, 24, '#0f0a1a', '#211538', '#392561');
  b.rect(cx - 11, shY + 14, 22, 3, '#c92a2a');
  // Floating crescent shadow crown & slit mask
  const hy = shY - 13;
  b.rect(cx - 6, hy, 12, 12, '#0c0814');
  b.rect(cx - 2, hy + 2, 7, 8, '#f0eaf5');
  b.px(cx + 1, hy + 5, pose === 'special' ? '#66d9e8' : '#ff4d6d');
  b.px(cx + 3, hy + 5, pose === 'special' ? '#66d9e8' : '#ff4d6d');
  b.line(cx - 8, hy, cx - 16, hy - 10, '#da77f2', 2);
  b.line(cx + 8, hy, cx + 16, hy - 10, '#da77f2', 2);
  // Twin shadow katanas
  if (pose === 'special') {
    // Counter stance crossed blades
    b.line(cx - 10, shY + 16, cx + 18, shY - 4, '#da77f2', 3);
    b.line(cx + 10, shY + 16, cx - 12, shY - 6, '#e599f7', 2);
  } else if (pose === 'windup') {
    b.line(cx - 4, shY + 6, cx - 26, shY - 14, '#e599f7', 2);
    b.line(cx + 4, shY + 10, cx - 18, shY + 18, '#da77f2', 2);
  } else if (pose === 'attack') {
    b.line(cx + 6, shY + 4, cx + 36, shY + 6, '#ffffff', 3);
    b.line(cx + 4, shY + 12, cx + 30, shY + 18, '#da77f2', 2);
  } else {
    b.line(cx + 8, shY + 12, cx + 28, shY - 10, '#c2c8e6', 2);
    b.line(cx - 6, shY + 14, cx - 22, shY + 28, '#9c36b5', 2);
  }
  b.rimLight('#e599f7', 0.28);
  b.outline('#05030a');
  return b;
}

function drawDarkLord(pose: BossPose): PixelBuf {
  const b = new PixelBuf(92, 86);
  const bob = pose === 'idle1' ? 1 : pose === 'stagger' ? 2 : 0;
  const cx = pose === 'attack' ? 49 : pose === 'stagger' ? 37 : 44;
  const footY = 82;
  const shY = 31 + bob;
  const wingLift =
    pose === 'idle0' ? -17 : pose === 'idle1' ? 2 : pose === 'windup' || pose === 'special' ? -25 : pose === 'attack' ? -7 : 7;
  const wingSpread = pose === 'windup' || pose === 'special' ? 38 : pose === 'attack' ? 33 : 31;
  b.tri(cx - 8, shY + 5, cx - wingSpread, shY + wingLift, cx - wingSpread + 5, shY + 20, '#1a0c2c');
  b.tri(cx - 10, shY + 7, cx - wingSpread + 5, shY + wingLift + 3, cx - 21, shY + 22, '#3c1861');
  b.line(cx - 8, shY + 5, cx - wingSpread, shY + wingLift, '#e03131', 2);
  b.tri(cx + 8, shY + 5, cx + wingSpread, shY + wingLift, cx + wingSpread - 5, shY + 20, '#1a0c2c');
  b.tri(cx + 10, shY + 7, cx + wingSpread - 5, shY + wingLift + 3, cx + 21, shY + 22, '#3c1861');
  b.line(cx + 8, shY + 5, cx + wingSpread, shY + wingLift, '#e03131', 2);
  b.tri(cx - 14, shY + 2, cx + 14, shY + 2, cx - 20, footY, '#140b24');
  b.tri(cx - 12, shY + 2, cx + 12, shY + 2, cx + 19, footY, '#251340');
  b.rect(cx - 6, shY + 2, 12, 46, '#591028');
  b.gradRect(cx - 14, shY + 2, 28, 24, '#1a102e', '#2c194a', '#442670');
  b.rect(cx - 14, shY + 1, 28, 3, '#c92a2a');
  b.ellipse(cx, shY + 13, 5, 6, pose === 'special' ? '#ff4d6d' : '#ae3ec9');
  b.ellipse(cx, shY + 13, 2, 3, '#f3d9fa');
  b.rect(cx - 20, shY - 2, 9, 12, '#2e1d4d');
  b.rect(cx + 11, shY - 2, 9, 12, '#472a75');
  const hy = shY - 14;
  b.rect(cx - 7, hy, 14, 13, '#0e071a');
  b.rect(cx - 9, hy + 1, 18, 3, '#e599f7');
  b.line(cx - 7, hy + 1, cx - 16, hy - 14, '#ffe066', 2);
  b.line(cx + 7, hy + 1, cx + 16, hy - 14, '#ffe066', 2);
  b.line(cx, hy, cx, hy - 10, '#e599f7', 2);
  b.rect(cx - 4, hy + 6, 3, 2, pose === 'windup' ? '#ffffff' : '#ff4d6d');
  b.rect(cx + 2, hy + 6, 3, 2, pose === 'windup' ? '#ffffff' : '#ff4d6d');
  const drawScythe = (hx: number, hy0: number, tx: number, ty: number, dir: number) => {
    b.line(hx, hy0, tx, ty, '#525963', 3);
    b.line(tx, ty, tx + dir * 15, ty + 4, '#da77f2', 4);
    b.line(tx + dir * 15, ty + 4, tx + dir * 22, ty + 18, '#ae3ec9', 3);
    b.line(tx, ty, tx + dir * 16, ty + 3, '#f8f0ff', 1);
  };
  if (pose === 'windup' || pose === 'special') drawScythe(cx - 5, shY + 15, cx - 19, shY - 16, 1);
  else if (pose === 'attack') drawScythe(cx + 3, shY + 10, cx + 26, shY + 14, 1);
  else if (pose === 'stagger') drawScythe(cx - 7, shY + 12, cx - 25, footY - 10, -1);
  else drawScythe(cx + 7, shY + 30, cx + 24, shY - 14, 1);
  b.rimLight('#da77f2', 0.24);
  b.outline('#07040d');
  return b;
}

const BOSS_DRAWERS: Record<BossId, (p: BossPose) => PixelBuf> = {
  rust_knight: drawRustKnight,
  sword_spirit: drawSwordSpirit,
  red_executioner: drawRedExecutioner,
  lava_colossus: drawLavaColossus,
  shadow_king: drawShadowKing,
  dark_lord: drawDarkLord,
};

export function generateBossSprites(scene: Phaser.Scene) {
  if (scene.textures.exists(BOSS_ATLAS_KEY)) return;
  type Entry = { key: string; buf: PixelBuf; white: boolean };
  const entries: Entry[] = [];
  for (const id of Object.keys(BOSS_DRAWERS) as BossId[]) {
    const fn = BOSS_DRAWERS[id];
    for (const pose of BOSS_POSES) {
      const buf = fn(pose);
      const key = `boss_${id}_${pose}`;
      entries.push({ key, buf, white: false });
      entries.push({ key: `${key}_w`, buf, white: true });
    }
  }

  const atlasW = 2048;
  const pad = 1;
  let cx = pad;
  let cy = pad;
  let rowH = 0;
  const placed: { entry: Entry; x: number; y: number }[] = [];
  for (const entry of entries) {
    if (cx + entry.buf.w + pad > atlasW) {
      cx = pad;
      cy += rowH + pad;
      rowH = 0;
    }
    placed.push({ entry, x: cx, y: cy });
    cx += entry.buf.w + pad;
    if (entry.buf.h > rowH) rowH = entry.buf.h;
  }

  const atlasH = Math.max(64, cy + rowH + pad);
  const tex = scene.textures.createCanvas(BOSS_ATLAS_KEY, atlasW, atlasH);
  if (!tex) throw new Error(`Không thể tạo boss atlas (${atlasW}x${atlasH})`);
  const ctx = tex.getContext();
  if (!ctx) throw new Error(`Không thể lấy context 2D cho boss atlas (${atlasW}x${atlasH})`);
  ctx.imageSmoothingEnabled = false;
  const img = ctx.createImageData(atlasW, atlasH);
  for (const p of placed) {
    p.entry.buf.blitToImageData(img.data, atlasW, p.x, p.y, p.entry.white);
    tex.add(p.entry.key, 0, p.x, p.y, p.entry.buf.w, p.entry.buf.h);
  }
  ctx.putImageData(img, 0, 0);
  tex.refresh();
}
