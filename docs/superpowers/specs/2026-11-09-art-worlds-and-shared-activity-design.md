# Our Date Board: sáu bộ giao diện và hoạt động chung

**Ngày:** 2026-11-09  
**Trạng thái:** Người dùng đã duyệt ngày 2026-11-09: “ok duyệt”.
**Loại:** Ứng dụng riêng tư cho hai người, giữ bố cục và chất minh họa/tương tác Designathon.  
**Mốc nền:** `70ac409` — một request tải bảng, ảnh đi qua đường dẫn riêng, hero nhẹ trên điện thoại. Kiểm tra nền hiện có: 51/51 test pass.

## Ý định và các quyết định đã chốt

Làm web sinh động và có nhiều cá tính để hai người chọn, nhưng không làm mất những tối ưu độ trễ mới hoàn thành. Giữ lịch hẹn, thẻ, scrapbook, physics và các tab hiện tại.

Người dùng đã chọn:

- Giữ bố cục, làm đủ sáu bộ giao diện.
- Mỗi art style có một cặp nhân vật riêng; không chỉ đổi màu áo của cùng một cặp.
- Thông báo có cả pop-up trong web, lịch sử chung và Web Push ra điện thoại.
- Xóa ở scrapbook xóa cả kỷ niệm của buổi đó, có hoàn tác đủ năm phút. Xóa một món decor vẫn là thao tác riêng trong editor.

Các lựa chọn do người xây dựng đề xuất dưới đây là một phần của bản thiết kế để người dùng duyệt, chưa được coi là người dùng đã quyết định từng chi tiết.

## Cách làm đã cân nhắc

1. **Bộ giao diện trên cấu trúc hiện tại — hướng người dùng chọn.** Một lựa chọn đổi nhân vật, màu, kiểu chữ, nét viền, bề mặt và chi tiết theo phong cách. Giữ các tab và các tương tác đã quen, tận dụng phần tối ưu hiện tại.
2. **Thiết kế lại bố cục toàn bộ các tab.** Cho nhiều tự do hơn nhưng đổi cả cách sử dụng và mở rộng phạm vi kiểm tra; người dùng không chọn.
3. **Chỉ thay ảnh mascot.** Ít việc hơn nhưng không đáp ứng yêu cầu theme và custom theo art style nên không chọn.

## 1. Preloader: Our Date Board

- Đổi tiêu đề thành đúng `Our Date Board`.
- Một timeline GSAP khoảng 5–6 giây; lượt mở đầu phiên chỉ phát một lần như hiện tại. Luồng tải dữ liệu chạy đồng thời, không đợi hoạt hình mới bắt đầu tải.
- Trình tự: ruy-băng xuất hiện từ ngoài mép; đoạn sau lướt sau bảng; đoạn trước vòng ra ôm quanh bảng; mascot xuất hiện và kéo/chạm ruy-băng làm bảng phản ứng; bảng và mascot tiến gần camera rồi chuyển cảnh vào trang.
- Vẽ ruy-băng bằng các lớp SVG trước/sau theo kích thước thật, không kéo méo chữ và không thêm WebGL chỉ để tạo hiệu ứng.
- Nút Bỏ qua luôn dùng được; tab Giao diện có Xem lại intro. Mọi callback hoàn tất chỉ gọi một lần, dọn timeline khi unmount, không kẹt overlay khi ảnh lỗi.
- Reduced motion dùng một chuyển cảnh ngắn dưới 0,5 giây; thay đổi kích thước màn hình không làm ruy-băng lệch hoặc giữ nội dung ẩn.

## 2. Hệ hình ảnh và các mascot

| Bộ | Thế giới và cặp nhân vật | Bảng màu/bề mặt |
|---|---|---|
| Illustration | Giữ cặp minh họa gốc, nét mực vui nhộn | Giấy kem, màu tươi, nét viền gọn |
| Anime / Manga | Nagumo × Osaragi theo bốn ảnh người dùng bổ sung: tóc đen, suit/cà vạt và váy ren/khăn voan; nét manga có biểu cảm | Giấy ngà, mực than, đỏ trầm làm điểm nhấn |
| Cyberpunk | Cặp nhân vật tương lai với phụ kiện riêng | Mực đậm, cyan/sắc nóng làm điểm nhấn, không phủ glow liên tục |
| Retro 80s | Cặp nhân vật thời trang thập niên 80 | Kem, cam, teal, chi tiết in/vintage vừa phải |
| Lollipop | Cặp nhân vật kẹo ngọt mới | Hồng, mint, vàng kem; hình dáng tròn, chi tiết kẹo |
| Pixel | Cặp nhân vật dạng sprite | Pixel-art rõ khối, viền và biểu tượng phù hợp, không làm chữ nội dung khó đọc |

