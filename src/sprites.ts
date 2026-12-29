import Phaser from 'phaser';
import { COMBO_ART, COMBO_MOTIONS } from './combo-visuals';
import type { ComboMotion } from './combos';
import { ENEMY_KINDS } from './enemies';
import { LOBBY_STATIONS } from './lobby';
import { drawLobbyStation, drawPortalRunes } from './sprites-lobby';
import { PixelBuf, SPRITE_DENSITY, mix, shade } from './pixel-buf';
import { createSpriteAtlas, type SpriteFrame } from './sprite-atlas';
import { SKIN_LIST, type SkinConfig } from './skins';
import { ENEMY_DRAWERS, ENEMY_POSES, type EnemyPose } from './sprites-enemies';
import type { WeaponId } from './types';
import { WEAPON_LIST } from './weapons';

export type { EnemyPose } from './sprites-enemies';
export { ENEMY_POSES } from './sprites-enemies';
import { BOSS_ATLAS_KEY, BOSS_POSES, generateBossSprites, type BossPose } from './sprites-bosses';
export type { BossPose };
export { BOSS_ATLAS_KEY, BOSS_POSES, generateBossSprites };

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
  | 'slashFollow'
  | 'landing'
  | 'charge'
  | 'skill'
  | 'windup_high'
  | 'windup_low'
  | 'skill_cast'
  | 'skill_slam'
  | 'air'
  | 'dashThrust'
  | 'block'
  | 'parry'
  | 'hurt'
  | `strike_${ComboMotion}`;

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
  'slashFollow',
  'landing',
  'charge',
  'skill',
  'windup_high',
  'windup_low',
  'skill_cast',
  'skill_slam',
  'air',
  'dashThrust',
  'block',
  'parry',
  'hurt',
  ...COMBO_MOTIONS.map((motion) => `strike_${motion}` as const),
];

export const ATLAS_KEY = 'sprites';
export const PLAYER_SCALE = 1.52 / SPRITE_DENSITY;

