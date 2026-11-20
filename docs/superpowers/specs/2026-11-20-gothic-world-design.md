# World Gothic: Hoa hồng và gai

Ngày: 2026-11-20 · Nhánh: `feat/world-skins` · Chưa phát hành tới khi Jue nói.
Mock tham chiếu: `docs/superpowers/mocks/2026-11-19-gothic-r3/` (commit a6073a3), hướng **C**. Ảnh chụp: `c-hoa-hong.jpg`, `banner-va-diem-mau.jpg`.
Spec liên quan: manga world (`2026-11-17-manga-world-design.md`), ngữ pháp trang truyện (`2026-11-18-manga-page-grammar-design.md`), intro từng world (`2026-11-19-world-intros-design.md`).

## 1. Vì sao làm

Jue muốn thêm một world **dark fantasy**, u tối và có sức nặng, mang không khí Elden Ring / Dark Souls và chất huyền bí u tối của châu Âu. World này phải **lãng mạn**, vì đây là bảng hẹn hò của hai bạn. Tông chủ đạo là **đen trắng**. Jue dặn: "làm thật chau chuốt và chỉn chu".

Hai lượt mock đầu (G1–G3, D1–D3) bị từ chối. Lý do: đó là cảnh vector và CSS phẳng, nên trông như một app tô tối chứ không phải một thế giới dark fantasy. Lượt 3 dùng tranh vẽ thật, và Jue chọn hướng C:
- Chất liệu là **tranh mực hoa văn kiểu Harry Clarke**: phần lớn là mảng đen đặc, chi tiết trắng cực kỳ tinh xảo.
- Bối cảnh là hành lang lâu đài phủ hồng gai.
- Hai bạn khiêu vũ ở trung tâm khung cảnh.

**Thành công nghĩa là:**
- Ở world gothic, mọi màn hình đọc lên như một cuốn sách minh hoạ mực cổ, và hai bạn luôn ở trung tâm. Phạm vi gồm cả 5 tab, các sheet, thông báo, màn PIN và intro.
- Không còn chỗ nào giữ thẻ bo tròn, đổ bóng mờ hay viền thẳng của giao diện mặc định. Như Pixel là pixel từ đầu tới cuối, gothic là gothic từ đầu tới cuối.

**Thất bại, dù code chạy đúng, nếu:**
- trông như một app tối màu thông thường (thẻ xám trên nền đen);
- gợi tới game cụ thể;
- u tối mà mất chất tình;
- chữ khó đọc trên nền đen.

## 2. Jue đã chốt

| Quyết định | Khi nào |
| --- | --- |
| Hướng **C · Hoa hồng và gai**, tranh mực kiểu Harry Clarke | 20/11 |
| Đen trắng là tông chủ đạo | 19/11 |
| **Giao diện đủ, tranh gọn**: cả 5 tab làm riêng kiểu gothic, có intro riêng, khoảng 20 bức tranh. Phần nào cũng phải làm kỹ. | 20/11 |
| **Cách dựng A**: như manga, mỗi tab thêm một nhánh gothic, các phần riêng nằm trong thư mục riêng; world manga gần như không bị đụng tới | 20/11 |
| Không chép tài sản của game (cây vàng khổng lồ, kiếm cắm trong lửa, dòng chữ hay giao diện của game, nhân vật game). Không thập giá, không rune, không ký hiệu tôn giáo. | 19/11 |

## 3. Claude quyết (Jue đổi được khi duyệt spec hoặc mock)

1. **Thêm đúng một điểm màu.** Màu Jue chọn trong bảng màu là điểm màu duy nhất, giống world manga (`paletteScope: 'accent'`). Nền, mực và tranh luôn đen trắng.
   - Điểm màu chỉ xuất hiện ở bốn chỗ: chặng đang diễn ra, tab đang chọn, nút chính và tim.
   - Lý do: Jue nói đen trắng là tông *chủ đạo*, không nói là *tuyệt đối*. Ảnh `banner-va-diem-mau.jpg` cho thấy một điểm đỏ làm phần tình yêu nổi lên mà không làm mất chất đen trắng.
