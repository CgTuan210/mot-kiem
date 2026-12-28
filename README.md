# Một Kiếm

Game hành động 2D đối kháng Boss kiểu pixel-art (Phaser 3 + TypeScript + Vite + Capacitor iOS).

## Tính năng chính
- **Chiến dịch 15 ải** qua Rừng Câm, Đầm Sương, Đền Đèn, Lò Nham và Thành Đêm. Bia trong làng ghi ký ức, mảnh kiếm và các việc còn dang dở. Có thể chơi lại để đổi lựa chọn hoặc tìm đồ bỏ sót.
- **Làng chân núi** có nhiệm vụ, quầy thuốc, lò rèn, sân tập và đền. Nhà sáng đèn theo tiến trình. Điểm lưu chiến dịch trước và chiến dịch 15 ải được lưu riêng.
- **Âm thanh** gồm 10 vòng nhạc gốc và 5 nhóm có âm lượng riêng. Hội thoại dùng tiếng blip và dừng tiếng khi hiện hết câu.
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
- `src/vfx.ts` — Nền đấu trường, vệt chém, tia lửa, camera spring và object pool.
- `src/story-data.ts`, `src/story-progress.ts` — Dữ liệu 15 màn, ký ức, nhiệm vụ và điều kiện kết thúc.
- `src/village.ts` — Trạm, di chuyển, camera và độ suy giảm âm lượng theo khoảng cách.
- `src/sfx.ts` — Bộ trộn Web Audio, chuyển nhạc, âm thanh chiến đấu và hội thoại.
- `src/haptics.ts` — Tích hợp rung Taptic Engine & ẩn StatusBar trên iOS.
- `test/` — Unit test Vitest (`logic.test.ts`, `controls.test.ts`).
- `ios/App/` — Dự án native Capacitor iOS (khóa màn hình ngang).
- `.github/workflows/ios-ipa.yml` — Workflow GitHub Actions build file `MotKiem-unsigned.ipa` trên `macos-15-intel`.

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

Từ menu chọn **Vào sảnh kiếm**. Dùng A/D, phím mũi tên hoặc nút cảm ứng để đi. Giữ Shift hoặc bật **Chạy** để chạy. Nhấn E cạnh NPC và cổng. Trong màn, nhấn P hoặc nút tương tác để lấy vật phẩm, trả phí đò hoặc dùng thuốc. Enter hiện hết câu rồi chuyển câu; phím 1–3 chọn câu trả lời. Mở **Cài đặt → Âm lượng từng nhóm** để chỉnh âm thanh.

Canvas phủ hết khung hình và giữ vùng điều khiển trong safe-area. Tọa độ chiến đấu vẫn là 800×450. Render dùng DPR với ngân sách điểm ảnh 1080p. Chế độ hiệu ứng nhẹ dùng ngân sách 720p. Game cũng giảm độ phân giải trong phiên hiện tại nếu khung hình liên tục trễ trong lúc đánh. Có thể kiểm tra FPS và nhiệt bằng Instruments trên iPhone thật.

Nền sảnh và bộ hình vũ khí được tạo bằng ImageGen. Vệt hất, quét và đuốc dùng PixelFX. Giấy phép nằm trong `public/licenses/pixelfx.txt`.

## Nhập art PNG gốc

Đặt các sheet gốc trong `public/art/sheets/`. Dùng Python 3.10+ và Pillow. Lệnh kiểm kê trả tọa độ bao và số mảnh liền nhau theo tên. Màu trắng thông ra mép bị bỏ. Vùng trắng nằm trong viền của nhân vật được giữ.

```sh
python3 scripts/import-art-sheets.py --inspect
python3 scripts/import-art-sheets.py --pilot-layout /duong-dan/toa-do-da-do.json
```

Lượt thử dùng Hiệp Sĩ Lam (`knight` + `sword`) và Kỵ Sĩ Rỉ Sét (`rust_knight`). JSON tọa độ có hai mục theo ID nhân vật. Mỗi mục có `foot` (giữa hai chân), `grip` (điểm cầm trên thân), `weapon_cut` (đa giác tách vũ khí) và `height` (chiều cao từ chân tới đỉnh thân trong tọa độ game). Ba tọa độ đầu tính theo pixel sheet gốc. Với `knight`, nhập thêm `weapon_pivot` trên kiếm ở hàng dưới và `weapon_ratio` để khớp tỷ lệ kiếm trên tay. Với boss, `weapon_pivot` mặc định tại `grip`. Máy cắt giữ RGB gốc và thu tỉ lệ bằng nearest-neighbor ở mật độ 2 pixel ảnh trên một đơn vị game. Kiểm tra các vùng hở do tách kiếm trên PNG thành phẩm trước khi duyệt.

Sau khi có PNG và manifest trong `public/art/pilot/`, bật `?art=pilot` trên web, hoặc dùng `VITE_ART_PILOT=1 npm run ios:sync` để bật khi đóng gói iOS. Dùng `?hitboxes=1`, phím H hoặc `VITE_ART_HITBOXES=1` để thấy vùng va chạm. Cờ art mặc định tắt. Trên web có thể chọn `?art=legacy` để quay về rig cũ.

- Nhân vật còn lại khớp `rogue` + `dualblades` và `ironclad` + `greatsword`. `spear` và `bloodblade` chưa có hình tương ứng.
- Bốn boss còn lại đã xác định được là `sword_spirit`, `red_executioner`, `lava_colossus` và `dark_lord`. Cần xác nhận Tử Thần Tím có dùng cho `shadow_king` không. `frost_regent` chưa có ảnh.
- Trạm sư phụ và thợ rèn đã có ID `skills` và `forge`. Sáu NPC khác chưa có trạm trong sảnh. Bia đá và cổng là hai trạm riêng.

### Art v5 đã duyệt

- `public/art/native_png/`: 25 PNG gốc 1x; `public/art/fx/`: 4 bộ PixelFX, giữ 24 frame gốc, sheet, metadata và CREDITS.txt. Không dùng `preview_png/`.
- Mở **Trang bị → Kho đồ** để xem 9 mảnh giáp, 3 nhẫn, thử liềm/búa trên cả 3 nhân vật và xem 4 vệt chém. Màn này chỉ xem trước, không cấp quyền sở hữu hay thay đổi chỉ số.
- Quạ (chương 1), Ông Lái (2), Bé Đèn (3), Lão Mực (4), Kiều (5) dùng art mới tại vị trí sảnh đã mở theo truyện; Bà Mận ở quầy nước. Người Không Tên hiện bóng mờ cạnh bia sau khi qua chương 5, và dùng sprite mới trong trận NG+ có sẵn.
- FX: nguồn 24 frame/30 fps (0,80 giây). Frame nhìn thấy phổ biến/không phổ biến/huyền thoại là 1–17 (0,567 giây ở tốc độ nguồn), hiếm là 1–16 (0,533 giây). Xem trước chỉ phát các frame này và giới hạn thời lượng bằng hồi đòn ngắn nhất, gồm hệ số rune Gió và combo; vệt chém thường trong trận giới hạn thêm theo hồi đòn thực tế. Bốn skin chưa được trang bị vào trận (chờ quyền sở hữu từ server).
- Chưa có art frame chạy/chém mới cho 3 nhân vật chính hoặc hoạt ảnh riêng cho 7 NPC; giữ rig hiện tại. Không dùng ảnh thử vũ khí để mở khóa liềm/búa.
