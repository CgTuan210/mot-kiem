import type { BossId, SkinId } from './types';

export const CHAPTERS = [
  { id: 'forest', name: 'Rừng Câm', tint: '#aacf95' },
  { id: 'marsh', name: 'Đầm Sương', tint: '#a6ded9' },
  { id: 'temple', name: 'Đền Đèn', tint: '#ffd69e' },
  { id: 'forge', name: 'Lò Nham', tint: '#ff9d70' },
  { id: 'citadel', name: 'Thành Đêm', tint: '#c6aaf1' },
] as const;
export type ChapterId = typeof CHAPTERS[number]['id'];

interface ChapterBeat {
  id: string;
  name: string;
  intro: string;
  speaker?: string;
  boss?: BossId;
  bossName?: string;
  quote?: string;
  clue?: string;
}

export const STORY_BEATS: readonly ChapterBeat[] = [
  { id: 'rum-road', name: 'Đường tuần', speaker: 'Lính gác', intro: 'Lính gác nhờ tìm đội tuần. Họ vẫn đi tuần, không biết mình đã chết.',
    clue: 'Bia đá dưới lớp rêu còn một hàng chữ chưa đọc rõ.' },
  { id: 'rum-camp', name: 'Trại cũ', speaker: 'Nhật ký đội trưởng', intro: 'Nhật ký đội trưởng cạn dần chữ, câu cuối: “Đừng mở cổng.”' },
  { id: 'rum-gate', name: 'Cổng gỗ', intro: 'Hiệp Sĩ Rỉ Sét đứng gác mười năm theo lệnh Vũ.',
    boss: 'rust_knight', bossName: 'Hiệp Sĩ Rỉ Sét', quote: 'Không ai qua. Ta không nhớ vì sao. Vậy càng không ai qua.' },
  { id: 'dam-ferry', name: 'Bến đò', intro: 'Gặp cô hái thuốc và Ông Lái. Lãng Khách cứu người chơi rồi xin đi cùng.' },
  { id: 'dam-village', name: 'Làng nổi', intro: 'Dân đeo bảng tên trên cổ, nhiều bảng đã bị cạo trắng.' },
  { id: 'dam-mask', name: 'Giữa đầm', intro: 'Sương đã đổi thân xác để giữ phần ký ức cuối.',
    boss: 'sword_spirit', bossName: 'Hồn Mặt Nạ', quote: 'Út... em cao hơn rồi. Đừng tin người đi cạnh em.' },
  { id: 'den-steps', name: 'Bậc đá', speaker: 'Hạ', intro: 'Vu nữ Hạ báo đèn hồn cháy ngược: người sống yếu đi, đèn sáng thêm.',
    clue: 'Đèn không in bóng người chơi.' },
  { id: 'den-hall', name: 'Hành lang đèn', intro: 'Đập đèn thì quái yếu nhưng mất một mẩu truyện.' },
  { id: 'den-altar', name: 'Chính điện', intro: 'Người Giữ Đèn nhốt linh hồn vào đèn để vực không ăn được.',
    boss: 'red_executioner', bossName: 'Người Giữ Đèn', quote: 'Ngoài kia chúng sẽ quên nhau. Trong này chúng còn nguyên.' },
  { id: 'lo-mine', name: 'Mỏ cũ', intro: 'Bác Đe, thợ rèn, rành đường mà không chịu nói vì sao.',
    clue: 'Số đo tay y hệt mười năm trước.' },
  { id: 'lo-flow', name: 'Dòng nham', intro: 'Trên đe cũ còn cái đục khít vết gãy của kiếm, cán có dấu của ông.' },
  { id: 'lo-mouth', name: 'Miệng lò', intro: 'Cự Thạch là lò rèn cũ sống dậy, nuôi bằng tội lỗi của Bác Đe.',
    boss: 'lava_colossus', bossName: 'Cự Thạch', quote: 'Ta rèn cái đục đó. Người đặt hàng mặc áo xám.' },
  { id: 'thanh-wall', name: 'Tường ngoài', intro: 'Thương nhân đưa vào thành, trong gùi là di vật các môn đệ.' },
  { id: 'thanh-tower', name: 'Tháp liềm', intro: 'Tử Thần Liềm chặn đường lên tháp.',
    boss: 'shadow_king', bossName: 'Tử Thần Liềm' },
  { id: 'thanh-throne', name: 'Ngai trên vực', intro: 'Phía trên Vực Quên là ngai của Chúa Tể.',
    boss: 'dark_lord', bossName: 'Chúa Tể' },
];