Các bộ mới dùng cặp nhân vật gốc, riêng Anime dùng Nagumo × Osaragi theo yêu cầu bổ sung của người dùng ngày 2026-11-09. Bộ anime mẫu tóc nâu/khăn đỏ được bỏ, không dùng làm asset sản phẩm.

- Mỗi bộ có ít nhất tám trạng thái/cảnh dùng thật: chào, yêu, ngại, dỗi, ôm, selfie, cụng ly, đi chơi; kèm chân dung và tư thế đứng riêng cho từng nhân vật. Bộ Illustration có thể tái dùng hình sẵn có phù hợp.
- Nét mặt và hành động khác nhau thật, không chỉ xoay/lật một ảnh. Trên web, mood thay theo ngữ cảnh buổi hẹn, tương tác hoặc trạng thái popup; không chạy mọi animation cùng lúc.
- Có một manifest tập trung ánh xạ `artStyle + scene/persona` sang ảnh. Các chỗ hiện mascot, rating, intro, góc đôi mình và lựa chọn sticker đều đi qua manifest.
- Ảnh đại diện người dùng đã upload vẫn là ảnh đại diện; chọn art style chỉ đổi mascot và ảnh thay thế khi chưa upload.
- Mascot của tab Hiện tại ở lớp foreground trên bảng và dây trong hero. Modal, thanh tab và các điều khiển vẫn có lớp riêng; hình không chặn thao tác vào nút hoặc nội dung.
- Ảnh trong suốt, crop và nén thành asset cục bộ; chỉ nạp bộ đang dùng và thumbnail của các bộ khác. Pixel dùng hiển thị sắc nét. Không tải trước toàn bộ biến thể của sáu bộ.
- Tạo một bảng xem trước sáu phong cách trước khi vẽ đủ các biến thể, để kiểm tra sự khác nhau và chất lượng nhân vật.

## 3. Tab Giao diện và giảm bóng đổ

- Thứ tự: Chọn art style → xem mascot/bảng hiệu xem trước → bảng màu của style → tùy chỉnh màu → phông → ruy-băng → phạm vi áp dụng → Lưu.
- Mỗi style có bảng màu mặc định riêng; tự pha màu bắt đầu từ style đang chọn thay vì quay về Illustration.
- Giữ hai phạm vi có sẵn: Chỉ máy của mình / Cả hai đứa. Xem trước không ghi dữ liệu; rời tab chưa lưu trả lại theme đã lưu.
- Lưu `artStyle` cùng theme và phục hồi sau reload; theme cũ chưa có trường này dùng Illustration.
- Thay bóng đen lệch 3–10px bằng bóng nhỏ mềm hoặc viền rõ. Nút vẫn có hover/press và bounce nhẹ, focus ring, trạng thái tải/lỗi/disabled; giảm shadow không làm mất phản hồi.
- Giữ hình khối, tên gọi, micro-animation đã có. Không áp bố cục marketing một-section-một-màn-hình, không ép bỏ màu hoặc physics mà người dùng yêu cầu; các nguyên tắc kiểm tra tương phản, khoảng cách, responsive của taste skill được dùng trong phạm vi ứng dụng này.

## 4. Xóa kỷ niệm và chỉnh thông tin đôi mình

### Scrapbook

- Mỗi thẻ trang sách có nút Xóa kỷ niệm và xác nhận nêu rõ xóa buổi hẹn, ảnh, thử thách, điểm và trang trí.
- Gọi chung cơ chế soft delete/restore hiện có; hai người có thể hoàn tác trong đúng `300000 ms`, đồng hồ `5:00 → 0:00` theo từng giây dựa trên giờ server.
- Khôi phục giữ nguyên toàn bộ dữ liệu, nhất là ảnh được tối ưu thành đường dẫn riêng. Xóa kỷ niệm không chỉ xóa `scrapbook_pages` rồi tạo lại trang mặc định.
- Thanh undo dùng tên/copy phù hợp kỷ niệm; việc đổi tab, reload, đối phương xóa và nhiều mục bị xóa đều có hành vi rõ ràng. Không thử xóa kỷ niệm thật của người dùng để kiểm tra.

