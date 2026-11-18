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
| Lập trình viên senior | Gemini 4 Hydrogen qua `agy`. Jue đổi vai ngày 18/11 vì tranh Gemini vẽ còn yếu, nên Gemini không vẽ nữa. Gemini làm các module độc lập với Codex và review chéo code của Codex. |

Codex là họa sĩ duy nhất. Thư viện tranh theo nhóm được ghi trong `docs/superpowers/art/panel-library.md`.

## 4bis. Phân cảnh: bản 2 của mục 4 (Jue góp ý chiều 18/11)

**Vì sao làm lại.** Bản 1 lặp lại đúng một công thức cho mọi chặng: ô chú thích bên trái, ảnh mascot bán thân bên phải, một chữ hiệu ứng. Ảnh lấy từ 12 pose có sẵn. Jue nhận xét rằng như vậy không phải manga; manga thay đổi góc nhìn và dùng đặc tả để đánh vào thị giác và cảm xúc. Đây là lỗi brief của Claude.

**Căn cứ:** các hướng dẫn chia khung (コマ割り) của Nhật.
- Lặp lại bố cục bên trong khung lộ hơn lặp lại cách chia khung, nên phải đổi cỡ cảnh: 引き (cảnh rộng), 寄り (cận), アップ (đặc tả).
- Đổi góc máy: アオリ (từ dưới lên) đẩy cảm xúc, 俯瞰 (từ trên xuống) giới thiệu tình huống.
- Không để ba khung liền nhau cùng một cỡ cảnh.
- Khoảnh khắc chính dùng khung lớn 大ゴマ; khung tràn lề dành cho khung cần nhấn.
- Viền xéo tạo cảm giác chuyển động.

**Ngữ pháp:**
1. **Mỗi chặng là một cảnh 2–3 khung, không phải một thẻ.** Chặng đang diễn ra có 3 khung, các chặng khác có 2. Khung mở cảnh mang ô chú thích giờ và địa điểm.
2. **Đổi cỡ cảnh trong từng cảnh.** Một cảnh trộn cảnh rộng, cận cảnh, đặc tả bàn tay hay đồ vật, cảnh sau lưng và bóng đen. Không có ba khung liền nhau cùng cỡ cảnh. Hai cảnh liền nhau không mở bằng cùng một cỡ cảnh.
3. **Chặng đang diễn ra được khung lớn.** Khung tràn lề hai bên, góc アオリ, kèm いま!! và chớp gai. Trước khung lớn là các khung dẫn dắt, như đặc tả vé hay đôi mắt.
4. **Đổi cách chia mỗi hàng.** Có các kiểu: cả hàng, 55/45, 40/60, 50/50 với rãnh xéo, 64/36, khung nhỏ đè lên góc khung lớn. Hai hàng liền nhau không chia giống nhau. Chặng di chuyển dùng rãnh xéo; chặng thư giãn dùng rãnh thẳng.
5. **Vị trí chữ:**
   - Ghi chú đặt trong bóng thoại ở khung có nhân vật, hoặc trong khung kể chuyện đen.
   - Việc cần làm đặt trong mây suy nghĩ.
   - Chữ hiệu ứng nằm ở vùng trống, không đè lên mặt.
6. **Chặng đã xong** dùng rãnh đen kiểu hồi tưởng (回想) cùng dấu 済, không phủ tông lên tranh. **Chặng sắp tới** là khung mực hoàn chỉnh.
7. **Thư viện tranh theo cặp (loại chặng × cỡ cảnh).**
   - Mỗi loại chặng có tranh cảnh rộng, cận cảnh và đặc tả. Ngoài ra có tranh dùng chung: mắt, đỏ mặt, sau lưng, bóng đen.
   - Ứng dụng chọn tranh theo vị trí trong cảnh và theo seed, nên hai chặng cùng loại liên tiếp vẫn ra tranh khác nhau.
   - Codex vẽ tranh có nhân vật; Gemini vẽ đặc tả đồ vật và bàn tay.
   - Mock 5 dựng ngày mẫu bằng 11 tranh đầu; thư viện đầy đủ (khoảng 25 tranh) làm sau khi Jue duyệt mock.

