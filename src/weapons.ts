export type WeaponId = 'sword' | 'greatsword' | 'dualblades';

export interface WeaponConfig {
  id: WeaponId;
  name: string;
  shortDesc: string;
  comboDmg: [number, number, number];
  slashCd: number;
  range: number;
  hitstop: number;
  moveSpeed: number;
  dashCd: number;
  dashSpeed: number;
  dashDur: number;
  parryWindowBonus: number;
  hit3HyperArmor: number; // incoming damage reduction (0..1) while swinging hit 3
  hit3Double: boolean; // dualblades 3rd hit strikes twice
  ultiName: string;
  ultiDmg: number;
  parryCounterName: string;
  parryCounterDmg: number;
  parryCounterCharge: number; // charge restored on counter connect
  parryCounterStagger: number; // stagger duration added/set on boss
  airSlashDmg: number;
  dashThrustDmg: number;
  slashScale: number;
  accentHex: string;
  accentNum: number;
}

export const WEAPONS: Record<WeaponId, WeaponConfig> = {
  sword: {
    id: 'sword',
    name: 'Trường Kiếm',
    shortDesc: 'Cân bằng • Trảm Nguyệt',
    comboDmg: [1, 1, 2],
    slashCd: 0.28,
    range: 70,
    hitstop: 0.05,
    moveSpeed: 260,
    dashCd: 0.45,
    dashSpeed: 700,
    dashDur: 0.18,
    parryWindowBonus: 0,
    hit3HyperArmor: 0,
    hit3Double: false,
    ultiName: 'Trảm Nguyệt',
    ultiDmg: 5,
    parryCounterName: 'Kiếm Khí Đâm',
    parryCounterDmg: 3,
    parryCounterCharge: 0,
    parryCounterStagger: 0.45,
    airSlashDmg: 1.2,
    dashThrustDmg: 1.5,
    slashScale: 1.0,
    accentHex: '#74c0fc',
    accentNum: 0x74c0fc,
  },
  greatsword: {
    id: 'greatsword',
    name: 'Đại Đao',
    shortDesc: 'Dame to • Chậm • Địa Chấn',
    comboDmg: [2, 2, 4],
    slashCd: 0.48,
    range: 98,
    hitstop: 0.11,
    moveSpeed: 210,
    dashCd: 0.65,
    dashSpeed: 560,
    dashDur: 0.15,
    parryWindowBonus: 0.06,
    hit3HyperArmor: 0.3,
    hit3Double: false,
    ultiName: 'Địa Chấn',
    ultiDmg: 8,
    parryCounterName: 'Bổ Sập',
    parryCounterDmg: 5,
    parryCounterCharge: 0,
    parryCounterStagger: 1.0,
    airSlashDmg: 2.5,
    dashThrustDmg: 3,
    slashScale: 1.38,
    accentHex: '#ffa94d',
    accentNum: 0xffa94d,
  },
  dualblades: {
    id: 'dualblades',
    name: 'Song Đao',
    shortDesc: 'Rất nhanh • Ảo Ảnh Trảm',
    comboDmg: [0.6, 0.6, 1.2],
    slashCd: 0.15,
    range: 52,
    hitstop: 0.025,
    moveSpeed: 305,
    dashCd: 0.3,
    dashSpeed: 820,
    dashDur: 0.2,
    parryWindowBonus: 0,
    hit3HyperArmor: 0,
    hit3Double: true,
    ultiName: 'Ảo Ảnh Trảm',
    ultiDmg: 4.5,
    parryCounterName: 'Xoáy Đôi',
    parryCounterDmg: 2.5,
    parryCounterCharge: 1,
    parryCounterStagger: 0.45,
    airSlashDmg: 0.8,
    dashThrustDmg: 1.2,
    slashScale: 0.86,
    accentHex: '#d0bfff',
    accentNum: 0xd0bfff,
  },
};

export const WEAPON_LIST: WeaponConfig[] = [
  WEAPONS.sword,
  WEAPONS.greatsword,
  WEAPONS.dualblades,
];