function drawWeapon(
  b: PixelBuf,
  weapon: WeaponId | null,
  x0: number,
  y0: number,
  angleRad: number,
  skin: SkinConfig,
  dualOffset = false
) {
  if (weapon === null) return;
  const dx = Math.cos(angleRad);
  const dy = Math.sin(angleRad);
  const nx = -dy;
  const ny = dx;

  if (weapon === 'sword') {
    const len = 18;
    const x1 = x0 + dx * len;
    const y1 = y0 + dy * len;
    b.line(x0 + dx * 2.5, y0 + dy * 2.5, x1 - dx, y1 - dy, '#7f93ad', 3);
    b.line(x0 + dx * 3 + nx * 0.6, y0 + dy * 3 + ny * 0.6, x1, y1, '#f4f9ff', 1);
    b.line(x0 + dx * 3 - nx * 0.6, y0 + dy * 3 - ny * 0.6, x1 - dx * 2, y1 - dy * 2, '#99e9f2', 1);
    b.px(x1 + dx * 1.2, y1 + dy * 1.2, '#ffffff');
    b.line(x0 - dx * 3, y0 - dy * 3, x0 - dx * 4 - nx * 5, y0 - dy * 4 - ny * 5, '#e75949', 1);
    b.line(x0 + dx * 2.5 - nx * 3.8, y0 + dy * 2.5 - ny * 3.8, x0 + dx * 2.5 + nx * 3.8, y0 + dy * 2.5 + ny * 3.8, '#e6c87a', 2);
    b.line(x0 - dx * 3, y0 - dy * 3, x0 + dx * 2, y0 + dy * 2, '#5c3c28', 2);
    b.px(x0 - dx * 3.5, y0 - dy * 3.5, '#ffd43b');
  } else if (weapon === 'greatsword') {
    const len = 23;
    const x1 = x0 + dx * len;
    const y1 = y0 + dy * len;
    b.line(x0 + dx * 3.5, y0 + dy * 3.5, x1 - dx * 1.5, y1 - dy * 1.5, '#41495c', 6);
    b.line(x0 + dx * 4, y0 + dy * 4, x1 - dx * 2, y1 - dy * 2, '#919eb5', 4);
    b.line(x0 + dx * 5, y0 + dy * 5, x1 - dx * 4.5, y1 - dy * 4.5, '#ff922b', 1);
    b.tri(x0 + dx * 10, y0 + dy * 10, x1 + nx * 4, y1 + ny * 4, x1 + dx * 1.5, y1 + dy * 1.5, '#bba988');
    b.line(x0 + dx * 4 + nx * 1.5, y0 + dy * 4 + ny * 1.5, x1 + nx * 4, y1 + ny * 4, '#fff3bf', 1);
    b.line(x0 + dx * 10, y0 + dy * 10, x1, y1, '#977040', 0.5);
    b.line(x0 + dx * 3.2 - nx * 5, y0 + dy * 3.2 - ny * 5, x0 + dx * 3.2 + nx * 5, y0 + dy * 3.2 + ny * 5, '#b87d2e', 2);
    b.line(x0 - dx * 4, y0 - dy * 4, x0 + dx * 2.5, y0 + dy * 2.5, '#3b2016', 2);
  } else if (weapon === 'spear') {
    // Long Eastern jade-tipped spear with crimson tassel
    const bx = x0 - dx * 9;
    const by = y0 - dy * 9;
    const tx = x0 + dx * 21;
    const ty = y0 + dy * 21;
    b.line(bx, by, tx - dx * 5, ty - dy * 5, '#6e4c32', 2);
    // Crimson tassel
    b.line(tx - dx * 6, ty - dy * 6, tx - dx * 7 - nx * 4, ty - dy * 7 - ny * 4, '#e03131', 2);
    // Broad jade-steel spearhead
    const baseX = tx - dx * 5, baseY = ty - dy * 5;
    b.tri(baseX + nx * 2.5, baseY + ny * 2.5, baseX - nx * 2.5, baseY - ny * 2.5, tx + dx * 4, ty + dy * 4, '#52b696');
    b.line(baseX, baseY, tx + dx * 3, ty + dy * 3, '#63e6be', 1.5);
    b.line(tx - dx * 3, ty - dy * 3, tx + dx * 4, ty + dy * 4, '#f8fffc', 1);
  } else if (weapon === 'bloodblade') {
    // Jagged crimson-obsidian cursed blade
    const len = 20;
    const x1 = x0 + dx * len;
    const y1 = y0 + dy * len;
    b.line(x0 + dx * 2, y0 + dy * 2, x1, y1, '#4a0e19', 4);
    for (const k of [6, 11, 15]) {
      b.tri(x0 + dx * k, y0 + dy * k, x0 + dx * (k + 4), y0 + dy * (k + 4), x0 + dx * (k + 4) - nx * 3.5, y0 + dy * (k + 4) - ny * 3.5, '#731628');
    }
    b.line(x0 + dx * 3, y0 + dy * 3, x1, y1, '#ff4d6d', 2);
    b.line(x0 + dx * 3 + nx * 0.9, y0 + dy * 3 + ny * 0.9, x1 + dx * 1.4, y1 + dy * 1.4, '#ffc9c9', 1);
    b.line(x0 + dx * 2.5 - nx * 4, y0 + dy * 2.5 - ny * 4, x0 + dx * 2.5 + nx * 4, y0 + dy * 2.5 + ny * 4, '#8a1c24', 2);
    b.px(x0 + dx * 2.5, y0 + dy * 2.5, '#ffe066');
    b.line(x0 - dx * 3.5, y0 - dy * 3.5, x0 + dx * 2, y0 + dy * 2, '#1f0b12', 2);
  } else if (weapon === 'scythe') {
    // Dark crescent scythe with ebony shaft and violet edge
    const bx = x0 - dx * 7;
    const by = y0 - dy * 7;
    const tx = x0 + dx * 18;
    const ty = y0 + dy * 18;
    b.line(bx, by, tx, ty, '#2c2536', 2);
    b.line(tx - dx * 4, ty - dy * 4, tx - dx * 5 - nx * 3.5, ty - dy * 5 - ny * 3.5, '#9c36b5', 1.5);
    const bladeMidX = tx - dx * 1 + nx * 8;
    const bladeMidY = ty - dy * 1 + ny * 8;
    const bladeTipX = tx - dx * 11 + nx * 13;
    const bladeTipY = ty - dy * 11 + ny * 13;
    b.tri(tx + dx * 1, ty + dy * 1, tx - dx * 3, ty - dy * 3, bladeMidX, bladeMidY, '#3f3054');
    b.tri(tx - dx * 3, ty - dy * 3, bladeMidX, bladeMidY, bladeTipX, bladeTipY, '#261b36');
    b.line(tx, ty, bladeMidX, bladeMidY, '#d0bfff', 1.5);
    b.line(bladeMidX, bladeMidY, bladeTipX, bladeTipY, '#f3d9fa', 1.2);
    b.px(bladeTipX, bladeTipY, '#ffffff');
    b.px(tx, ty, '#b197fc');
  } else if (weapon === 'hammer') {
    // Heavy iron-gold warhammer
    const bx = x0 - dx * 6;
    const by = y0 - dy * 6;
    const tx = x0 + dx * 18;
    const ty = y0 + dy * 18;
    b.line(bx, by, tx, ty, '#5c3c24', 2.5);
    b.line(tx - dx * 3 - nx * 7, ty - dy * 3 - ny * 7, tx - dx * 3 + nx * 7, ty - dy * 3 + ny * 7, '#3b4252', 7);
    b.line(tx - dx * 3 - nx * 6, ty - dy * 3 - ny * 6, tx - dx * 3 + nx * 6, ty - dy * 3 + ny * 6, '#7a889e', 5);
    b.line(tx - dx * 1 - nx * 6, ty - dy * 1 - ny * 6, tx - dx * 1 + nx * 6, ty - dy * 1 + ny * 6, '#dce7f2', 1.5);
    b.line(tx - dx * 3 - nx * 7.5, ty - dy * 3 - ny * 7.5, tx - dx * 3 - nx * 5.5, ty - dy * 3 - ny * 5.5, '#e6b84c', 3);
    b.line(tx - dx * 3 + nx * 5.5, ty - dy * 3 + ny * 5.5, tx - dx * 3 + nx * 7.5, ty - dy * 3 + ny * 7.5, '#e6b84c', 3);
    b.line(tx + dx * 1.5 - nx * 1.5, ty + dy * 1.5 - ny * 1.5, tx + dx * 1.5 + nx * 1.5, ty + dy * 1.5 + ny * 1.5, '#ffd43b', 2);
  } else {
    // Dualblades
    const len = 13;
    const ox = dualOffset ? -5 : 0;
    const oy = dualOffset ? 3 : 0;
    const x1 = x0 + ox + dx * len;
    const y1 = y0 + oy + dy * len;
    const midCol = skin.id === 'ironclad' ? '#ffd43b' : '#b197fc';
    b.tri(x0 + ox + dx, y0 + oy + dy, x1, y1, x0 + ox + dx * 8 - nx * 2.8, y0 + oy + dy * 8 - ny * 2.8, '#777196');
    b.line(x0 + ox + dx, y0 + oy + dy, x1, y1, '#6f7c99', 2);
    b.line(x0 + ox + dx * 1.5 + nx * 0.7, y0 + oy + dy * 1.5 + ny * 0.7, x1 + nx * 0.8, y1 + ny * 0.8, midCol, 1);
    b.line(x0 + ox + dx * 2 + nx * 1.1, y0 + oy + dy * 2 + ny * 1.1, x1 + dx, y1 + dy, '#f8f9ff', 1);
    b.line(x0 + ox - dx * 2, y0 + oy - dy * 2, x0 + ox + dx, y0 + oy + dy, '#3f224d', 1);
  }
}

