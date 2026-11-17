# Manga World: giao diện vẽ tay, intro khung truyện, timeline trang truyện

Ngày: 2026-11-17 · Nhánh: `feat/world-skins` (chưa phát hành tới khi xong hết)
Nguồn quyết định: buổi hỏi đáp ngày 17/11 với Jue (Q1–Q25).

## 1. Mục tiêu

World "Anime / Manga" phải là manga từ đầu tới cuối, như cách Pixel là pixel từ đầu tới cuối:
- Mọi phần giao diện trông như được vẽ bằng mực lên giấy.
- Hai nhân vật là Minthư và Jue vẽ theo nét manga.
- Intro được kể bằng các khung truyện.
- Lịch của một ngày là một trang truyện.

Ba world còn lại (retro, cyberpunk, lollipop) giữ nguyên giao diện hiện tại. Intro của từng world sẽ được làm lại ở các lượt sau, mỗi lượt có spec riêng.

**Ngoài phạm vi:**
- Nội dung ảnh do người dùng tải lên (scrapbook, avatar). Chỉ phần khung bao quanh ảnh được vẽ tay.
- Giao diện riêng của các world khác.
- Bất kỳ việc phát hành nào.

## 2. Ngôn ngữ thị giác

| Thành phần | Quy ước |
|---|---|
| Giấy | Nền ngà `--bg #F5F1E8`, có thớ giấy rất nhẹ (chấm 3 % mực). Thẻ dùng `--card #FFFCF5`. |
| Mực | `--ink #1E1A1C`. Nét viền dày 2,5 px, đầu nét hơi to hơn đuôi, không thẳng tuyệt đối. |
| Screentone | Chấm tròn đều, mực 18–30 %, cỡ ô 4–6 px. Dùng cho bóng đổ, nền phụ, trạng thái đã qua. Không dùng đổ bóng mờ. |
| Màu nhấn | Duy nhất một màu đỏ rượu `--hot #A63748`, dùng cho chặng đang diễn ra, nút chính, tim và nơ của Minthư. Màu người dùng chọn chỉ thay màu nhấn này, nền và mực giữ nguyên. |
| Khung truyện | Viền mực, gutter trắng 8–12 px giữa các khung. Góc vuông, đôi khi có khung chéo. |
| Bóng thoại | Thông báo, toast, tooltip, tiêu đề sheet. Có đuôi nhọn chỉ vào nơi phát ra. |
| SFX | Chữ hiệu ứng tiếng Nhật (`ドキッ`, `きゅん`, `チラッ`) chỉ dùng trang trí, luôn có `aria-hidden`. |
| Vạch tốc độ | Dùng cho chuyển động và trạng thái đang nhấn, không bao giờ nằm sau chữ cần đọc. |

### 2.1 Cách làm nét vẽ tay cho giao diện

- **Viền:** dùng `border-image` 9-slice từ một SVG viền mực vẽ tay. Mỗi loại khung chỉ có một file SVG nhỏ: thẻ, nút, ô nhập, bóng thoại, tab. Cách này nhẹ, giãn theo mọi kích thước, và chữ bên trong vẫn sắc nét.
- **Không dùng `filter: url(#displace)` trực tiếp** trên các phần tử có thể cuộn. Bộ lọc SVG trên hàng chục phần tử làm khung hình chậm khi cuộn trên điện thoại. Chỉ tấm biển hero, vốn đứng yên, được dùng bộ lọc làm rung nét.
- **Screentone:** dùng `radial-gradient` lặp lại, theo token `--tone-*`. Không cần ảnh.
- Mọi quy tắc nằm trong `src/worlds/anime/skin.css` và chỉ áp cho `:root[data-art-style='anime']`, giống cách `pixel/skin.css` đang làm.
- Viền focus, viền lỗi và trạng thái đang chọn vẫn phải thấy rõ (tương phản ≥ 3:1 với giấy).

### 2.2 Danh sách thành phần phải đổi

Header, thanh tab, nút (`tactile-btn`, `chip`, `tool-btn`), thẻ (`tactile-card`, `.st`, `event-card`), tấm biển hero và `mini-sign`, sheet và modal, ô nhập và select, toast, bảng thông báo, thanh hoàn tác, màn khoá PIN, trình xem sổ ảnh, trang scrapbook, trang Đôi mình, trang Giao diện, icon (bộ icon nét mực trong `anime/icons.tsx`), và loader.

