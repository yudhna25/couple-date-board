# Our Date Board: áo giao diện trọn vẹn theo art style và preloader mới

**Ngày:** 2026-11-09
**Trạng thái:** Đã duyệt thiết kế qua trò chuyện (4 phần), chờ người dùng duyệt bản spec.
**Loại:** Kiến trúc (hai hệ con: hệ "gói style" cho toàn app, và preloader dùng chung hệ đó).
**Mốc nền:** `747c962`. Sáu art style đã có (Illustration, Anime, Cyberpunk, Retro, Lollipop, Pixel), 51 test pass.

## Ý định

Người dùng nói:

- Ruy băng của preloader hiện tại xấu và lỗi. Được phép đập đi xây lại hoặc đổi ý tưởng, miễn đạt độ chau chuốt cỡ awwwards.
- Đổi art style thì **mọi** thành phần phải đổi theo: khung, bảng, nút, font… Ví dụ Pixel thì tất cả đều pixel.
- Muốn có thể tùy ý thêm nhiều art style khác về sau.

Người dùng đã chọn:

- Preloader đổi theo art style. Làm hệ giao diện trước, preloader dùng chung hệ đó.
- Độ sâu: da (font, màu, viền, góc, bóng, icon), chuyển động riêng, và khung trang trí riêng.
- Ý tưởng preloader là ghép A + C: đếm ngày bên nhau, rồi ruy băng thắt nơ, rồi mascot kéo dây mở vào app.
- Cách làm lai: CSS và thông số cho phần lớn, cộng ba "khe" React (icon, khung SVG, preloader).

Giả định của người xây dựng (người dùng không phản đối khi duyệt):

- Giữ nguyên bố cục và chức năng các tab. Chỉ thay lớp da.
- Mọi chữ tiếng Việt phải đọc được ở mọi style.
- Không làm lùi phần tối ưu hiệu năng trước đó.

## Hiện trạng đã quan sát (bản build ngày 2026-11-09, commit 747c962)

- **Preloader:**
  - Trắng màn khoảng 1,5–3 giây trước khi bảng xuất hiện.
  - Ở khung 375 px, bảng lệch phải và tiêu đề bị cắt thành "Our Dat".
  - Ruy băng gồm nhiều đoạn SVG mask, đứt ở mép màn hình. Chữ chạy theo đường cong bị lỗi ("mi thuw").
  - Mascot che ruy băng.
- **Art style:**
  - `art-worlds.ts` có biến màu và một ít biến chất liệu. `src/styles/art-worlds.css` mới áp các biến này cho `.tactile-card`, `.sign`, `.tactile-btn`, `.chip`, `.tool-btn`.
  - Phần còn lại của `globals.css` (khoảng 238 class) dùng giá trị cứng như `999px`, `50%` hay font viết tay.
  - Pixel dùng Courier New.
  - Icon là khoảng 25 SVG viết rải rác trong 12 file.
- **Database:** cột `theme.art_style` có `CHECK (art_style IN (...6 giá trị...))`.

## 1. Ngôn ngữ hình ảnh của từng style

Mọi font dưới đây đều có subset `vietnamese` trên Google Fonts (đã kiểm tra bằng metadata ngày 2026-11-09).