### Góc đôi mình

- Thêm Sửa ngày bắt đầu bên cạnh số ngày bên nhau. Chọn một ngày hợp lệ, không nằm trong tương lai; xem trước số ngày và bấm Lưu.
- Ngày bắt đầu là dữ liệu chung trong DB, cả hai được sửa; không nhập đè tùy ý các thống kê tự tính như số buổi đã hẹn hay điểm trung bình.
- Đếm ngày theo ngày lịch GMT+7 (ngày bắt đầu là ngày thứ 1), không để giờ thiết bị làm lệch kết quả. Thông báo ghi ai đã sửa và khi nào.

## 5. Thông báo hoạt động chung

### Các hành động được ghi

Tạo/sửa/xóa/khôi phục lịch hoặc kỷ niệm; tick/bỏ tick việc cần làm; rút/đổi thẻ; hoàn thành thử thách/ảnh; chấm/sửa điểm; cất lời nhắn sau khi nói chuyện; lưu trang sách; sửa hồ sơ/biệt danh; sửa ngày bắt đầu; lưu theme chung; gửi ôm và tương tác chọc mascot được thiết kế như hành động chủ động.

- Không ghi hover, cuộn, mỗi frame kéo bảng, mỗi ký tự đang nhập, preview theme, mở chuông, hay đánh dấu đã đọc thành sự kiện mới.
- Thao tác kéo decor chỉ thông báo khi Lưu. Nhấn ôm/chọc liên tục có cooldown và khóa nút trong khi gửi để tránh trùng.
- Sự kiện sau khi thao tác thành công có actor, loại, đối tượng tùy chọn, timestamp server và id dùng để chống trùng. Người bấm không thể giả mạo actor của người kia.
- Lịch bí mật chỉ hiện `vừa tạo một lịch bí mật` trước giờ mở khóa. Thẻ rút chỉ thông báo đã rút, không hiện đáp án/nhiệm vụ bí mật. OS push luôn dùng copy đủ kín đáo cho màn hình khóa.

### Pop-up, chuông, lịch sử

- Hai người thấy pop-up cho hoạt động mới lúc đang mở web, có thời điểm và nút đóng/mở mục liên quan; popup không đè nút Hoàn tác hoặc giữ focus khi đang nhập.
- Nút chuông trên header có số chưa đọc; panel lịch sử có mới nhất trước, xem thêm, đánh dấu đã đọc. Trạng thái đọc riêng từng người, không xóa hoạt động của đối phương.
- Người quay lại sau lúc offline thấy badge và lịch sử, không bị phát lại hàng trăm popup. Một ID không hiện hai lần khi vừa qua poll vừa qua push.
- Luồng lấy hoạt động riêng, chỉ truyền metadata; không tải lại cả board/photo mỗi vài giây. Đề xuất ban đầu là kiểm tra cursor bằng request nhỏ mỗi 4 giây khi web hiện; dừng khi ẩn tab, refresh ngay khi quay lại. Khi có thay đổi liên quan đến board, gộp refresh thay vì gọi nhiều lần cho một cụm sự kiện. Đây là khoảng trễ nhận thông báo tối đa mục tiêu trong web, không phải hứa giao đúng giờ của hệ điều hành.
- Endpoint, bảng và đăng ký push đều yêu cầu phiên đã đăng nhập; RLS không mở anon read cho dữ liệu của hai người.

### Web Push trên điện thoại

- Thêm nút Bật thông báo trên thiết bị này, trạng thái quyền, tắt/hủy đăng ký; chỉ hỏi quyền sau khi người dùng bấm.
- Thêm web manifest và cập nhật service worker có icon hợp lệ, click mở đúng trang; thông báo đang ở web foreground tránh bắn trùng popup/OS.
- Dùng Web Push chuẩn với VAPID; khóa bí mật ở môi trường server, không đặt trong repo hoặc bundle. Subscriptions lưu theo người/thiết bị, loại bỏ endpoint hết hạn.
- iPhone/iPad: cần iOS/iPadOS 16.4+ và thêm web ra Màn hình chính; trình duyệt tự quyết định quyền và việc phân phối. Thông báo trong web và lịch sử vẫn dùng được nếu từ chối quyền.
- Push hỏng không được làm mất lịch hẹn hay khiến thao tác đã lưu báo thất bại; hoạt động đã ghi vẫn có trong chuông. Lưu hàng đợi gửi có trạng thái để thử lại và ID chống gửi trùng; cách chạy retry không được giả định gói Hobby có cron mỗi phút.

