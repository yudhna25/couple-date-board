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
| Duyệt spec này, kèm yêu cầu: thêm hover, micro animation và micro interaction riêng cho gothic; trải nghiệm phải gây ấn tượng mạnh nhất (mục 7) | 20/11 |
| Duyệt mock bản 2 (`docs/superpowers/mocks/2026-11-20-gothic-v2/`). **Giữ âm thanh và làm thật hay**, vì đây cũng là một điểm nhấn của world (mục 7.5) | 20/11 |
| Chọn tờ phác mascot bản 2 nhưng thấy nó vẫn là "anime gothic", chưa ra vibe dark fantasy. **Giữ bản 2 làm bản dự phòng** (`docs/superpowers/art/gothic-mascots-sketch-v2-backup.png`) và **làm lại theo hướng dark fantasy**: 3D hoặc 2D như bốn hình Jue gửi. Đen trắng là chủ đạo, có thể pha màu tối trung tính như xanh mặt trăng, tuỳ Claude quyết (mục 8) | 21/11 |
| Âm thanh dùng nguồn **C**: Claude tự soạn giai điệu và tiếng chuông bằng code, cộng khoảng 10 file ghi âm thật cho giấy, gió, nến (mục 7.5) | 21/11 |
| Không chọn bản thử nào (3D, tranh khắc, sơn dầu đều lộ mặt). Mascot là **đen trắng, không rõ mặt, như bức tranh trang chủ trong mock**, huyền bí, đúng vibe dark fantasy. Bỏ mọi tư thế không hợp phong cách (véo má, giận dỗi, ngại ngùng); thay bằng tư thế **lãng mạn, nóng bỏng và ngầu**, đúng chất gothic, không cringe (mục 8) | 21/11 |
| Ruy-băng trang chủ phải đổi cả phong cách cho hợp world, và **quy tắc này áp dụng cho mọi world về sau**. Gothic chọn bản A **Nhung thêu gai**, nhưng "nâng cấp toàn diện, không phải thay đổi": viền sáng, chữ có hiệu ứng ánh sáng, animation và shader, thêm chất huyền bí ma thuật hắc ám (mục 9b) | 21/11 |
| Ruy-băng xuất hiện bằng cách **được dệt trên khung dệt thần thoại**: đốm sáng từ trăng tụ thành khung dệt, con thoi dệt mảnh sáng bạc thành từng dải rồi thành ruy-băng. Duyệt mock `docs/superpowers/mocks/2026-11-21-gothic-ribbon/velvet.html` (mục 9b) | 21/11 |
| Dùng khung dệt làm **intro của cả world gothic**: giữ nguyên cách dệt ruy-băng, các dải sáng dệt ra cả khung cảnh phía sau, **kể cả tấm bảng hẹn**. Thay intro cũ ở mục 9 | 21/11 |
| Cách dệt cảnh: ánh trăng dựng khung dệt, rồi khung dệt dùng chính những dải sáng ấy dệt từng chi tiết của bức tranh phía sau, kể cả tấm bảng hẹn. **Các dải sáng chạy theo đường vẽ** của cổng, hoa, bối cảnh và nhân vật, **khoảng 6–7 dải**. Phần dệt ruy-băng giữ nguyên (mục 9) | 21/11 |
| **Dệt luôn thanh tab và thanh đầu trang**, ngay sau phần dệt (lúc khung dệt tan), thay cho việc hai thanh chỉ hiện lên (mục 9) | 22/11 |
| Duyệt bản mẫu intro khung dệt **có điều kiện**: bản chính phải chi tiết và hoàn thiện hơn bản mẫu nhiều, mọi đường dệt phải dệt nên từng chi tiết (mục 9a) | 22/11 |

## 3. Claude quyết (Jue đổi được khi duyệt spec hoặc mock)

1. **Thêm đúng một điểm màu.** Màu Jue chọn trong bảng màu là điểm màu duy nhất, giống world manga (`paletteScope: 'accent'`). Nền, mực và tranh luôn đen trắng.
   - Điểm màu chỉ xuất hiện ở bốn chỗ: chặng đang diễn ra, tab đang chọn, nút chính và tim.
   - Lý do: Jue nói đen trắng là tông *chủ đạo*, không nói là *tuyệt đối*. Ảnh `banner-va-diem-mau.jpg` cho thấy một điểm đỏ làm phần tình yêu nổi lên mà không làm mất chất đen trắng.
2. **Giữ tấm bảng treo và ruy-băng ở trang chủ, vẽ lại theo kiểu gothic.** Mock C chưa có hai thứ này.
   - Lý do: tấm bảng treo là dấu riêng của DateBoard ở mọi world (spec 18/11, §3). Ở các world khác, nó cũng là đích mà intro bay tới (spec intro, §2). Riêng gothic, từ 21/11 tấm bảng được dệt ngay tại chỗ trong intro (mục 9), không có đoạn bay.
   - Hình dung: một tấm bảng đen có hoa văn trắng, treo bằng hai nhánh hồng gai trước bức tranh tràn màn hình. Jue sẽ thấy nó trong mock trang chủ bản 2.
3. **Tranh trong tranh là đen trắng tuyệt đối.** Nơ của Minthư cũng đen trắng (khác manga, nơi nơ có màu đỏ rượu). Nhờ vậy, màu Jue chọn không bao giờ đụng với một màu đỏ cố định vẽ chết trong tranh.
4. ~~Mascot thấy rõ mặt và đúng mặt hai bạn~~. **Thay bằng quyết định của Jue ngày 21/11 (mục 8):** mascot và mọi bức tranh đều **không lộ mặt**. Hai bạn là dáng tối ngược sáng, nhận ra qua tóc, nơ, kính và áo.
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
| Chuyển động | Chậm và nặng: hiện ra từ nhoè thành nét, gai mọc, hoa nở, không nảy. Chi tiết ở mục 7. |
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

## 7. Chuyển động và tương tác

Jue dặn (20/11): gothic phải có hover, micro animation và micro interaction **của riêng nó**, và trải nghiệm phải gây ấn tượng mạnh nhất. Toàn bộ mục này là đề xuất của Claude. Jue duyệt bằng cách bấm thử trong mock bản 2, nơi mọi hiệu ứng dưới đây chạy thật.

### 7.1 Ý chính

Cả world dùng chung **một chất liệu chuyển động: ánh sáng trong bóng tối, gai mọc, hoa nở**.
- **Hiện ra như mực vừa thấm hoặc ánh nến vừa soi tới:** từ nhoè thành nét (mờ 6 px → 0) kèm sáng dần. Không trượt bay vào.
- **Gai mọc thành nét:** đường gai tự vẽ từ đầu này sang đầu kia.
- **Hoa nở từng lớp cánh.** Việc đã xong thì hoa nở, thứ bị xoá thì hoa héo, thứ được lấy lại thì hoa nở lại.
- **Nặng và chậm:** vào chậm ra nhanh, không nảy, không đàn hồi. Khi vào dùng `cubic-bezier(0.16, 1, 0.3, 1)`, khi ra dùng `cubic-bezier(0.7, 0, 0.84, 0)`.

| Nhịp | Thời lượng | Dùng cho |
| --- | --- | --- |
| Phản hồi tức thì | 100–160 ms | nhấn nút, tick việc |
| Đổi trạng thái | 200–350 ms | đổi tab, mở chặng, mở sheet |
| Khoảnh khắc lớn | 600–1400 ms | hoa nở khi xong chặng, tháo gai hẹn bí mật, PIN đúng. Banner mục 6 giữ khoảng 3 s. |

**Quy tắc lặp lại:** những việc làm hàng chục lần mỗi ngày (đổi tab, tick, cuộn, mở sheet) xong trong tối đa 350 ms và không bao giờ bắt người dùng chờ. Khoảnh khắc lớn chỉ đến khi có chuyện lớn, và mỗi chuyện chỉ một lần trên mỗi máy.

### 7.2 Điện thoại trước, chuột sau

- **Hiệu ứng rê chuột luôn có bản chạm:** nhấn giữ cho thấy đúng hiệu ứng đó, nhả ra thì tắt.
- Phần chỉ dành cho chuột nằm trong `@media (hover: hover) and (pointer: fine)`, để điện thoại không bị "kẹt" trạng thái rê.
- **Phần tử đang được rê không tự dịch chuyển,** chỉ phần bên trong nó chuyển động. Nhờ vậy nó không trượt khỏi con trỏ và nhấp nháy.
- **Rung nhẹ trên Android** (`navigator.vibrate`) khi tick, hoa nở, gửi ôm và nhập PIN sai. iPhone không cho web rung, nên trên iPhone đơn giản là không rung.

