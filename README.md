# Một Kiếm

Game hành động 2D đối kháng Boss kiểu pixel-art (Phaser 3 + TypeScript + Vite + Capacitor iOS).

## Tính năng chính
- **12 ải thuộc 4 vùng**: Rừng Trăng Xám, Đền Lửa Cổ, Tuyết Sơn và Thành Hắc Ám. Mỗi vùng có nguyên liệu riêng. Phần thưởng rơi trong trận được cộng khi qua ải.
- **Cấp nhân vật 1–30**. Hạ địch để nhận XP và tăng sinh lực. Mỗi 2 cấp có 1 điểm học kỹ năng. Bản đồ ghi cấp đề nghị cho từng ải.
- **Lò rèn +10**. Mỗi cấp thêm 5% sát thương. Mốc +3, +6 và +10 mở hiệu ứng. Từ +5 có thể đổi giữa nhánh Công và Thủ. Boon chỉ hiệu lực trong lượt chơi hiện tại.
- **Combo ba nhịp**. Mỗi vũ khí có hai chuỗi riêng. Nhấn Chém tại chỗ để dùng chuỗi cơ bản. Giữ hướng về phía địch khi nhấn Chém nhịp đầu để dùng chuỗi tiến đòn. Nhấn tiếp hai lần trong cửa sổ nối đòn. Hai tab trong menu Trang bị diễn thử từng chuỗi.
- **Hệ thống Đỡ / Perfect Block / Parry**:
  - **Đỡ (Block)**: giảm 75% sát thương, trừ thanh **Thế Thủ**.
  - **Perfect Block (`0.22s`)**: nhận **0 sát thương**, **phản 100% sát thương** vào boss (hoặc đảo chiều toàn bộ sóng năng lượng), làm boss choáng.
  - **Parry Phản Kiếm**: chém phản **`2.5×`** ngay sau Perfect Block mà không tốn điểm Nạp.
- **UI & Nút cảm ứng thiết kế riêng cho iOS**: phong cách sơn mài & viền vàng cổ điển, D-pad liền khối, 4 nút tròn có icon vector (*Chém / Đỡ / Lướt / Nhảy*), Taptic Engine haptics, khóa màn hình ngang, hỗ trợ safe-area.
- **Tối ưu hiệu năng**: gộp toàn bộ 192 sprite frame vào **1 atlas duy nhất**, object pooling cho bóng mờ & số sát thương, dirty-checked HUD.

## Cấu trúc thư mục
- `src/logic.ts` — Logic chiến đấu, vật lý, AI boss, va chạm (thuần TypeScript, có unit test).
- `src/main.ts` — Scene Phaser, HUD sơn mài & điều khiển bàn phím/cảm ứng.
- `src/controls.ts` — Bố cục vùng chạm iOS và hàm kiểm tra D-pad (single source of truth).
- `src/sprites.ts` — Sinh pixel-art thủ tục và đóng gói thành 1 texture atlas.
- `src/vfx.ts` — Nền 5 màn, vệt chém, tia lửa, camera spring, object pool.
- `src/sfx.ts` — Tổng hợp âm thanh Web Audio tương thích WKWebView iOS.
- `src/haptics.ts` — Tích hợp rung Taptic Engine & ẩn StatusBar trên iOS.
- `test/` — Unit test Vitest (`logic.test.ts`, `controls.test.ts`).
- `ios/App/` — Dự án native Capacitor iOS (khóa màn hình ngang).
- `.github/workflows/ios-ipa.yml` — Workflow GitHub Actions build file `MotKiem-unsigned.ipa` trên `macos-15`.

## Lệnh phát triển
```bash
npm install
npm run dev        # Chạy dev server (Vite)
npm test           # Chạy unit test (Vitest)
npm run build      # Kiểm tra TypeScript & build dist/
npm run ios:sync   # Build web + copy sang ios/App/App/public
npm run ios:open   # Mở Xcode (trên macOS)
```

## Build IPA (iOS)
Push repo lên GitHub → vào tab **Actions** → chạy workflow **Build iOS IPA (unsigned)** → tải artifact **`MotKiem-unsigned-ipa`**.

Từ menu chọn **Vào sảnh kiếm**. Đi bằng A/D, phím mũi tên hoặc nút cảm ứng. Đến gần thợ rèn, sư phụ, bia đá hay cổng rồi nhấn E hoặc nút tương tác. Cổng mở bản đồ thế giới. Mục **Tiếp tục** trong menu mở lại điểm lưu.

Canvas phủ hết khung hình và giữ vùng điều khiển trong safe-area. Tọa độ chiến đấu vẫn là 800×450. Render dùng DPR với ngân sách điểm ảnh 1080p. Chế độ hiệu ứng nhẹ dùng ngân sách 720p. Game cũng giảm độ phân giải trong phiên hiện tại nếu khung hình liên tục trễ trong lúc đánh. Có thể kiểm tra FPS và nhiệt bằng Instruments trên iPhone thật.

Nền sảnh và bộ hình vũ khí được tạo bằng ImageGen. Vệt hất, quét và đuốc dùng PixelFX. Giấy phép nằm trong `public/licenses/pixelfx.txt`.