| Style | Tiêu đề / nội dung | Khung, thẻ, sheet | Nút và ô nhập | Chuyển động | Icon |
|---|---|---|---|---|---|
| Illustration | Patrick Hand / Manrope | Giấy kem, viền mực hơi run tay | Viên thuốc bo tròn, bóng mềm | Nảy nhẹ, ease mềm | Nét mực tròn đầu |
| Anime / Manga | Dela Gothic One / Manrope | Khung ô truyện: viền mực đậm, góc vát, screentone | Viền đen dày, có speed lines khi bấm | Khựng rồi bật (smear), không nảy | Nét mực đậm, có bong bóng thoại |
| Cyberpunk | Tektur / Chakra Petch | Panel kính tối, góc cắt chéo, vạch HUD ở góc | Góc cắt chéo, viền neon 1px, hover có vệt quét | Glitch ngắn khi đổi trạng thái, trượt nhanh | Nét mảnh, góc vuông |
| Retro 80s | Bungee / Plus Jakarta Sans | Thẻ bo kiểu tivi CRT, sọc hoàng hôn ở đầu thẻ | Nút nổi khối kiểu cassette | Lăn và nảy chậm | Nét dày, đầu bằng |
| Lollipop | Baloo 2 / Nunito | Bo rất tròn, viền đôi kiểu vỏ kẹo, chấm bi | Nút thạch: bẹp rồi nảy | Đàn hồi squash and stretch | Tròn mập |
| Pixel | Tiny5 / VT323 (cỡ chữ nội dung ×1,15) | Viền khối pixel 9-slice, góc bậc thang, không bo | Nút 8-bit có bóng khối cứng, bấm lún 2px | Theo bước (`steps()`), không ease | Pixel 16×16, `image-rendering: pixelated` |

Quy tắc chung:

- **Áp cho:**
  - nút, chip, ô nhập, select, textarea
  - thẻ, sheet, modal
  - bảng hiệu ở hero và lịch
  - thanh tab, toast, thanh hoàn tác
  - timeline, thẻ sự kiện, khung scrapbook
  - màn PIN
- **Màu:** bảng màu mặc định của từng style giữ như hiện có, vẫn tự pha màu được.
- **Đọc được:** chữ nội dung đạt tương phản AA trên mọi bảng màu mặc định. Trang trí (họa tiết, vạch HUD, speed lines) không nằm dưới hay đè lên chữ nội dung.
- **Giảm chuyển động:** `prefers-reduced-motion: reduce` tắt glitch, giật, nảy, và chỉ giữ chuyển cảnh mờ ngắn.
- **Pixel dễ đọc:** Pixel có tùy chọn "chữ dễ đọc" là cài đặt riêng của từng máy (`localStorage['cdb-readable-body']`, bọc try/catch), không lưu vào theme và không cần cột database mới. Khi bật, chữ nội dung dùng Manrope; tiêu đề, nút và khung vẫn pixel.

## 2. Hệ "gói style"

### 2.1 Cấu trúc gói

Mỗi style là một thư mục:

```
src/worlds/<id>/
  world.ts      // id, nhãn, mô tả, bảng màu, font, thông số, motion, cấu hình preloader
  skin.css      // trang trí không gói được vào thông số, mọi selector bắt đầu bằng :root[data-art-style='<id>']
  icons.tsx     // bộ icon (ánh xạ tên icon → SVG), được phép thiếu
  frame.tsx     // khung trang trí SVG (bảng hiệu, đầu sheet), không bắt buộc
public/chars/worlds/<id>/   // 12 ảnh mascot như hiện nay (Illustration giữ đường dẫn /chars/*.webp)
```

`src/worlds/index.ts` là **danh sách đăng ký duy nhất**. `ART_STYLES`, `ART_WORLDS`, `resolveArtStyle`, các thẻ chọn style ở tab Giao diện, phần kiểm tra theme ở server (`validateThemePatch`) và preloader đều đọc từ đây. `src/lib/art-worlds.ts` vẫn export các tên cũ, nhưng chỉ chuyển tiếp từ danh sách đăng ký để không phải sửa nơi đang dùng.

### 2.2 Bộ thông số (token) của một style

Gồm các nhóm sau, mỗi nhóm là các biến CSS được đặt lên `:root` qua `resolveThemeVariables` như hiện nay:

- **Màu** (giữ như cũ): `--bg`, `--card`, `--ink`, `--muted`, `--sun`, `--hot`, `--violet`, `--earth`, `--water`, `--border`, `--danger`, `--danger-ink`.
- **Chữ:** `--font-display`, `--font-sans`, `--font-body-scale`, `--world-display-tracking`, `--world-display-transform`.
- **Hình khối:** `--world-card-radius`, `--world-sheet-radius`, `--world-sign-radius`, `--world-button-radius`, `--world-field-radius`, `--world-chip-radius`, `--world-corner` (`round` | `cut` | `step`).
- **Nét và chiều sâu:** `--world-border-width`, `--world-border-style`, `--shadow-sm|md|lg`, `--world-press-shadow`, `--world-press-offset`.
- **Bề mặt:** `--world-pattern`, `--world-pattern-size`.
- **Chuyển động:** `--motion-ease`, `--motion-ease-pop`, `--motion-dur-fast|base|slow`, `--motion-steps` (0 = trơn). Mặt JS có thêm `worldMotion(style)`, trả về `{ ease, popEase, durations, steps }` để các timeline GSAP như hero, micro-motion và preloader dùng; Pixel dùng `steps(n)`.

Giá trị mặc định nằm ở gói Illustration. Một gói chỉ ghi phần khác mặc định, nhưng sau khi gộp phải đủ mọi khóa (test 2.6).

### 2.3 Rà CSS hiện có

Thay các giá trị cứng trong `globals.css`, `couple-details.css`, `notifications.css` và `intro.css` bằng token: bo góc, độ dày viền, bóng, font, easing và thời lượng.

- Ngoại lệ: các hình tròn thật như avatar và chấm trạng thái giữ `50%`.
- Mỗi nhóm thành phần ở mục 1 có một class gốc ổn định để `skin.css` bám vào.
- Không đổi markup trừ khi cần thêm class gốc đó.
- Với Illustration, kết quả phải trông như trước khi rà (so ảnh chụp trước và sau).

### 2.4 Ba khe React

- **`<Icon name="…" />`** đọc style từ `ArtWorldProvider`. Có khoảng 25 tên icon, gom từ các SVG đang có (lịch, đồng hồ, vị trí, máy ảnh, xúc xắc, chuông, tim, sao, đóng, kiểm, mũi tên, thùng rác, sửa, cộng, khóa, mắt, hoàn tác…). Mỗi gói cung cấp bộ của mình; thiếu tên nào thì dùng icon của Illustration. Icon Pixel vẽ trên lưới 16×16 và hiển thị sắc nét.
- **`<WorldFrame part="sign" | "sheet-head" />`** vẽ khung SVG của gói nếu có, không thì không vẽ gì. Khung chỉ là trang trí: `aria-hidden`, `pointer-events: none`.
- **Preloader** (mục 3) đọc cấu hình `preloader` trong `world.ts`.

### 2.5 Font

- Dùng `next/font/google` tự host cho Patrick Hand, Manrope, Dela Gothic One, Tektur, Chakra Petch, Bungee, Plus Jakarta Sans, Baloo 2, Tiny5 và VT323. Nunito giữ bản tự host hiện có. Subset `latin` và `vietnamese`, `display: swap`.
- Bỏ thẻ `<link>` Google Fonts trong `layout.tsx`.
- Chỉ preload font của Illustration. Trình duyệt chỉ tải file font khi chữ thật sự dùng font đó, nên mỗi phiên chỉ tải font của style đang dùng. Tab Giao diện tải đủ 6 font để vẽ thẻ xem trước.
- Bộ chọn font cũ (playful, editorial, rounded) vẫn giữ. "Font của style" là lựa chọn mặc định, đứng đầu, và được chọn lại khi đổi style (như hành vi hiện tại).

### 2.6 Thêm style mới

- **Lệnh tạo khung:** `npm run world:new <id>` copy một gói mẫu vào `src/worlds/<id>/` (có chú thích chỗ cần điền), tạo thư mục mascot và thêm một dòng vào `src/worlds/index.ts`. Tên `id` phải khớp `^[a-z][a-z0-9-]{1,31}$` và chưa có.
- **Test "đủ bộ"**, chạy cho mọi gói đã đăng ký, báo rõ thiếu gì:
  - đủ mọi khóa token sau khi gộp mặc định
  - font tiêu đề và nội dung nằm trong danh sách font có subset `vietnamese` (danh sách cố định trong repo, cập nhật khi thêm font)
  - đủ tên icon (thiếu thì cảnh báo, không fail, vì đã có dự phòng)
  - đủ 12 ảnh mascot trên đĩa
  - chữ nội dung trên `--bg` và `--card` đạt tương phản ≥ 4,5:1
  - mọi selector trong `skin.css` bắt đầu bằng đúng `:root[data-art-style='<id>']`
