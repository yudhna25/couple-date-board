# Our Date Board: intro v3 — hất bảng, kéo ruy băng

**Ngày:** 2026-11-10
**Trạng thái:** Đã duyệt thiết kế qua trò chuyện (3 phần), chờ người dùng duyệt bản spec.
**Thay thế:** toàn bộ §3 và §3B của `2026-11-09-world-skins-and-preloader-design.md` (intro "đếm ngày + rèm" và intro "gói quà lụa").
**Mốc nền:** nhánh `feat/world-skins`, commit `4ea8cd4`, 524 test pass.

## Ý định

Người dùng xem intro "gói quà lụa" và yêu cầu:
- bỏ hẳn ý tưởng intro hiện tại;
- làm intro đơn giản nhưng mượt như intro của Designathon (https://designathon-2026-event-board.vercel.app/), tới đoạn nhân vật trượt và ruy băng kéo theo sau;
- dựa trên khung đó nhưng sáng tạo và độc đáo hơn, riêng cho từng art style;
- thẩm mỹ và ấn tượng cao nhất.

Người dùng đã chọn:
- **Mức sáng tạo:** khung chung cho cả 6 style, mỗi style có chữ ký riêng.
- **Thực thi:** Opus 5.5 kết hợp Gemini 4 Argon (high).

Giả định (người dùng không phản đối khi duyệt):
- Giữ dải lụa 3D ở trang chính, áo giao diện của 6 style và phần ghi nhớ style trên máy.
- Nhân vật là cặp đôi của từng style, dùng ảnh sẵn có: `girl`, `boy` và `adventure` (hai bạn nắm tay chạy).
- Bỏ bộ đếm ngày, nơ, nền động và nút Bỏ qua.

## Phân tích intro tham chiếu (đọc từ mã nguồn trang Designathon)

Intro dài khoảng 6–7 giây, viết bằng Web Animations API, gồm 6 nhịp:

1. Bảng trống bật ra giữa màn hình (0,64 s): scale .35 → 1.06 → .985 → 1, xoay −6° → 2° → 0°.
2. Logo bật vào, slogan nhảy lên từng chữ (mỗi chữ 0,72 s, lệch nhau 0,17 s), quá đà scale 1.28 rồi lắc.
3. Bốn nhân vật nhảy từ đáy lên dưới bảng (0,95 s mỗi bạn, lệch 0,16 s), có squash khi chạm đất, rồi đứng lắc lư khoảng 0,9 s. Một bạn phát ra nốt nhạc bay.
4. Nhún xuống 0,22 s rồi bật lên hất bảng. Các bạn rơi khỏi màn hình; một bạn vọt lên trên.
5. Bảng bay về vị trí thật (desktop 0,95 s theo đường cong; mobile vọt lên khỏi màn hình rồi rơi xuống, 1,25 s). Nền mờ đi trong 0,56 s, trang chính tự chạy hiệu ứng vào. Bảng thật nhận bàn giao và đung đưa bằng vật lý.
6. Một nhân vật trượt theo đầu mút của ruy băng WebGL, dải lụa hiện dần sau lưng (tham số cắt `uCut` trong shader; 1 s trên mobile, 1,6 s trên desktop).

Vì sao nó mượt:
- Rất ít thành phần: bảng, nhân vật, một dải ruy băng.
- Mọi chuyển động là diễn xuất có quá đà rồi ổn định; chỉ dùng translate, rotate, scale, opacity.
- Không có chuyển cảnh: bảng intro là bản sao đặt đúng vị trí bảng thật rồi dời ra giữa, nên bay về là khớp.
- Ruy băng chỉ xuất hiện một lần, ở cuối, do nhân vật kéo ra.
- Việc nặng (WebGL, font, ảnh) làm xong trước khi chạy, trên màn hình trống.
- Chạm bất kỳ đâu để bỏ qua.

## 1. Khung chung (≈6,5 giây, giống nhau ở cả 6 style)

| Nhịp | Nhãn | Bắt đầu | Diễn biến |
|---|---|---|---|
| 0 | prep | trước t=0 | Màn hình chỉ có màu nền của style. Chờ font, ảnh nhân vật và dải lụa sẵn sàng, tối đa 0,6 s (lụa tối đa 2,5 s nếu trang chính có bảng treo) |
| 1 | board | 0 s | Bảng trống bật ra giữa màn hình, quá đà rồi lắc về chỗ (0,6 s) |
| 2 | title | 0,35 s | "Our Date Board" nhảy lên từng chữ, nảy và lắc lư. Dòng "Hẹn nhau một chút nhé." hiện theo |
| 3 | couple | 0,9 s | Bạn nữ nhảy vào từ bên trái, bạn nam từ bên phải (lệch 0,16 s), đáp xuống dưới bảng có squash, rồi đứng nhún nhảy. Hạt bay của style bay lên giữa hai bạn |
| 4 | toss | 3,0 s | Hai bạn nhún xuống 0,22 s rồi bật lên hất bảng, sau đó rơi khỏi màn hình |
| 5 | land | 3,3 s | Bảng bay về vị trí bảng treo thật (desktop: đường cong 0,95 s; mobile: vọt lên rồi rơi xuống 1,25 s). Nền intro mờ dần trong 0,56 s, trang chính chạy hiệu ứng vào. Bảng thật nhận bàn giao, đung đưa bằng vật lý sẵn có. Chữ intro cuộn đi, nội dung buổi hẹn cuộn vào |
| 6 | ribbon | ≈5,0 s | Cặp đôi (cảnh `adventure`) bám theo đầu mút dải lụa, chạy dọc đường ruy băng; dải lụa hiện dần sau lưng (mobile 1,0 s, desktop 1,6 s). Hai bạn chạy khuất khỏi màn hình, dải lụa ở lại làm ruy băng trang chính |

Quy tắc chung:
- **Bỏ qua:** chạm hoặc bấm bất kỳ đâu, hoặc Esc/Enter/Space. Không có nút. Các phím cuộn và Tab bị chặn trong lúc intro chạy. Bỏ qua ở bất kỳ nhịp nào cũng đưa trang về trạng thái cuối: bảng thật hiện, lụa hiện đủ, nhân vật intro bị gỡ.
- **Phát khi nào:** mỗi phiên một lần (`sessionStorage['cdb-preloader-seen']`). Nút "Xem lại intro" trong tab Giao diện vẫn giữ. Tab mở ở nền thì chờ tới khi hiện; tab bị ẩn giữa chừng thì kết thúc intro.
- **Giảm chuyển động:** không có intro, vào thẳng trang.
- **Chưa đăng nhập (màn PIN) hoặc trang chính không có bảng treo:** chạy nhịp 1–4, bảng bay lên khỏi màn hình, nền mờ đi, khung PIN (hoặc trang) hiện ra. Không có nhịp 6.
- **Không có WebGL hoặc lụa rơi về SVG:** nhịp 6 dùng ruy băng SVG hiện dần bằng `stroke-dashoffset`, cặp đôi bám theo điểm đầu của nét vẽ.
- **Kỹ thuật:** DOM chỉ animate transform và opacity. Dải lụa hiện dần bằng tham số cắt trong shader.
- **Bố cục:** bảng rộng bằng bảng treo thật (fallback `min(100vw − 32px, 390px)`). Trên desktop bảng được phóng tối đa 1,3 lần khi ở giữa. Hai bạn đứng dưới bảng, chồng lên mép dưới bảng khoảng 12 px, không che chữ. Không gì tràn ngang ở 320×568, 375×812, 812×375, 1440×900.
- **Ghi nhớ trên máy:** giữ `cdb-intro` và script chạy trước khi trang hiện, để khung đầu đã đúng màu và font của style. Trường `startIso` không còn dùng cho intro nhưng giữ nguyên định dạng.

## 2. Chữ ký riêng của từng style

Mỗi gói style khai báo một đối tượng `intro` trong `world.ts`. Bộ máy chung đọc thông số và diễn; không có mã intro riêng cho từng style.

| Style | Bảng xuất hiện (nhịp 1) | Cặp đôi vào và hất (nhịp 3–4) | Kéo ruy băng (nhịp 6) | Hạt bay |
|---|---|---|---|---|
| Illustration | Bật ra nảy mềm | Nhảy cong mềm, squash rõ | Chạy lướt êm | Tim vẽ tay |
| Anime | Đập vào kèm một khung trắng lóe và vạch tốc độ, rồi khựng | Lao vào theo đường thẳng có vệt nhòe, đứng khựng tạo dáng; lúc hất nháy vạch va chạm | Chạy nước rút, người chúi về trước | Cánh hoa anh đào |
| Cyberpunk | Hiện hình bằng glitch: vài lát cắt ngang lệch rồi khớp | Dịch chuyển tức thời: nhấp nháy rồi hiện; lúc hất có xung sáng chạy dọc bảng | Lướt như trượt ván từ | Tia lửa neon |
| Retro 80s | Bật như tivi: một vạch ngang nở thành bảng | Lăn vào kiểu patin, lắc lư theo nhịp; hất có nhún hai lần | Trượt patin | Nốt nhạc |
| Lollipop | Phồng như bong bóng kẹo rồi rung rinh | Nảy vào ba nhịp nhỏ dần, đáp bẹp rồi phồng lại | Nhảy chân sáo | Kẹo và bong bóng |
| Pixel | Rơi từ trên xuống theo nấc, chạm thì rung màn hình một ô | Nhảy theo bước như nhân vật game, đáp có bụi pixel; bảng bay theo nấc | Chạy hai khung xen kẽ kiểu sprite, lụa hiện theo đoạn | Đồng xu và sao pixel |

Kiểu dữ liệu chữ ký:

```ts
interface IntroSignature {
  board: 'pop' | 'slam' | 'glitch' | 'crt' | 'bubble' | 'drop';
  enter: 'hop' | 'dash' | 'blink' | 'roll' | 'bounce' | 'step';
  toss: 'spring' | 'impact' | 'pulse' | 'double' | 'jelly' | 'step';
  run: 'glide' | 'sprint' | 'hover' | 'skate' | 'skip' | 'sprite';
  particle: 'heart' | 'petal' | 'spark' | 'note' | 'candy' | 'coin';
  overshoot: number;   // 0..0.4, độ quá đà
  squash: number;      // 0..0.3, độ co giãn khi chạm đất
  steps: number;       // 0 = trơn; >0 = chuyển động theo nấc (Pixel)
}
```

Nguyên tắc:
- Thời điểm bắt đầu và thời lượng của mỗi nhịp giống nhau ở mọi style; chữ ký chỉ đổi cách diễn bên trong nhịp.
- Mỗi style có đúng một hiệu ứng "đắt" (lóe trắng, glitch, bật tivi, rung màn hình, phồng), dài dưới 0,25 s, xuất hiện một lần.
- Hạt bay: tối đa 8 hạt cùng lúc, SVG nội tuyến, màu lấy từ token bảng màu, chỉ animate transform và opacity.
- Gói style mới không khai báo `intro` thì dùng chữ ký của Illustration.
- Chất vải của dải lụa giữ như đã có (satin, toon, neon, sọc, kẹo, pixel).

## 3. Cấu trúc mã

- `src/components/intro/Intro.tsx`: thành phần duy nhất, thay `src/components/preloader/*`.
- `src/components/intro/sequence.ts`: lịch 6 nhịp, nhãn và thời lượng được export để test.
- `src/components/intro/acts.ts`: các hàm dựng keyframe cho từng giá trị của `board`, `enter`, `toss`, `run`, `particle`. Hàm thuần: nhận kích thước và chữ ký, trả về keyframe.
- `src/lib/intro-stage.ts`: hàm thuần tính bố cục (vị trí bảng ở giữa, độ dời so với bảng thật, vị trí hai bạn, đỉnh đường bay).
- `src/worlds/types.ts`, `defaults.ts`, mỗi `world.ts`: thêm `intro: IntroSignature`.
- Dải lụa (`src/components/silk/*`): thêm tham số hiện dần `reveal` (0..1) và callback `onTip(x, y, tangentX, tangentY)` báo vị trí đầu mút theo CSS pixel. Hero giữ `reveal = 1` khi không có intro.
- Bàn giao: intro dùng `src/lib/hero-handoff.ts` sẵn có để lấy hình chữ nhật của bảng thật và giữ bảng thật ẩn tới lúc đáp. Thêm lời gọi để hero bắt đầu đung đưa với vận tốc ban đầu khi nhận bàn giao.
- Trang chính: thêm cờ để hiệu ứng vào của trang chỉ chạy khi intro gọi "reveal" (nhịp 5), không chạy sớm dưới lớp intro.

Xóa:
- `src/components/preloader/*`, `src/lib/intro-layout.ts`, `src/lib/intro-controller.ts` (thay bằng phần điều khiển gọn trong `Intro.tsx`), toàn bộ `src/worlds/*/bow.tsx`, `src/worlds/*/atmosphere.tsx`, trường `preloader` và `atmosphere` trong gói style, phần CSS intro cũ trong `src/styles/intro.css`, và các test tương ứng (`intro-layout`, `intro-controller`, `intro-preloader`, `intro-gift-path`, `preloader-skins`, `world-atmosphere`).
- Giữ `src/lib/intro-memory.ts` và test của nó.

## 4. Phân vai và thứ tự

| Việc | Model |
|---|---|
| Bộ máy intro, bố cục, bàn giao bảng, `reveal`/`onTip` của lụa, dọn mã cũ, test | Opus 5.5 |
| Diễn xuất từng nhịp và chữ ký 6 style (keyframe, đường cong, hạt bay, hiệu ứng "đắt") | Gemini 4 Argon (high), qua Antigravity CLI |
| Review từng phần | Review chéo: Opus review phần Argon làm, Argon review phần Opus làm |
| Điều phối, quay khung hình trên trình duyệt, review cuối | Phiên điều phối hiện tại |

Thứ tự:
1. Opus: bộ máy với chữ ký Illustration ở mức cơ bản, `reveal`/`onTip` của lụa, xóa mã cũ.
2. Argon: trau chuốt diễn xuất khung chung trên Illustration. **Điểm dừng A:** quay khung hình gửi người dùng duyệt nhịp và cảm giác.
3. Argon: chữ ký 5 style còn lại; Opus review chéo.
4. **Điểm dừng B:** quay đủ 6 style để người dùng duyệt, rồi review toàn nhánh và deploy.

## 5. Kiểm tra

Test tự động:
- Lịch nhịp: nhãn, thời điểm bắt đầu, tổng thời lượng (≈6,5 s có nhịp 6; ≈4,6 s không có).
- Bố cục ở 5 khung màn hình: bảng và hai bạn nằm trong màn hình, hai bạn không che chữ trên bảng.
- Bảng đáp đúng hình chữ nhật của bảng thật trong sai số 1 px.
- Bỏ qua ở mỗi nhịp: gỡ lớp intro, hủy mọi animation và timer, bảng thật hiện, `reveal = 1`, `onComplete` gọi đúng một lần.
- Mỗi style đã đăng ký có chữ ký hợp lệ; style thiếu thì nhận chữ ký Illustration.
- Giảm chuyển động: không render intro, `onComplete` gọi ngay.
- `reveal` của lụa: 0 không vẽ gì, 1 vẽ đủ; `onTip` trả đúng điểm đầu mút.
- Mọi keyframe chỉ chứa transform và opacity.

Trên trình duyệt (phiên điều phối tự làm, ô Browser phải đang hiện):
- Quay từng nhịp ở 375×812, 320×568, 812×375 và 1440×900 cho cả 6 style.
- Đo khung hình trong lúc intro chạy: sau nhịp chuẩn bị không có khung nào dài quá 50 ms; trang chính sau intro giữ 60 khung hình mỗi giây.
- Thử bỏ qua ở giữa từng nhịp, "Xem lại intro", màn PIN, và máy không có WebGL (ép fallback).

## 6. Ngoài phạm vi

- Âm thanh.
- Vẽ thêm ảnh nhân vật mới (dùng `girl`, `boy`, `adventure` sẵn có; Pixel chạy "hai khung" bằng cách lật nhẹ và nhún cùng một ảnh).
- Đổi áo giao diện, chất vải lụa hoặc bố cục trang chính.

## 7. Rủi ro

- **Ảnh `girl` và `boy` của mỗi style khác kích thước và tư thế:** mỗi gói có thể cần hệ số căn riêng (`introFit: { girl: { scale, dx, dy }, boy: {...} }`, mặc định 1/0/0) để hai bạn đứng cân dưới bảng.
- **Argon chạy qua CLI không hỏi lại được giữa chừng:** thiếu thông tin thì dừng và báo cho phiên điều phối.
- **"Đẹp" không test tự động được:** xử lý bằng hai điểm dừng duyệt khung hình.