### 7.3 Đèn soi: dấu ấn riêng của world

Tranh trang chủ chìm trong bóng tối hơn một chút. Một vùng sáng như ánh nến làm nổi các nét trắng của bản khắc ở chỗ nó đi qua.
- **Máy tính:** vùng sáng đi theo con trỏ, trễ nhẹ như ngọn nến được cầm theo.
- **Điện thoại:** nhấn giữ trên tranh thì vùng sáng nằm dưới ngón tay và đi theo ngón tay. Khi không chạm, vùng sáng tự trôi rất chậm giữa vầng trăng và hai bạn (một vòng 14 s) và chập chờn như nến.
- **Ngoài vùng sáng,** tranh tối đi khoảng 35 %, đủ để vẫn thấy rõ cảnh. Chữ luôn nằm trên vùng đã tối.
- **Cách làm:** một lớp đen có lỗ sáng hình tròn, di chuyển bằng `transform`, nên bản thân bức tranh không phải vẽ lại.
- Đèn ngừng khi tab bị ẩn. Khi bật giảm chuyển động, đèn đứng yên giữa tranh.

### 7.4 Từng phần

**Khung app**
- **Thanh tab:**
  - Rê chuột: một nét gạch mảnh mọc từ giữa ra dưới nhãn, icon sáng lên.
  - Bấm: hình thoi màu điểm trượt từ tab cũ sang tab mới (300 ms), nét icon của tab mới tự vẽ lại (260 ms).
  - Chuyển trang: nội dung tab mới hiện từ nhoè thành nét (280 ms), tab cũ mờ đi nhanh hơn (160 ms).
- **Nút "+":**
  - Rê chuột: vòng gai xoay rất chậm (một vòng 14 s), hoa hồng sáng lên.
  - Nhấn: vòng gai siết lại (thu còn 0,9) và hoa hé nở. Nhả tay thì sheet tạo hẹn mở ra.
- **Cuộn:**
  - Tranh trang chủ trôi chậm hơn chữ (0,6 lần), tạo chiều sâu.
  - Dấu ngắt hoa hồng: lần đầu cuộn tới, hai đường kẻ mọc ra hai bên.

**Trang chủ**
- **Tấm bảng treo:** giữ lò xo, kéo và carousel như hiện tại. Hai dây treo là hai nhánh gai. Khi kéo mạnh rồi thả, 1–3 cánh hồng rụng khỏi dây.
- **Chạm đúp vào bảng:** thay mưa tim nhiều màu bằng chùm cánh hồng trắng bung ra, ở giữa có một trái tim màu điểm. Quy tắc này áp dụng cho mọi chỗ đang bắn tim (`burstHearts`) khi ở world gothic.
- **Đèn soi:** như mục 7.3.
- **Đếm ngược:** khi số đổi, số cũ nhoè và mờ đi, số mới hiện từ nhoè thành nét.
- **"Xem hành trình":** rê chuột thì gạch chân mọc từ trái sang. Bấm thì gạch chân sáng lên rồi trang cuộn xuống hành trình.
- **Cánh hồng rơi:** chạm vào một cánh đang rơi thì cánh lật một vòng rồi tan thành bụi trắng. Đây là một bí mật nhỏ để khám phá, không có tác dụng gì khác.

**Hành trình**
- **Lần đầu mở:** cành gai tự vẽ từ trên xuống qua các chặng. Hoa và nụ hiện theo cành, tổng cộng tối đa 900 ms.
- **Hoa của chặng đang diễn ra "thở":** quầng sáng màu điểm phồng và xẹp trong 4 s. Ngừng khi khuất màn hình.
- **Rê chuột hoặc nhấn giữ một chặng:** dải sáng ngang hiện lên, hoa của chặng đó sáng thêm, câu lore rõ hơn.
- **Chạm mở chặng:** nội dung mở ra theo chiều cao (300 ms), đoạn cành của chặng đậm lên.
- **Tick việc cần làm:**
  - Ô tick là một vòng gai nhỏ. Khi tick, một nụ hồng hiện ra giữa vòng (140 ms) và một nét mực gạch ngang chữ từ trái sang (220 ms).
  - Bỏ tick thì chạy ngược lại.
- **Chặng vừa xong:**
  - Đúng lúc banner "Một đoá hồng đã nở" (mục 6) hiện, nụ của chặng đó **nở** từng lớp cánh (900 ms) và vài cánh bay ra. Đoạn cành tới chặng kế tiếp mọc tiếp, và nụ kế tiếp sáng màu điểm.
  - Khi banner không hiện (ví dụ mở app muộn hơn 30 phút), hoa đã nở sẵn, không chạy lại.

**Lịch hẹn**
- **Danh sách:** các chương hiện lần lượt, mỗi chương cách nhau 40 ms. Chỉ 6 dòng đầu chạy lần lượt, các dòng sau hiện cùng lúc.
- **Rê chuột hoặc nhấn giữ một chương:** đường kẻ phía trên sáng dần từ giữa ra, nụ đầu dòng hé nở, số chương sáng lên.
- **Hẹn bí mật còn khoá:** rê chuột hoặc nhấn giữ thì dây gai siết lại, rung nhẹ 2 px, và hiện câu "Gai giữ lời hứa thay bạn." Không lộ thêm gì.
- **Hẹn bí mật vừa tới giờ mở khoá (`revealAt`):** lần đầu người xem thấy nó đã mở, **dây gai tháo ra**:
  - từng vòng gai tự xoá nét theo chiều ngược lại;
  - đoá hồng đen nở thành hồng trắng;
  - tên buổi hẹn hiện từ nhoè thành nét;
  - tổng cộng 1,2 s, mỗi buổi hẹn chỉ một lần trên mỗi máy.
- **Xoá buổi hẹn:**
  - Hoa héo: cánh tối lại và rụng, dòng mờ đi (450 ms).
  - Thanh hoàn tác là một nhánh gai cháy dần như bấc nến, đúng 5 phút đếm ngược.
  - Bấm "Hoàn tác" thì hoa nở lại, thay cho mưa tim.
- **Tạo buổi hẹn mới:** thay mưa tim bằng cảnh tấm bảng mới hạ xuống trên hai nhánh gai, cánh hồng rơi theo (như cuối intro), kèm toast như hiện tại.

**Scrapbook**
- **Bìa sách:**
  - Rê chuột: bìa nghiêng nhẹ theo con trỏ (tối đa 6°) và một vệt sáng lướt qua hoa văn trắng.
  - Điện thoại: nhấn giữ thì vệt sáng lướt qua một lần.
- **Mở sách:** bìa lật mở, trang đầu hiện ra từ bóng tối.
- **Lật trang:** giữ cơ chế của `BookViewer`. Gothic đổi bóng gáy sách thành bóng mực đậm, và mép trang đang lật có viền trắng mảnh.
- **Chạm đúp vào trang:** chùm cánh hồng và tim màu điểm, như ở bảng treo.
- **Chấm điểm xong** (mục 6): một đoá hồng hạ xuống trang và dẹt lại như bị ép vào sách, rồi banner "Ký ức đã được ép vào trang sách" hiện.

**Đôi mình**
- **Các con số** (ngày yêu nhau, số buổi hẹn): lần đầu hiện thì đếm lên trong 900 ms, chữ số đều nhau.
- **Trái tim màu điểm giữa hai tên** đập chậm, mỗi nhịp 1,2 s. Ngừng khi khuất màn hình.
- **Gửi ôm:** thay tim bay bằng một nhánh gai mọc theo đường cong từ tên người gửi sang tên người nhận. Cuối nhánh nở một đoá hồng, vài cánh hồng bay theo đường đó.
- **Chọc yêu:** một cánh hồng bật ra từ chỗ chạm, xoay tròn rồi bay đi.

**Giao diện**
- **Chọn world gothic:** khung gai tự vẽ quanh thẻ.
- **Chọn điểm màu:** vòng gai tự vẽ quanh ô màu. Mọi chỗ dùng màu điểm đổi sang màu mới mượt trong 300 ms.
- **Màu tự pha bị nâng sáng:** ô màu sáng dần lên tới màu đã nâng, kèm dòng giải thích.

**Phần dùng chung**
- **Sheet:**
  - Mở: trồi lên trong 320 ms, đường kẻ mép trên mọc từ giữa ra hai bên, tiêu đề hiện từ nhoè thành nét.
  - Đóng: 200 ms, không có hiệu ứng gì thêm.
- **Ô nhập:**
  - Khi focus, đường gạch dưới sáng lên chạy từ trái sang, cuối đường có một nụ hồng nhỏ.
  - Con trỏ gõ và vùng bôi đen màu trắng.