2. **Giữ tấm bảng treo và ruy-băng ở trang chủ, vẽ lại theo kiểu gothic.** Mock C chưa có hai thứ này.
   - Lý do: tấm bảng treo là dấu riêng của DateBoard ở mọi world (spec 18/11, §3). Nó cũng là đích mà intro bay tới (spec intro, §2).
   - Hình dung: một tấm bảng đen có hoa văn trắng, treo bằng hai nhánh hồng gai trước bức tranh tràn màn hình. Jue sẽ thấy nó trong mock trang chủ bản 2.
3. **Tranh trong tranh là đen trắng tuyệt đối.** Nơ của Minthư cũng đen trắng (khác manga, nơi nơ có màu đỏ rượu). Nhờ vậy, màu Jue chọn không bao giờ đụng với một màu đỏ cố định vẽ chết trong tranh.
4. **Mascot thấy rõ mặt và đúng mặt hai bạn**, như bộ manga. Các bức tranh lớn (trang chủ, đầu trang hành trình) giữ cách vẽ hai bạn nhìn nghiêng hoặc sau lưng để giữ không khí, như mock C.
5. **Tranh theo kiểu chặng chỉ hiện ở chặng đang diễn ra**, thành một khung tranh nhỏ ngay trên dòng của chặng đó. Các chặng khác chỉ có chữ trên nền đen. Cách này giữ đúng nhịp của mock C và làm chặng hiện tại nổi bật.
6. **Câu "lore"** là một dòng chữ nghiêng nhỏ dưới mỗi chặng, kiểu mô tả vật phẩm trong game souls, ví dụ "Gai nào cũng không giữ nổi bước chân người đến đón."
   - Mỗi kiểu chặng có một kho câu viết sẵn (ít nhất 6 câu).
   - Câu được chọn theo seed của chặng, nên ổn định qua mỗi lần tải lại.
   - Ghi chú Jue tự viết cho chặng luôn được ưu tiên hơn câu lore.
7. **Gothic chỉ đổi cách vẽ, không đổi ai thấy gì.** Mọi quy tắc hiện có giữ nguyên:
   - Buổi hẹn bí mật: dây gai quấn đúng ở chỗ app đang giấu tên với người xem đó. Người tạo vẫn thấy tên trước khi mở, và cả hai thấy sau khi mở.
   - Mỗi tab vẫn chứa đúng những buổi hẹn như hiện tại. Ví dụ: Lịch hẹn không hiện buổi đã lưu trữ, nhưng vẫn hiện buổi đã kết thúc đang chờ chấm điểm.
8. **"Xem hành trình" cuộn xuống phần hành trình ngay trong tab Hiện tại,** theo buổi hẹn đang chọn trên tấm bảng, như app đang làm. Mock C vẽ trang chủ và hành trình thành hai màn hình chỉ để minh hoạ; không có màn riêng hay nút quay lại.
9. **Scrapbook giữ nguyên nội dung người dùng đã làm.** Mỗi trang vẫn giữ màu giấy, màu chữ, nét vẽ và ảnh như khi lưu, và trình soạn vẫn cho mọi lựa chọn đó. Gothic chỉ vẽ bìa sách, gáy, vùng nền quanh trang và các nút điều khiển. Đây là cùng quy tắc với manga (spec 17/11: nội dung của người dùng nằm ngoài phạm vi).
10. **Tab Giao diện làm giống manga:**
    - có các điểm màu sẵn, cộng ô "Tự pha màu" chỉ để chọn điểm màu;
    - màu tự pha mà dưới 3:1 trên nền đen thì được tự nâng sáng, kèm một dòng giải thích như manga;
    - vẫn cho chọn phông, và phông gothic đứng đầu danh sách làm mặc định.

## 4. Ngôn ngữ thị giác

