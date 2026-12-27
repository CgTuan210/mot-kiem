import type { EnemyKind } from './enemies';

export type BiomeId = 'forest' | 'temple' | 'citadel';
export type StageId = BiomeId;

export interface EnemySpawn {
  kind: EnemyKind;
  x: number;
}

export type SegmentConfig =
  | { kind: 'wave'; spawns: EnemySpawn[]; hasSavepoint?: boolean }
  | { kind: 'boss'; hasSavepoint?: boolean };

export interface StageConfig {
  id: string;
  index: number;
  biome: BiomeId;
  name: string;
  subtitle: string;
  bossName: string;
  bossHp: number;
  bossHitW: number;
  bossHitH: number;
  chargeHitH: number;
  bossScale: number;
  rageThreshold: number;
  speedMult: number;
  atkDmg: { swipe: number; charge: number; slam: number; proj: number };
  reflectDmg: number;
  waveSpeed: number;
  slamHeight: number;
  themeColor: string;
  parTime: number;
  segments: SegmentConfig[];
}

export const STAGES: StageConfig[] = [
  {
    id: 'forest-1',
    index: 0,
    biome: 'forest',
    name: 'Rừng Trăng Xám I',
    subtitle: 'Bìa Rừng Sương',
    bossName: 'Kỵ Sĩ Rỉ Sét',
    bossHp: 32,
    bossHitW: 58,
    bossHitH: 74,
    chargeHitH: 66,
    bossScale: 2.05,
    rageThreshold: 0.6,
    speedMult: 0.95,
    atkDmg: { swipe: 16, charge: 22, slam: 24, proj: 14 },
    reflectDmg: 2.0,
    waveSpeed: 310,
    slamHeight: 165,
    themeColor: '#a5f3fc',
    parTime: 65,
    segments: [
      {
        kind: 'wave',
        spawns: [
          { kind: 'grunt', x: 480 },
          { kind: 'grunt', x: 590 },
          { kind: 'dasher', x: 690 },
        ],
      },
      {
        kind: 'wave',
        hasSavepoint: true,
        spawns: [
          { kind: 'grunt', x: 490 },
          { kind: 'shield', x: 600 },
          { kind: 'archer', x: 700 },
        ],
      },
      { kind: 'boss', hasSavepoint: true },
    ],
  },
  {
    id: 'forest-2',
    index: 1,
    biome: 'forest',
    name: 'Rừng Trăng Xám II',
    subtitle: 'Nghĩa Địa Cổ',
    bossName: 'Kỵ Sĩ Rỉ Sét',
    bossHp: 40,
    bossHitW: 58,
    bossHitH: 74,
    chargeHitH: 66,
    bossScale: 2.1,
    rageThreshold: 0.6,
    speedMult: 1.02,
    atkDmg: { swipe: 18, charge: 24, slam: 26, proj: 15 },
    reflectDmg: 2.2,
    waveSpeed: 330,
    slamHeight: 170,
    themeColor: '#8ce99a',
    parTime: 85,
    segments: [
      {
        kind: 'wave',
        spawns: [
          { kind: 'grunt', x: 470 },
          { kind: 'dasher', x: 590 },
          { kind: 'archer', x: 710 },
        ],
      },
      {
        kind: 'wave',
        hasSavepoint: true,
        spawns: [
          { kind: 'shield', x: 480 },
          { kind: 'grunt', x: 575 },
          { kind: 'dasher', x: 655 },
          { kind: 'archer', x: 725 },
        ],
      },
      {
        kind: 'wave',
        spawns: [
          { kind: 'shield', x: 490 },
          { kind: 'brute', x: 605 },
          { kind: 'archer', x: 715 },
        ],
      },
      { kind: 'boss', hasSavepoint: true },
    ],
  },
  {
    id: 'temple-1',
    index: 2,
    biome: 'temple',
    name: 'Đền Lửa Cổ I',
    subtitle: 'Hành Lang Phù Văn',
    bossName: 'Đao Phủ Đỏ',
    bossHp: 48,
    bossHitW: 64,
    bossHitH: 78,
    chargeHitH: 68,
    bossScale: 2.15,
    rageThreshold: 0.6,
    speedMult: 1.1,
    atkDmg: { swipe: 20, charge: 26, slam: 30, proj: 16 },
    reflectDmg: 2.5,
    waveSpeed: 350,
    slamHeight: 185,
    themeColor: '#ff922b',
    parTime: 80,
    segments: [
      {
        kind: 'wave',
        spawns: [
          { kind: 'grunt', x: 470 },
          { kind: 'dasher', x: 590 },
          { kind: 'dasher', x: 695 },
        ],
      },
      {
        kind: 'wave',
        hasSavepoint: true,
        spawns: [
          { kind: 'shield', x: 485 },
          { kind: 'brute', x: 605 },
          { kind: 'archer', x: 715 },
        ],
      },
      { kind: 'boss', hasSavepoint: true },
    ],
  },
  {
    id: 'temple-2',
    index: 3,
    biome: 'temple',
    name: 'Đền Lửa Cổ II',
    subtitle: 'Lò Dung Nham',
    bossName: 'Đao Phủ Đỏ',
    bossHp: 56,
    bossHitW: 64,
    bossHitH: 78,
    chargeHitH: 68,
    bossScale: 2.2,
    rageThreshold: 0.6,
    speedMult: 1.16,
    atkDmg: { swipe: 22, charge: 28, slam: 32, proj: 17 },
    reflectDmg: 2.8,
    waveSpeed: 370,
    slamHeight: 195,
    themeColor: '#ff6b35',
    parTime: 100,
    segments: [
      {
        kind: 'wave',
        spawns: [
          { kind: 'dasher', x: 475 },
          { kind: 'shield', x: 590 },
          { kind: 'archer', x: 705 },
        ],
      },
      {
        kind: 'wave',
        hasSavepoint: true,
        spawns: [
          { kind: 'grunt', x: 465 },
          { kind: 'shield', x: 560 },
          { kind: 'dasher', x: 645 },
          { kind: 'archer', x: 725 },
        ],
      },
      {
        kind: 'wave',
        spawns: [
          { kind: 'brute', x: 495 },
          { kind: 'shield', x: 605 },
          { kind: 'archer', x: 715 },
        ],
      },
      { kind: 'boss', hasSavepoint: true },
    ],
  },
  {
    id: 'citadel-1',
    index: 4,
    biome: 'citadel',
    name: 'Thành Hắc Ám I',
    subtitle: 'Cổng Xích Sắt',
    bossName: 'Chúa Tể Hắc Ám',
    bossHp: 68,
    bossHitW: 62,
    bossHitH: 80,
    chargeHitH: 70,
    bossScale: 2.25,
    rageThreshold: 0.6,
    speedMult: 1.22,
    atkDmg: { swipe: 24, charge: 30, slam: 34, proj: 18 },
    reflectDmg: 3.0,
    waveSpeed: 390,
    slamHeight: 225,
    themeColor: '#da77f2',
    parTime: 95,
    segments: [
      {
        kind: 'wave',
        spawns: [
          { kind: 'dasher', x: 470 },
          { kind: 'dasher', x: 590 },
          { kind: 'archer', x: 705 },
        ],
      },
      {
        kind: 'wave',
        hasSavepoint: true,
        spawns: [
          { kind: 'shield', x: 485 },
          { kind: 'brute', x: 605 },
          { kind: 'archer', x: 715 },
        ],
      },
      { kind: 'boss', hasSavepoint: true },
    ],
  },
  {
    id: 'citadel-2',
    index: 5,
    biome: 'citadel',
    name: 'Thành Hắc Ám II',
    subtitle: 'Ngai Trăng Máu',
    bossName: 'Chúa Tể Hắc Ám',
    bossHp: 82,
    bossHitW: 62,
    bossHitH: 80,
    chargeHitH: 70,
    bossScale: 2.32,
    rageThreshold: 0.6,
    speedMult: 1.28,
    atkDmg: { swipe: 26, charge: 32, slam: 38, proj: 20 },
    reflectDmg: 3.5,
    waveSpeed: 410,
    slamHeight: 230,
    themeColor: '#f783ac',
    parTime: 120,
    segments: [
      {
        kind: 'wave',
        spawns: [
          { kind: 'grunt', x: 465 },
          { kind: 'dasher', x: 555 },
          { kind: 'shield', x: 640 },
          { kind: 'archer', x: 725 },
        ],
      },
      {
        kind: 'wave',
        hasSavepoint: true,
        spawns: [
          { kind: 'brute', x: 475 },
          { kind: 'dasher', x: 575 },
          { kind: 'shield', x: 650 },
          { kind: 'archer', x: 730 },
        ],
      },
      {
        kind: 'wave',
        spawns: [
          { kind: 'brute', x: 480 },
          { kind: 'brute', x: 605 },
          { kind: 'archer', x: 720 },
        ],
      },
      { kind: 'boss', hasSavepoint: true },
    ],
  },
];

export function getStageConfig(stageIndex: number): StageConfig {
  const idx = Math.max(0, Math.min(STAGES.length - 1, Math.floor(stageIndex)));
  return STAGES[idx];
}