- **Nút chính:**
  - Rê chuột: hai đường kẻ ngắn dài ra, hình thoi xoay 90°.
  - Nhấn: chữ loé sáng 120 ms.
  - Đang xử lý: hình thoi xoay chậm và chữ đổi thành "Đang lưu…".
- **Nút phụ và liên kết:** gạch chân mọc từ trái sang khi rê chuột.
- **Toast:** dải đen trồi lên, hai đường kẻ mọc từ giữa ra.
- **Lỗi:** dòng lỗi rung ngang nhẹ một lần, có icon gai đi kèm chữ. Không dùng màu để báo lỗi.
- **Màn PIN:**
  - Bốn nụ hồng thay cho bốn chấm. Gõ một số thì một nụ hé ra.
  - PIN đúng: bốn nụ nở lần lượt, nhánh gai giữa màn hình tách đôi như cánh cổng, và app hiện ra.
  - PIN sai: các nụ rung ngang rồi khép lại, điện thoại Android rung.
- **Loader:** nhánh gai tự vẽ, nụ hồng mọc dọc theo nhánh.
- **Focus bằng bàn phím:** viền trắng 2 px kèm hình thoi nhỏ, không bao giờ bị ẩn.
- **Phần trình duyệt tự vẽ:** vùng bôi đen là nền trắng chữ đen, con trỏ gõ màu trắng, thanh cuộn mảnh tối với tay cầm trắng mờ.

### 7.5 Âm thanh (Jue chốt giữ 20/11, chọn nguồn C 21/11)

Jue đã nghe thử trong mock, chốt giữ âm thanh và dặn "làm thật hay", vì đây là một điểm nhấn của world. Thiết kế dưới đây là của Claude. Jue duyệt bằng cách nghe trong mock.

**Ý chính: một hộp nhạc trong sảnh đá.**
- Mọi âm đều nhỏ, gần và có cao độ: hộp nhạc, chuông, giấy, nến, vải.
- Một tiếng vang của sảnh đá cho chúng không gian.
- Cả world dùng chung một giọng là **Rê thứ**.
- Có một **giai điệu chủ đề**: một câu valse nhịp 3/4 dài 4 ô nhịp, `La4 Rê5 Fa5 | Mi5 – Rê5 | Đô♯5 Rê5 Mi5 | Rê5 – –`. Các âm có cao độ ở dưới đều lấy nốt từ câu này, nên khi dùng app người nghe dần nhận ra nó.

**Nguồn âm (Jue chọn C):**
- **Tự tạo bằng Web Audio**, không tốn byte nào:
  - hộp nhạc (mỗi nốt có vài hoạ âm lệch nhẹ, đánh nhanh, tắt dần khoảng 1,5 s);
  - chuông nhà thờ cổ tổng hợp từ các hoạ âm của chuông thật;
  - tiếng vang sảnh đá: một `ConvolverNode` với phản hồi xung tự sinh, dài 3,2 s, đuôi tối dần;
  - nhạc nền.
- **Ghi âm thật, khoảng 10 file**, cho những thứ code không giả được: lật giấy, mở giấy, gió đêm, quẹt diêm, bấc nến cháy, thổi tắt nến, cành gai kẽo kẹt, lá xào xạc, vải lướt, gập sách.
  - Mỗi file phải có giấy phép cho dùng trong app mà không cần xin: CC0, public domain, hoặc giấy phép Pixabay.
  - Claude kiểm giấy phép từng file và ghi nguồn vào `public/sounds/gothic/CREDITS.md`.
  - Mỗi file được cắt gọn, đổi sang mp3 mono 96 kbps. Tổng dưới 1 MB.
  - Claude tải chỉ sau khi Jue duyệt danh sách file cụ thể (tên, nguồn, dung lượng, giấy phép).

**Âm cho từng khoảnh khắc:**

| Khoảnh khắc | Âm | Nguồn |
| --- | --- | --- |
| Gõ số PIN | Mỗi số là một nốt hộp nhạc: bốn nốt đầu của giai điệu chủ đề | Tự tạo |
| PIN đúng | Ba nốt cuối của giai điệu, một tiếng chuông trầm, tiếng vang dài, và tiếng nến bùng lên | Tự tạo + nến |
| PIN sai | Một tiếng "cộc" trầm và một nốt lệch nửa cung tắt nhanh | Tự tạo |
| Intro (khung dệt, mục 9) | Gió đêm hiện dần khi trăng sáng. Chuông pha lê lấm tấm khi đốm sáng rời trăng. Giai điệu chủ đề chơi chậm suốt lúc dệt. Mỗi dải sáng rời khung là một tiếng gảy dây khẽ như đàn hạc, bảy tiếng cao dần. Khi các dải chạy theo nét vẽ có tiếng lấp lánh rất nhỏ. Mỗi lượt con thoi dệt ruy-băng là một tiếng vút khẽ, cao dần theo lượt. Chuông trầm khi ruy-băng hoá nhung. Bốn dải dệt hai thanh đi cùng một chuỗi chuông pha lê nhỏ dần, nốt cuối rơi đúng lúc thanh tab dệt xong. Claude quyết, Jue đổi được khi nghe thử | Gió + tự tạo |
| Banner khoảnh khắc lớn | Chuông trầm và hợp âm Rê thứ rải lên | Tự tạo |
| Hoa nở (chặng xong, hoàn tác) | Ba nốt rải đi lên, khẽ | Tự tạo |
| Hẹn bí mật mở | Gai kẽo kẹt khi tháo, tiếng mở giấy, một tiếng chuông cao | Gai, giấy + tự tạo |
| Xoá buổi hẹn | Quẹt diêm. Bấc nến lách tách rất khẽ suốt thanh hoàn tác. Hết giờ thì có tiếng thổi tắt nến | Diêm, bấc, thổi nến |
| Tạo buổi hẹn | Quẹt diêm, dây gai kẽo kẹt khi bảng hạ xuống, rồi nốt rải | Diêm, gai + tự tạo |
| Lật trang sách | Tiếng lật giấy, 2–3 biến thể | Giấy |
| Ép hoa vào sách | Tiếng gập sách trầm và một nốt | Gập sách + tự tạo |
| Kéo bảng treo | Cành gai kẽo kẹt, cao độ theo tốc độ kéo. Thả mạnh làm rụng cánh thì lá xào xạc | Gai, lá |
| Chạm đúp | Nốt rải và tiếng cánh hồng xào xạc | Tự tạo + lá |
| Gửi ôm | Tiếng vải lướt, rồi hai nốt cách nhau quãng ba vang cùng lúc, như hai người | Vải + tự tạo |
| Chọc yêu | Một nốt cao ngắn, chọn ngẫu nhiên trong gam | Tự tạo |
| Chuyển tab | Một nốt hộp nhạc rất khẽ. Mỗi tab một bậc trong gam | Tự tạo |
| Mở sheet | Vải lướt | Vải |
| Tick việc | Một nốt ngắn, cao dần theo thứ tự việc trong chặng | Tự tạo |
| Chọn điểm màu | Leng keng nhỏ | Tự tạo |
| Lỗi | "Cộc" khẽ | Tự tạo |
| Rê chuột | Không có âm, vì âm khi rê chuột làm người dùng mệt | — |

**Chống nghe lặp và chói:**
- Mỗi âm có 2–3 biến thể: đổi nốt trong gam, lệch cao độ ±2%, lệch âm lượng ±10%.
- Cùng một âm không phát lại trong 60 ms.
- Mọi âm đi qua một bộ nén cuối (`DynamicsCompressor`), nên dù nhiều âm chồng lên nhau cũng không chói.

**Nhạc nền (tuỳ chọn):**
- Một điệu valse hộp nhạc tự sinh từ giai điệu chủ đề, nhịp 3/4, chậm (84 nhịp mỗi phút).
- Bè trầm Rê hoặc La ở phách đầu; giai điệu biến tấu ngẫu nhiên trong gam, nên không lặp y hệt.
- Nhỏ hơn âm giao diện, và tự nhỏ đi khi banner hiện.
- Có nút riêng "Nhạc nền".

**Bật, tắt và cư xử:**
- Hai nút "Âm thanh" và "Nhạc nền" nằm trong tab Giao diện, lưu riêng trên từng máy.
- **"Âm thanh" mặc định bật** trong world gothic. Đây là quyết định của Claude, vì Jue chọn âm thanh làm điểm nhấn; Jue đổi được. **"Nhạc nền" mặc định tắt.**
- Không phát gì trước lần chạm đầu tiên (trình duyệt cũng chặn). Màn PIN là lần chạm đầu, nên nốt PIN là âm đầu tiên người dùng nghe.
- Trên iPhone, đặt `navigator.audioSession.type = 'ambient'` khi trình duyệt hỗ trợ: âm thanh theo nút gạt im lặng và không cắt nhạc người dùng đang nghe.
- Ẩn tab hoặc khoá máy thì dừng ngay; mở lại thì tiếp.
- File ghi âm chỉ được nạp sau lần chạm đầu và khi "Âm thanh" đang bật.