| Thành phần | Quy ước |
| --- | --- |
| Nền | Đen `#000`, mảng bóng `#0F0F0F`. Không dùng xám phẳng làm nền thẻ. |
| Mực sáng | Chữ chính `#F2F2F2`, chữ phụ `#BDBDBD`, chữ mờ `#9C9C9C`. Với chữ cần đọc, cả ba đạt tương phản AA trên nền đen. |
| Đường kẻ | Đường mảnh 1 px, mờ dần ở hai đầu (gradient trong suốt → trắng → trong suốt). Không có hộp viền kín. |
| Trạng thái đang chọn / hiện tại | Một dải sáng trắng mờ nằm ngang (khoảng 8 % trắng) kèm hai đường kẻ sáng trên và dưới. Một hình thoi nhỏ màu điểm. |
| Hoạ tiết | Hoa hồng và gai vẽ bằng SVG: dấu ngắt có hoa hồng giữa hai đường kẻ, cành gai làm thanh tiến độ, vòng gai quanh ngày. Không có hoa văn khác ngoài hồng và gai. |
| Tranh | Đặt dưới lớp bóng tối: đen ở mép trên, trong ở giữa, đen dần xuống dưới. Chữ luôn nằm trên vùng đã tối. |
| Hạt | Cánh hồng trắng rơi chậm và grain phim rất nhẹ. Cả hai tắt khi người dùng bật giảm chuyển động. |
| Chuyển động | Chậm và nặng: hiện ra bằng mờ dần cộng phóng nhẹ (1,04 → 1), không nảy. |
| Bo góc, đổ bóng | Bo góc 0. Không đổ bóng mờ dưới khối. Chỉ có quầng sáng nhẹ quanh chặng hiện tại và hoa hồng đang sáng. |

### 4.1 Font (đều có đủ dấu tiếng Việt)

| Vai trò | Font |
| --- | --- |
| Tiêu đề lớn, dòng thông báo lớn | Grenze Gotisch 800 |
| Tên hai bạn | Imperial Script |
| Tên chặng | Grenze 700 |
| Giờ, nhãn, số La Mã, thanh tab | Spectral SC 600 |
| Thân chữ, địa điểm, câu lore | Spectral (thường và nghiêng) |

**Nguyên tắc dùng font:**
- Không dùng chữ gothic (Grenze Gotisch) cho số La Mã hay chữ nhỏ dưới 20 px. Lượt 3 cho thấy "XXIII" viết bằng chữ gothic không đọc được.
- Các font mới phải được thêm vào `VI_FONTS`.

## 5. Từng phần giao diện

Phần 5.1–5.3 đã có trong mock C và được Jue chọn. Phần 5.4–5.8 là đề xuất. Mỗi phần sẽ có mock riêng để Jue duyệt trước khi làm.

### 5.1 Khung app
- **Thanh tab:** nằm dưới cùng, nền đen dần lên trên, có một đường kẻ mảnh mờ hai đầu. Icon nét mảnh, nhãn viết bằng Spectral SC. Tab đang chọn có chữ sáng và một hình thoi màu điểm phía trên.
- **Nút "+":** một hoa hồng đóng khung trong vòng gai nhỏ.
- **Ở mọi kích thước:** nút và vùng chạm tối thiểu 44 px, viền focus trắng thấy rõ.

### 5.2 Trang chủ (Hiện tại)
Nội dung, từ trên xuống:
- Tranh hành lang hoa hồng tràn màn hình.
- Dòng ngày nhỏ ("Chủ Nhật · 23 · XI").
- Tên buổi hẹn.
- Tấm bảng treo gothic (mục 3.2), giữ lò xo, kéo và carousel như hiện tại.
- Tên hai bạn viết kiểu chữ ký.
- Dấu ngắt có hoa hồng.
- Dòng đếm ngược ("Còn 2 ngày 4 giờ trước điệu valse đầu tiên").
- Liên kết "Xem hành trình".