### 4ter. Tranh cho mọi loại chặng (Jue chọn ngày 18/11: "Thư viện + ảnh thật")

1. **Thư viện tranh theo nhóm hoạt động.**
   - Có khoảng 18 nhóm, ví dụ: ăn nhà hàng, cà phê/trà sữa, lẩu/nướng, xem phim, bảo tàng/triển lãm, mua sắm, công viên/đi dạo, biển/hồ, xe máy, đi xa, karaoke/concert, game/khu vui chơi, chụp ảnh, thể thao, ở nhà/nấu ăn, spa/nghỉ, lễ hội/pháo hoa/ngắm đêm, quà/bất ngờ/sinh nhật.
   - Mỗi nhóm có ba cỡ cảnh: cảnh rộng, đặc tả, cận cảm xúc.
   - App nhận nhóm bằng từ khóa tiếng Việt trong tên chặng và địa điểm (không phân biệt dấu). Nếu không khớp nhóm nào thì dùng nhóm mặc định của loại chặng.
2. **Bộ tranh cảm xúc dùng cho mọi chặng.** Gồm mắt, đỏ mặt, cười, nắm tay, sau lưng, bóng đen, bầu trời, cùng nền trừu tượng manga. Bộ này đảm bảo chặng lạ nhất vẫn có cảnh đẹp.
3. **Đạo diễn phân cảnh.**
   - Chọn tranh theo nhóm, vị trí khung trong cảnh và seed.
   - Không lặp tranh trong một ngày; nếu nhóm thiếu tranh thì lấy từ bộ cảm xúc.
   - Nếu bộ cảm xúc cũng hết (Jue chọn "gọn khung", 19/11): không để khung trống. Khung không có tranh bị bỏ khỏi hàng; khung còn lại chiếm cả hàng và nhận hết chữ của chặng. Chặng không còn tranh nào thành một khung chữ: caption và chữ hiệu ứng trên nền chấm (desktop), hoặc caption kèm dải chữ hiệu ứng, không khung trống (điện thoại).
   - Kết quả ổn định: cùng một chặng luôn ra cùng một cảnh.
4. **Ảnh thật thành khung manga.**
   - Khi chặng đã xong và hai bạn có ảnh chụp trong khung giờ của chặng (ảnh thử thách ngẫu nhiên, ảnh scrapbook), app lọc ảnh thành nét mực và tông chấm, rồi đặt vào khung cận hoặc khung đặc tả của chặng đó.
   - Ảnh được lọc ngay trên máy, không gửi ra ngoài.
   - Ảnh của buổi hẹn bí mật đang khoá thì không bao giờ được dùng.
5. **Jue tự thêm bộ tranh.**
   - Thư viện do dữ liệu điều khiển. File danh mục (`panels.manifest.json`) ghi mỗi bộ gồm id, tên, từ khóa, và danh sách tranh theo cỡ cảnh; mỗi tranh kèm vùng trống để đặt chữ và điểm lấy nét.
   - Script `scripts/add-panel-set.mjs` nhận thư mục tranh, kiểm tra kích thước và nền, chuyển sang WebP rồi ghi thêm vào danh mục. Không cần sửa code.
   - Có hướng dẫn ngắn trong `docs/`, kèm mẫu brief để nhờ Codex hoặc Gemini vẽ bộ mới.

## 8. Ngoài phạm vi đợt này

- Các tab khác (Lịch hẹn, Scrapbook, Đôi mình, Giao diện): làm mock riêng, Jue duyệt rồi mới làm.
- Sửa intro: chữ hiệu ứng đè mặt nhân vật, và khung 4 chưa có cảnh hai bạn giơ tấm bảng.
- Chưa phát hành.