- **Gói chưa xong vẫn chạy:** thiếu icon thì dùng icon gốc, thiếu khung thì không vẽ, thiếu mascot thì dùng cặp Illustration. Test đánh dấu gói là "chưa đủ" (fail ở mục mascot) để không ai lỡ deploy một style dở dang.
- **Database:** migration mới thay `CHECK (art_style IN (...))` bằng `CHECK (art_style ~ '^[a-z][a-z0-9-]{1,31}$')`. Việc tên có tồn tại hay không do server kiểm tra theo danh sách đăng ký. Một theme đã lưu với style không còn tồn tại sẽ được đọc ra là Illustration.
  - Người dùng tự chạy migration này trong Supabase SQL editor (như lần trước).
  - Trước khi migration chạy, sáu style hiện có vẫn hoạt động bình thường; chỉ style mới là lưu chưa được.
- **Hướng dẫn:** `docs/art-worlds/them-style-moi.md` ghi các bước và các quy tắc bắt buộc của mục 1.
- Sáu style hiện có được chuyển sang dạng gói và là ví dụ mẫu.

## 3. Preloader mới (A + C)

### 3.1 Kịch bản (khoảng 6 giây)

| Thời điểm | Diễn biến |
|---|---|
| 0 s | Khung hình đầu render sẵn từ server, không trắng màn: nền của style, số "0", dòng "ngày bên nhau", nút Bỏ qua |
| 0,2–1,8 s | Số đếm kiểu đồng hồ cơ, mỗi cột lăn rồi chậm dần, dừng đúng số ngày bên nhau |
| 1,8–2,6 s | Con số thu nhỏ lên thành dòng phụ "N ngày bên nhau". "Our Date Board" lộ qua mặt nạ từng dòng, khung bảng tự vẽ quanh chữ |
| 2,6–3,8 s | Hai dải ruy băng thẳng, dọc và ngang, bung ra từ tâm bảng. Dải ngang chạy chữ `ribbonText` thành marquee. Nơ bật ra ở giao điểm |
| 3,8–4,8 s | Mascot `greet` của style ló vào, lấy đà, kéo đầu dây. Bảng rung nhẹ theo cú kéo |
| 4,8–6 s | Nơ bung, hai dải tuột khỏi bảng, bảng tách đôi như rèm và lộ app (hoặc màn PIN) bên dưới, rồi preloader gỡ khỏi DOM |

Máy chưa có thông tin đã nhớ (3.3) bỏ đoạn đếm. Tên app hiện ngay từ khung đầu, tổng thời lượng khoảng 4,5 giây.

### 3.2 Bộ áo theo style

Đặt trong `world.ts` → `preloader`:

| Style | Số đếm | Ruy băng và nơ | Rèm mở |
|---|---|---|---|
| Illustration | Số viết tay | Vải đỏ, nơ vẽ mực | Giấy xé đôi |
| Anime | Số in đậm, có speed lines | Ruy băng mực có screentone | Nhát chém chéo cắt đôi khung truyện |
| Cyberpunk | Số glitch rồi khóa lại | Cáp neon có vạch chạy | Đường quét sáng tách màn hình |
| Retro | Bungee kiểu bảng lật | Băng cassette nâu | Tắt CRT, co thành một vạch |
| Lollipop | Số nảy như thạch | Dây kẹo sọc xoắn | Rèm chảy như giọt kẹo |
| Pixel | Số nhảy từng bước | Dải và nơ pixel | Tan thành ô vuông |

Cấu hình gồm:

- `counter`: `'roll' | 'glitch' | 'flip' | 'jelly' | 'step' | 'ink'`
- `ribbon`: lớp CSS và màu
- `bow`: một SVG nhỏ do gói cung cấp
- `curtain`: `'tear' | 'slash' | 'scan' | 'crt' | 'drip' | 'blocks'`