Cánh hồng rơi chậm phía trên tranh.

### 5.3 Hành trình trong ngày (`LiveTimeline`)
- **Đầu trang:** tranh đôi tay đan nhau trong khung hồng gai, mờ dần xuống dưới. Giữa vòng gai là ngày viết số La Mã và thứ trong tuần.
- **Tiêu đề:** "Hành trình hôm nay", kèm dòng đếm hoa, ví dụ "Năm đoá hồng. Hai đoá đã nở."
- **Mỗi chặng là một đoá hồng trên một cành gai:**

  | Trạng thái | Hoa | Cành gai | Chữ |
  | --- | --- | --- | --- |
  | Đã xong | hồng nở | gai đậm liền | sáng |
  | Đang diễn ra | hồng sáng màu điểm | đậm một nửa, nửa còn lại chấm | dải sáng ngang, nhãn "Hai đứa đang ở đây", thời gian còn lại, tranh theo kiểu chặng (mục 3.5) |
  | Sắp tới | nụ | chấm | mờ hơn |

- **Một dòng chặng:** số La Mã và giờ, tên chặng, địa điểm, rồi câu lore hoặc ghi chú.
- **Giữ nguyên:** dữ liệu và cách tương tác hiện có (mở chặng, tick việc cần làm, giờ Việt Nam). Chỉ đổi cách vẽ.

### 5.4 Lịch hẹn (`CreatedDatesQueue`)
Đề xuất: mỗi buổi hẹn là một **chương trong sách**.
- Mỗi dòng: số chương La Mã, tên buổi hẹn, ngày, một dòng lore.
- Ngăn cách các dòng bằng đường kẻ mảnh.
- Trạng thái hiển thị bằng hoa:
  - đã xong: hoa nở;
  - sắp tới: nụ;
  - bí mật: một đoá hồng đen bị dây gai quấn kín, không lộ tên.

### 5.5 Scrapbook (`ScrapbookView`, `BookViewer`)
Đề xuất: một **cuốn sách ép hoa**.
- Bìa sách: đen, khung hoa văn hồng gai trắng, tên hai bạn bằng Imperial Script. Đây là bản gothic của bìa tập truyện manga.
- Trang sách nằm trên nền đen, có viền trắng mảnh và góc hoa văn hồng.
- Nội dung trang giữ nguyên như người dùng đã làm (mục 3.9).
- Nhãn và nút điều khiển viết bằng Spectral.

### 5.6 Đôi mình (`OurCornerView`)
Đề xuất: một **trang thư tình**.
- Tên hai bạn bằng Imperial Script.
- Các con số (ngày yêu nhau, số buổi hẹn) khắc bằng Spectral SC giữa các dấu ngắt hoa hồng.

### 5.7 Giao diện (`ThemeStudioView`)
- Thẻ world gothic có ảnh xem trước là một góc tranh trang chủ.
- Phần bảng màu hiện các điểm màu có sẵn.

### 5.8 Phần dùng chung
- **Sheet và modal:** nền đen, mép trên là một đường kẻ mờ hai đầu, tiêu đề viết bằng Grenze Gotisch.
- **Ô nhập:** chỉ có một đường gạch dưới.
- **Nút:**
  - nút chính: chữ Spectral SC giữa hai đường kẻ ngắn, kèm hình thoi màu điểm;
  - nút phụ: chữ có gạch chân mảnh.
- **Thông báo, toast, thanh hoàn tác:** một dải đen có đường kẻ mờ trên và dưới.
- **Màn PIN và loader:** một nhánh gai tự vẽ ngang màn hình.
- **Icon:** một bộ icon nét mảnh 1,25 px, đầu nét tròn, cho đủ 25 icon trong `ICON_NAMES`.

## 6. Khoảnh khắc lớn

Một dòng chữ lớn hiện trên một dải đen ngang màn hình, kiểu thông báo trong game souls:
- dòng chính viết bằng Grenze Gotisch;
- dòng phụ nghiêng bên dưới;
- mờ vào, giữ khoảng 3 s, rồi mờ ra.

