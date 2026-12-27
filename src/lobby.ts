import type { BossId } from './types';

export const LOBBY_SPAWN_X = 74;
export const LOBBY_SPEED = 184;
export const LOBBY_STATIONS = [
  { id: 'forge', x: 202, name: 'Thợ rèn', accent: 0xe19a61, action: 'MỞ LÒ RÈN' },
  { id: 'skills', x: 365, name: 'Sư phụ', accent: 0x8ed5c8, action: 'HỌC VÕ' },
  { id: 'codex', x: 528, name: 'Bia đá', accent: 0xbda7f1, action: 'ĐỌC HỒ SƠ' },
  { id: 'portal', x: 690, name: 'Cổng hành trình', accent: 0x9de5ff, action: 'VÀO CỔNG' },
] as const;

export type LobbyStation = typeof LOBBY_STATIONS[number];

export function moveInLobby(x: number, direction: -1 | 0 | 1, dt: number): number {
  return Math.max(30, Math.min(770, x + direction * LOBBY_SPEED * dt));
}

export function nearbyLobbyStation(x: number): LobbyStation | undefined {
  return LOBBY_STATIONS.find((station) => Math.abs(x - station.x) <= 62);
}

export const BOSS_DIALOGUE: Record<BossId, { before: string; after: string; news: string }> = {
  rust_knight: {
    before: 'Lưỡi kiếm gãy đã nằm dưới gốc rừng từ đêm ta ngã xuống. Tiến lên, cho ta thấy ngươi có thể mang nó đi.',
    after: 'Lấy mảnh thép dưới chân ta. Mảnh kế tiếp còn vướng trong lời thề của Kiếm Hồn.',
    news: 'Mảnh thép đầu tiên đã trở về. Phần bị mất của nó đang gọi từ sâu trong rừng.',
  },
  sword_spirit: {
    before: 'Ta từng là tiếng ngân của thanh kiếm ấy. Đánh thức nhịp còn sót lại, ta sẽ trao ngươi mảnh của lời thề.',
    after: 'Ta đã nghe thấy tiếng ngân lần nữa. Hãy mang mảnh này đến Đền Lửa.',
    news: 'Kiếm Hồn đã buông lời thề. Đền Lửa là nơi những mảnh kiếm từng được tôi luyện.',
  },
  red_executioner: {
    before: 'Có người trả bằng máu để niêm phong mảnh kiếm ấy. Ngươi định trả bằng gì?',
    after: 'Mảnh kiếm ở sau bệ lửa. Giữ lấy nó trước khi lửa nuốt hết ngôi đền.',
    news: 'Mảnh kiếm trong Đền Lửa vẫn còn nóng. Có vật gì đó bên dưới bệ đá đang chuyển mình.',
  },
  lava_colossus: {
    before: 'Thép gãy. Lửa tắt. Nhưng ta vẫn giữ lời người thợ rèn cuối cùng.',
    after: 'Lấy phần lõi còn đỏ. Trên Tuyết Sơn, hãy để nó nguội trong tay ngươi.',
    news: 'Lõi đỏ chỉ nguội được ở Tuyết Sơn. Cổng phía bắc đã tan lớp băng chắn lối.',
  },
  frost_regent: {
    before: 'Ta giữ mảnh kiếm để ngăn bóng tối vượt đèo. Nếu mang nó đi, ngươi phải tự đứng chắn đường.',
    after: 'Mảnh kiếm đã rời băng. Bóng tối đang chờ ngươi bên kia thành.',
    news: 'Mảnh băng đã nhập vào lõi kiếm. Đường đến Thành Hắc Ám hiện ra sau đèo.',
  },
  shadow_king: {
    before: 'Ngươi gom từng mảnh thép mà vẫn không nhớ bàn tay nào đã bẻ gãy chúng. Hãy nhìn ta.',
    after: 'Mảnh chuôi nằm trong bóng của ta. Kẻ hạ nhát cuối đang đợi ở điện sâu nhất.',
    news: 'Mảnh chuôi đã trở lại. Chỉ còn lưỡi kiếm Chúa Tể giữ trong điện.',
  },
  dark_lord: {
    before: 'Chính ta bẻ thanh kiếm ấy để không ai có thể kết thúc cuộc chiến. Vậy mà ngươi mang nó đến tận đây.',
    after: 'Nhát chém cuối đã nối lại lưỡi kiếm. Mang nó ra ngoài. Hãy để người sống nhìn thấy bình minh.',
    news: 'Thanh kiếm đã liền lại. Người trong sảnh có thể nghe tiếng chuông sáng từ phía thành.',
  },
};

export function lobbyDialogue(station: LobbyStation['id'], boss?: BossId): string {
  const news = boss ? BOSS_DIALOGUE[boss].news : 'Thanh kiếm đã vỡ thành bảy mảnh. Qua cổng để lần theo dấu mảnh đầu tiên.';
  if (station === 'forge') return `${news} Mang nguyên liệu về đây để nâng vũ khí.`;
  if (station === 'skills') return `${news} Lên cấp để có điểm học võ.`;
  if (station === 'codex') return news;
  return 'Chạm để mở bản đồ thế giới.';
}