function drawPlayerPose(skin: SkinConfig, weapon: WeaponId | null, pose: PlayerPose): PixelBuf {
  const b = new PixelBuf(80, 52);
  const strike = pose.startsWith('strike_') ? COMBO_ART[pose.slice(7) as ComboMotion] : undefined;
  const bob = strike?.crouch ?? (
    pose === 'idle1' ? 1
      : pose === 'run1' || pose === 'run3' || pose === 'windup_high' ? -1
        : pose === 'hurt' ? 1
          : pose === 'charge' || pose === 'windup_low' ? 2
            : pose === 'landing' ? 3
              : pose === 'skill_slam' ? 4
                : pose === 'slashFollow' ? 1
                  : 0);
  const lean = strike?.lean ?? (
    pose === 'dash' || pose === 'dashThrust' || pose === 'skill' || pose === 'skill_slam'
      ? 5
      : pose === 'skill_cast'
        ? 4
        : pose === 'run0' || pose === 'run2'
          ? 2
          : pose === 'slash0' || pose === 'slash2' || pose === 'slashFollow' || pose === 'parry'
            ? 3
            : pose === 'slash1'
              ? 2
              : pose === 'windup_high' || pose === 'windup_low'
                ? -3
                : pose === 'hurt' || pose === 'charge'
                  ? -2
                  : pose === 'block'
                    ? -1
                    : 0);

  const cx = 38 + lean;
  const footY = 48;
  const hipY = 34 + bob;
  const shY = 23 + bob;
  const headY = 14 + bob;

  const armorDeep = shade(skin.armorDark, 0.72);
  const armorSpec = mix(skin.armorLight, '#ffffff', 0.45);
  const capeFold = shade(skin.capeDark, 0.7);
  const capeHi = mix(skin.capeLight, '#ffffff', 0.25);

  const capeLen =
    strike ? 15
      : pose === 'skill_cast' ? 19
        : pose === 'dash' || pose === 'dashThrust' || pose === 'skill' || pose === 'skill_slam'
          ? 18
          : pose === 'run0' || pose === 'run2' || pose === 'slash2' || pose === 'windup_high' || pose === 'windup_low'
            ? 15
            : pose === 'air' || pose === 'jump'
              ? 12
              : 10;
  const capeDrop = pose === 'dash' || pose === 'dashThrust' ? 2 : pose === 'jump' ? 7 : pose === 'idle1' ? 13 : 11;
  b.tri(cx - 2, shY + 1, cx - 3 - capeLen, shY + capeDrop + 1, cx - 5 - capeLen * 0.55, shY + capeDrop + 11, capeFold);
  b.tri(cx - 2, shY + 1, cx - 2 - capeLen, shY + capeDrop - 1, cx - 4 - capeLen * 0.4, shY + capeDrop + 7, skin.capeDark);
  b.tri(cx - 1, shY, cx - 1 - capeLen * 0.85, shY + capeDrop - 2, cx - 2 - capeLen * 0.3, shY + capeDrop + 4, skin.capeLight);
  b.line(cx - 2, shY, cx - 1 - capeLen * 0.75, shY + capeDrop - 2, capeHi, 1);

  if (weapon === 'dualblades' && pose !== 'block') {
    const offAng = strike?.offHandAngle ?? (
      pose === 'dashThrust' || pose === 'skill' || pose === 'skill_cast'
        ? 0.05
        : pose === 'slash0' || pose === 'charge' || pose === 'windup_high'
          ? -2.3
          : pose === 'windup_low'
            ? 2.85
            : pose === 'skill_slam'
              ? 1.15
              : pose === 'slash1'
                ? 0.35
                : pose === 'slash2' || pose === 'parry'
                  ? -0.25
                  : 2.55);
    drawWeapon(b, weapon, cx - 3, shY + 5, offAng, skin, true);
  }

  const drawLeg = (x1: number, y1: number, x2: number, y2: number, col: string, hi: string) => {
    b.line(x1, y1, x2, y2, armorDeep, 5);
    b.line(x1 + 0.6, y1, x2 + 0.6, y2, col, 3);
    b.rect((x1 + x2) * 0.5 - 1, (y1 + y2) * 0.5 - 1, 3, 2, hi);
    b.rect(x2 - 2, y2 - 2, 5, 2, hi);
  };

  if (strike) {
    drawLeg(cx - 2, hipY, cx - strike.stride, footY - 1, skin.armorDark, skin.armorMid);
    drawLeg(cx + 2, hipY, cx + strike.stride, footY, skin.armorMid, skin.armorLight);
  } else if (pose === 'run0') {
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
  } else if (pose === 'dash' || pose === 'dashThrust' || pose === 'skill' || pose === 'skill_cast' || pose === 'skill_slam') {
    drawLeg(cx - 2, hipY, cx - 12, footY - 2, skin.armorDark, skin.armorMid);
    drawLeg(cx + 1, hipY, cx + 7, footY - 1, skin.armorMid, skin.armorLight);
  } else if (pose === 'slash0' || pose === 'slash1' || pose === 'slash2' || pose === 'parry' || pose === 'charge' || pose === 'windup_high' || pose === 'windup_low') {
    drawLeg(cx - 2, hipY, cx - 8, footY, skin.armorDark, skin.armorMid);
    drawLeg(cx + 2, hipY, cx + 8, footY, skin.armorMid, skin.armorLight);
  } else if (pose === 'block') {
    drawLeg(cx - 1, hipY, cx - 6, footY, skin.armorDark, skin.armorMid);
    drawLeg(cx + 1, hipY, cx + 6, footY, skin.armorMid, skin.armorLight);
  } else {
    drawLeg(cx - 2, hipY, cx - 5, footY, skin.armorDark, skin.armorMid);
    drawLeg(cx + 2, hipY, cx + 5, footY, skin.armorMid, skin.armorLight);
  }

  b.gradRect(cx - 6, shY, 12, 11, skin.armorDark, skin.armorMid, skin.armorLight);
  b.line(cx + 1, shY + 1, cx + 1, shY + 8, armorSpec, 1);
  b.rect(cx - 6, hipY - 2, 12, 3, skin.capeDark);
  b.rect(cx - 2, hipY - 2, 4, 3, '#ffe066');
  b.rect(cx - 6, hipY + 1, 5, 5, skin.armorDark);
  b.rect(cx + 1, hipY + 1, 5, 5, skin.armorMid);
  b.rect(cx - 9, shY - 1, 5, 6, skin.armorDark);
  b.rect(cx + 4, shY - 1, 5, 6, skin.armorMid);
  b.rect(cx + 5, shY, 3, 4, skin.armorLight);

  b.gradRect(cx - 5, headY, 10, 9, skin.armorDark, skin.armorMid, skin.armorLight);
  if (skin.id === 'knight') {
    b.rect(cx - 4, headY + 1, 9, 7, skin.armorMid);
    b.rect(cx + 1, headY + 1, 4, 6, skin.armorLight);
    b.rect(cx, headY + 4, 5, 2, '#0e1320');
    b.px(cx + 2, headY + 4, skin.visorGlow);
    b.px(cx + 4, headY + 4, skin.visorGlow);
    b.line(cx - 1, headY - 1, cx - 7, headY - 5, skin.crest, 3);
  } else if (skin.id === 'rogue') {
    b.tri(cx - 6, headY + 6, cx + 5, headY + 3, cx - 8, headY - 6, skin.armorDark);
    b.rect(cx - 2, headY + 2, 7, 6, '#0f101a');
    b.rect(cx - 1, headY + 5, 6, 3, skin.capeDark);
    b.px(cx + 2, headY + 3, skin.visorGlow);
    b.px(cx + 4, headY + 3, skin.visorGlow);
  } else {
    b.line(cx - 3, headY + 1, cx - 9, headY + 6, skin.capeDark, 4);
    b.line(cx - 2, headY, cx - 8, headY + 4, skin.capeLight, 2);
    b.gradRect(cx - 5, headY, 10, 9, skin.armorDark, skin.armorMid, skin.armorLight);
    b.rect(cx, headY + 4, 5, 1, '#0e0a08');
    b.px(cx + 2, headY + 4, skin.visorGlow);
    b.line(cx - 4, headY, cx - 8, headY - 6, '#ffe066', 2);
    b.line(cx + 3, headY, cx + 7, headY - 6, '#ffe066', 2);
  }

  // Metal bevels, cloth stitching and rivets are drawn on the half-pixel grid.
  b.line(cx - 8, shY - 0.5, cx - 4, shY - 0.5, armorSpec, 0.5);
  b.line(cx + 4.5, shY + 4, cx + 8, shY + 3, armorDeep, 0.5);
  b.line(cx - 5, shY + 3.5, cx - 3.5, shY + 8.5, armorSpec, 0.5);
  b.line(cx - 1, hipY - 0.5, cx + 2, hipY - 0.5, '#faf2aa', 0.5);
  for (const offset of [-3.5, 3.5]) {
    b.rect(cx + offset, shY + 3.5, 0.5, 0.5, armorSpec);
    b.rect(cx + offset, hipY + 3.5, 0.5, 1, skin.armorLight);
  }
  b.line(cx - 1, headY + 1.5, cx + 4, headY + 1.5, armorSpec, 0.5);
  b.line(cx - 2 - capeLen * 0.4, shY + capeDrop + 3, cx - capeLen * 0.62, shY + capeDrop + 1, capeHi, 0.5);

  if (strike) {
    const handX = cx + strike.handX;
    const handY = shY + strike.handY;
    b.line(cx + 5, shY + 3, handX, handY, armorDeep, 3);
    b.line(cx + 5, shY + 2.5, handX, handY, skin.armorLight, 1.5);
    drawWeapon(b, weapon, handX, handY, strike.bladeAngle, skin);
    b.rect(handX - 1.5, handY - 1, 2, 2, skin.armorLight);
  } else if (pose === 'idle0' || pose === 'idle1') {
    drawWeapon(b, weapon, cx + 4, shY + 7, weapon === 'greatsword' || weapon === 'hammer' ? 2.48 : weapon === 'spear' ? -0.18 : 2.32, skin);
  } else if (pose === 'run0' || pose === 'run1' || pose === 'run2' || pose === 'run3') {
    drawWeapon(b, weapon, cx + 3, shY + 6, weapon === 'spear' ? -0.05 : -2.85, skin);
  } else if (pose === 'dash') {
    drawWeapon(b, weapon, cx + 5, shY + 5, Math.PI, skin);
  } else if (pose === 'dashThrust' || pose === 'skill') {
    drawWeapon(b, weapon, cx + 8, shY + 4, 0.0, skin);
  } else if (pose === 'jump') {
    drawWeapon(b, weapon, cx + 4, shY + 3, -2.1, skin);
  } else if (pose === 'fall') {
    drawWeapon(b, weapon, cx + 4, shY + 4, 2.05, skin);
  } else if (pose === 'charge') {
    drawWeapon(b, weapon, cx - 4, shY + 2, -2.4, skin);
  } else if (pose === 'windup_high') {
    drawWeapon(b, weapon, cx - 4, shY - 3, -2.35, skin);
  } else if (pose === 'windup_low') {
    drawWeapon(b, weapon, cx - 5, shY + 8, 2.75, skin);
  } else if (pose === 'skill_cast') {
    drawWeapon(b, weapon, cx + 9, shY + 2, -0.25, skin);
  } else if (pose === 'skill_slam') {
    drawWeapon(b, weapon, cx + 8, shY + 9, 1.25, skin);
  } else if (pose === 'slash0') {
    drawWeapon(b, weapon, cx + 8, shY + 4, 0.25, skin);
  } else if (pose === 'slash1') {
    drawWeapon(b, weapon, cx + 7, shY + 1, -0.82, skin);
  } else if (pose === 'slash2') {
    drawWeapon(b, weapon, cx + 7, shY + 5, 0.58, skin);
  } else if (pose === 'slashFollow') {
    drawWeapon(b, weapon, cx + 7, shY + 8, 1.16, skin);
  } else if (pose === 'landing') {
    drawWeapon(b, weapon, cx + 5, shY + 6, 2.6, skin);
  } else if (pose === 'air') {
    drawWeapon(b, weapon, cx + 5, shY + 2, 0.92, skin);
  } else if (pose === 'block') {
    drawWeapon(b, weapon, cx + 8, shY + 10, -1.48, skin);
    b.line(cx + 12, shY - 7, cx + 12, shY + 10, '#a5f3fc', 2);
  } else if (pose === 'parry') {
    drawWeapon(b, weapon, cx + 8, shY + 2, -0.22, skin);
  } else {
    drawWeapon(b, weapon, cx + 3, shY + 7, 1.15, skin);
  }

  if (weapon === null) {
    // Preview-only unarmed stance: same body and a visible glove at the grip.
    b.line(cx + 6, shY + 3, cx + 12, shY + 7, armorDeep, 4);
    b.line(cx + 6, shY + 2, cx + 12, shY + 6, skin.armorMid, 2);
    b.rect(cx + 11, shY + 6, 3, 3, skin.armorLight);
  }
  b.rimLight(skin.visorGlow, 0.32);
  b.outline('#07070f');
  return b;
}