| Khi nào | Dòng chính | Dòng phụ |
| --- | --- | --- |
| Buổi hẹn bắt đầu | Lời thề dưới hoa hồng | Hai trái tim cùng một nhịp |
| Một chặng vừa xong | Một đoá hồng đã nở | tên chặng |
| Chấm điểm buổi hẹn xong | Ký ức đã được ép vào trang sách | tên buổi hẹn |

**Quy tắc:**
- Mỗi sự kiện chỉ hiện một lần trên mỗi máy.
- **Khi mở app sau lúc sự kiện xảy ra:**
  - "Buổi hẹn bắt đầu": vẫn hiện nếu buổi hẹn còn đang diễn ra.
  - "Một chặng vừa xong": chỉ hiện nếu chặng đó xong trong vòng 30 phút trước. Nếu nhiều chặng đã xong, chỉ hiện chặng gần nhất.
  - Sự kiện cũ hơn thì bỏ qua, không xếp hàng.
- **Chấm điểm:** mỗi bạn thấy dòng này trên máy của mình ngay sau khi lần chấm của mình được lưu. Không gửi sang máy người kia.
- Không bao giờ có hai dòng cùng lúc. Nếu hai sự kiện trùng nhau, hiện sự kiện mới hơn.
- Chạm vào là tắt.
- Không che nút đang cần bấm.
- Được đọc cho trình đọc màn hình (`aria-live="polite"`).
- Khi bật giảm chuyển động, dòng chữ hiện tĩnh như một toast.

## 7. Tranh (khoảng 20 bức)

| Tranh | Số lượng | Ghi chú |
| --- | --- | --- |
| Mascot Minthư và Jue | 12 | Theo 12 `ArtKey` hiện có, 640×640, nền trong suốt. Riêng `hug` vẽ thành tư thế valse: Jue đỡ Minthư đang xoay. |
| Tranh trang chủ | 1 | Bản hoàn chỉnh của `c.jpg` (hành lang hồng gai, hai bạn khiêu vũ), dọc 1024×1536, chừa vùng tối trên và dưới cho chữ. |
| Đầu trang hành trình | 1 | Bản hoàn chỉnh của `c-v.jpg` (đôi tay, vòng hồng gai), chừa giữa vòng cho ngày. |
| Tranh theo kiểu chặng | 5 | Ăn uống, di chuyển, chính, thư giãn, bất ngờ. Khổ ngang, hai bạn trong cảnh gothic tương ứng. |
| Tranh trang chủ trên máy tính | 1 | Khổ ngang cùng cảnh, nếu mock máy tính cần. Xem mục 9. |

**Quy tắc cho mọi bức tranh:**
- Đen trắng tuyệt đối: không pixel nào có màu.
- Đen chiếm phần lớn bức tranh, chi tiết trắng tinh xảo, quần áo và tóc có hoa văn.
- Không thập giá, rune, ký hiệu tôn giáo, không tài sản của game.

**Riêng mascot:**
- Mascot đặt trên nền đen, nên mảng đen của nhân vật phải có viền trắng mảnh bao quanh để không chìm vào nền.
- Phải đúng mặt hai bạn: Minthư tóc đen dài, mái bằng, có nơ; Jue kính gọng vuông đen, một khuyên ở tai trái.
- **Ảnh mẫu** dùng đúng bộ đã dùng cho mascot manga:
  - ảnh thật của hai bạn, liệt kê trong `docs/superpowers/art/manga-mascots-brief.md` (`ref-couple-1/2`, `ref-minthu-3/4/5`, `ref-jue-6`);
  - hai tờ nhân vật manga đã duyệt (`ref-minthu.png`, `ref-jue.png`).

  Các ảnh này **không nằm trong repo** vì là ảnh riêng tư. Chúng ở thư mục làm tranh của Claude, và Claude đưa kèm vào từng brief cho Codex. Tranh của manga chỉ dùng để giữ đúng mặt, không dùng để học nét.