Nghiệm thu: ở world anime, chụp màn hình của cả 5 tab cùng mọi sheet không còn chỗ nào giữ bo tròn, đổ bóng mờ hay viền thẳng tắp của giao diện mặc định.

### 2.3 Font (Jue đã chọn cặp A, 17/11)

- **Tiêu đề và SFX:** **Dela Gothic One**, đậm như chữ hiệu ứng trong manga.
- **Nội dung, lời thoại:** **Yomogi**, nét bút viết tay.

Cả hai font đều có bộ glyph `vietnamese` và chữ Nhật trên Google Fonts. Font tải qua `next/font/google`, giống các font khác của dự án. Yomogi thay cho Manrope ở world anime.

## 3. Mascot Minthư và Jue

- **Ảnh tham khảo** (Jue đồng ý gửi cho Gemini):
  - Ảnh 1 và 2: hai bạn.
  - Ảnh 6: Jue.
  - Ảnh 3–5: Minthư với các kiểu trang điểm và trang phục khác nhau.
- **Minthư:** tóc đen dài thẳng, mái bằng dày, nơ đỏ rượu (thứ duy nhất có màu), mắt to, hay ngước nhìn lên, má phồng. Mặc blouse trắng tay bèo nhún và đeo vòng cổ ren; có thể thay bằng váy đen tay ren.
- **Jue:** tóc đen ngắn dày, mái hơi dựng, kính gọng đen vuông, khuyên tai trái, dây chuyền bạc, sơ mi cổ tàu, cười tươi. Cao hơn Minthư khoảng một cái đầu.
- **Nét vẽ:** manga đen trắng, mực và screentone. Màu chỉ có ở nơ của Minthư và má ửng hồng (đỏ rượu nhạt).
- **12 hình** theo các `ArtKey` hiện có, ảnh vuông 640 px, nền trong suốt, giữ nguyên `mascotSize: 640`. `selfie` là hai bạn chống nắm tay lên má (ảnh 2). `hug` là Jue ôm Minthư từ phía sau (ảnh 1).
- Bỏ "Nagumo × Osaragi" khỏi mô tả và chữ alt; thay bằng Minthư và Jue.

### 3.1 Quy trình vẽ (Gemini 4 Hydrogen qua `agy`)

1. Claude viết brief: tư thế, bố cục, nét, kích thước và các ảnh tham khảo.
2. Hydrogen vẽ một tờ phác gồm cả 12 tư thế.
3. Claude duyệt, gửi Jue xem, Jue duyệt.
4. Hydrogen vẽ hoàn chỉnh từng hình.
5. Claude tự kiểm tra từng hình bằng máy, không tin vào câu trả lời của Gemini:
   - File thật sự tồn tại.
   - Kích thước đúng 640×640.
   - Nền trong suốt (4 góc có alpha bằng 0).
   - **Không có pixel đặc nào nằm trên 4 mép ảnh.** Lỗi cắt mất đầu của lollipop girl bắt nguồn từ đây.
   - Chọn lại ảnh nếu nét giữa các hình không đồng nhất.
6. Chuyển sang webp, lưu vào `public/chars/worlds/anime/`, cập nhật `assets.json`.

Lệnh `agy` chạy **không có** cờ `--dangerously-skip-permissions`, chỉ chạy trong thư mục nháp.

## 4. Intro anime: khung truyện

Intro anime được viết lại hoàn toàn, không dùng bộ máy chung (`boardAct`/`tossActs`...). `WorldPack.intro` có thêm một trường để chọn một kịch bản riêng:

```ts
introScript?: 'manga';   // không có trường này thì dùng bộ máy chung như hiện tại
```

`Intro.tsx` giữ nguyên phần dùng chung: mở và đóng, chạm để bỏ qua, chỉ chạy lần đầu trong phiên, nhận chỗ của tấm biển hero, tôn trọng `prefers-reduced-motion`, và chạy ruy băng sau khi tấm bảng đáp. Riêng phần diễn của world anime nằm trong `src/components/intro/manga/`.

### 4.1 Kịch bản v2 (sẽ chỉnh sau khi Jue xem trên màn hình)

