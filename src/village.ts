import { finishedChapters, unlockIndex, type StoryProgress } from './story-progress';

export const VILLAGE_WIDTH = 1600;
export const VILLAGE_START_X = 92;
export const VILLAGE_WALK_SPEED = 170;
export const VILLAGE_RUN_SPEED = 272;
export const VILLAGE_STOPS = [
  { id: 'forge', x: 174, name: 'Bác Đe', job: 'Lò rèn', art: 'villager-forge', reach: 0, roam: 0 },
  { id: 'qua', x: 238, name: 'Quạ', job: 'Đội tuần', art: 'npc_qua', reach: 1, roam: 12 },
  { id: 'training', x: 320, name: 'Sân luyện', job: 'Luyện tập', art: 'none', reach: 0, roam: 0 },
  { id: 'skills', x: 413, name: 'Sư phụ', job: 'Nhà sư phụ', art: 'villager-skills', reach: 0, roam: 8 },
  { id: 'courier', x: 490, name: 'Tí', job: 'Giao thư', art: 'villager-courier', reach: 0, roam: 37 },
  { id: 'guard', x: 580, name: 'Lính gác', job: 'Tuần tra', art: 'villager-guard', reach: 0, roam: 22 },
  { id: 'codex', x: 676, name: 'Bia ký ức', job: 'Tiến trình', art: 'codex', reach: 0, roam: 0 },
  { id: 'nameless', x: 733, name: 'Người Không Tên', job: 'Bóng ký ức', art: 'npc_nguoi_khong_ten', reach: 15, roam: 0 },
  { id: 'merchant', x: 790, name: 'Thương nhân', job: 'Mua bán', art: 'villager-merchant', reach: 0, roam: 9 },
  { id: 'man', x: 894, name: 'Bà Mận', job: 'Quầy nước', art: 'npc_ba_man', reach: 0, roam: 8 },
  { id: 'herbalist', x: 1047, name: 'Cô hái thuốc', job: 'Dược thảo', art: 'villager-herbalist', reach: 0, roam: 10 },
  { id: 'lai', x: 1118, name: 'Ông Lái', job: 'Phí đò', art: 'npc_ong_lai', reach: 3, roam: 11 },
  { id: 'shrine', x: 1195, name: 'Hạ', job: 'Đền thờ', art: 'villager-shrine', reach: 6, roam: 13 },
  { id: 'den', x: 1245, name: 'Bé Đèn', job: 'Đèn hồn', art: 'npc_be_den', reach: 6, roam: 4 },
  { id: 'laomuc', x: 1280, name: 'Lão Mực', job: 'Mảnh tranh', art: 'npc_lao_muc', reach: 9, roam: 8 },
  { id: 'kieu', x: 1391, name: 'Kiều', job: 'Di vật', art: 'npc_kieu', reach: 12, roam: 14 },
  { id: 'portal', x: 1500, name: 'Cổng làng', job: 'Chọn màn', art: 'none', reach: 0, roam: 0 },
] as const;
export type VillageStop = typeof VILLAGE_STOPS[number];
export type VillageStopId = VillageStop['id'];

export function stopAvailable(stop: VillageStop, story: StoryProgress) {
  if (stop.id === 'nameless') return finishedChapters(story) === 5;
  return unlockIndex(story) >= stop.reach && (stop.id !== 'forge' || story.smith !== 'exile');
}

export function villageSpeed(direction: number, running: boolean, dt: number) {
  return direction * (running ? VILLAGE_RUN_SPEED : VILLAGE_WALK_SPEED) * Math.max(0, Math.min(dt, 1 / 20));
}

export function villagePosition(x: number, direction: number, running: boolean, dt: number) {
  return Math.max(30, Math.min(VILLAGE_WIDTH - 30, x + villageSpeed(direction, running, dt)));
}

export function targetVillageCamera(heroX: number, viewWidth: number, inset: number) {
  const min = inset;
  const max = Math.max(min, VILLAGE_WIDTH - viewWidth + inset);
  return Math.max(min, Math.min(max, heroX - 400));
}

export function stopPosition(stop: VillageStop, time: number, index: number) {
  const speed = stop.id === 'courier' ? 2.1 : stop.id === 'guard' ? 0.94 : 0.68;
  return stop.x + Math.sin(time * speed + index * 0.91) * stop.roam;
}

export function villageWindowCount(story: StoryProgress) {
  return 1 + finishedChapters(story) * 2 + (story.lanterns === 'release' ? 2 : 0);
}

export function distanceVolume(x: number, sourceX: number, range: number) {
  return Math.max(0, 1 - Math.abs(x - sourceX) / range) ** 2;
}
