export type EnemyKind = 'grunt' | 'archer' | 'shield' | 'dasher' | 'brute';

export interface EnemyConfig {
  kind: EnemyKind;
  name: string;
  hp: number;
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
  scale: number;
  recoilMult: number;
}

export const ENEMIES: Record<EnemyKind, EnemyConfig> = {
  grunt: {
    kind: 'grunt',
    name: 'Lính Kiếm',
    hp: 6,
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
    scale: 1.55,
    recoilMult: 1.0,
  },
  archer: {
    kind: 'archer',
    name: 'Xạ Thủ',
    hp: 4.5,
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
    scale: 1.55,
    recoilMult: 1.2,
  },
  shield: {
    kind: 'shield',
    name: 'Lính Khiên',
    hp: 9,
    w: 34,
    h: 52,
    speed: 82,
    atkRange: 60,
    preferredMin: 0,
    preferredMax: 60,
    windup: 0.52,
    atkDur: 0.16,
    recover: 0.7,
    dmg: 14,
    dashSpeed: 0,
    projSpeed: 0,
    frontShield: true,
    scale: 1.6,
    recoilMult: 0.55,
  },
  dasher: {
    kind: 'dasher',
    name: 'Kẻ Lao Nhanh',
    hp: 4,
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
    scale: 1.5,
    recoilMult: 1.25,
  },
  brute: {
    kind: 'brute',
    name: 'Tinh Anh',
    hp: 16,
    w: 44,
    h: 66,
    speed: 72,
    atkRange: 82,
    preferredMin: 0,
    preferredMax: 82,
    windup: 0.72,
    atkDur: 0.22,
    recover: 0.95,
    dmg: 26,
    dashSpeed: 0,
    projSpeed: 0,
    frontShield: false,
    scale: 1.9,
    recoilMult: 0.35,
  },
};

export const ENEMY_KINDS: EnemyKind[] = ['grunt', 'archer', 'shield', 'dasher', 'brute'];