function drawSavepoint(lit: boolean): PixelBuf {
  const b = new PixelBuf(36, 56);
  b.gradRect(4, 46, 28, 7, '#222838', '#3c455c', '#576482');
  b.gradRect(8, 40, 20, 6, '#282f42', '#47516b', '#627091');
  b.gradRect(11, 16, 14, 24, '#242938', '#424b63', '#5c6a8a');
  b.tri(11, 16, 25, 16, 18, 7, lit ? '#8ce99a' : '#3d4559');
  if (lit) {
    b.line(18, 12, 18, 37, '#5ef2ff', 2);
    b.ellipse(18, 11, 8, 9, '#ff922b');
    b.ellipse(18, 10, 6, 7, '#ffe066');
    b.ellipse(18, 9, 3, 5, '#e6fcf5');
    b.rect(10, 18, 16, 3, '#e6c87a');
  } else {
    b.line(18, 14, 18, 36, '#1a1e2b', 2);
    b.rect(10, 18, 16, 3, '#2d3447');
  }
  b.rimLight(lit ? '#ffe066' : '#7484a3', lit ? 0.42 : 0.18);
  b.outline('#090912');
  return b;
}

function drawChest(opened: boolean): PixelBuf {
  const b = new PixelBuf(34, 26);
  b.gradRect(4, 12, 26, 12, '#4a2f1d', '#734a2e', '#99653f');
  b.rect(4, 12, 26, 2, '#e6c87a');
  b.rect(4, 21, 26, 3, '#2e1d12');
  if (opened) {
    b.rect(4, 5, 26, 7, '#5c3921');
    b.rect(6, 7, 22, 4, '#2b190d');
    b.ellipse(17, 11, 6, 3, '#ffe066');
  } else {
    b.gradRect(4, 7, 26, 6, '#5c3921', '#855635', '#ad7247');
    b.rect(14, 10, 6, 6, '#ffe066');
    b.px(16, 13, '#5c3921');
  }
  b.outline('#0b0705');
  return b;
}