## Dữ liệu và cách triển khai

- Migration thêm art style/theme metadata, cấu hình ngày bắt đầu chung, bảng hoạt động và trạng thái đã đọc, bảng đăng ký push. Không reset bảng hoặc seed lại dữ liệu đang có.
- Giữ `loadStore({ scrapbook: true })` có chủ ý; các route không cần ảnh không tải page/ảnh. Tách ghi sự kiện nhỏ khỏi việc tải toàn bộ store.
- Lưu event chỉ khi hành động thực sự xảy ra; sinh ID khác nhau chắc chắn cho các hành động đồng thời. Lệnh thay đổi dữ liệu, mục lịch sử và mục hàng đợi push cần ghi trong cùng giao dịch DB qua hàm server-only; request retry có idempotency key. Tránh ghi lịch sử cho một lần lưu mới thành công một nửa. Không duplicate vì component rerender hoặc reconnect.
- Mở chức năng sau khi schema tương ứng đã được áp dụng. Thiếu migration không được âm thầm chuyển soft delete thành xóa thật.
- Có thể phát hành theo các commit nhỏ nhưng tính năng gắn dữ liệu chỉ bật khi đầy đủ; không đổi PIN hoặc SESSION_SECRET người dùng nói sẽ tự làm.

## Các phát hiện cần vá kèm khi mở rộng

- Nguồn ảnh của một trang sách tự sinh có thể là link ảnh thử thách `/api/media/log/...`; đường lưu decor hiện chỉ khôi phục link `/api/media/scrap/...`, khiến ảnh bị sanitizer bỏ. Thêm cách khôi phục ảnh thử thách đã thuộc đúng buổi hẹn; không chấp nhận URL ảnh bất kỳ từ bên ngoài. Có test ghi trang tự sinh rồi reload không mất ảnh.
- Trước khi phát thông báo, lọc log/điểm theo quyền xem lịch, áp kiểm tra bí mật và thời điểm cho cả hoàn thành thẻ (không chỉ rút thẻ), và kiểm tra quyền xóa decor. Ngăn event mới thành một đường làm lộ nội dung lịch bí mật.
- Trạng thái đã xóa không được làm mất lịch sử thông báo. Mục hoạt động chỉ giữ metadata nhỏ và thông tin đủ để tiếp tục che bí mật, không dùng FK cascade khiến xóa lịch kéo theo xóa lịch sử.

## Kiểm tra chấp nhận

- Giữ toàn bộ test hiện tại, thêm kiểm tra ghi/lấy theme, ngày chung, hoạt động, read-state, push/permission và hoàn tác kỷ niệm đủ dữ liệu.
- Hai phiên test tách biệt: A thao tác → B nhận một popup và một mục lịch sử đúng giờ; reload không nhân đôi; offline rồi quay lại có lịch sử; secret không lộ nội dung.
- Kiểm tra 320, 390, 768, 1024, 1440px; không tràn ngang; mascot đúng lớp; chuông/popup/undo không che thao tác; ảnh không vỡ/cắt nhân vật.
- Intro có Bỏ qua, reduced motion, đổi hướng màn hình, và xem lại không tạo timeline rò rỉ.
- Tất cả sáu bộ có preview, lưu/reload và nhiều mood dùng được; báo rõ các điều kiện thiết bị chưa thử, không gọi OS push thành công chỉ từ kết quả unit test.
- Đo lại JSON/photo payload, thời gian phản hồi và frame trên mobile; không phá tối ưu `70ac409`.
- Chỉ commit/push phần tính năng sau build và kiểm tra có bằng chứng. Không sửa lịch sử Git hoặc xóa dữ liệu thật để thử.

## Nguồn kỹ thuật đã xem

- Reference hình ảnh/chuyển động: https://designathon-2026-event-board.vercel.app/
- Web Push cho iOS: https://webkit.org/blog/13878/
- Đăng ký push cần thao tác người dùng: https://developer.mozilla.org/en-US/docs/Web/API/PushManager/subscribe
