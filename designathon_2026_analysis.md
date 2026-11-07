# Phân Tích Toàn Diện: Designathon 2026 Event Board & Hướng Ứng Dụng Cho Web Hẹn Hò / Đi Chơi

Tài liệu này mổ xẻ toàn bộ mã nguồn thực tế của trang web **Designathon 2026 Event Board** (`https://designathon-2026-event-board.vercel.app/?lang=en`) từ kiến trúc kỹ thuật, ngôn ngữ thiết kế, thuật toán vật lý/animation cho tới tối ưu hiệu năng trên thiết bị yếu, làm nền tảng cho quá trình brainstorming sản phẩm của bạn.

---

## 1. Mục Đích Sử Dụng & Triết Lý Sản Phẩm (Purpose & Product Philosophy)

Trang web đóng vai trò là **Live Event Companion (Bảng điều phối & đồng hành trực tiếp)** cho cuộc thi thiết kế 24 giờ *Designathon 2026* do Lollypop tổ chức tại TP.HCM (14–15/11/2026).

* **Bài toán giải quyết:** Thay thế các file PDF lịch trình tĩnh, bảng Excel chia nhóm rời rạc và màn hình thông báo nhàm chán bằng một **Web App tương tác thời gian thực** dùng chung trên cả điện thoại của thí sinh lẫn màn hình chiếu lớn tại hội trường.
* **Trải nghiệm cốt lõi:** Biến việc xem giờ giấc, nhiệm vụ từng chặng, thứ hạng và lượt gặp Mentor thành một trải nghiệm **tactile (xúc giác)**, vui nhộn như một trò chơi, nơi mọi nút bấm, thẻ bài, bảng hiệu đều có trọng lượng và phản hồi vật lý.

---

## 2. Kiến Trúc & Công Nghệ Sử Dụng (Tech Stack & Architecture)

Điểm bất ngờ lớn nhất trong mã nguồn là trang web **không sử dụng bất kỳ UI Framework nào** (không React, không Vue, không Tailwind). Toàn bộ ứng dụng gói gọn trong **một file HTML duy nhất (~248 KB)**, đạt tốc độ tải tức thì:

| Lớp công nghệ | Giải pháp triển khai trong mã nguồn | Chi tiết kỹ thuật nổi bật |
| :--- | :--- | :--- |
| **Core Frontend** | **Vanilla JavaScript (ES6+) + HTML5 + Modern CSS** | Quản lý state tập trung qua biến `S`, render hàm thuần (`render(anim)`), bảo toàn vị trí con trỏ/focus (`focusKey()`, `restoreFocus()`) khi cập nhật DOM. |
| **Đồ họa 3D** | **Three.js (`v0.170.0` ESM) + WebGL2 Custom Shaders** | Dùng `OrthographicCamera` khớp từng pixel với DOM để vẽ 2 dải ruy-băng 3D uốn lượn phía sau bảng hiệu và timeline. Có fallback tự động về SVG 2D nếu trình duyệt không có WebGL2. |
| **Backend / Realtime Data** | **Google Sheets Visualization API (`gviz/tq`) + Static JSON** | Dữ liệu tĩnh nhúng trong `<script id="data" type="application/json">`. Dữ liệu động (Leaderboard & Hàng chờ Mentor) kéo trực tiếp từ Google Sheets mỗi 10 giây qua `fetch` (tự động hạ cấp xuống `JSONP` nếu lỗi mạng/CORS). |
| **Lưu trữ cục bộ** | **`localStorage` & `sessionStorage`** | Lưu ngôn ngữ (`dsnt26-lang`), trạng thái tick checklist (`dsnt26-checks`), cache bảng điểm offline (`dsnt26-lb`, `dsnt26-mt`), và trạng thái đã xem intro (`dsnt26-pl`). |
| **Icon & Assets** | **Inline SVG Sprite (`#i-*`) + WebP + Woff2** | Toàn bộ 24+ icon và logo được nhúng sẵn trong một `<svg><defs>` đầu trang (0 HTTP request cho icon). Ảnh nhân vật/mentor nén chuẩn `.webp`. |
| **Hosting** | **Vercel Static Hosting + Vercel Analytics** | Phục vụ trực tiếp từ CDN Edge của Vercel, phản hồi trong vài chục mili-giây. |