### 7.6 Giảm chuyển động

- **Bỏ mọi chuyển động theo không gian:** không trôi, xoay, mọc nét hay rung; không cánh hoa, grain hay đèn trôi.
- **Giữ phản hồi bằng mờ và đổi sáng:**
  - tick vẫn đổi trạng thái ngay;
  - hoa nở thành một lần chuyển mờ từ nụ sang hoa (200 ms);
  - gai của hẹn bí mật mờ đi thay vì tháo ra;
  - banner hiện tĩnh như toast.
- Âm thanh không phụ thuộc giảm chuyển động. Nó chỉ theo nút bật hoặc tắt.

### 7.7 Hiệu năng

- **Chỉ animate những thuộc tính rẻ:** `transform`, `opacity`, `clip-path`, `stroke-dashoffset`, và `filter: blur` trên phần tử nhỏ.
- **Không animate `width`, `height`, `top`, `left`.** Riêng việc mở chặng dùng `grid-template-rows`.
- **Vòng lặp ngừng khi không cần:** hoa thở, tim đập, cánh hồng và đèn đều ngừng khi khuất màn hình hoặc khi tab bị ẩn.
- **Mục tiêu:** như mục 12, khi bật mọi hiệu ứng thì cuộn không khung hình nào quá 34 ms. Đo ở 375×812 với CPU chậm 4 lần.
- **Công cụ:** GSAP đã có trong app (đang dùng cho tim và sách lật). Dùng GSAP cho các chuỗi nhiều bước, CSS cho trạng thái đơn giản. Không thêm thư viện mới.

## 8. Tranh (khoảng 20 bức)

> **Hướng tranh mới (21/11).** Quá trình đổi hướng:
> - Tờ phác mực kiểu Clarke bị Jue xem là "anime gothic". Nó được giữ làm bản dự phòng.
> - Bản thử ba chất liệu (3D, tranh khắc, sơn dầu) đều lộ mặt rõ, nên cũng bị bỏ.
>
> Jue chốt: **đen trắng, không rõ mặt, như bức tranh trang chủ trong mock (`c.jpg`)**. Brief đầy đủ: `docs/superpowers/art/gothic-mascots-brief.md` (bản 3).
> - **Chất liệu:**
>   - tranh mực khắc đen trắng tuyệt đối, không pha xanh trăng;
>   - một nguồn sáng (trăng hoặc cửa sổ cao) ở sau lưng hai bạn, nên hai bạn là dáng tối ngược sáng;
>   - phần lớn khung là bóng tối;
>   - vòm đá, hoa hồng trắng, gai.
> - **Mặt không bao giờ rõ.** Mặt được che bằng cách nhìn từ sau lưng, ngược sáng, quay đi, vùi vào tóc người kia, hoặc chìm trong bóng. Hai bạn được nhận ra qua dáng:
>   - Minthư: tóc dài, mái bằng, nơ, váy ren;
>   - Jue: cao hơn, tóc ngắn, áo choàng dài, một vệt trăng trên gọng kính vuông.
> - **12 tư thế mới**, lãng mạn, nóng bỏng và ngầu, không dễ thương. Tên khoá giữ nguyên vì app gọi theo tên; ý nghĩa đi theo chỗ hiện trong app:
>   - `greet`: hôn tay mời khiêu vũ;
>   - `hug`: ôm trong áo choàng;
>   - `love`: suýt hôn, hai dáng nghiêng trước trăng;
>   - `shy`: mặt nạ dạ hội, cho hẹn bí mật;
>   - `sulk`: chung một chiếc ô bên lan can dưới mưa (vẽ lại theo ý Jue, 21/11);
>   - `selfie`: bóng trong gương;
>   - `cheers`: cụng ly pha lê;
>   - `adventure`: nắm tay đi về lâu đài;
>   - `girl`, `boy`: một mình, ngược sáng;
>   - `girlFace`, `boyFace`: dáng nghiêng cho ảnh đại diện.
> - **Mép ảnh** tối dần về đen `#000` (màu nền app), không có viền trắng kiểu sticker.
> - **Tranh cảnh theo cùng chất liệu.** `c.jpg` đã đúng chất liệu này.
> - **Không đổi:** không thập giá (kể cả kiếm bắt chéo hay kiếm cắm xuống đất), hào quang, vương miện gai, cánh, rune, ký hiệu tôn giáo, đầu lâu, tài sản của game, và không có gì phản cảm.
> - Các quy tắc "viền trắng" và "ảnh mẫu dùng để giữ đúng mặt" bên dưới không còn áp dụng cho mascot.
> - **Bản hoàn chỉnh (21/11, chờ Jue duyệt):** 12 hình 1024×1024. Bản lưu (webp) ở `docs/superpowers/art/gothic-mascots-v3/`.
>   - Kiểm tra máy đạt: đúng kích thước, đen trắng tuyệt đối, mép đen.
>   - `sulk` đã vẽ lại thành cảnh chung ô.
>   - `love`: Jue để tóc ngắn, **không kính**. Jue chọn bản này ngày 21/11, vì kính trong dáng nghiêng sát mặt trông không tự nhiên. Jue vẫn đeo kính ở `boy` và `boyFace`.
>   - Cài vào `public/chars/worlds/gothic/` thuộc phần triển khai (cần đăng ký world gothic trong code).
> - **Tranh cảnh (21/11, Jue bảo vẽ luôn):** brief ở `docs/superpowers/art/gothic-scenes-brief.md`. Gồm 7 bức:
>   - tranh trang chủ (bản hoàn chỉnh của `c.jpg`);
>   - đầu trang hành trình (bản hoàn chỉnh của `c-v.jpg`, thêm hai bàn tay);
>   - 5 tranh theo kiểu chặng: bữa tối nến, xe ngựa về lâu đài, lô ghế nhà hát, ghế đá vườn hồng, che mắt dẫn tới vọng lâu nến.
>
>   Trên máy tính, mock đặt tranh dọc ở giữa như một bản khắc và nhìn ổn, nên **không vẽ tranh ngang riêng cho máy tính** (quyết định của Claude).

| Tranh | Số lượng | Ghi chú |
| --- | --- | --- |
| Mascot Minthư và Jue | 12 | Theo 12 `ArtKey` hiện có, cài ở 640×640. Mép tranh được làm mờ thành trong suốt khi cài, nên trên nền đen trông như tranh liền nền và vẫn qua `verify-art` (plan, ruling 1). Tư thế theo brief bản 3: `docs/superpowers/art/gothic-mascots-brief.md`. |
| Tranh trang chủ | 1 | Bản hoàn chỉnh của `c.jpg` (hành lang hồng gai, hai bạn khiêu vũ), dọc 1024×1536, chừa vùng tối trên và dưới cho chữ. |
| Đầu trang hành trình | 1 | Bản hoàn chỉnh của `c-v.jpg` (đôi tay, vòng hồng gai), chừa giữa vòng cho ngày. |
| Tranh theo kiểu chặng | 5 | Ăn uống, di chuyển, chính, thư giãn, bất ngờ. Khổ ngang, hai bạn trong cảnh gothic tương ứng. |
| Tranh trang chủ trên máy tính | 1 | Khổ ngang cùng cảnh, nếu mock máy tính cần. Xem mục 10. |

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

## 9. Intro gothic: Khung dệt số phận

**Đổi ngày 21/11 theo yêu cầu của Jue.** Intro gothic không còn là cảnh gai, vòm, hoa và tấm bảng hạ xuống, cũng không còn đoạn kết chung của spec intro (tấm bảng bay về lúc 4,2 s, hai bạn chạy kéo ruy-băng lúc 5,9 s). Thay vào đó, một khung dệt thần thoại dệt ra cả trang chủ rồi dệt ruy-băng. Mock chạy thật: `docs/superpowers/mocks/2026-11-21-gothic-ribbon/intro.html` (nền là ảnh chụp trang chủ thật). Module cảnh cũ `scenes/gothic.ts` bị thay.

