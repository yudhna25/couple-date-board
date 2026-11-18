# World anime: ngữ pháp trang truyện (bổ sung spec 2026-11-17)

**Trạng thái:** Jue duyệt mock 4 ngày 18/11, kèm một thay đổi (mục 4.3).
**Mock tham chiếu:** `docs/superpowers/mocks/2026-11-18-manga-page/`. Gồm `index.html` mở được bằng trình duyệt, cùng `m4-top.jpg` và `m4-full.jpg`. Ảnh chụp là đích hình ảnh cần đạt; riêng chữ hiệu ứng trong `index.html` vẫn đang dùng font.
**Thay cho** spec cũ ở các mục §2 (ngôn ngữ thị giác) và §5 (timeline A). Các mục mascot, intro, kiểm chứng vẫn giữ.

## 1. Vì sao làm lại

Jue từ chối hai lượt UI vì "rẻ tiền":
1. Lượt đầu: bảng màu kẹo phủ lên khung mực.
2. Lượt hai: thanh đen, nhãn nghiêng, chip.

Cả hai đều là widget của app được tô lại đen trắng. Manga thật được nhận ra qua các quy ước in ấn của Nhật. Vì vậy, mọi bề mặt của world anime phải đọc lên như một **trang truyện in**.

## 2. Nguyên tắc

- **In hai màu (二色刷り):** chỉ có mực đen và **một** màu điểm. Màu Jue chọn trong bảng màu chỉ thay màu điểm này; giấy và mực của world giữ nguyên.
  - Đây là lỗi gốc cần sửa: `resolveThemeVariables` đang ghi đè toàn bộ màu world.
- **Không có mảng xám phẳng.** Mọi độ xám đều là tông chấm (screentone) thật, với chấm to dần theo độ đậm, hoặc nét gạch.
- **Không thanh, không chip, không nhãn nghiêng.** Chữ chỉ được nằm ở các vị trí sau:
  - ô chú thích (giờ, địa điểm);
  - bóng thoại (ghi chú);
  - mây suy nghĩ (việc cần làm);
  - chữ hiệu ứng vẽ tay;
  - chữ ghi lề.
- **Hiệu ứng mực sinh bằng code, có seed cố định:** vạch tập trung 集中線, vạch tốc độ 流線, chớp gai ウニフラ, tông chấm, khung răng cưa, bóng thoại, mây, nét rung 揺れ線, sao lấp lánh.
- **Chữ hiệu ứng (描き文字) là chữ vẽ tay** do Codex vẽ, không dùng font. File nằm ở `public/worlds/anime/sfx/`.
- **Không dùng tia đỏ toả tròn,** vì dễ gợi tới cờ Mặt trời mọc. Vạch tập trung luôn là mực đen.

## 3. Trang 1: bìa chương (扉絵) với tấm bảng treo

Tấm bảng treo là **điểm nhấn đặc trưng của DateBoard** và phải giữ nguyên ở mọi world. Trong world anime:

- **Khung bìa:** khung tràn lề, mép dưới cắt chéo. Vạch tập trung dồn vào tấm bảng; phần dưới khung phủ tông chấm.
- **Tấm bảng là một vật thể được vẽ:**
  - viền mực, khung kép bên trong;
  - cạnh dày tô đen đặc (ベタ);
  - bóng đổ bằng tông chấm;
  - hai khoen.
- **Dây treo và chuyển động:**
  - Dây đóng đinh vào viền trên của khung.
  - Khi bảng đung đưa thì hiện nét rung 揺れ線 và chữ ゆらっ, khi bảng đứng yên thì mờ đi.
  - Lò xo, kéo bảng và carousel giữ nguyên như hiện tại.
- **Mặt bảng:**
  - **第N話:** N là thứ tự buổi hẹn theo thời gian. Nếu không có dữ liệu thì ẩn đi.
  - Loại buổi hẹn và tên buổi hẹn.
  - Dòng tác giả **作・{tên hai bạn}**.
  - Nội dung đổi theo trạng thái:
    - **Đang diễn ra:** chặng hiện tại, % tiến độ và thước kẻ.
    - **Sắp tới:** đếm ngược kiểu manga.
    - **Bí mật:** bảng tô đen, có dấu 秘.