| Thời gian | Khung | Nội dung | Chữ (tiếng Nhật) |
|---|---|---|---|
| 0–1,0 s | 1, dọc | Cận mắt Minthư ngước nhìn lên dưới mái bằng | SFX `チラッ` |
| 1,0–2,0 s | 2, chéo | Jue quay lại, kính loé sáng, vạch tốc độ | thoại `…ん？` |
| 2,0–3,0 s | 3, ngang | Hai bạn đứng cạnh nhau, Minthư má ửng hồng, nền screentone | SFX `ドキッ♡`, thoại nhỏ `…見た？` |
| 3,0–4,2 s | 4, lớn | Jue ôm Minthư từ phía sau, hai bạn chống nắm tay lên má, tấm bảng "Our Date Board" phía trên | SFX `きゅん♡` |
| 4,2–5,5 s | Chuyển cảnh | Zoom vào tấm bảng ở khung 4, gutter và các khung khác tan đi, tấm bảng bay về chỗ của nó trên hero | – |

**Cách mỗi khung xuất hiện:**
- Viền khung tự vẽ ra trong khoảng 180 ms (`stroke-dashoffset`).
- Tranh hiện lên như mực in: lộ dần theo hướng đọc, phải sang trái, trong 2–3 nấc.
- SFX nảy lên trong dưới 0,25 s.
- Không dùng hiệu ứng mờ dần kiểu phim.
- Chữ SFX và lời thoại là chữ HTML/SVG đè lên trên tranh, không vẽ chết trong ảnh, để chữ luôn sắc nét và có thể làm chuyển động.

**Bố cục:**
- **Điện thoại:** các khung xếp thành một trang dọc vừa khít màn hình.
- **Máy tính:** một trang đôi nằm giữa màn hình, hai bên là giấy có screentone.
- Ở cả hai cỡ, khung 4 phải chứa đúng chỗ của tấm biển hero, để phần zoom nối liền.

**Tranh cần vẽ:** 4 tranh khung, nền giấy, cùng tỷ lệ với khung. Tấm bảng ở khung 4 **không vẽ vào tranh**: dùng chính tấm biển thật, đặt lên trên tranh. Nhờ vậy khi chuyển cảnh, đó vẫn là cùng một vật.

## 5. Timeline A: trang truyện (world anime)

- `LiveTimeline` giữ nguyên dữ liệu và cách tương tác: mở rộng chặng, tick việc cần làm, giờ Việt Nam.
- Ở world anime, danh sách được dàn thành một trang manga:
  - Mỗi chặng là một khung.
  - Khung xen kẽ cỡ rộng và hẹp: chặng chính (`main`) và chặng đang diễn ra luôn là khung rộng.
  - Các khung cách nhau bằng gutter.
  - Vẫn đọc tuần tự từ trên xuống dưới, không có ghim hay chặn cuộn.
- Chặng đang diễn ra có viền đỏ rượu và một SFX nhỏ `いま！`.
- Chặng đã qua phủ screentone xám. Chặng chưa tới để trắng.
- Mỗi khung có một hình nhỏ của cặp đôi theo loại chặng (các tư thế đã có) ở góc khung. Dưới 600 px chiều ngang thì ẩn hình này.
- Các world khác vẫn hiển thị danh sách như hiện tại. Phần khung chung (vai trò từng khung, ô hình theo loại chặng) dùng lại được khi làm timeline cho các world khác.

## 6. Kiểm chứng

- **Unit test:**
  - `introScript` chọn đúng kịch bản.
  - Lịch các khung của intro manga đúng thời gian ở bảng 4.1, mỗi SFX dưới 0,25 s.
  - Thứ tự và kích cỡ khung của timeline A.
  - Bộ kiểm tra ảnh mascot: không có pixel đặc trên mép, 4 góc có alpha 0, đúng 640×640.
- **Quay bằng Chromium ẩn** ở 375×812 và 1440×900:
  - Intro anime: từng khung và đoạn zoom nối liền vào tấm biển.
  - Đủ 5 tab và các sheet ở world anime.
  - Kiểm tra không khung hình nào chậm quá 34 ms khi cuộn.
- **Jue duyệt:** tờ phác mascot, tranh hoàn chỉnh, intro trên màn hình, và cặp font.

## 7. Thứ tự làm

1. Đã xong: sửa lollipop, gỡ Day story.
2. Theme manga cho giao diện: SVG viền, `skin.css`, icon, font.
3. Mascot: phác, duyệt, vẽ hoàn chỉnh, kiểm tra.
4. Intro manga.
5. Timeline A cho world anime.
6. Review cả nhánh. Phát hành chỉ khi Jue xác nhận; các world khác làm intro ở các lượt sau.