**Khung dệt:** khung dệt đứng có quả nặng, kiểu khung của người Bắc Âu và Hy Lạp cổ, gợi khung dệt số phận của các Norn và con thoi của Athena.
- Hai trụ ở 7,5% và 92,5% chiều ngang. Mỗi trụ là hai nhánh hồng gai quấn vào nhau mọc từ đất lên, có gai, lá, hai đoá hồng nét và một nụ hồng trên đỉnh.
- Xà trên nằm ngay dưới thanh đầu trang và chỉ nối giữa hai trụ, không thò ra ngoài, để không thành hình thập giá. Ngay dưới xà là thanh go, có vòng go trên các sợi lẻ.
- Các sợi dọc rủ từ xà xuống (17 sợi trên điện thoại; máy tính giữ khoảng cách sợi khoảng 40 px, nhiều nhất 33 sợi). Cuối mỗi sợi là một quả nặng bằng đá có lỗ, treo hai hàng so le trong vùng thanh tab.
- Mọi nét là ánh sáng bạc trăng `(0.86, 0.9, 0.96)` có quầng, không có màu điểm, không rune, không biểu tượng tôn giáo.

**Kịch bản** (giống nhau trên điện thoại và máy tính):

| Thời gian | Nhịp |
| --- | --- |
| 0–0,7 s | Màn đen. Chỉ vầng trăng trong tranh trang chủ sáng lên, qua một ô tròn nhỏ hơn mép trăng một chút để không lộ mép tấm bảng ngay phía trên. |
| 0,2–2,1 s | Đốm sáng tràn ra từ trăng, bay theo đường cong và đáp đúng chỗ để vẽ khung dệt: trụ hồng gai mọc 0,45–1,25 s, nụ hồng 1,2 s, xà 1,0–1,45 s (từ giữa ra hai bên), thanh go 1,45–1,8 s, sợi dọc rủ xuống 1,15–2,0 s (từ giữa ra hai mép), quả nặng nảy ra khi sợi chạm đáy. |
| 2,05–2,7 s | Thanh go loé sáng. Khung dệt thả ra bảy dải sáng, cách nhau 0,07 s. Mỗi dải trượt xuống theo một sợi dọc, là sợi gần phần tranh của nó nhất và mỗi sợi chỉ cho một dải. Sợi ấy sáng bừng lên, rồi dải sáng rẽ sang nét đầu tiên của nó. |
| 2,4–5,85 s | Bảy dải sáng chạy theo nét vẽ (bảng bên dưới). Nét nào dải vừa chạy qua thì sáng bạc lên, rồi lắng trong khoảng 0,8 s. Quanh nét ấy, trang chủ thật mọc dần ra như vải dệt quanh sợi. Mảnh sáng bạc rời trăng, lơ lửng gần nét sắp vẽ, rồi bị dải sáng cuốn vào khi nó đi qua. |
| 5,4–6,1 s | Chỗ nào còn chưa dệt thì dệt nốt, theo đúng thứ tự lan ra từ các nét. Không chỗ nào hiện ra trước khi nét gần nó được vẽ. |
| 6,0–8,35 s | Năm lượt con thoi dệt ruy-băng, đúng như mock ruy-băng đã duyệt (mục 9b). |
| 8,4–9,25 s | Một vệt sáng chạy dọc năm dải, hoá chúng thành ruy-băng nhung. Gai thêu hiện cùng nhung, chữ hiện ngay sau. |
| 8,5–9,6 s | Khung dệt tan thành đốm sáng bay về trăng. Cùng lúc, bốn dải sáng cuối tách ra từ khung, cách nhau 0,04 s:<br>• hai dải từ hai đầu xà trên dệt thanh đầu trang: dải trái vẽ trái tim rồi viết chữ "Date Board"; dải phải vẽ bông hồng, chuông, rồi ảnh đại diện;<br>• hai dải từ hai quả nặng ngoài cùng dệt thanh tab: dải trái vẽ viên kim cương hồng rồi chạy dọc đường kẻ trên cùng vào giữa; dải phải chạy dọc đường kẻ từ mép phải vào giữa; hai dải gặp nhau ở giữa rồi tản ra vẽ năm biểu tượng (dải trái hai biểu tượng bên trái, dải phải ba biểu tượng còn lại).<br>Chữ dưới biểu tượng và phần còn lại của hai thanh mọc ra quanh nét. |
| 9,45–10 s | Hai thanh dệt nốt (mọc 60 px/s, phần còn lại xong trước 9,85 s, mép mềm 0,34 s). Intro kết thúc khoảng 10 s, thanh tab thật thay lớp dệt. Ruy-băng thả lỏng và bắt đầu uốn lượn (8,85–10,35 s). |

**Bảy dải sáng.** Mỗi dải có đầu sáng có quầng và kéo theo một bó sợi mảnh, dài khoảng 0,5 s đường chạy. Sau lưng, nó để lại một sợi chỉ bạc phai dần trong khoảng 1,1 s.

| Dải | Phần trang chủ | Đường chạy | Rời khung → xong |
| --- | --- | --- | --- |
| Trăng | Vầng trăng và cành gai vắt qua | Viền trăng, cành gai, mép trong hai vòm | 2,15 → 4,75 s |
| Nàng | Dáng nàng | Tóc, nơ, tay, các nếp váy | 2,22 → 5,5 s |
| Chàng | Dáng chàng | Đầu, vai, tay, áo choàng | 2,29 → 5,55 s |
| Bảng hẹn | Tấm bảng hẹn | Xuống dây gai trái, chạy một vòng khung ngoài, lên dây gai phải, rồi tới mép tấm bảng kế bên ló ở rìa phải | 2,36 → 5,7 s |
| Cổng trái | Vòm, cột và hoa hồng bên trái | Nét dài nhất trước, đi từ trên xuống | 2,43 → 5,6 s |
| Cổng phải | Vòm, cột và hoa hồng bên phải | Như cổng trái | 2,5 → 5,75 s |
| Tên | Tên hai bạn, đường kẻ và nút "Xem hành trình" | Viền từng chữ của tên từ trái sang, đường kẻ trái, bông hồng nhỏ, đường kẻ phải, rồi gạch dưới nút | 2,57 → 5,85 s |
| Đầu trang trái | Trái tim và chữ "Date Board" | Từ đầu trái xà trên, vẽ trái tim rồi viền từng chữ | 8,55 → 9,45 s |
| Đầu trang phải | Bông hồng, chuông, ảnh đại diện | Từ đầu phải xà trên, vẽ bông hồng, chuông, viền ảnh đại diện | 8,59 → 9,5 s |
| Thanh tab trái | Viên kim cương, nửa trái đường kẻ, hai biểu tượng trái | Từ quả nặng ngoài cùng bên trái | 8,63 → 9,55 s |
| Thanh tab phải | Nửa phải đường kẻ, ba biểu tượng còn lại | Từ quả nặng ngoài cùng bên phải | 8,67 → 9,6 s |

Bảy dải đầu dệt trang chủ; bốn dải cuối dệt hai thanh. Bốn dải cuối không chạy theo sợi dọc mà rời khung ngay chỗ xà và quả nặng, vì lúc ấy khung đang tan.

Cách các dải chạy:
- Dải sáng chạy đều. Qua khoảng trống giữa hai nét, nó nhấc lên thành một vòng cung mờ hơn và nhanh hơn, khoảng 2,2 lần.
- Trên bức tranh, dải sáng chỉ chạy những nét dài và rõ, mỗi dải khoảng 700–1.250 px trên khung 390 px. Phần còn lại của tranh mọc ra từ các nét ấy.

Cảnh mọc quanh nét:
- Tốc độ mọc: tranh 24 px/s, bảng hẹn 40 px/s, phần tên 45 px/s.
- Mép phần đang mọc mềm trong 0,34 s và có vân chéo rất nhẹ, như vân vải.
- Bảng hẹn, bức tranh và phần tên là ba tấm vải riêng. Phần đang mọc không lan từ tấm này sang tấm kia.

Đường chạy lấy từ đâu:
- Bức tranh: tách sẵn một lần từ chính tranh trang chủ (dò nét rồi nối thành đường) và lưu cùng tranh.
- Tấm bảng hẹn: lấy lúc chạy, từ khung và dây gai của chính tấm bảng, nên bảng ghi gì cũng dệt được.
- Tên hai bạn: đổi được, nên viền chữ cũng lấy lúc chạy.
- Thanh đầu trang và thanh tab: lấy lúc chạy, từ chính các biểu tượng SVG, chữ và đường kẻ của hai thanh.
- Trong mock: `intro-lines.json` là các đường chạy, tính theo khung 390×844. `intro-edges.png` là nét vẽ của trang chủ, dùng khi nét sáng lên. Cả hai nằm cùng thư mục với `intro.html`.