**Quy trình vẽ** (như manga):
1. Codex vẽ một tờ phác gồm cả 12 tư thế.
2. Jue duyệt tờ phác.
3. Codex vẽ hoàn chỉnh từng hình.
4. Claude tự kiểm bằng máy:
   - đúng kích thước;
   - bốn góc trong suốt;
   - không có pixel đặc nằm trên mép ảnh;
   - không có pixel màu.
5. Claude xem kỹ từng khuôn mặt, rồi mới cài.

## 8. Intro gothic

Intro là một module cảnh mới, `src/components/intro/scenes/gothic.ts`, theo khung chung của spec intro. Phần cuối giữ nguyên như các world khác: lúc 4,2 s tấm bảng bay về tấm biển thật trên trang chủ, lúc 5,9 s ruy-băng chạy.

| Thời gian | Nhịp |
| --- | --- |
| 0–0,8 s | Màn đen. Một nhánh gai trắng tự vẽ ngang màn hình. |
| 0,8–1,6 s | Gai uốn thành những vòm cửa. |
| 1,6–2,6 s | Từng đoá hồng nở dọc các vòm. |
| 2,6–3,6 s | Hai bạn (tư thế `hug`, valse) hiện ra giữa vòm. Cánh hoa bay, dòng chữ lớn "Lời thề dưới hoa hồng". |
| 3,6–4,2 s | Tấm bảng hẹn hạ xuống giữa vòng hoa và đứng yên. |

- Gai, vòm và hoa đều vẽ bằng SVG. Ảnh duy nhất trong intro là mascot.
- Khi bật giảm chuyển động: bỏ qua cả cảnh và vào thẳng trang chủ, như intro chung của mọi world đang làm. Không cần đường khởi động riêng cho gothic.

## 9. Cách làm trong code (cách A)

- **Thư mục world:** `src/worlds/gothic/` gồm `world.ts`, `skin.css`, `ui.tsx`, `icons.tsx`, `frame.tsx`. Đăng ký vào `src/worlds/index.ts` và `src/worlds/ui.tsx` tại các dấu `@world-imports` và `@world-list`.
- **`WorldPack`:**
  - định danh: `id: 'gothic'`, `label: 'Gothic'`, `paletteLabel: 'Mực & hoa hồng'`;
  - màu: `paletteScope: 'accent'`, `accentPresets` cho cả bốn bảng màu, mỗi màu điểm đạt ít nhất 3:1 trên nền đen (gợi ý: đỏ máu `#CC4E63`, hồng, tím đêm, vàng đồng);
  - mascot và intro: `mascots: 'pack'`, `mascotSize: 640`, `introScript: 'scene'`.
- **Cơ sở dữ liệu:** không cần migration, vì cột `art_style` đã nhận mọi định danh dạng `^[a-z][a-z0-9-]{1,31}$`.
- **Nhánh trong từng tab:** thêm `useArtStyle() === 'gothic'` ở đúng những nơi world anime đang rẽ nhánh:
  - `NavigationShell`
  - `HangingSignsHero`
  - `LiveTimeline`
  - `CreatedDatesQueue`
  - `ScrapbookView` và `BookViewer`
  - `OurCornerView`
  - `ThemeStudioView`
  - `hearts`

  Thành phần riêng của gothic nằm trong `src/components/gothic/`. Ở các file manga chỉ thêm đúng dòng rẽ nhánh.
- **Phạm vi CSS:** mọi quy tắc nằm trong `skin.css` và chỉ áp cho `:root[data-art-style='gothic']`.
- **Tranh:**
  - mascot ở `public/chars/worlds/gothic/` kèm `assets.json`;
  - tranh cảnh ở `public/worlds/gothic/`.