function drawSummonTotem(): PixelBuf {
  const b = new PixelBuf(46, 74);
  // Heavy stone base pedestal
  b.gradRect(4, 62, 38, 10, '#1f2230', '#383d54', '#525878');
  b.gradRect(9, 54, 28, 8, '#232538', '#3e425e', '#595f85');
  // Carved dark obelisk shaft with purple-crimson summoning runes
  b.tri(12, 54, 34, 54, 28, 18, '#232036');
  b.tri(18, 54, 34, 54, 23, 18, '#3f3a5c');
  b.tri(14, 18, 32, 18, 23, 6, '#342c4f');
  b.line(23, 24, 23, 50, '#ae3ec9', 3);
  b.line(23, 26, 23, 48, '#f06595', 1);
  b.rect(16, 31, 14, 2, '#da77f2');
  b.rect(18, 41, 10, 2, '#da77f2');
  // Orbiting stone horns
  b.tri(9, 28, 14, 24, 7, 14, '#36324d');
  b.tri(37, 28, 32, 24, 39, 14, '#4c466b');
  // Floating summoning crystal above spire
  b.ellipse(23, 11, 6, 7, '#ae3ec9');
  b.ellipse(23, 10, 4, 5, '#ff8787');
  b.ellipse(23, 9, 2, 3, '#fff5f5');
  b.rimLight('#e599f7', 0.34);
  b.outline('#090612');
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
    b.outline('#090d1a');
    return b;
  }
  if (kind === 'kiwave') {
    const b = new PixelBuf(32, 34);
    b.line(4, 28, 20, 17, '#3bc9db', 6);
    b.line(20, 17, 12, 4, '#63e6be', 5);
    b.line(10, 26, 26, 17, '#e6fcf5', 2);
    b.outline('#07131a');
    return b;
  }
  if (kind === 'bloodwave') {
    const b = new PixelBuf(36, 42);
    b.line(6, 38, 22, 21, '#8a1c24', 7);
    b.line(22, 21, 14, 4, '#c92a2a', 6);
    b.line(10, 37, 25, 21, '#ff6b6b', 4);
    b.line(15, 35, 29, 21, '#ffe3e3', 2);
    b.outline('#120508');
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
  if (kind === 'bolt' || kind === 'shadowdart') {
    const b = new PixelBuf(24, 12);
    b.line(2, 6, 19, 6, kind === 'shadowdart' ? '#9c36b5' : '#ff6b35', 4);
    b.line(4, 6, 20, 6, kind === 'shadowdart' ? '#e599f7' : '#ffe066', 2);
    b.tri(16, 2, 23, 6, 16, 10, '#fff9db');
    b.outline('#1a0806');
    return b;
  }
  if (kind === 'darkorb') {
    const b = new PixelBuf(22, 22);
    b.ellipse(11, 11, 8, 8, '#5f3dc4');
    b.ellipse(11, 11, 5, 5, '#da77f2');
    b.ellipse(11, 11, 2.5, 2.5, '#f8f0ff');
    b.outline('#0c0514');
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
  if (!scene.textures.exists(ATLAS_KEY)) {
    const entries: SpriteFrame[] = [];

    for (const skin of SKIN_LIST) {
      entries.push({ key: `preview_${skin.id}_grip`, buf: drawPlayerPose(skin, null, 'idle0') });
      for (const weapon of WEAPON_LIST) {
        for (const pose of PLAYER_POSES) {
          const buf = drawPlayerPose(skin, weapon.id, pose);
          const key = `p_${skin.id}_${weapon.id}_${pose}`;
          entries.push({ key, buf });
        }
      }
    }

    for (const kind of ENEMY_KINDS) {
      const fn = ENEMY_DRAWERS[kind];
      for (const pose of ENEMY_POSES) {
        const buf = fn(pose);
        const key = `enemy_${kind}_${pose}`;
        entries.push({ key, buf });
      }
    }

    for (const { id } of LOBBY_STATIONS) {
      entries.push({ key: `lobby_${id}`, buf: drawLobbyStation(id) });
    }

    entries.push({ key: 'lobby_forge_strike', buf: drawLobbyStation('forge', true) });
    entries.push({ key: 'lobby_portal_runes', buf: drawPortalRunes() });
    entries.push({ key: 'savepoint_off', buf: drawSavepoint(false) });
    entries.push({ key: 'savepoint_on', buf: drawSavepoint(true) });
    entries.push({ key: 'chest_closed', buf: drawChest(false) });
    entries.push({ key: 'chest_open', buf: drawChest(true) });
    const totemBuf = drawSummonTotem();
    entries.push({ key: 'totem_active', buf: totemBuf });

    for (const k of [
      'moonwave',
      'kiwave',
      'bloodwave',
      'quake',
      'ember',
      'ironwave',
      'lavawave',
      'purplewave',
      'shadowdart',
      'darkorb',
      'bolt',
    ]) {
      entries.push({ key: `proj_${k}`, buf: drawProj(k) });
    }

    createSpriteAtlas(scene, ATLAS_KEY, entries);
  }

  // Generate separate boss atlas so both stay comfortably under GPU limits
  generateBossSprites(scene);
}
