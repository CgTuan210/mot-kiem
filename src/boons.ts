import type { BoonId } from './types';

export interface BoonDef {
  id: BoonId;
  name: string;
  desc: string;
  accentHex: string;
  accentNum: number;
}

export const BOONS: Record<BoonId, BoonDef> = {
  dodge_empower: {
    id: 'dodge_empower',
    name: 'Ảnh Kích',
    desc: 'Sau Né Hoàn Hảo, đòn đánh kế tiếp gây +45% sát thương',
    accentHex: '#66d9e8',
    accentNum: 0x66d9e8,
  },
  finisher_wave: {
    id: 'finisher_wave',
    name: 'Dư Chấn Kiếm Khí',
    desc: 'Đòn kết thúc combo (nhát 3) tự phóng sóng kiếm khí nhỏ',
    accentHex: '#74c0fc',
    accentNum: 0x74c0fc,
  },
  parry_cd: {
    id: 'parry_cd',
    name: 'Thần Phản',
    desc: 'Parry thành công giảm 35% hồi chiêu Kỹ 1 & Kỹ 2',
    accentHex: '#ffe066',
    accentNum: 0xffe066,
  },
  posture_splash: {
    id: 'posture_splash',
    name: 'Chấn Phá Lan',
    desc: 'Khi phá thế một địch, lan +22 sát thương phá thế sang địch gần',
    accentHex: '#ffa94d',
    accentNum: 0xffa94d,
  },
  air_mastery: {
    id: 'air_mastery',
    name: 'Phi Ảnh Kiếm',
    desc: 'Đòn chém trên không & Air Plunge tăng +35% sát thương',
    accentHex: '#b197fc',
    accentNum: 0xb197fc,
  },
  guard_thorns: {
    id: 'guard_thorns',
    name: 'Kính Giáp Phản Gai',
    desc: 'Đỡ thường phản lại 1 sát thương và +8 phá thế kẻ tấn công',
    accentHex: '#a5f3fc',
    accentNum: 0xa5f3fc,
  },
  execution_heal: {
    id: 'execution_heal',
    name: 'Đoạt Mệnh Sinh Khí',
    desc: 'Kết liễu địch mất thế hồi 14 HP (tính trần hồi máu phân đoạn)',
    accentHex: '#8ce99a',
    accentNum: 0x8ce99a,
  },
  element_amp: {
    id: 'element_amp',
    name: 'Phù Chú Cường Hóa',
    desc: 'Hiệu ứng phù văn Hỏa / Băng / Lôi tăng +45% uy lực',
    accentHex: '#f783ac',
    accentNum: 0xf783ac,
  },
  speed_flow: {
    id: 'speed_flow',
    name: 'Lưu Vân Bộ',
    desc: 'Tốc độ di chuyển +12% & hồi chiêu lướt giảm 12%',
    accentHex: '#63e6be',
    accentNum: 0x63e6be,
  },
  blood_pact: {
    id: 'blood_pact',
    name: 'Chiến Ý Bất Khuất',
    desc: 'Dưới 60% HP tăng +22% sát thương & +15% phá thế',
    accentHex: '#ff6b6b',
    accentNum: 0xff6b6b,
  },
};

export const BOON_LIST: BoonDef[] = Object.values(BOONS);

export function rollBoonChoices(owned: BoonId[], rng: () => number, count = 3): BoonDef[] {
  const pool = BOON_LIST.filter((b) => owned.indexOf(b.id) === -1);
  const copy = pool.slice();
  const out: BoonDef[] = [];
  while (out.length < count && copy.length > 0) {
    const idx = Math.floor(rng() * copy.length);
    const clamped = Math.max(0, Math.min(copy.length - 1, idx));
    out.push(copy.splice(clamped, 1)[0]);
  }
  return out;
}