---

## 3. Visual Design, Concept Art & Ngôn Ngữ Thị Giác

### 3.1. Concept Art: "Where Everything Aligns" & Hệ Tứ Đại (4 Elements)
Trang web xây dựng thế giới quan xoay quanh **4 nguyên tố** đại diện cho 4 giai đoạn tư duy thiết kế, đi kèm 4 linh vật (Mascot) minh họa riêng (`/chars/earth.webp`, `fire.webp`, `water.webp`, `air.webp`):
1. **Đất (`earth` - Xanh lá `#2E9E42`):** *Vững nền (Ground it)* — Chặng 1: Hiểu đề bài.
2. **Lửa (`fire` - Đỏ cam `#FC322A`):** *Bứt phá (Move it)* — Chặng 2: Phát triển giải pháp.
3. **Nước (`water` - Xanh dương `#1D92FD`):** *Linh hoạt (Adapt it)* — Chặng 3: Kiểm tra & Hoàn thiện.
4. **Khí (`air` - Tím `#7F5BFD`):** *Vươn xa (See beyond it)* — Chặng 4: Hoàn tất bài thi.
5. **Hội tụ (`all` - Vàng kim `#E8A800`):** Chặng 5: Thuyết trình chung cuộc.

### 3.2. Bảng Màu (Warm Tactile Paper & Night Dark Mode)
* **Light Mode:** Sử dụng tông giấy kem ấm (`--bg: #F6F1E4`, `--card: #FFFCF3`) kết hợp màu chữ tím than đậm (`--ink: #221429`) và đổ bóng nâu ấm (`rgba(90, 50, 10, 0.10)`), tạo cảm giác như một tấm bảng gỗ/giấy thủ công ngoài đời thực thay vì giao diện kỹ thuật số lạnh lẽo.
* **Dark Mode (`#1A1220`):** Tự động kích hoạt theo hệ điều hành (`prefers-color-scheme: dark`). Không chỉ đổi biến CSS mà còn **cập nhật trực tiếp các biến `uniform` trong GLSL Shader** để làm dịu màu dải ruy-băng vàng (`#FFD366` → `#8A6420`) và tăng độ đậm bóng đổ 3D.

### 3.3. Typography (Hệ chữ kết hợp Thủ công & Hiện đại)
* **Display Font (`LonlyBop` + `Patrick Hand`):** Font chữ hoạt hình dày dặn, vui tươi dùng cho tiêu đề, số thứ tự team, đồng hồ lớn. Luôn ép `text-transform: lowercase` vì bộ ký tự hoa của font gốc không đủ dấu tiếng Việt.
* **UI / Sans Font (`Manrope` 400–800):** Rõ nét, hiện đại, kết hợp thuộc tính `font-variant-numeric: tabular-nums` trên toàn bộ bộ đếm thời gian để các con số có độ rộng bằng nhau, không làm rung lắc bố cục khi nhảy từng giây.

---

## 4. Giải Phẫu Chi Tiết Các Component (Component Breakdown)

```mermaid
flowchart TD
    App["#app (Single Page Container)"] --> Header["Top Header: Logo + Desktop Pill Tabs + Live Chip + VI/EN Switch"]
    App --> Main["Main View Router (5 Tabs)"]
    App --> Nav["Mobile Bottom Navigation (5 Tabs với hiệu ứng Pill nhảy)"]
    App --> Sheet["Dialog Sheet (Bottom Sheet trên Mobile / Modal trên Desktop)"]
    App --> Preloader["#pl Storytelling Preloader (Intro hoạt hình)"]

    Main --> T1["1. Lịch thi (Schedule)"]
    Main --> T2["2. Các team (Teams & Buddies)"]
    Main --> T3["3. Leaderboard (Real-time Token)"]
    Main --> T4["4. Mentoring (Hospital Queue Boards)"]
    Main --> T5["5. Thông tin (Info & Easter Egg)"]

    T1 --> Hero["Hanging Sign (Bảng hiệu kéo thả vật lý) + 3D WebGL Ribbons"]
    T1 --> Timeline["Vertical Timeline + Expandable To-do Checklists"]
```