- **Máy tính:**
  - Trang chủ đặt tranh dọc như một tấm bản khắc ở giữa, hai bên là nền đen có hoa văn gai rất mờ. Nếu mock cho thấy cách này yếu thì dùng tranh ngang.
  - Hành trình dùng một cột chữ rộng tối đa khoảng 640 px.

## 10. Thứ tự làm và phân vai

1. **Mock bản 2 cho mọi màn hình:** trang chủ có tấm bảng treo, hành trình có tranh theo kiểu chặng, 4 tab còn lại, sheet và ô nhập, kịch bản intro. Mỗi màn hình có bản điện thoại và bản máy tính. Jue duyệt.
   - Các mock này **chưa có**. Claude làm chúng ngay sau khi Jue duyệt spec này, đặt ở `docs/superpowers/mocks/2026-11-20-gothic-v2/`.
   - Plan triển khai chỉ được viết sau khi Jue duyệt mock. Những gì Jue sửa trong mock sẽ được ghi thành một mục bổ sung của spec này.
2. **Tranh:** tờ phác mascot (Jue duyệt), rồi 12 mascot hoàn chỉnh và 7–8 tranh cảnh. Claude kiểm tra, Jue duyệt.
3. **Plan:** lập plan triển khai, rồi làm theo từng tab, mỗi phần có test trước.
4. **Kiểm chứng toàn world:** mục 11.
5. **Review cả nhánh.** Chỉ phát hành khi Jue xác nhận.

**Phân vai** (như manga):

| Vai | Người đảm nhận |
| --- | --- |
| Điều phối, chỉ đạo mỹ thuật, kiểm chứng, commit | Claude |
| Kỹ sư trưởng và họa sĩ duy nhất | Codex `gpt-6.2-sol`, effort `xhigh` |
| Lập trình viên senior, làm module độc lập và review chéo code của Codex | Gemini (không vẽ) |

Codex và Gemini không bao giờ commit, push, reset, checkout hay stash.

## 11. Kiểm chứng

- **Unit test:**
  - world gothic đã được đăng ký;
  - mọi màu điểm đạt tương phản;
  - trạng thái chặng chọn đúng hoa và cành;
  - câu lore ổn định theo seed, và ghi chú của Jue thắng câu lore;
  - mỗi khoảnh khắc chỉ hiện một lần, đúng quy tắc khi mở app muộn (mục 6), và không bao giờ có hai dòng cùng lúc;
  - các tab gothic chứa đúng những buổi hẹn như các world khác, và buổi hẹn bí mật giấu đúng với đúng người xem;
  - đủ 25 icon;
  - kiểm tra ảnh mascot.
- **Chụp bằng Chromium ẩn** ở 375×812 và 1440×900:
  - cả 5 tab, mọi sheet, màn PIN;
  - intro, từng nhịp.

  Nghiệm thu: không còn chỗ nào của giao diện mặc định.
- **Hiệu năng:** cuộn trang chủ và hành trình khi cánh hoa và grain đang chạy, không khung hình nào chậm quá 34 ms.
- **Truy cập:** chữ đạt AA, thành phần giao diện đạt 3:1, viền focus thấy rõ, giảm chuyển động tắt hạt và grain.
- **Tiếng Việt:** mọi font hiển thị đúng dấu trong các chuỗi mẫu.

## 12. Ngoài phạm vi đợt này

- Bộ tranh riêng cho từng hoạt động (quán ăn, rạp phim…) như manga. Có thể làm ở một đợt sau.
- Thay đổi các world khác, trừ đúng dòng rẽ nhánh trong các file dùng chung.
- Phát hành và push.

## 13. Để người làm tự quyết

- Cách tải font: `next/font` hay tự host trong `src/styles/fonts.css`.
- Cách tổ chức CSS bên trong `skin.css`.
- Cách vẽ cánh hoa và grain, miễn đạt mục 11.
- Chất liệu ruy-băng (`SilkMaterial`).
- Phần còn lại của các kho câu lore, theo giọng của mock C.