Gói mới không khai báo thì dùng cấu hình của Illustration.

### 3.3 Dữ liệu trước khi đăng nhập

- Mỗi lần tải bảng thành công, app ghi `localStorage['cdb-intro'] = { artStyle, startIso }` (bọc try/catch).
- Preloader đọc khóa này ngay ở client. Số ngày tính theo ngày lịch GMT+7, ngày bắt đầu là ngày thứ 1 (cùng quy tắc của Góc đôi mình).
- Không có hoặc đọc lỗi: dùng Illustration và bỏ đoạn đếm.
- Không thêm dữ liệu nào vào API công khai (`/api/auth/pin` GET) cho người chưa có PIN.
- Khung đầu render từ server không có số ngày, để tránh lệch hydration. Số "0" hiện cho tới khi client đọc xong, thường ngay trong khung hình đầu.

### 3.4 Kỹ thuật

- **Bỏ hẳn** `src/lib/intro-ribbon.ts` và các SVG mask/textPath: không còn hình học đường cong phụ thuộc kích thước màn hình.
- Ruy băng là hai phần tử chữ nhật đặt theo hộp của bảng. Chỉ animate `transform`, `opacity` và `clip-path`. Chữ ruy băng là marquee bằng `translateX`.
- **Bố cục:** bảng rộng `min(86vw, 520px)`, căn giữa theo cả hai trục, không zoom camera. Mascot đặt trong khoảng an toàn để không đè lên tiêu đề. Không tràn ở 320×568, 375×812, 768×1024, 1440×900 và màn ngang 812×375.
- **Chờ tài nguyên:** font của style và ảnh mascot được chờ tối đa 600 ms (`Promise.race`), quá thì chạy tiếp.
- **Một timeline GSAP:** các khối dựng nên timeline đọc easing từ `worldMotion(style)`. Pixel dùng `steps()`.
- **Bỏ qua:** nút Bỏ qua, phím Esc và watchdog 10 giây. Ẩn tab thì tạm dừng.
- **Hoàn tất đúng một lần:** khóa cuộn trang trong lúc chạy và trả lại khi xong; dọn timeline khi unmount; trả focus về chỗ cũ.
- **Giảm chuyển động:** hiện khung cuối 0,4 giây rồi mờ.
- **Phát lại:** mỗi phiên phát một lần (`sessionStorage` như cũ). Nút Xem lại intro ở tab Giao diện giữ nguyên.
- **App bên dưới:** app vẫn tải song song, không đợi preloader. Rèm mở ra thì app (hoặc màn PIN) đã nằm sẵn bên dưới.

## 4. Thứ tự làm, phạm vi và kiểm tra

### 4.1 Thứ tự

Mỗi bước tự đứng được và deploy được:

1. Chuyển 6 style sang gói, tạo danh sách đăng ký, test "đủ bộ", lệnh `world:new`, file hướng dẫn và migration `CHECK`. Giao diện không đổi.
2. Mở rộng token, rà CSS, tự host font. Illustration trông như cũ.
3. `<Icon>` và 6 bộ icon, thay các SVG rải rác.
4. `skin.css` và `frame.tsx` cho Pixel. **Điểm dừng 1:** gửi ảnh chụp các màn Pixel để người dùng duyệt chất lượng.
5. Lần lượt Cyberpunk, Anime, Retro, Lollipop, rồi hoàn thiện Illustration.
6. Preloader mới với 6 bộ áo. **Điểm dừng 2:** gửi ảnh hoặc clip intro trên điện thoại để người dùng duyệt.
7. Kiểm tra tổng, deploy, nhắc người dùng chạy migration.

### 4.2 Ngoài phạm vi

- Đổi bố cục tab.
- Vẽ mascot mới (dùng lại 6 bộ đang có).
- Âm thanh.
- Chế độ tối riêng cho từng style.

### 4.3 Kiểm tra