1. **Bảng hiệu treo tương tác (`.signwrap` / `.sign`):**
   * Có 2 khoen tròn xỏ dây ở góc trên (`.eye.l`, `.eye.r`), nền vàng chấm bi kèm họa tiết xoáy SVG.
   * Tự động biến đổi nội dung theo 4 trạng thái thời gian thực của sự kiện: `before` (Đếm ngược ngày mở check-in), `during` (Đang diễn ra chặng X + thanh tiến độ `%` + báo giờ chặng kế tiếp), `gap` (Nghỉ chuyển chặng), và `after` (Lời cảm ơn khép lại sự kiện).
2. **Timeline Lịch trình (`.tl` & `.st`):**
   * Phân biệt rõ chặng chính (`stage`), sự kiện phụ (`minor` như nghỉ trưa, giải lao - thu nhỏ node và làm trong suốt nền thẻ), và lễ trao giải (`award` - node hình ngôi sao).
   * Mục đang diễn ra (`now`) thay node tròn bằng chiếc ghim đỏ (`.pin`) đổ bóng và nhãn *"Bạn đang ở đây"* xoay nghiêng `-2deg`.
   * Khi bấm *"Xem việc cần làm"* (`.more`), phần chi tiết (`.det`) bung ra với danh sách checkbox (`.todo`) lưu trạng thái vào máy người dùng.
3. **Hệ thống Tìm kiếm & Thẻ Team (`.search`, `.tgrid`, `dialog.sheet`):**
   * Thuật toán tìm kiếm bỏ dấu tiếng Việt (`fold()`), xếp hạng độ ưu tiên kết quả (`hitRank`) và lọc đồng thời cả danh sách thành viên lẫn lưới thẻ Team.
   * Chi tiết Team mở trong thẻ `<dialog class="sheet">`: Trên mobile là **Bottom Sheet** hỗ trợ vuốt tay xuống để đóng (`touchmove` tính vận tốc vuốt); trên desktop (`≥ 720px`) tự chuyển thành **Centered Modal**.
   * **Hộp Đề Bài khóa theo giờ (`brief`):** Hiển thị ổ khóa *"Đề được giữ kín tới ngày thi"*, tự động kiểm tra mốc `revealAt` mỗi giây để mở khóa nội dung đề bài đúng 09:00 sáng mà không cần tải lại trang.
4. **Thẻ Buddy tương tác (`.bcard` & `.bbub`):**
   * Bấm vào thẻ Buddy sẽ kích hoạt hiệu ứng nảy (`bdBoing`), lồng khung ảnh sự kiện (`frame.png`) xoay khớp vào avatar trong 3 giây và bật ra bong bóng thoại (`.bbub`) chứa câu slogan vui nhộn của từng người.
5. **Bảng chờ Mentoring kiểu bệnh viện (`.mtgrid` / `.mtb`):**
   * 4 bảng tương ứng 4 Mentor, tự động nội suy thời gian bắt đầu/kết thúc của từng lượt (`mtPlan`). Lượt đang diễn ra (`now`) hiển thị đồng hồ LED cỡ lớn (`52px–60px`) trên nền tối, tự động nhấp nháy đỏ (`mtBlink`) khi còn dưới 60 giây.
6. **Easter Egg Tác giả ở Footer (`.cslot` / `.credit`):**
   * Bấm vào logo nhỏ ở cuối trang Thông tin sẽ mở rộng thẻ giới thiệu tác giả kèm hiệu ứng bắn pháo giấy Canvas 2D (`creditConfetti`). Sau 10 giây khi thẻ đóng lại, avatar tác giả ló ra từ phía sau logo kèm bong bóng nhắn nhủ dễ thương.

