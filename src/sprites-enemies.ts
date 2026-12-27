import { PixelBuf } from './pixel-buf';
import type { EnemyKind } from './types';

export type EnemyPose = 'idle0' | 'idle1' | 'windup' | 'attack' | 'stagger';
export const ENEMY_POSES: EnemyPose[] = ['idle0', 'idle1', 'windup', 'attack', 'stagger'];

function drawEnemyGrunt(pose: EnemyPose): PixelBuf {
  const b = new PixelBuf(46, 48);
  const bob = pose === 'idle1' ? 1 : pose === 'stagger' ? 2 : 0;
  const cx = pose === 'attack' ? 25 : pose === 'stagger' ? 19 : 22;
  const footY = 44;
  const hipY = 31 + bob;
  const shY = 21 + bob;
  b.tri(cx - 2, shY + 1, cx - 12, shY + 7, cx - 8, shY + 14, '#6e1d27');
  b.line(cx - 2, hipY, cx - 5, footY, '#333b4a', 4);
  b.line(cx + 2, hipY, cx + 5, footY, '#495469', 4);
  b.gradRect(cx - 5, shY, 10, 11, '#3b4252', '#5e6b82', '#8191ab');
  b.rect(cx - 5, hipY - 2, 10, 2, '#5c3b28');
  b.px(cx, hipY - 2, '#e6c87a');
  b.line(cx - 2.5, shY + 2.5, cx + 3.5, shY + 4.5, '#b7c5d8', 0.5);
  b.line(cx - 2.5, shY + 5.5, cx + 3.5, shY + 7.5, '#9aabc1', 0.5);
  b.rect(cx - 8, shY, 4, 4, '#3b4252');
  b.rect(cx + 4, shY, 4, 4, '#707e99');
  b.gradRect(cx - 4, shY - 8, 8, 8, '#3b4252', '#68768f', '#97a6bf');
  b.rect(cx + 1, shY - 4, 4, 2, '#0e111a');
  b.px(cx + 2, shY - 4, pose === 'windup' ? '#ffe066' : '#ff8787');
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
  b.rect(cx - 9, shY - 3, 5, 11, '#523424');
  b.px(cx - 8, shY - 5, '#ff8787');
  b.px(cx - 6, shY - 6, '#ffe066');
  b.tri(cx - 6, shY + 1, cx + 6, shY + 1, cx - 9, footY - 4, '#1b3d34');
  b.line(cx - 2, hipY, cx - 4, footY, '#262b26', 3);
  b.line(cx + 2, hipY, cx + 4, footY, '#394039', 3);
  b.gradRect(cx - 5, shY, 10, 11, '#1b3d34', '#2d6354', '#408a74');
  b.line(cx - 4, shY + 1, cx + 4, hipY - 1, '#6e4c32', 2);
  b.tri(cx - 6, shY + 1, cx + 5, shY, cx - 5, shY - 10, '#18362e');
  b.rect(cx - 2, shY - 6, 6, 6, '#101417');
  b.px(cx + 1, shY - 3, pose === 'windup' ? '#ffe066' : '#a9e34b');
  b.px(cx + 3, shY - 3, pose === 'windup' ? '#ffe066' : '#a9e34b');
  const bx = cx + (pose === 'attack' ? 11 : 9);
  b.line(bx - 1, shY - 8, bx + 3, shY + 2, '#9e6b3b', 2);
  b.line(bx + 3, shY + 2, bx - 1, shY + 12, '#9e6b3b', 2);
  const pull = pose === 'windup' ? -5 : 0;
  b.line(bx - 1, shY - 8, bx + pull, shY + 2, '#dce4eb', 1);
  b.line(bx - 1, shY + 12, bx + pull, shY + 2, '#dce4eb', 1);
  if (pose === 'windup') {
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
  b.line(cx - 2, hipY, cx - 5, footY, '#2e3440', 4);
  b.line(cx + 2, hipY, cx + 5, footY, '#444c5c', 4);
  b.gradRect(cx - 6, shY, 12, 13, '#3c4352', '#5f6b82', '#8291ab');
  b.rect(cx - 9, shY - 1, 5, 6, '#3c4352');
  b.rect(cx + 4, shY - 1, 5, 6, '#7585a1');
  b.gradRect(cx - 5, shY - 9, 10, 9, '#373e4d', '#5c6980', '#8fa0bd');
  b.rect(cx + 1, shY - 5, 4, 2, '#10141e');
  b.px(cx + 2, shY - 5, '#74c0fc');
  if (pose === 'attack') b.line(cx + 2, shY + 5, cx + 25, shY + 5, '#dce4eb', 2);
  else b.line(cx - 4, shY + 14, cx - 4, shY - 14, '#7d889c', 2);
  if (pose === 'stagger') {
    b.rect(cx + 2, shY + 10, 10, 14, '#364054');
    b.line(cx + 2, shY + 10, cx + 12, shY + 10, '#e6c87a', 1);
  } else {
    const sx = cx + (pose === 'attack' ? 8 : 6);
    b.rect(sx, shY - 2, 10, 22, '#2d374a');
    b.rect(sx + 1, shY - 1, 8, 20, '#4f5d78');
    b.rect(sx + 2, shY, 3, 18, '#7a8cb0');
    b.rect(sx, shY - 2, 10, 2, '#e6c87a');
    b.rect(sx, shY + 18, 10, 2, '#e6c87a');
    b.rect(sx + 8, shY - 2, 2, 22, '#e6c87a');
    b.line(sx + 4, shY + 2, sx + 4, shY + 14, '#ffe066', 1);
    b.line(sx + 1, shY + 7, sx + 7, shY + 7, '#ffe066', 1);
    b.line(sx + 1.5, shY + 1.5, sx + 6.5, shY + 3.5, '#c7d2ee', 0.5);
    b.line(sx + 1.5, shY + 11.5, sx + 6.5, shY + 13.5, '#9eabca', 0.5);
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
  b.tri(cx - 2, shY, cx - 18, shY + (pose === 'attack' ? -2 : 4), cx - 13, shY + 11, '#c92a2a');
  b.line(cx - 2, shY, cx - 17, shY + (pose === 'attack' ? -2 : 3), '#ff8787', 1);
  if (pose === 'attack') {
    b.line(cx - 2, hipY, cx - 12, footY - 2, '#1f1629', 3);
    b.line(cx + 2, hipY, cx + 8, footY, '#352245', 3);
  } else {
    b.line(cx - 2, hipY, cx - 6, footY, '#1f1629', 3);
    b.line(cx + 2, hipY, cx + 7, footY, '#352245', 3);
  }
  b.gradRect(cx - 4, shY, 9, 10, '#181121', '#2f203d', '#4c3463');
  b.tri(cx - 5, shY + 1, cx + 4, shY, cx - 5, shY - 8, '#1a1224');
  b.rect(cx - 1, shY - 5, 6, 5, '#0b0812');
  b.px(cx + 2, shY - 3, pose === 'windup' ? '#ffffff' : '#ff4d4f');
  b.px(cx + 4, shY - 3, pose === 'windup' ? '#ffffff' : '#ff4d4f');
  if (pose === 'windup') b.line(cx + 2, shY + 5, cx - 10, shY + 8, '#ff8787', 2);
  else if (pose === 'attack') {
    b.line(cx + 4, shY + 3, cx + 19, shY + 1, '#fff3bf', 2);
    b.line(cx + 4, shY + 4, cx + 18, shY + 2, '#ff4d4f', 1);
  } else b.line(cx + 4, shY + 5, cx + 14, shY + 8, '#c2c8d6', 2);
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
  b.tri(cx - 8, shY + 2, cx - 20, footY - 8, cx - 4, footY - 8, '#2b181c');
  b.line(cx - 5, hipY, cx - 9, footY, '#2c2224', 6);
  b.line(cx + 5, hipY, cx + 9, footY, '#473638', 6);
  b.rect(cx - 13, footY - 5, 9, 5, '#594842');
  b.rect(cx + 5, footY - 5, 9, 5, '#786055');
  b.gradRect(cx - 13, shY, 26, 20, '#362728', '#5e403d', '#875c54');
  b.ellipse(cx, shY + 10, 4, 4, '#ff6b35');
  b.ellipse(cx, shY + 10, 2, 2, '#fff3bf');
  b.rect(cx - 13, hipY - 3, 26, 4, '#241b1a');
  b.rect(cx - 19, shY - 2, 9, 10, '#362728');
  b.rect(cx + 10, shY - 2, 9, 10, '#78524a');
  b.line(cx - 15, shY - 2, cx - 20, shY - 10, '#dce4eb', 2);
  b.line(cx + 15, shY - 2, cx + 20, shY - 10, '#dce4eb', 2);
  const hy = shY - 11;
  b.gradRect(cx - 7, hy, 14, 11, '#2d2324', '#4f3e3b', '#755c56');
  b.line(cx - 6, hy + 1, cx - 12, hy - 6, '#e6c87a', 2);
  b.line(cx + 6, hy + 1, cx + 12, hy - 6, '#e6c87a', 2);
  b.rect(cx - 2, hy + 5, 7, 2, '#120a0a');
  b.px(cx + 1, hy + 5, pose === 'windup' ? '#ffffff' : '#ff922b');
  b.px(cx + 4, hy + 5, pose === 'windup' ? '#ffffff' : '#ff922b');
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

// ---- 4 New Tactical Enemy Archetypes ----
function drawEnemyMage(pose: EnemyPose): PixelBuf {
  const b = new PixelBuf(48, 52);
  const bob = pose === 'idle1' ? -1 : pose === 'stagger' ? 2 : 0;
  const cx = pose === 'stagger' ? 20 : 23;
  const footY = 48;
  const shY = 20 + bob;
  // Flowing purple-obsidian Eastern mystic robes
  b.tri(cx - 7, shY + 2, cx + 7, shY + 2, cx - 12, footY - 2, '#1f1136');
  b.tri(cx - 6, shY + 2, cx + 6, shY + 2, cx + 10, footY - 2, '#361c5c');
  b.rect(cx - 2, shY + 2, 4, 24, '#9c36b5');
  b.rect(cx - 6, shY + 14, 12, 3, '#e6c87a');
  // Tall pointed mystic hat & veiled face
  b.rect(cx - 9, shY - 2, 18, 3, '#2d164d');
  b.tri(cx - 6, shY - 2, cx + 6, shY - 2, cx - 2, shY - 15, '#462278');
  b.rect(cx - 4, shY - 1, 8, 6, '#0b0714');
  b.px(cx, shY + 2, pose === 'windup' ? '#ffffff' : '#da77f2');
  b.px(cx + 2, shY + 2, pose === 'windup' ? '#ffffff' : '#da77f2');
  // Rune staff + orbiting dark orb
  const sx = cx + (pose === 'attack' ? 12 : 10);
  b.line(sx, shY - 11, sx, footY - 2, '#69492f', 2);
  b.ellipse(sx, shY - 12, 4, 4, pose === 'windup' ? '#ff6b6b' : '#da77f2');
  b.ellipse(sx, shY - 12, 2, 2, '#f8f0ff');
  b.rimLight('#da77f2', 0.28);
  b.outline('#090512');
  return b;
}

function drawEnemyAssassin(pose: EnemyPose): PixelBuf {
  const b = new PixelBuf(48, 48);
  const crouch = pose === 'windup' ? 3 : pose === 'attack' ? 2 : 0;
  const cx = pose === 'attack' ? 27 : pose === 'stagger' ? 18 : 22;
  const footY = 44;
  const hipY = 30 + crouch;
  const shY = 20 + crouch;
  // Twin shadow scarf tails
  b.tri(cx - 2, shY, cx - 18, shY + 2, cx - 14, shY + 12, '#132a36');
  b.line(cx - 2, shY, cx - 18, shY + 2, '#66d9e8', 1);
  b.line(cx - 2, hipY, cx - 6, footY, '#10141f', 3);
  b.line(cx + 2, hipY, cx + 6, footY, '#1e283b', 3);
  b.gradRect(cx - 4, shY, 9, 10, '#0f1624', '#1d2d44', '#314969');
  // White crescent mask
  b.tri(cx - 5, shY + 1, cx + 4, shY, cx - 5, shY - 8, '#10141f');
  b.rect(cx, shY - 6, 5, 6, '#e6edf5');
  b.px(cx + 2, shY - 4, pose === 'windup' ? '#ff4d4f' : '#66d9e8');
  b.px(cx + 4, shY - 4, pose === 'windup' ? '#ff4d4f' : '#66d9e8');
  // Reverse-grip curved cyan blades
  if (pose === 'windup') {
    b.line(cx - 1, shY + 4, cx - 12, shY - 4, '#66d9e8', 2);
  } else if (pose === 'attack') {
    b.line(cx + 4, shY + 2, cx + 21, shY + 3, '#e6fcf5', 2);
    b.line(cx + 3, shY + 6, cx + 19, shY + 9, '#66d9e8', 2);
  } else {
    b.line(cx + 4, shY + 6, cx + 15, shY + 11, '#99e9f2', 2);
  }
  b.rimLight('#66d9e8', 0.25);
  b.outline('#070b12');
  return b;
}

function drawEnemyFlyer(pose: EnemyPose): PixelBuf {
  const b = new PixelBuf(48, 38);
  const wingUp = pose === 'idle0' || pose === 'windup' ? -10 : pose === 'attack' ? 8 : 2;
  const cx = 24;
  const cy = 20;
  // Wide leathery bat-demon wings
  b.tri(cx - 4, cy, cx - 22, cy + wingUp, cx - 16, cy + 12, '#2d143d');
  b.line(cx - 4, cy, cx - 22, cy + wingUp, '#ff6b6b', 2);
  b.tri(cx + 4, cy, cx + 22, cy + wingUp, cx + 16, cy + 12, '#2d143d');
  b.line(cx + 4, cy, cx + 22, cy + wingUp, '#ff6b6b', 2);
  // Horned floating torso & glowing core
  b.ellipse(cx, cy, 6, 8, '#411b59');
  b.ellipse(cx, cy + 1, 3, 4, pose === 'windup' ? '#ffe066' : '#f783ac');
  b.line(cx - 3, cy - 6, cx - 7, cy - 12, '#e6c87a', 2);
  b.line(cx + 3, cy - 6, cx + 7, cy - 12, '#e6c87a', 2);
  b.px(cx - 2, cy - 3, '#fff3bf');
  b.px(cx + 2, cy - 3, '#fff3bf');
  b.rimLight('#f783ac', 0.24);
  b.outline('#08040e');
  return b;
}

function drawEnemyWarden(pose: EnemyPose): PixelBuf {
  const b = new PixelBuf(52, 56);
  const bob = pose === 'idle1' ? 1 : pose === 'stagger' ? 2 : 0;
  const cx = pose === 'stagger' ? 21 : 25;
  const footY = 52;
  const shY = 21 + bob;
  // Golden-jade sacred guardian robes
  b.tri(cx - 9, shY + 2, cx + 9, shY + 2, cx - 13, footY - 2, '#1c403c');
  b.tri(cx - 7, shY + 2, cx + 7, shY + 2, cx + 12, footY - 2, '#2d635c');
  b.rect(cx - 4, shY + 2, 8, 28, '#c9a252');
  b.rect(cx - 2, shY + 2, 4, 28, '#ffe066');
  // Floating protective halo behind head
  if (pose !== 'stagger') {
    b.ellipse(cx, shY - 6, 9, 9, '#63e6be');
    b.ellipse(cx, shY - 6, 6, 6, '#132422');
  }
  // Ornate crowned helm
  b.gradRect(cx - 5, shY - 10, 10, 10, '#4f4634', '#9c834c', '#e6c87a');
  b.rect(cx - 1, shY - 6, 6, 2, '#0e1414');
  b.px(cx + 2, shY - 6, pose === 'windup' ? '#ffffff' : '#63e6be');
  // Ritual Bell Staff
  const sx = cx + 11;
  b.line(sx, shY - 10, sx, footY - 2, '#7d6338', 2);
  b.rect(sx - 4, shY - 14, 8, 6, '#ffe066');
  b.px(sx, shY - 11, '#e6fcf5');
  b.rimLight('#63e6be', 0.28);
  b.outline('#091210');
  return b;
}

function drawFrostWolf(pose: EnemyPose): PixelBuf {
  const b = new PixelBuf(54, 41);
  const y = pose === 'windup' ? 25 : pose === 'attack' ? 19 : pose === 'idle1' ? 22 : 21;
  b.line(13, y + 6, 4, y - 3, '#617c9e', 5);
  b.ellipse(25, y, 15, 8, '#617f9b');
  b.ellipse(26, y - 4, 13, 4, '#edf9ff');
  b.line(16, y + 5, 12, 35, '#92acc1', 4);
  b.line(22, y + 6, 25, 35, '#526887', 3);
  b.line(34, y + 4, 37, 35, '#edf9ff', 4);
  b.ellipse(39, y - 3, 8, 7, '#b7cede');
  b.line(36, y - 7, 34, y - 14, '#8fb8cb', 3);
  b.rect(43, y - 2, 8, 5, '#92a9bb');
  b.rect(44, y - 6, 2, 2, '#75f2ff');
  for (const x of [17, 21, 25, 29, 33]) {
    b.line(x, y - 3.5, x - 1.5, y + 0.5, '#b7d1e4', 0.5);
  }
  b.line(43, y + 1, 48, y + 0.5, '#d2e7f2', 0.5);
  b.outline('#182c40');
  return b;
}

function drawIceSeer(pose: EnemyPose): PixelBuf {
  const b = new PixelBuf(50, 58);
  const lift = pose === 'windup' || pose === 'attack' ? 7 : 0;
  b.line(20, 28, 15, 51, '#456786', 8);
  b.line(25, 24, 31, 51, '#294861', 10);
  b.ellipse(23, 16, 10, 11, '#b9dce6');
  b.ellipse(25, 17, 6, 6, '#18324c');
  b.rect(25, 16, 5, 1, '#a3ffff');
  b.rect(16, 24, 16, 7, '#698eaa');
  b.line(24, 28, 37, 32 - lift, '#98c3d4', 4);
  b.line(39, 50 - lift, 39, 13 - lift, '#5a90a4', 3);
  b.line(34, 16 - lift, 39, 7 - lift, '#aff2ff', 4);
  b.line(39, 7 - lift, 44, 16 - lift, '#dffaff', 4);
  b.outline('#172945');
  return b;
}

export const ENEMY_DRAWERS: Record<EnemyKind, (p: EnemyPose) => PixelBuf> = {
  grunt: drawEnemyGrunt,
  archer: drawEnemyArcher,
  shield: drawEnemyShield,
  dasher: drawEnemyDasher,
  brute: drawEnemyBrute,
  mage: drawEnemyMage,
  assassin: drawEnemyAssassin,
  flyer: drawEnemyFlyer,
  warden: drawEnemyWarden,
  frostWolf: drawFrostWolf,
  iceSeer: drawIceSeer,
};