**Thứ được dệt:**
- Toàn bộ trang chủ giữa thanh đầu trang và thanh tab: tấm bảng hẹn, bức tranh, tên hai bạn, nút "Xem hành trình".
- Thanh đầu trang và thanh tab cũng được dệt, ngay khi khung dệt tan (8,55–10 s). Hai thanh là hai tấm vải riêng, như bảng hẹn và bức tranh.
- Thanh tab nằm trên ruy-băng; lúc được dệt nó vẫn nằm trên ruy-băng.
- Trang chủ thật đã nằm sẵn bên dưới intro. Intro phủ đen lên trên rồi mở ra quanh từng nét, nên thứ hiện ra là chính trang chủ đang chạy, không phải ảnh chụp.

**Chuyển động phụ:**
- Sợi dọc đung đưa nhẹ theo quả nặng. Mỗi lượt dệt ruy-băng, các sợi chẵn lẻ tách ra quanh đường con thoi (miệng vải).
- Có một hạt sáng chạy dọc từng sợi.
- Sợi dọc sáng trên nền đen và mờ dần khi trang chủ đã dệt xong, để trang chủ đọc rõ.
- Dải sáng bắn tia sáng nhỏ khi chạy.
- Con thoi chỉ có ở phần ruy-băng. Nó là một chiếc thuyền bạc thon, có đuôi sáng như sao chổi.

**Vẫn giữ:**
- Intro chỉ chạy lần đầu trong phiên. Nút "Xem lại intro" ở Giao diện chạy lại.
- Chạm hay bấm vào màn hình thì nhảy thẳng tới trạng thái cuối.
- Bật giảm chuyển động thì bỏ qua intro và vào thẳng trang chủ, ruy-băng đứng yên.
- Âm thanh theo mục 7.5, dòng "Intro".
- Khách (chưa có tấm bảng) vẫn thấy khung dệt dệt trang chủ đang có. Khi ấy dải bảng hẹn chạy theo khung của thứ đang hiện ở chỗ tấm bảng.

## 9a. Bản chính phải hơn bản mẫu (điều kiện duyệt của Jue, 22/11)

Jue duyệt bản mẫu `intro.html` vì nó đúng ý tưởng, kèm điều kiện: "bản chính phải làm chi tiết và hoàn thiện hơn nhiều", "mọi đường dệt phải dệt nên từng chi tiết chứ không phải khá qua loa như bản mock". Bản mẫu chỉ chốt ý tưởng và nhịp thời gian, không phải mức hoàn thiện. Bảng dưới liệt kê từng chỗ bản mẫu làm tắt và cách bản chính phải làm.

| Chỗ | Bản mẫu | Bản chính |
| --- | --- | --- |
| Độ phủ nét | Mỗi dải chỉ chạy các nét dài nhất, khoảng 700–1.250 px. Phần lớn chi tiết hiện ra nhờ lớp dệt lan. | Mọi nét của tranh đều có ánh sáng chạy qua trước khi hiện (cách đo và các chi tiết phải có: dưới bảng). |
| Lớp dệt lan | Lấp cả vùng rộng giữa các nét (24 px/s, tới khoảng 40 px). | Chỉ lấp mảng tối giữa các nét đã vẽ, không xa nét quá 12 px trước phần dệt nốt. Không chi tiết nào hiện ra khi chưa có ánh sáng chạy qua nó. |
| Đường chạy | Dò nét ở 1x trên ảnh chụp, đường răng cưa, có chỗ chạy cả hai mép của cùng một nét. | Xem các dòng dưới bảng. |
| Tốc độ | Đều. | Chậm lại ở khúc cong gắt như cánh hồng xoắn hay nét chữ, nhanh trên đường thẳng, như tay người vẽ. Mỗi lần nhấc lên là một vòng cung có chủ đích, không có cú nhảy dài vô cớ. |
| Chữ trên bảng hẹn | Hiện ra nhờ lớp dệt lan vào từ khung. | Ánh sáng viết từng nét chữ của mọi dòng (ngày, trạng thái, tiêu đề, lời nhắn, chữ trên nút), kể cả dấu tiếng Việt. Khung trong, bốn góc hoa văn, vòng treo, từng chiếc gai trên dây treo và viền nút đều được vẽ. |
| Tên, thanh đầu trang, thanh tab | Viền chữ và biểu tượng dò từ ảnh chụp. | Xem các dòng dưới bảng. |
| Dáng dải sáng | Nét 2D kèm hai sợi phụ. | Bó sợi bạc như năm sợi của ruy-băng: mỗi sợi lượn và có ánh lấp lánh, đầu sáng có quầng nở. Sợi con mảnh hơn, ngắn hơn và mờ nhanh hơn. |
| Mép vải mới | Lưới 2 px mềm, vân chéo rất nhẹ. | Mép vải hiện thành sợi dọc và sợi ngang đan nhau ở cỡ sợi chỉ, khoảng 3 px, rồi lắng thành cảnh. |
| Nét sáng lên | Bản đồ cạnh dò từ ảnh chụp. | Bức tranh dùng bản đồ nét lấy từ tranh gốc. Phần giao diện dùng chính đường sáng đã vẽ. |
| Máy tính | Chưa làm. | Làm đủ ở 1440×900, với đường chạy theo đúng vị trí tranh và giao diện lúc chạy. |
| Hiệu năng | Chưa đo. | Như mục 12: CPU chậm 4 lần, không khung nào quá 34 ms. Nếu vượt, giảm hạt sáng trước; không bỏ nét nào. |

Độ phủ nét:
- Dải chính chạy các đường lớn. Trên đường đi, nó tách ra các sợi con mảnh chạy vào từng chi tiết gần đó:
  - hoa và lá: từng cánh và nhuỵ hồng, từng chiếc gai, từng chiếc lá, cánh hồng rơi;
  - đá và kiến trúc: mạch đá, khe cột, song chắn lan can, cửa sổ lâu đài;
  - hai nhân vật: nếp ren, nếp váy, sợi tóc, nơ, nếp áo choàng;
  - cành gai vắt qua trăng.
- Đạt yêu cầu khi ít nhất 95% điểm nét trong bản đồ nét của tranh nằm cách một đường sáng không quá 1,5 px. Bảy dải chính vẫn là bảy, đúng ý Jue; sợi con là sợi phụ của từng dải.

Đường chạy:
- Dò đường tâm của từng nét mực trên tranh gốc 1024×1536, đúng độ phân giải tranh hiển thị trên điện thoại, rồi làm mượt thành đường cong. Đường chạy lệch nét vẽ không quá 1 px.
- Mỗi phần (cổng trái, cổng phải, trăng, nàng, chàng) có mặt nạ vẽ tay.
- Thứ tự chạy được soát bằng mắt trên tờ xem trước.

Tên, thanh đầu trang, thanh tab:
- Chữ viết theo đường tâm nét chữ, lấy lúc chạy từ chính phông đang hiển thị.
- Biểu tượng vẽ theo đúng đường SVG của nó.
- Ảnh đại diện được vẽ viền, rồi ảnh mới hiện ra.

Trước khi gửi Jue:
- Có tờ so sánh bản mẫu với bản chính ở cùng khoảnh khắc, cho từng phần: cổng, hoa, trăng, nàng, chàng, bảng hẹn, tên và hai thanh.
- Jue xem bản chính trên điện thoại thật trước khi phát hành.

## 9b. Ruy-băng gothic: Nhung thêu gai

**Quy tắc chung (Jue, 21/11):** mỗi world phải đổi cả phong cách ruy-băng trang chủ cho hợp world (chất liệu, viền, phông, dấu ngăn cách, chuyển động), không chỉ đổi màu.

Mock đã duyệt: `docs/superpowers/mocks/2026-11-21-gothic-ribbon/velvet.html`. Ruy-băng là một chất liệu `SilkMaterial` mới (`velvet`), chạy trên WebGL như các world khác.

