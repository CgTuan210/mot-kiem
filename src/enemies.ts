import type { EliteAffix, EnemyKind } from './types';

export const ENEMY_HP_MULT = 1.6;
export const ELITE_HP_MULT = 1.35;

export interface EliteAffixDef {
  id: EliteAffix;
  name: string;
  tag: string;
  color: string;
  hex: number;
  desc: string;
}

export const ELITE_AFFIXES: Record<EliteAffix, EliteAffixDef> = {
  frenzy: {
    id: 'frenzy',
    name: 'Cuồng',
    tag: 'CUỒNG',
    color: '#ff5a4f',
    hex: 0xff5a4f,
    desc: 'Di chuyển và đánh nhanh vượt trội',
  },
  armored: {
    id: 'armored',
    name: 'Giáp',
    tag: 'GIÁP',
    color: '#74c0fc',
    hex: 0x74c0fc,
    desc: 'Giáp dày giảm sát thương tới khi phá giáp',
  },
  explosive: {
    id: 'explosive',
    name: 'Nổ',
    tag: 'NỔ',
    color: '#ffa94d',
    hex: 0xffa94d,
    desc: 'Chết để lại vòng báo nổ không thể đỡ',
  },
  leech: {
    id: 'leech',
    name: 'Hồi',
    tag: 'HỒI',
    color: '#51cf66',
    hex: 0x51cf66,
    desc: 'Đánh trúng sẽ hút máu hồi phục',
  },
};

export const ELITE_AFFIX_LIST: EliteAffixDef[] = [
  ELITE_AFFIXES.frenzy,
  ELITE_AFFIXES.armored,
  ELITE_AFFIXES.explosive,
  ELITE_AFFIXES.leech,
];

export interface EnemyConfig {
  kind: EnemyKind;
  name: string;
  hp: number;
  maxPosture: number;
  w: number;
  h: number;
  speed: number;
  atkRange: number;
  preferredMin: number;
  preferredMax: number;
  windup: number;
  atkDur: number;
  recover: number;
  dmg: number;
  dashSpeed: number;
  projSpeed: number;
  frontShield: boolean;
  flying: boolean;
  scale: number;
  recoilMult: number;
  unblockableChance?: number;
}

