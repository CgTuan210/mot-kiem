import type { SlashKind, WeaponId } from './types';

export type ComboRoute = 'standard' | 'advance';
export type ComboStep = 1 | 2 | 3;
export type ComboMotion = 'cut' | 'rise' | 'cleave' | 'thrust' | 'cross' | 'sweep' | 'drop';
export type GroundSlash = Extract<SlashKind, 'combo1' | 'combo2' | 'combo3'>;

export interface ComboBeat {
  name: string;
  motion: ComboMotion;
  reach?: number;
  height?: number;
  damage?: number;
  posture?: number;
  tempo?: number;
  momentum?: number;
  rear?: number;
}

type Chain = readonly [ComboBeat, ComboBeat, ComboBeat];
const CHAINS: Record<WeaponId, Record<ComboRoute, Chain>> = {
  sword: {
    standard: [
      { name: 'Hoành Kiếm', motion: 'cut' },
      { name: 'Nghịch Nguyệt', motion: 'rise' },
      { name: 'Trảm Nguyệt', motion: 'cleave' },
    ],
    advance: [
      { name: 'Xuyên Bộ', motion: 'thrust', reach: 16, height: 52, damage: 0.85, momentum: 175 },
      { name: 'Hất Vân', motion: 'rise', height: 98, damage: 0.9, tempo: 0.92, momentum: 140 },
      { name: 'Hồi Phong', motion: 'sweep', rear: 18, reach: 12, posture: 1.25, tempo: 1.13 },
    ],
  },
  greatsword: {
    standard: [
      { name: 'Khai Sơn', motion: 'cleave' },
      { name: 'Bạt Nham', motion: 'rise' },
      { name: 'Phá Thành', motion: 'drop' },
    ],
    advance: [
      { name: 'Gạt Khiên', motion: 'cut', reach: 14, posture: 1.2, damage: 0.85, momentum: 170 },
      { name: 'Quét Đá', motion: 'sweep', reach: 18, height: 54, rear: 16, damage: 0.8, tempo: 1.08 },
      { name: 'Bổ Địa', motion: 'drop', reach: 6, height: 58, damage: 1.1, posture: 1.5, tempo: 1.24 },
    ],
  },
  dualblades: {
    standard: [
      { name: 'Tả Ảnh', motion: 'cut' },
      { name: 'Hữu Ảnh', motion: 'rise' },
      { name: 'Giao Ảnh', motion: 'cross' },
    ],
    advance: [
      { name: 'Tiễn Bộ', motion: 'thrust', reach: 14, height: 46, momentum: 200, damage: 0.85 },
      { name: 'Cắt Gió', motion: 'cross', reach: 12, tempo: 0.92, momentum: 155, posture: 0.9 },
      { name: 'Vờn Bóng', motion: 'sweep', rear: 22, damage: 0.9, momentum: 195, tempo: 1.13 },
    ],
  },
  spear: {
    standard: [
      { name: 'Điểm Phong', motion: 'thrust' },
      { name: 'Liêu Thương', motion: 'rise' },
      { name: 'Xuyên Vân', motion: 'thrust' },
    ],
    advance: [
      { name: 'Quét Trúc', motion: 'sweep', reach: -20, height: 56, rear: 18, posture: 1.3, momentum: 145 },
      { name: 'Móc Trăng', motion: 'rise', reach: -16, height: 108, damage: 0.9, posture: 1.25 },
      { name: 'Bạch Long', motion: 'thrust', reach: 26, height: 48, damage: 0.9, tempo: 1.21, momentum: 190 },
    ],
  },
  bloodblade: {
    standard: [
      { name: 'Khai Huyết', motion: 'cut' },
      { name: 'Huyết Câu', motion: 'cross' },
      { name: 'Đoạn Mạch', motion: 'cleave' },
    ],
    advance: [
      { name: 'Áp Huyết', motion: 'rise', reach: 10, momentum: 175, height: 89, damage: 0.85 },
      { name: 'Liêm Hồng', motion: 'sweep', reach: 6, rear: 14, height: 58, damage: 0.9 },
      { name: 'Huyết Phạt', motion: 'drop', posture: 1.35, damage: 1.1, tempo: 1.22 },
    ],
  },
  scythe: {
    standard: [
      { name: 'Hắc Trảm', motion: 'cut' },
      { name: 'Móc Nguyệt', motion: 'rise' },
      { name: 'Liềm Đoạn', motion: 'cleave' },
    ],
    advance: [
      { name: 'Lướt Móc', motion: 'thrust', reach: 14, height: 54, momentum: 195 },
      { name: 'Xoay Liềm', motion: 'sweep', reach: 10, rear: 18, height: 56, tempo: 0.96 },
      { name: 'Hồn Đứt', motion: 'cross', reach: 12, damage: 1.05, posture: 1.15, tempo: 1.08 },
    ],
  },
  hammer: {
    standard: [
      { name: 'Đập Ngang', motion: 'cleave' },
      { name: 'Hất Chùy', motion: 'rise' },
      { name: 'Nện Sập', motion: 'drop' },
    ],
    advance: [
      { name: 'Xung Chùy', motion: 'cut', reach: 12, posture: 1.15, damage: 0.9, momentum: 165 },
      { name: 'Quét Búa', motion: 'sweep', reach: 14, rear: 14, height: 56, tempo: 1.05 },
      { name: 'Vỡ Giáp', motion: 'drop', reach: 8, height: 60, damage: 1.12, posture: 1.28, tempo: 1.15 },
    ],
  },
};

export const GROUND_SLASHES: readonly GroundSlash[] = ['combo1', 'combo2', 'combo3'];

export function groundComboStep(kind: SlashKind): ComboStep | 0 {
  if (kind === 'combo1') return 1;
  if (kind === 'combo2') return 2;
  if (kind === 'combo3') return 3;
  return 0;
}

export function comboChain(weapon: WeaponId, route: ComboRoute): Chain {
  return CHAINS[weapon][route];
}