| Phần | Mô tả |
| --- | --- |
| Nhung | Đen, có thớ (fbm) và mảng sợi nằm nghiêng. Chỗ ruy-băng xoay nghiêng thì bắt ánh bạc theo pháp tuyến. |
| Thêu | Hai mép thêu một nhánh gai bằng chỉ bạc. Chữ của hai bạn (tab Giao diện) thêu bằng chỉ bạc, phông Spectral SC giãn chữ 0,2 em. Các dấu ♥ ✦ ❦ ♡ ★ ☆ • · \| trong chữ được thay bằng hoa văn ❦ vẽ vector. Chữ có quầng sáng nhẹ. |
| Viền sáng | Mỗi mép là một sợi chỉ bạc sắc, bên trong có khe tối mảnh. Quầng sáng toả ra ngoài và thở theo nhịp 5,2 s. |
| Khói | Làn khói bạc mỏng (domain-warped fbm) bám theo mép. |
| Ánh trăng quét | Cứ 7 s một vệt sáng (2,6 s) chạy dọc ruy-băng, làm chữ, gai thêu, viền và đốm sáng loé lên. |
| Đốm sáng | Đốm sáng li ti trôi lên quanh ruy-băng, lấp lánh rồi tắt. |
| Màn mở | Chỉ trong intro (mục 9): năm lượt dệt, mỗi lượt là một dải chỉ sáng; một vệt sáng hoá năm dải thành nhung; khi dệt thì ruy-băng căng phẳng, dệt xong mới thả lỏng và uốn lượn. Ngoài intro, ruy-băng luôn ở trạng thái đã dệt xong. |
| Giảm chuyển động | Giữ nhung, viền sáng, gai thêu và chữ, đứng yên: không quét, không thở, không khói chạy, không đốm sáng. |
| Không có WebGL | Bản SVG tĩnh: dải đen, viền bạc có quầng, gai thêu và chữ Spectral SC. Không có khói và đốm sáng. |

Không màu điểm trên ruy-băng: chỉ đen, trắng và bạc trăng.

## 9c. Sửa sau khi Jue thử trên iPhone 16 Pro Max (23/11)

Jue thử bản build 63582ca qua link tạm: bảng dệt đúng thứ tự, mọi thứ mượt. Jue yêu cầu bốn thay đổi. Mục này thay các chỗ tương ứng ở §9, §9a và §9b.

**1. Intro chậm lại, khoảng 15 giây** (Jue chọn 15 giây). Mọi nhịp ở §9 giãn đều 1,5 lần: số giây trong bảng kịch bản §9 là nhịp gốc, thời gian thật bằng nhịp gốc × 1,5. Intro kết thúc ở 10,2 × 1,5 ≈ 15,3 s. Âm thanh "Intro" giãn theo cùng hệ số: chuông, giai điệu, hợp âm lúc nhung hiện và lúc tắt dần đều rơi đúng nhịp đã giãn. Phần chờ tải trước khi intro bắt đầu (tối đa 2,5 s) không đổi. Chạm để bỏ qua, "Xem lại intro" và giảm chuyển động giữ như §9.

**2. Sợi dệt chi tiết hơn** (Jue chọn cả bốn, thay giới hạn "quầng ≤ 3 px" cũ cho dải chính):
- *Sợi xoắn.* Mỗi dải chính là ba sợi bạc xoắn vào nhau như chỉ thật, khoảng 9 px một vòng xoắn, sợi nằm trước sáng hơn sợi nằm sau. Dải chính rộng khoảng 9 px (quầng tới khoảng 4,5 px mỗi bên) để nhìn rõ trên điện thoại. Sợi con là hai sợi xoắn, mảnh hơn. Biểu tượng nhỏ dưới 32 px giữ nét mảnh như cũ.
- *Bụi sáng.* Sau đầu mỗi dải chính rắc bụi bạc li ti: hạt rơi nhẹ, trôi một chút, lấp lánh rồi tắt trong khoảng 1,1–1,8 s (nhịp gốc).
- *Đầu sợi.* Đầu mỗi dải chính là một đốm sáng tròn: lõi trắng, viền bạc, quầng mềm, thở nhẹ. Đốm bắn ra tia lửa nhỏ (chấm sáng, không có vạch) về phía sau, rơi nhẹ rồi tắt. Đốm và quầng tròn hẳn: không tia hình chữ thập, không sao bốn cánh, không vệt loé ống kính.
- *Vệt nguội.* Sau đầu sợi, vệt sáng nguội dần từ trắng sang bạc trăng rồi sang màu mực (xám xanh tối) trong khoảng 2,4 s (nhịp gốc), thay cho "phai trong khoảng 0,8–1,1 s" ở §9 và §9a. Vệt nguội không được làm loá tranh đang hiện ra.
- Hiệu năng giữ như §9a và mục 12. Nếu vượt ngân sách, giảm bụi trước, rồi tới tia lửa; không bỏ nét nào.

**3. Ruy-băng không bao giờ tự đứng yên.** Lỗi Jue gặp: ruy-băng đo tốc độ khung hình một lần trong giây đầu tiên nó vẽ. Giây ấy hay trùng lúc trang đang tải hoặc lúc intro đang dệt (hoặc iPhone đang ở chế độ Nguồn điện thấp, 30 khung/s), nên đo ra chậm và ruy-băng đứng yên luôn tới khi tải lại trang. Sửa:
- Máy chậm thì ruy-băng nhung vẫn chạy, chỉ vẽ thưa khung hơn (như chế độ nhẹ của điện thoại). Chỉ giảm chuyển động mới làm ruy-băng đứng yên.
- Mất ngữ cảnh WebGL (iOS hay làm vậy khi tab nằm nền lâu) thì chỉ tạm hiện bản SVG tĩnh, rồi dựng lại ruy-băng WebGL khi trang hiện lại hoặc khi trình duyệt trả ngữ cảnh. Không đứng yên vĩnh viễn.

**4. Vị trí ruy-băng trang chủ** (Jue duyệt ảnh thử `ribbon-under-feet.jpg` ngày 23/11: "duyệt làm như ảnh nhé"). Ruy-băng hạ xuống dưới chân hai nhân vật, vẫn chéo từ dưới trái lên trên phải, và vẫn nằm trên tên hai bạn. Giữa vạt váy và tên hiện không đủ chỗ cho ruy-băng (trên máy 430 px gần như không còn khe nào), nên tên, đường kẻ và nút "Xem hành trình" hạ xuống đúng bằng phần thiếu, còn tranh giữ nguyên cỡ và chỗ. Ruy-băng chạy thoải ở giữa (dưới vạt váy và trên tên), dốc hơn ở hai đầu. Intro dệt ruy-băng theo đúng đường mới.

**5. Dấu tab đang chọn là ngọn lửa trắng** (Jue, 23/11: "cái hình thoi màu đỏ hồng đó khi chọn thì hãy đổi thành ngọn lửa trắng bập bùng nhé"). Viên kim cương hồng trên thanh tab đổi thành một ngọn lửa nến trắng nhỏ đứng trên đường kẻ, trên tab đang chọn: thân thon, ngọn nhọn hơi cong, lõi sáng ở dưới, mờ dần lên ngọn, có quầng sáng nhẹ. Lửa bập bùng (đung đưa 1,3 s, lõi chập chờn 0,9 s) và trượt sang tab mới như cũ. Giảm chuyển động thì lửa đứng yên. Ở intro, dải thanh tab trái vẽ ngọn lửa thay cho viên kim cương. Nút chính (như "Chấm điểm buổi hẹn", nút lưu trong các bảng) cũng đổi hình thoi hồng thành ngọn lửa trắng ấy (Jue: "đổi luôn thành lửa trắng nhé"); bấm thì lửa sáng bừng thay cho xoay. Sau đó Jue chọn đổi hết (23/11): dấu chặng đang ở trong hành trình, dấu lựa chọn đang chọn trong các bảng và ở màn PIN, và dấu khi dùng bàn phím cũng là ngọn lửa trắng nhỏ ấy. Không còn hình thoi hồng nào; các hình thoi trắng (như núm thanh chấm điểm) và màu điểm hồng ở hoa hồng giữ nguyên.

**6. Không chi tiết nào lộ trước sợi sáng, kể cả quanh trăng** (Jue, 23/11: "2 đầu của 2 nhân vật xuất hiện sớm quá trước khi cả vệt sáng dệt tới luôn và tôi để ý cũng có một vài chi tiết như vậy, hãy làm kĩ hơn về phần này nhé"). Quầng trăng lúc mở màn từng lộ tranh thật trong bán kính 3,4 lần bán kính trăng, nên bóng đầu hai nhân vật, mép vòm và cành gai vắt qua trăng hiện ra từ giây đầu. Sửa:
- Vầng trăng vẫn sáng lên trước qua ô tròn của nó, nhưng không có cành gai. Cành gai vắt qua trăng chỉ hiện khi dải "Trăng" chạy qua nó.
- Quanh trăng là bầu trời của chính bức tranh đã bỏ mọi vật thể có nét mực (đầu, vòm, cành) và làm mờ rất nhiều, nên không lộ hình gì. Độ sáng khớp với trời thật (sáng ở phía dưới trăng, tối ở hai bên và phía trên), nên chỗ sợi dệt tới không loé thành vòng sáng quanh đầu. Trời giữ trọn độ sáng tới 2,6 lần bán kính trăng rồi tắt dần về đen ở 3,4 lần.
- Đầu, tóc, vai hai nhân vật chỉ hiện khi dải "Chàng" và "Nàng" vẽ tới.