---

## 5. Hệ Thống Animation, Vật Lý & WebGL Shaders (Điểm Đắt Giá Nhất)

### 5.1. Mô phỏng Vật lý Lò xo & Dây treo 3D (`sgStep`)
* Khi người dùng nắm kéo bảng hiệu (`pointerdown` / `pointermove`), hàm `rubber(v, R)` tạo lực cản dây thun (kéo càng xa càng nặng).
* Khi thả tay, một bộ giải phương trình vi phân lò xo giảm chấn chạy mỗi frame:
  * Lực đàn hồi kéo tâm về `(0,0)`: `vx += (-170 * x - 9 * vx) * dt`, `vy += (-190 * y - 10 * vy) * dt`.
  * Vận tốc ngang sinh ra mô-men xoắn làm bảng hiệu lắc lư quanh trục Z (`SG.r`) và nghiêng phối cảnh 3D (`rotateY`, `rotateX`).
  * Hai sợi dây treo (`<svg class="strings"><line/><line/></svg>`) tính toán lại tọa độ `getBoundingClientRect()` của 2 lỗ khoen để luôn nối chính xác từ trần xuống bảng hiệu đang lắc.
* **Tương tác gió từ chuột (`SGH`):** Ngay cả khi không bấm chuột, chỉ cần lướt con trỏ qua mép bảng hiệu trên Desktop, vận tốc chuột sẽ truyền một xung lực (`push`) làm bảng hiệu đung đưa nhẹ.

### 5.2. Ruy-băng 3D WebGL đồng bộ với DOM (`THREE.ShaderMaterial`)
* Dải ruy-băng đỏ in chữ được dựng từ đường cong **Catmull-Rom spline** đi qua các điểm kiểm soát gắn vào vị trí thực của bảng hiệu (`pose(now)`). Khi bạn kéo bảng hiệu, **dải ruy-băng 3D phía sau cũng bị kéo căng và uốn theo theo thời gian thực**.
* **Custom Shader** tạo sóng uốn lượn bằng hàm lượng giác kết hợp `sin()` theo thời gian `tm`, tự tính độ sáng tối hai mặt (`vShade = cos(phi)`) và đổ bóng mềm bên dưới.

### 5.3. Kịch bản Preloader Kể chuyện (`plStart`)
Lần đầu mở trang trong phiên (`sessionStorage`), người dùng được xem một đoạn hoạt hình dàn dựng công phu kéo dài ~4 giây:
1. Bảng hiệu phóng to ở giữa màn hình cùng Logo và Slogan nhảy từng chữ.
2. 4 linh vật nguyên tố nhảy từ đáy màn hình lên đứng dưới bảng hiệu, nhún nhảy; linh vật Nước gảy đàn thả các nốt nhạc `♪ ♫` bay lên.
3. Cả 4 linh vật nhún người lấy đà (`scale: 1.08 0.86`) rồi **hất tung bảng hiệu bay về đúng vị trí thật trên giao diện**.
4. Cùng lúc đó, logo trên bảng hiệu tách ra, bay theo quỹ đạo **đường cong Bézier bậc 3 (36 mẫu tuyến tính)** đáp gọn vào góc trên bên trái của Header; các con số đếm ngược cuộn tròn như đồng hồ công-tơ-mét (`plOdo`).
5. Cuối cùng, linh vật Lửa bay dẫn đầu, kéo dải ruy-băng 3D màu đỏ chạy xuyên qua sau lưng bảng hiệu (bằng cách giảm dần biến `uCut` trong Fragment Shader).

### 5.4. Kỹ thuật FLIP & Morphing UI
* **Chuyển Tab (`slidePill`):** Viên thuốc màu vàng không chỉ trượt ngang mà còn phình dài ra (`M = 1.3`) và dẹt xuống (`scaleY(0.84)`) ở giữa quãng đường trước khi thu về kích thước tab mới (nguyên lý *Squash & Stretch* trong hoạt hình Disney).
* **Đổi thứ hạng (`lbUpdate`, `mtUpdate`):** Áp dụng kỹ thuật **FLIP (First, Last, Invert, Play)** để các đội trượt mượt mà lên/xuống khi điểm số trên Google Sheets thay đổi.