- **Con dấu răng cưa trên mép bảng** đổi theo trạng thái:

  | Trạng thái | Con dấu |
  | --- | --- |
  | Đang diễn ra | 連載中 |
  | Sắp tới | 予告 |
  | Đã xong | 完 |
  | Bí mật | 秘 |

- **Cặp đôi bên dưới bảng:** dùng ảnh bán thân lớn theo `pickHeroArt`. Kèm theo:
  - nhãn giới thiệu nhân vật "Minthư · nữ chính · ヒロイン" và "Jue · nam chính · ヒーロー";
  - một bóng thoại tiếng Nhật viết dọc;
  - chữ きゅん♡ và ゴゴゴ, vài ngôi sao lấp lánh.
- **Chữ gợi ý viết tay:** "↑ kéo thử đi, bảng đung đưa đó~".

## 4. Trang 2: lịch trình là một trang truyện

### 4.1 Toàn trang

- Mở đầu bằng ô chú thích "Lịch trình hôm nay — N chặng 本日の予定".
- Mỗi chặng là một khung truyện, rãnh giữa các khung cắt chéo.
- Trong khung:
  - giờ và địa điểm nằm trong ô chú thích;
  - ghi chú là bóng thoại;
  - việc cần làm là mây suy nghĩ.
- Loại chặng được thể hiện bằng chữ hiệu ứng thay cho chip:

  | Loại chặng | Chữ hiệu ứng |
  | --- | --- |
  | Ăn uống | もぐもぐ |
  | Di chuyển | タタタッ |
  | Chính | ドン!! |
  | Thư giãn | ほわ〜 |
  | Bất ngờ | きゅん♡ |

### 4.2 Theo trạng thái chặng

- **Đã xong:** phủ tông chấm, đóng dấu đỏ 済.
- **Đang diễn ra:** mực đậm nhất, có:
  - vạch tập trung và chớp gai quanh chữ いま!! (màu điểm);
  - nhân vật trồi ra khỏi khung;
  - thước đo thời gian còn lại.

### 4.3 Chặng sắp tới (Jue sửa ngày 18/11)

Chặng sắp tới cũng là **khung truyện mực hoàn chỉnh** như các chặng phía trên, **không** dùng bản phác bút chì xanh như trong mock.

### 4.4 Cuối trang và lề

- Cuối trang có ô "KỲ SAU ▶ 第N話「…」" cho buổi hẹn kế tiếp, kèm chữ つづく.
- Dọc lề có chữ hashira. Mỗi trang có số trang.

## 5. Khung app

- **Masthead:** logo "Date♥Board", bên dưới có chữ katakana デート・ボード.
- **Thanh tab:** một hàng khung truyện nhỏ; tab đang chọn tô đen đặc và có chấm màu điểm.
- **Nút "+":** bóng thoại răng cưa.
- **Trang:** các trang giấy cách nhau bằng một rãnh nhạt.

## 6. Font

| Vai trò | Font |
| --- | --- |
| Tiêu đề và chú thích tiếng Việt | Noto Serif (800/900, có tiếng Việt) |
| Thân chữ | Be Vietnam Pro |
| Chữ Nhật | Noto Serif JP (subset tự host) |
| Số và logo | Dela Gothic One |
| Chữ ghi tay | Patrick Hand |

Yomogi không còn dùng cho thân chữ.

## 7. Phân vai

| Vai | Người đảm nhận |
| --- | --- |
| Điều phối và chỉ đạo mỹ thuật | Claude: viết brief, duyệt diff và ảnh chụp, chạy kiểm chứng, commit |
| Kỹ sư trưởng và họa sĩ chính | Codex `gpt-6.2-sol`, effort `xhigh`: viết code theo từng task của plan; vẽ chữ hiệu ứng và tài nguyên hình |
| Họa sĩ phụ | Gemini 4 Hydrogen qua `agy`: vẽ phương án thay thế để chọn |

## 8. Ngoài phạm vi đợt này

- Các tab khác (Lịch hẹn, Scrapbook, Đôi mình, Giao diện): làm mock riêng, Jue duyệt rồi mới làm.
- Sửa intro: chữ hiệu ứng đè mặt nhân vật, và khung 4 chưa có cảnh hai bạn giơ tấm bảng.
- Chưa phát hành.