## 10. Cách làm trong code (cách A)

- **Thư mục world:** `src/worlds/gothic/` gồm `world.ts`, `skin.css`, `ui.tsx`, `icons.tsx`, `frame.tsx`. Đăng ký vào `src/worlds/index.ts` và `src/worlds/ui.tsx` tại các dấu `@world-imports` và `@world-list`.
- **`WorldPack`:**
  - định danh: `id: 'gothic'`, `label: 'Gothic'`, `paletteLabel: 'Mực & hoa hồng'`;
  - màu: `paletteScope: 'accent'`, `accentPresets` cho cả bốn bảng màu, mỗi màu điểm đạt ít nhất 3:1 trên nền đen (gợi ý: đỏ máu `#CC4E63`, hồng, tím đêm, vàng đồng);
  - mascot và intro: `mascots: 'pack'`, `mascotSize: 640`, `introScript: 'loom'` (kịch bản intro mới, riêng của gothic: mục 9 và 9a; không dùng đoạn kết chung).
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
- **Chuyển động (mục 7):**
  - Các hiệu ứng dùng chung nằm trong một file `src/components/gothic/motion.ts`: gai mọc, hoa nở, hoa héo, chùm cánh hồng, nhánh gai bay giữa hai điểm, hiện từ nhoè thành nét.
  - Mỗi hiệu ứng tự kiểm tra giảm chuyển động và trả về một Promise khi xong, để chuỗi nhiều bước (banner kèm hoa nở) chờ nhau được.
  - `hearts.ts` rẽ nhánh gothic sang chùm cánh hồng và nhánh gai.
  - Âm thanh nằm riêng trong `src/components/gothic/sound.ts`, chỉ chạy khi nút "Âm thanh" bật. File ghi âm nằm ở `public/sounds/gothic/`, kèm `CREDITS.md` (mục 7.5).
- **Phạm vi CSS:** mọi quy tắc nằm trong `skin.css` và chỉ áp cho `:root[data-art-style='gothic']`.
- **Tranh:**
  - mascot ở `public/chars/worlds/gothic/` kèm `assets.json`;
  - tranh cảnh ở `public/worlds/gothic/`.
- **Máy tính:**
  - Trang chủ đặt tranh dọc như một tấm bản khắc ở giữa, hai bên là nền đen có hoa văn gai rất mờ. Nếu mock cho thấy cách này yếu thì dùng tranh ngang.
  - Hành trình dùng một cột chữ rộng tối đa khoảng 640 px.

## 11. Thứ tự làm và phân vai

1. **Mock bản 2 cho mọi màn hình:** trang chủ có tấm bảng treo, hành trình có tranh theo kiểu chặng, 4 tab còn lại, sheet và ô nhập, kịch bản intro. Mỗi màn hình có bản điện thoại và bản máy tính. Mọi hiệu ứng ở mục 7 chạy thật trong mock và bấm thử được trên điện thoại. Jue duyệt.
   - Các mock này **chưa có**. Claude làm chúng ngay sau khi Jue duyệt spec này, đặt ở `docs/superpowers/mocks/2026-11-20-gothic-v2/`.
   - Plan triển khai chỉ được viết sau khi Jue duyệt mock. Những gì Jue sửa trong mock sẽ được ghi thành một mục bổ sung của spec này.
2. **Tranh:** tờ phác mascot (Jue duyệt), rồi 12 mascot hoàn chỉnh và 7–8 tranh cảnh. Claude kiểm tra, Jue duyệt.
3. **Plan:** lập plan triển khai, rồi làm theo từng tab, mỗi phần có test trước.
4. **Kiểm chứng toàn world:** mục 12.
5. **Review cả nhánh.** Chỉ phát hành khi Jue xác nhận.

**Phân vai** (như manga):

| Vai | Người đảm nhận |
| --- | --- |
| Điều phối, chỉ đạo mỹ thuật, kiểm chứng, commit | Claude |
| Kỹ sư trưởng và họa sĩ duy nhất | Codex `gpt-6.2-sol`, effort `xhigh` |
| Lập trình viên senior, làm module độc lập và review chéo code của Codex | Gemini (không vẽ) |

Codex và Gemini không bao giờ commit, push, reset, checkout hay stash.

## 12. Kiểm chứng

- **Unit test:**
  - world gothic đã được đăng ký;
  - mọi màu điểm đạt tương phản;
  - trạng thái chặng chọn đúng hoa và cành;
  - câu lore ổn định theo seed, và ghi chú của Jue thắng câu lore;
  - mỗi khoảnh khắc chỉ hiện một lần, đúng quy tắc khi mở app muộn (mục 6), và không bao giờ có hai dòng cùng lúc;
  - các tab gothic chứa đúng những buổi hẹn như các world khác, và buổi hẹn bí mật giấu đúng với đúng người xem;
  - đủ 25 icon;
  - kiểm tra ảnh mascot;
  - khi bật giảm chuyển động, mỗi hiệu ứng trong `motion.ts` kết thúc ngay ở trạng thái cuối mà không chuyển động theo không gian;
  - dây gai tháo ra và hoa nở chỉ chạy một lần cho mỗi buổi hẹn, mỗi chặng, trên mỗi máy;
  - âm thanh không phát khi nút "Âm thanh" tắt;
  - nhạc nền dừng khi tab bị ẩn và tiếp khi tab hiện lại;
  - mọi file trong `public/sounds/gothic/` có dòng nguồn và giấy phép trong `CREDITS.md`.
- **Quay chuyển động:** quay từng hiệu ứng ở mục 7 hai lần, một lần thường và một lần bật giảm chuyển động. Xem từng khung hình; không chỉ xem một ảnh chụp.
- **Chụp bằng Chromium ẩn** ở 375×812 và 1440×900:
  - cả 5 tab, mọi sheet, màn PIN;
  - intro, từng nhịp: 1,2; 2,6; 3,2; 3,8; 4,6; 7,2; 9,2 và 10,6 s, so với mock `intro.html`.

  Nghiệm thu: không còn chỗ nào của giao diện mặc định.
- **Intro khung dệt:** test cho mốc thời gian (bảy dải sáng rời khung và xong, lượt ruy-băng, hoá nhung, bốn dải của hai thanh, kết thúc khoảng 10 s). Test thêm: mọi điểm giữa thanh đầu trang và thanh tab dệt xong trước 6,1 s; mọi điểm của hai thanh dệt xong trước 9,85 s; không điểm nào hiện ra trước khi nét gần nó được vẽ; lớp dệt không lan từ tấm bảng sang tranh hay ngược lại. chạm để bỏ qua nhảy đúng tới trạng thái cuối; giảm chuyển động bỏ qua intro; intro chỉ chạy một lần mỗi phiên. Khi intro kết thúc, không còn lớp phủ nào chặn chạm vào trang chủ.
- **Hiệu năng intro:** quay intro với CPU chậm 4 lần ở 375×812; không khung hình nào chậm quá 34 ms. Nếu vượt, giảm số đốm sáng trước, không bỏ nhịp nào.
- **Hiệu năng:** cuộn trang chủ và hành trình khi cánh hoa, grain, đèn soi và hoa thở đang chạy, không khung hình nào chậm quá 34 ms.
- **Truy cập:** chữ đạt AA, thành phần giao diện đạt 3:1, viền focus thấy rõ, giảm chuyển động tắt hạt và grain.
- **Tiếng Việt:** mọi font hiển thị đúng dấu trong các chuỗi mẫu.

## 13. Ngoài phạm vi đợt này

- Bộ tranh riêng cho từng hoạt động (quán ăn, rạp phim…) như manga. Có thể làm ở một đợt sau.
- Thay đổi các world khác, trừ đúng dòng rẽ nhánh trong các file dùng chung.
- Phát hành và push.

## 14. Để người làm tự quyết

- Cách tải font: `next/font` hay tự host trong `src/styles/fonts.css`.
- Cách tổ chức CSS bên trong `skin.css`.
- Cách vẽ cánh hoa và grain, miễn đạt mục 12.
- Cách chia việc vẽ intro khung dệt giữa canvas 2D và WebGL, và cách intro điều khiển ruy-băng thật trên trang chủ, miễn đúng mục 9, 9b và 12.
- Cách tách đường chạy từ tranh (dò nét tự động như mock, vẽ tay, hay kết hợp) và cách tính chỗ nào được dệt lúc nào (mock dùng lưới 2 px), miễn nhìn đúng như mock và đạt hiệu năng ở mục 12.
- Phần còn lại của các kho câu lore, theo giọng của mock C.