export const ENEMIES: Record<EnemyKind, EnemyConfig> = {
  grunt: {
    kind: 'grunt',
    name: 'Lính Kiếm',
    hp: 6,
    maxPosture: 0,
    w: 30,
    h: 50,
    speed: 115,
    atkRange: 64,
    preferredMin: 0,
    preferredMax: 64,
    windup: 0.44,
    atkDur: 0.16,
    recover: 0.55,
    dmg: 12,
    dashSpeed: 0,
    projSpeed: 0,
    frontShield: false,
    flying: false,
    scale: 1.55,
    recoilMult: 1.0,
  },
  archer: {
    kind: 'archer',
    name: 'Xạ Thủ',
    hp: 4.5,
    maxPosture: 0,
    w: 28,
    h: 50,
    speed: 105,
    atkRange: 440,
    preferredMin: 200,
    preferredMax: 340,
    windup: 0.62,
    atkDur: 0.12,
    recover: 0.95,
    dmg: 12,
    dashSpeed: 0,
    projSpeed: 390,
    frontShield: false,
    flying: false,
    scale: 1.55,
    recoilMult: 1.2,
  },
  shield: {
    kind: 'shield',
    name: 'Lính Khiên',
    hp: 9.5,
    maxPosture: 45,
    w: 34,
    h: 52,
    speed: 82,
    atkRange: 62,
    preferredMin: 0,
    preferredMax: 62,
    windup: 0.52,
    atkDur: 0.16,
    recover: 0.7,
    dmg: 14,
    dashSpeed: 0,
    projSpeed: 0,
    frontShield: true,
    flying: false,
    scale: 1.6,
    recoilMult: 0.55,
  },
  dasher: {
    kind: 'dasher',
    name: 'Kẻ Lao Nhanh',
    hp: 4.5,
    maxPosture: 0,
    w: 28,
    h: 46,
    speed: 145,
    atkRange: 300,
    preferredMin: 0,
    preferredMax: 300,
    windup: 0.56,
    atkDur: 0.42,
    recover: 0.75,
    dmg: 15,
    dashSpeed: 640,
    projSpeed: 0,
    frontShield: false,
    flying: false,
    scale: 1.5,
    recoilMult: 1.25,
  },
  brute: {
    kind: 'brute',
    name: 'Tinh Anh',
    hp: 16,
    maxPosture: 68,
    w: 44,
    h: 66,
    speed: 72,
    atkRange: 84,
    preferredMin: 0,
    preferredMax: 84,
    windup: 0.72,
    atkDur: 0.22,
    recover: 0.95,
    dmg: 26,
    dashSpeed: 0,
    projSpeed: 0,
    frontShield: false,
    flying: false,
    scale: 1.9,
    recoilMult: 0.35,
    unblockableChance: 0.45,
  },
  mage: {
    kind: 'mage',
    name: 'Pháp Sư',
    hp: 5.5,
    maxPosture: 0,
    w: 28,
    h: 52,
    speed: 88,
    atkRange: 460,
    preferredMin: 220,
    preferredMax: 380,
    windup: 0.78,
    atkDur: 0.16,
    recover: 1.15,
    dmg: 15,
    dashSpeed: 0,
    projSpeed: 290,
    frontShield: false,
    flying: false,
    scale: 1.58,
    recoilMult: 1.15,
  },
  assassin: {
    kind: 'assassin',
    name: 'Sát Thủ Ảnh',
    hp: 6,
    maxPosture: 0,
    w: 28,
    h: 46,
    speed: 170,
    atkRange: 250,
    preferredMin: 0,
    preferredMax: 250,
    windup: 0.52,
    atkDur: 0.2,
    recover: 0.8,
    dmg: 18,
    dashSpeed: 0,
    projSpeed: 0,
    frontShield: false,
    flying: false,
    scale: 1.52,
    recoilMult: 1.2,
  },
  flyer: {
    kind: 'flyer',
    name: 'Yêu Dơi',
    hp: 5,
    maxPosture: 0,
    w: 32,
    h: 34,
    speed: 132,
    atkRange: 280,
    preferredMin: 90,
    preferredMax: 220,
    windup: 0.54,
    atkDur: 0.36,
    recover: 0.88,
    dmg: 14,
    dashSpeed: 420,
    projSpeed: 290,
    frontShield: false,
    flying: true,
    scale: 1.55,
    recoilMult: 1.15,
  },
  warden: {
    kind: 'warden',
    name: 'Tư Tế Hộ Vệ',
    hp: 10,
    maxPosture: 48,
    w: 34,
    h: 56,
    speed: 78,
    atkRange: 360,
    preferredMin: 160,
    preferredMax: 300,
    windup: 0.68,
    atkDur: 0.2,
    recover: 1.25,
    dmg: 13,
    dashSpeed: 0,
    projSpeed: 310,
    frontShield: false,
    flying: false,
    scale: 1.65,
    recoilMult: 0.7,
  },
  frostWolf: {
    kind: 'frostWolf', name: 'Lang Tuyết', hp: 8, maxPosture: 25, w: 39, h: 31,
    speed: 139, atkRange: 218, preferredMin: 0, preferredMax: 218, windup: 0.58,
    atkDur: 0.25, recover: 0.86, dmg: 18, dashSpeed: 500, projSpeed: 0,
    frontShield: false, flying: false, scale: 1.6, recoilMult: 0.92,
  },
  iceSeer: {
    kind: 'iceSeer', name: 'Pháp Sư Băng', hp: 10, maxPosture: 35, w: 34, h: 52,
    speed: 82, atkRange: 415, preferredMin: 175, preferredMax: 315, windup: 0.77,
    atkDur: 0.21, recover: 1.4, dmg: 16, dashSpeed: 0, projSpeed: 330,
    frontShield: false, flying: false, scale: 1.58, recoilMult: 0.72,
  },
};

export function getScaledEnemyHp(
  kind: EnemyKind,
  opts?: { isMiniBoss?: boolean; eliteAffix?: EliteAffix; ngPlus?: boolean }
): number {
  const base = ENEMIES[kind].hp;
  const tierMult = opts?.isMiniBoss ? 1.85 : opts?.eliteAffix ? ELITE_HP_MULT : 1.0;
  const ngMult = opts?.ngPlus ? 1.25 : 1.0;
  return Math.round(base * ENEMY_HP_MULT * tierMult * ngMult * 10) / 10;
}

export const ENEMY_KINDS: EnemyKind[] = [
  'grunt',
  'archer',
  'shield',
  'dasher',
  'brute',
  'mage',
  'assassin',
  'flyer',
  'warden',
  'frostWolf',
  'iceSeer',
];
export type { EnemyKind };