---

## 6. Hiệu Năng Trên Thiết Bị Yếu & Kỹ Thuật Tối Ưu (Low-End Device Performance)

Dù có rất nhiều hiệu ứng 3D và vật lý, trang web chạy cực mượt trên điện thoại cấu hình thấp nhờ **7 lớp tối ưu hóa phần cứng** trong mã nguồn:

1. **Chế độ `lite` tự động cho Mobile (`(max-width: 899px), (pointer: coarse)`):**
   * Tự động tắt MSAA (`antialias: !lite`) trên WebGL.
   * Giảm số đoạn lưới (vertices) của mỗi dải ruy-băng từ `N = 200` xuống `N = 120` (giảm 40% tải CPU/GPU mỗi frame).
   * Khóa `devicePixelRatio` tối đa ở mức `1.5` trên mobile (tránh render ở độ phân giải 3x trên màn hình Retina/AMOLED gây nóng máy).
2. **Khóa xung nhịp 30 FPS thông minh (Adaptive Frame Throttling):**
   * Dòng 2894: `if (!still && lite && !busy && now - lastT < 30) { raf = requestAnimationFrame(frame); return; }`
   * Trên điện thoại (`lite`), khi người dùng chỉ xem trang bình thường (`!busy`), ruy-băng 3D chỉ vẽ ở **~30 FPS**. Ngay khi người dùng chạm tay kéo bảng hiệu (`busy = true`), vòng lặp lập tức mở khóa lên **60/120 FPS** để thao tác kéo mượt tuyệt đối!
3. **Ngủ đông hoàn toàn khi khuất tầm nhìn (`IntersectionObserver` & `visibilitychange`):**
   * Khi cuộn xuống dưới qua khỏi phần Hero hoặc chuyển sang tab khác (`Teams`, `Leaderboard`, `Info`), vòng lặp `requestAnimationFrame` của Three.js **dừng hẳn (`raf = 0`)**, tiêu thụ **0% GPU/CPU**.
4. **Zero-Allocation trong vòng lặp Render:**
   * Hàm `build()` tính đường cong spline ghi thẳng vào các mảng `Float32Array` tĩnh đã cấp phát từ đầu, không tạo bất kỳ mảng hay object tạm nào trong mỗi frame, loại bỏ hoàn toàn hiện tượng khựng khung hình do bộ dọn rác bộ nhớ (Garbage Collector).
5. **Tránh Layout Thrashing khi mở Preloader:**
   * Biên dịch sẵn WebGL Shader trong lúc màn hình còn trống trước khi chạy animation chữ và nhân vật (`await rb.rv.ready`), giúp giây đầu tiên của hiệu ứng intro không bị khựng.
6. **Hỗ trợ thiết bị siêu yếu / Tiết kiệm pin (`prefers-reduced-motion: reduce`):**
   * Nếu thiết bị bật chế độ giảm chuyển động, toàn bộ Preloader bị bỏ qua, CSS animations tắt hoàn toàn, và WebGL chỉ vẽ đúng **1 frame tĩnh duy nhất** (`if (!still || busy)`), biến canvas 3D thành một bức ảnh tĩnh nhẹ nhàng.
7. **Không tốn băng thông cho JS Bundle khổng lồ:**
   * Toàn bộ logic ứng dụng viết bằng Vanilla JS chỉ vài chục KB (nén Gzip chỉ khoảng ~25 KB), không phải tải hàng trăm KB runtime của framework.

---

## 7. Khả Năng Ứng Dụng & Chuyển Hóa Sang Web Lên Lịch Đi Chơi / Hẹn Hò & Lưu Giữ Kỷ Niệm

