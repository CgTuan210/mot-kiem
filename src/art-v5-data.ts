// Approved native v5 art. These are presentation-only identifiers, not WeaponId,
// character unlocks, or ownership records.
export const V5_NPCS = {
  qua: 'npc_qua',
  lai: 'npc_ong_lai',
  den: 'npc_be_den',
  laomuc: 'npc_lao_muc',
  kieu: 'npc_kieu',
  man: 'npc_ba_man',
  nameless: 'npc_nguoi_khong_ten',
} as const;
export const V5_NPC_PORTRAITS: Readonly<Record<string, string>> = {
  'Quạ': V5_NPCS.qua, 'Ông Lái': V5_NPCS.lai, 'Bé Đèn': V5_NPCS.den,
  'Lão Mực': V5_NPCS.laomuc, 'Kiều': V5_NPCS.kieu, 'Bà Mận': V5_NPCS.man,
  'Người Không Tên': V5_NPCS.nameless,
};
export const V5_ARMOR_TIERS = [
  { id: 'common', label: 'Thường', color: '#c0c3cb' },
  { id: 'rare', label: 'Hiếm', color: '#e3bc76' },
  { id: 'epic', label: 'Sử thi', color: '#e78577' },
] as const;
export const V5_ARMOR_SLOTS = [
  { id: 'helm', label: 'Mũ' }, { id: 'body', label: 'Thân' }, { id: 'boots', label: 'Ủng' },
] as const;
export const V5_RINGS = [
  { id: 'ring_bronze', label: 'Nhẫn đồng' },
  { id: 'ring_silver', label: 'Nhẫn bạc' },
  { id: 'ring_earth_red', label: 'Nhẫn đỏ đất' },
] as const;
// Pixel positions on the actual handle, not on the blade or bounding-box center.
export const V5_WEAPONS = [
  { id: 'weapon_scythe', label: 'Liềm Hắc Nguyệt', size: [60, 60], grip: [10, 45], scale: 1.8 },
  { id: 'weapon_hammer', label: 'Búa', size: [46, 49], grip: [11, 39], scale: 2.0 },
] as const;
export const V5_SLASHES = [
  { id: 'common', label: 'Phổ biến', last: 17 },
  { id: 'uncommon', label: 'Không phổ biến', last: 17 },
  { id: 'rare', label: 'Hiếm', last: 16 },
  { id: 'legendary', label: 'Huyền thoại', last: 17 },
] as const;
export type V5SlashTier = typeof V5_SLASHES[number]['id'];
export const V5_SLASH_FIRST = 1;
export const V5_SLASH_FPS = 30;
export const V5_SLASH_SIZE = { width: 136, height: 104, x: 44, y: 92 } as const;

// First and last are inclusive. All 24 source frames remain in the archive.
export function slashPlayback(tier: V5SlashTier, cooldown: number) {
  const last = V5_SLASHES.find(s => s.id === tier)!.last;
  const count = last - V5_SLASH_FIRST + 1;
  return { first: V5_SLASH_FIRST, count, duration: Math.min(count / V5_SLASH_FPS, Math.max(0, cooldown)) };
}
export function slashFrame(tier: V5SlashTier, elapsed: number, cooldown: number): number | null {
  const clip = slashPlayback(tier, cooldown);
  if (elapsed < 0 || elapsed >= clip.duration || clip.duration <= 0) return null;
  return clip.first + Math.min(clip.count - 1, Math.floor(elapsed / clip.duration * clip.count));
}
export const V5_IMAGE_IDS = [
  ...Object.values(V5_NPCS),
  ...V5_ARMOR_TIERS.flatMap(t => V5_ARMOR_SLOTS.map(s => `armor_${s.id}_${t.id}`)),
  ...V5_RINGS.map(r => r.id), ...V5_WEAPONS.map(w => w.id),
  ...V5_SLASHES.map(s => `skin_slash_${s.id}`),
];