- **Test tự động (Vitest):**
  - test "đủ bộ" (2.6)
  - `validateThemePatch` chỉ nhận style đã đăng ký
  - theme có style lạ được đọc thành Illustration
  - `worldMotion` cho mọi style
  - tính số ngày theo GMT+7 và quanh nửa đêm
  - hàm bố cục preloader không tràn ở 5 khung màn hình
  - preloader chỉ hoàn tất một lần và gỡ timeline khi bỏ qua hoặc unmount
  - 51 test hiện có vẫn pass
- **Soát bằng mắt:** 6 style × các màn Hiện tại, Lịch sử, Scrapbook, Góc đôi mình, Giao diện, sheet tạo lịch, màn PIN, toast và thanh hoàn tác, ở 375×812 và 1440×900.
- **Hiệu năng:**
  - Tab Hiện tại vẫn 60 fps và không có khung hình dài ở khung điện thoại.
  - Mỗi phiên chỉ tải file font của style đang dùng (xem tab Network).
  - CSS tăng thêm ≤ 30 KB sau gzip.
  - Preloader không gây khung hình dài hơn 50 ms sau khi bắt đầu chạy.

### 4.4 Rủi ro

- **VT323 đọc lâu mỏi mắt:** có tùy chọn "chữ dễ đọc" (mục 1).
- **"Đẹp" và "đúng chất" không test tự động được:** xử lý bằng hai điểm dừng duyệt ảnh.
- **Thao tác DB ở production:** migration `CHECK` cần người dùng tự chạy. Code không phụ thuộc vào việc nó đã chạy, trừ khi lưu một style mới.

## Nguồn tham khảo preloader