Tinh thần của *Designathon 2026 Event Board* — **ấm áp, xúc giác (tactile), có tính thời điểm (before/during/after) và giàu cảm xúc** — khớp một cách hoàn hảo với bài toán **Web Lên Lịch Hẹn Hò / Đi Chơi & Lưu Giữ Kỷ Niệm** của bạn:

| Thành phần từ Designathon Board | Chuyển hóa sang Web Đi Chơi / Hẹn Hò & Kỷ Niệm | Giá trị cảm xúc mang lại |
| :--- | :--- | :--- |
| **Bảng hiệu treo vật lý (Hanging Sign) + Dây ruy-băng 3D** | **Thiệp Hẹn Hò / Vé Đi Chơi Treo (Hanging Date Ticket / Boarding Pass):** Đếm ngược tới giờ đón nhau (`before`), hiển thị hoạt động đang diễn ra (`during`), và chuyển thành tấm bảng kỷ niệm (`after`). Có thể nắm kéo đung đưa, in tên 2 người & ngày hẹn trên dải ruy-băng. | Tạo sự háo hức trước buổi hẹn; khi mở link thiệp mời trên điện thoại có cảm giác như cầm một tấm vé thật. |
| **Preloader 4 Linh vật tung bảng hiệu** | **Màn Mở Thiệp / Intro Bất Ngờ:** Khi người ấy bấm vào link lịch hẹn, thiệp hẹn hò bay ra cùng các sticker/mascot dễ thương và hiệu ứng cuộn số đếm ngược tới giờ hẹn. | Tạo ấn tượng "Wow" ngay giây đầu tiên khi gửi link rủ đi chơi/hẹn hò. |
| **Timeline theo Chặng + Hệ Nguyên Tố (Elements)** | **Timeline Hành Trình Buổi Hẹn theo Mood/Vibe:** Mỗi điểm đến (Đón nhau → Ăn tối → Xem phim/Workshop → Dạo phố/Cafe đêm) gắn với một nhãn Vibe màu sắc riêng (VD: *Foodie*, *Chill*, *Romantic*, *Adventure*, *Surprise*). | Giúp buổi đi chơi có nhịp điệu rõ ràng, nhìn vào biết ngay tổng thể buổi hẹn có cân bằng hay không. |
| **Expandable Checklist + Mẹo nhỏ + Địa điểm** | **Chi tiết từng chặng:** Checklist chuẩn bị (đặt bàn, mua vé, mang ô/máy ảnh), gợi ý Dresscode/Outfit đồng điệu, nút mở nhanh Google Maps của quán, ước tính chi phí hoặc ghi chú nhỏ. | Thực dụng, chu đáo; không còn cảnh tới nơi mới hỏi "giờ đi đâu tiếp?" hay quên đồ. |
| **Đề bài khóa tới giờ G (`brief` Sealed until time)** | **Hộp Quà / Điểm Đến Bí Mật (Secret Stop / Time-Locked Surprise):** Một chặng hoặc lời nhắn lãng mạn trên timeline bị "khóa" với ổ khóa xinh xắn, chỉ tự động mở ra khi đồng hồ điểm đúng giờ hẹn của chặng đó! | Tạo yếu tố bất ngờ, hồi hộp cực kỳ thú vị trong buổi hẹn hò. |
| **Pha `after` + Thẻ Buddy / Pháo giấy Easter Egg** | **Chế độ Lưu Giữ Kỷ Niệm (Memory Scrapbook / Post-Date Polaroid):** Khi qua giờ hẹn (hoặc sau khi tick xong các chặng), từng chặng trên timeline cho phép gắn **ảnh chụp thực tế (khung Polaroid)**, chấm điểm vui/cảm nhận của 2 người, lưu lại những câu nói hài hước trong buổi đi chơi (như bong bóng thoại của Buddy) và đóng gói thành một cuốn nhật ký hành trình. | Biến trang web từ công cụ lập kế hoạch (trước buổi hẹn) thành nơi lưu giữ ký ức sống động (sau buổi hẹn). |
