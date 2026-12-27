export type SkinId = 'knight' | 'rogue' | 'ironclad';

export interface SkinConfig {
  id: SkinId;
  name: string;
  passiveDesc: string;
  maxHp: number;
  healOnStage: number;
  blockReduction: number; // 0..1 incoming dmg absorbed while holding block
  parryWindowBonus: number;
  dashSpeedMult: number;
  dashCdMult: number;
  // Palette for 32-64 bit pixel sprites & slash ribbons
  armorLight: string;
  armorMid: string;
  armorDark: string;
  capeLight: string;
  capeDark: string;
  crest: string;
  visorGlow: string;
  slashOuterNum: number;
  slashMidNum: number;
  slashCoreNum: number;
  trailNum: number;
}

export const SKINS: Record<SkinId, SkinConfig> = {
  knight: {
    id: 'knight',
    name: 'Hiệp Sĩ Lam',
    passiveDesc: 'Cân bằng • Hồi +45 HP khi qua ải',
    maxHp: 100,
    healOnStage: 45,
    blockReduction: 0.7,
    parryWindowBonus: 0,
    dashSpeedMult: 1.0,
    dashCdMult: 1.0,
    armorLight: '#dce7f2',
    armorMid: '#9eb0c7',
    armorDark: '#5b6c85',
    capeLight: '#e03131',
    capeDark: '#8a1c24',
    crest: '#4dabf7',
    visorGlow: '#a5f3fc',
    slashOuterNum: 0x1c7ed6,
    slashMidNum: 0x74c0fc,
    slashCoreNum: 0xffffff,
    trailNum: 0x74c0fc,
  },
  rogue: {
    id: 'rogue',
    name: 'Lãng Khách Đêm',
    passiveDesc: 'Lướt xa & nhanh • 85 HP tối đa',
    maxHp: 85,
    healOnStage: 28,
    blockReduction: 0.7,
    parryWindowBonus: 0,
    dashSpeedMult: 1.18,
    dashCdMult: 0.8,
    armorLight: '#49506e',
    armorMid: '#2a2f47',
    armorDark: '#161926',
    capeLight: '#ae3ec9',
    capeDark: '#5f257a',
    crest: '#da77f2',
    visorGlow: '#f3d9fa',
    slashOuterNum: 0x7048e8,
    slashMidNum: 0xd0bfff,
    slashCoreNum: 0xffffff,
    trailNum: 0xd0bfff,
  },
  ironclad: {
    id: 'ironclad',
    name: 'Thiết Giáp Cổ',
    passiveDesc: 'Chặn sâu 82% • Parry rộng hơn • 115 HP',
    maxHp: 115,
    healOnStage: 32,
    blockReduction: 0.82,
    parryWindowBonus: 0.05,
    dashSpeedMult: 0.94,
    dashCdMult: 1.05,
    armorLight: '#d99852',
    armorMid: '#b06d2e',
    armorDark: '#693c18',
    capeLight: '#ffd43b',
    capeDark: '#a67612',
    crest: '#4f8f7b',
    visorGlow: '#fff3bf',
    slashOuterNum: 0xd9480f,
    slashMidNum: 0xffd43b,
    slashCoreNum: 0xfff9db,
    trailNum: 0xffd43b,
  },
};

export const SKIN_LIST: SkinConfig[] = [
  SKINS.knight,
  SKINS.rogue,
  SKINS.ironclad,
];