Awwwards Inspiration: [Monolith](https://www.awwwards.com/inspiration/pre-loader-monolith), [The Future Label](https://www.awwwards.com/inspiration/pre-loader-the-future-label), [Double Play](https://www.awwwards.com/inspiration/preloader-double-play), [Steven.com](https://www.awwwards.com/inspiration/preloader-steven-com). Mẫu chung: chữ lớn lộ qua mặt nạ, bộ đếm, rèm hoặc khung mở ra, chuyển thẳng vào trang chính.


## 3B. Preloader v2: gói quà lụa (thay §3.1–3.2, duyệt ngày 2026-11-09)

Người dùng xem bản intro đầu ở điểm duyệt 2 và yêu cầu:
- ruy băng gói quà ở mọi style, mỗi style một ruy băng khác;
- đoạn chuyển vào trang chính phải "gỡ quà", rồi dải ruy băng nối thành ruy băng ở trang chính, tấm bảng cũng vậy;
- dải ruy băng mượt như lụa, cảm giác 3D như Designathon;
- nhịp chậm và cảm xúc hơn;
- có nền và không khí theo style.

Người dùng duyệt thiết kế dưới đây ("Duyệt, làm đi"). Thợ chính: GPT 6.1 Sol, effort high.

Tham khảo: Designathon dựng ruy băng bằng một canvas WebGL (`canvas.rb3d`). Dải ruy băng xoắn, đổ sáng theo nếp và có in chữ, chạy liền từ intro vào trang chính.

### 3B.1 Dải lụa 3D dùng chung
- **Renderer:** một renderer WebGL (three.js, đã có trong dependencies) vẽ dải ruy băng:
  - lưới dải (strip mesh) đi dọc một đường Catmull-Rom 3D, xoắn (twist) theo chiều dài;
  - đổ sáng hai mặt theo pháp tuyến;
  - chữ của ribbonText in lên mặt vải bằng texture vẽ từ canvas 2D, lặp liên tục và cuộn theo thời gian.
- **Dùng chung** cho intro và ruy băng ở hero trang chính, thay ruy băng SVG. Đường cong ở hero vẫn do physics hiện có (ribbonPoints) điều khiển.
- **Fallback về ruy băng SVG hiện tại** khi:
  - trình duyệt không có WebGL;
  - người dùng bật prefers-reduced-motion: reduce;
  - bộ đo khung hình thấy quá chậm (trung bình > 24 ms trong 1 giây đầu).
- **Điện thoại:**
  - DPR tối đa 1,5;
  - số đoạn lưới ≤ 160;
  - dừng vẽ khi canvas ra ngoài màn hình hoặc tab bị ẩn;
  - giữ chế độ lite và tạm dừng khi cuộn như hero hiện có.

### 3B.2 Chất vải theo style (khai báo trong world.ts → silk)
| Style | Chất vải |
|---|---|
| Illustration | Satin đỏ (--hot), viền mực (--border), bóng mềm |
| Anime | Toon 2 tông (cel), viền mực đậm |
| Cyberpunk | Dải phát sáng, mép neon (--water/--hot), nền gần trong suốt |
| Retro | Vải mờ có sọc (--hot, --sun, --water) |
| Lollipop | Sọc kẹo xoắn, bóng cao |
| Pixel | Đổ bóng lượng tử hóa (bậc), lọc nearest, mép răng cưa |

Màu luôn đọc từ token của bảng màu đang dùng, kể cả bảng tự pha. Chữ in trên lụa phải đọc được: tương phản với màu vải ≥ 4,5:1.

### 3B.3 Kịch bản (~9,5 giây)
Bấm Bỏ qua hoặc Esc để bỏ được. Mỗi phiên chỉ phát 1 lần, nút Xem lại intro vẫn giữ.

| Thời điểm | Diễn biến |
|---|---|
| 0–1,5 s | Nền và không khí của style hiện dần. Bộ đếm ngày chạy, giữ biến thể counter của từng style |
| 1,5–4 s | Tiêu đề lộ ra trên tấm bảng (mặt hộp quà). Dải lụa bay vào từ ngoài màn hình, quấn quanh bảng hai vòng (đi sau rồi trước bảng), thắt nơ ở góc dưới bên phải (nơ theo style) |
| 4–6 s | Mascot đi vào, cầm đuôi ruy băng kéo nhẹ; bảng rung theo |
| 6–9,5 s | Gỡ quà (xem bên dưới) |

Đoạn gỡ quà (6–9,5 s) diễn ra theo thứ tự:
1. Nơ lỏng ra. Dải lụa trượt khỏi bảng và uốn dài thành đúng đường ruy băng của hero.
2. Tấm bảng bay lên và thu nhỏ đúng vào hình chữ nhật của bảng treo đang chọn ở hero (FLIP). Dây treo thả xuống.
3. Nền intro mờ dần, lộ trang chính.
4. Intro bàn giao cho hero. Đường cong, chất vải và vị trí khớp nhau nên không giật.

Trường hợp đặc biệt và ràng buộc:
- **Chưa đăng nhập (màn PIN):** dải lụa gỡ ra rồi trôi xuống nằm phía sau, bảng thu vào khung PIN.
- **Không có số ngày (máy mới):** bỏ đoạn đếm, mọi mốc phía sau dịch sớm 1,5 s.
- **Giảm chuyển động:** hiện khung cuối 0,4 s rồi mờ.
- **Không che, không tràn:**
  - tiêu đề và dòng số ngày không bao giờ bị lụa, nơ hay mascot che;
  - không có gì tràn khỏi màn hình ở 320×568, 375×812, 812×375 và 1440×900.

### 3B.4 Không khí theo style
Chỉ có trong intro, rồi tan vào nền trang.

| Style | Nền |
|---|---|
| Illustration | Giấy kem, tim vẽ tay lơ lửng |
| Anime | Screentone, cánh hoa anh đào |
| Cyberpunk | Lưới thành phố neon, mưa, vạch quét |
| Retro | Hoàng hôn, lưới chân trời, nhiễu VHS |
| Lollipop | Bong bóng kẹo mờ |
| Pixel | Mây và sao pixel trôi |

Ràng buộc chung cho mọi nền:
- chỉ animate transform/opacity;
- tắt khi bật reduced motion;
- dùng token bảng màu;
- không nằm đè lên chữ.