export const CHAPTER_MEMENTOS = ['Mảnh ở Rừng Câm', 'Mảnh ở Đầm Sương', 'Mảnh ở Đền Đèn', 'Mảnh ở Lò Nham', 'Mảnh cuối'] as const;

export const OPENING_LINE = 'Đem nó đi. Nếu quên vì sao mình cầm nó, hãy quay về.';
export const FINAL_RECOGNITION = [
  'Anh đã chôn em rồi.',
  'Út. Nhanh lên. Anh sắp quên vì sao phải giữ.',
] as const;

export const ENDINGS = {
  crown: { name: 'Thay ngôi', line: 'Người chơi đội vương miện, làng yên ổn. Dần quên mọi người.' },
  sword: { name: 'Một Kiếm', line: 'Nối kiếm, phong ấn lại. Người chơi tan vào kiếm.' },
  'hidden-knight': { name: 'Đổi ca', line: 'Vũ được ngủ, út gác vực, hai anh em thay phiên.' },
  'hidden-rogue': { name: 'Đường thứ hai', line: 'Hai chị em bỏ thành, đi bịt miệng vực còn lại.' },
  'hidden-ironclad': { name: 'Đập kiếm', line: 'Út đập tan kiếm, dùng thân đá chặn vực, cả làng dựng lại sảnh quanh nó.' },
  reunion: { name: 'Ký ức nhập làm một', line: 'Ba ký ức nhập làm một, và lần đầu cả làng nhớ đúng đứa út.' },
} as const;

export const HIDDEN_REQUIREMENT: Record<SkinId, string> = {
  knight: 'Thắng pha 3 mà không hạ đòn kết liễu.',
  rogue: 'Lấy lại đủ ký ức Sương đã bán.',
  ironclad: 'Rèn lại kiếm cùng Bác Đe bằng quặng tổ.',
};

export function storyChapter(stage: number) {
  return CHAPTERS[Math.floor(stage / 3)] ?? CHAPTERS[0];
}

export type MemoryItem = 'burial' | 'lantern' | 'painting' | 'relic' | 'letter' | 'herb' | 'ore';
export interface StoryPoint {
  id: string;
  stage: number;
  segment: number;
  x: number;
  kind: MemoryItem;
}

const groups: [MemoryItem, number, number, number[]][] = [
  ['burial', 0, 0, [196, 366, 528, 684]], ['burial', 1, 0, [210, 416, 602]], ['burial', 2, 0, [248, 451, 668]],
  ['lantern', 6, 0, [310, 560]], ['lantern', 7, 0, [220, 407, 625]], ['lantern', 8, 0, [326, 625]],
  ['painting', 9, 0, [266, 581]], ['painting', 10, 0, [235, 507]], ['painting', 11, 0, [296, 656]],
  ['ore', 10, 1, [583]],
  ['relic', 12, 0, [242, 548]], ['relic', 13, 0, [694]],
  ['letter', 0, 1, [637]], ['letter', 3, 0, [675]], ['letter', 5, 0, [651]],
  ['letter', 7, 1, [611]], ['letter', 13, 0, [385]],
  ['herb', 1, 0, [687]], ['herb', 4, 0, [634]], ['herb', 10, 0, [678]],
];
export const STORY_POINTS: StoryPoint[] = groups.flatMap(([kind, stage, segment, xs]) =>
  xs.map((x, slot) => ({ id: `${kind}-${stage}-${segment}-${slot}`, stage, segment, x, kind })));
