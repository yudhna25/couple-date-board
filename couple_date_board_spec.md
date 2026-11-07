# Tài Liệu Thiết Kế (Design Spec): Couple Date & Memory Board

**Ngày lập:** 07/11/2026  
**Cảm hứng thiết kế & Kỹ thuật:** [Designathon 2026 Event Board](https://designathon-2026-event-board.vercel.app/?lang=en)  
**Quy mô công việc (Size):** Một dự án hoàn chỉnh (Full Web Application Project)

---

## 1. Mục Đích & Lý Do Xây Dựng (Intent & The Why)

Xây dựng một trang web riêng tư, giàu tính tương tác vật lý (tactile) và cảm xúc dành riêng cho **2 người (bạn và người yêu)** để đồng hành trọn vẹn qua toàn bộ vòng đời của mọi buổi đi chơi, hẹn hò:
1. **Trước buổi hẹn:** Tạo sự háo hức qua thiệp/bảng hiệu đếm ngược (Công khai hoặc Bí mật), thông báo tự động qua email, và chuẩn bị chu đáo từng chặng (thời gian, địa điểm, dresscode, việc cần làm).
2. **Trong buổi hẹn:** Theo dõi tiến độ timeline tự động theo giờ thực và khuấy động không khí bằng các sự kiện/thử thách ngẫu nhiên khớp với "mức độ thân thiết" đã chọn của buổi hẹn hôm đó.
3. **Sau buổi hẹn:** Cùng chấm điểm, thẳng thắn góp ý nếu chưa hài lòng (bắt buộc nêu lý do công khai khi cho điểm thấp để lần sau tốt hơn) và đóng gói toàn bộ hình ảnh, câu trả lời thử thách, điểm số thành một cuốn nhật ký kỷ niệm sống động.

Lấy cảm hứng từ **Designathon 2026 Event Board**, trang web không phải là một ứng dụng lịch khô khan mà là một "bảng đồ chơi sống động" với bảng hiệu treo có thể nắm kéo đung đưa, ruy-băng 3D uốn lượn, chuyển động đàn hồi (spring/overshoot) và bộ tùy biến giao diện (style, màu sắc, concept art, phông chữ) theo sở thích riêng của từng người.

---

## 2. Mục Tiêu, Phi Mục Tiêu & Điều Tối Kỵ (Goals, Non-Goals & Anti-Goals)

### 2.1. Mục tiêu (Goals)
* **Dành riêng cho cặp đôi (2 người dùng cố định):** Cả hai đều có toàn quyền khởi tạo lịch hẹn, nhận thông báo, tham gia sự kiện ngẫu nhiên, chấm điểm và tùy chỉnh giao diện cá nhân.
* **Trải nghiệm "Bí mật vs Công khai" chuẩn xác:** Lịch Bí mật phải thực sự giữ kín nội dung đối với người nhận cho đến đúng thời điểm mở khóa đã chọn, sau đó tự động chuyển sang đếm ngược đến giờ hẹn.
* **Kế thừa trọn vẹn chất lượng chuyển động & hiệu năng của Designathon 2026:** Có bảng hiệu treo kéo thả vật lý (tối đa 3 bảng hiệu trên màn hình chính), dải ruy-băng 3D WebGL, hiệu ứng FLIP khi đổi vị trí, Preloader hoạt hình mở đầu, nhưng vẫn chạy mượt 30–60 FPS trên điện thoại yếu nhờ cơ chế `lite` mode.
* **Tăng gắn kết và cải thiện chất lượng hẹn hò:** Nhờ hệ thống sự kiện ngẫu nhiên theo mức độ thân thiết trong lúc đi chơi và cơ chế chấm điểm + góp ý bắt buộc khi điểm thấp sau buổi hẹn.

### 2.2. Phi mục tiêu (Non-Goals)
* Không làm nền tảng mạng xã hội nhiều tài khoản (Multi-tenant SaaS), không có trang đăng ký công khai cho người ngoài.
* Không tích hợp thanh toán, đặt bàn nhà hàng tự động hay gọi xe trong ứng dụng.
* Không làm hệ thống chat nhắn tin thời gian thực thay thế Zalo/Messenger/iMessage.

### 2.3. Điều tối kỵ — Thất bại ngay cả khi code chạy đúng (Anti-Goals)
* **Lộ thông tin lịch Bí mật trước giờ G:** Dù qua giao diện hay vô tình nhìn thấy trên thẻ preview, người nhận tuyệt đối không được thấy địa điểm, mô tả hay các chặng của lịch Bí mật trước thời điểm mở khóa.
* **Giao diện nặng nề, giật lag, gây nóng máy khi đang đi chơi:** Khi hai người mở web ngoài đường bằng 4G trên điện thoại, trang web không được đơ hay ngốn pin vì hiệu ứng 3D.
* **Cảm giác giống phần mềm quản lý công việc (Jira/Notion):** Giao diện phải luôn ấm áp, vui tươi, nảy đàn hồi (bouncy) và giàu cảm xúc.

---

## 3. Ràng Buộc Kỹ Thuật & Hiệu Năng (Constraints)

1. **Thiết bị mục tiêu:** Ưu tiên số 1 cho **Mobile (iOS Safari / Android Chrome)** khi cầm đi chơi thực tế, đồng thời hiển thị đẹp bố cục 2 cột / lưới rộng trên **Desktop / Tablet** khi lên kế hoạch ở nhà.
2. **Tối ưu thiết bị yếu (Low-End Device Guarantee):**
   * Tự động bật chế độ `lite` trên màn hình cảm ứng hoặc `< 900px`: tắt MSAA WebGL, giảm số đoạn lưới ruy-băng 3D từ `200` xuống `120`, giới hạn `devicePixelRatio <= 1.5`, khóa vòng lặp WebGL ở `30 FPS` khi nghỉ và chỉ mở lên `60+ FPS` khi người dùng chạm kéo bảng hiệu.
   * Dừng hoàn toàn (`raf = 0`) mọi vòng lặp WebGL và vật lý khi cuộn qua khỏi vùng Hero hoặc khi chuyển sang các tab khác (`IntersectionObserver` + `visibilitychange`).
   * Hỗ trợ đầy đủ `prefers-reduced-motion: reduce`.
3. **Múi giờ chuẩn:** Mặc định theo giờ Việt Nam (`GMT+7` / `Asia/Ho_Chi_Minh`) giống trang gốc để mọi mốc đếm ngược mở khóa và giờ hẹn đồng nhất tuyệt đối giữa 2 thiết bị.

---

## 4. Các Hướng Tiếp Cận Kiến Trúc & Lựa Chọn (Approaches)

Trong quá trình thảo luận, chúng ta đã cân nhắc 3 phương án kiến trúc:

1. **Hướng 1 (Đã chọn): Next.js (App Router, React + TypeScript) + Supabase (PostgreSQL, Realtime, Storage) + Resend (Email API) + Three.js (WebGL2 Custom Shaders) trên Vercel**
   * *Ưu điểm:* Kết hợp hoàn hảo giữa khả năng quản lý trạng thái phức tạp (5 tab, form tạo/sửa lịch, upload ảnh selfie, tùy chỉnh theme riêng cho từng người), bảo mật tuyệt đối cho **Lịch Bí mật** thông qua tầng Server/API (chỉ trả về chi tiết lịch khi người gọi là người tạo hoặc khi `now >= reveal_at`), đồng bộ tức thì giữa 2 máy qua Supabase Realtime, và nhúng nguyên vẹn engine vật lý + WebGL 3D của trang Designathon.
   * *Đánh đổi:* Bundle JS khởi đầu lớn hơn Vanilla JS thuần (~70–90 KB gzip), được khắc phục bằng code-splitting theo tab và dynamic import cho Three.js.
2. **Hướng 2: Vanilla JS + HTML/CSS thuần 1 file + Vercel Serverless Functions + Supabase**
   * *Đánh đổi:* Tải lần đầu cực nhẹ như bản gốc Designathon, nhưng rất khó bảo trì khi có nhiều form nhập liệu hai chiều (tạo/sửa/xóa lịch, upload ảnh, chấm điểm, đổi theme/font).
3. **Hướng 3: Vite SPA thuần Client + Firebase + EmailJS**
   * *Đánh đổi:* Không có tầng kiểm soát server riêng nên dễ lộ dữ liệu lịch Bí mật ở phía trình duyệt và khó xử lý các tác vụ gửi thông báo theo mốc giờ tự động.

**Quyết định:** Chọn **Hướng 1**.

---

## 5. Thiết Kế Chi Tiết Hệ Thống (Detailed Design)

### 5.1. Định Danh 2 Người Dùng & Cặp Đôi (Couple Identity & Auth)
* Vì chỉ phục vụ 2 người (Bạn — **Partner A** và Người yêu — **Partner B**), lần đầu mở web trên thiết bị sẽ hiện màn hình chọn thân thiện: **"Hôm nay ai đang mở bảng hẹn hò thế?"** với 2 thẻ đại diện của 2 bạn kèm ô nhập **Mã PIN 4 số** riêng của mỗi người *(Lựa chọn của Builder: dùng mã PIN 4 số lưu phiên đăng nhập dài hạn bằng HTTP-only Cookie + `localStorage` để không phải đăng nhập lại mỗi lần đi chơi)*.
* Mỗi hồ sơ cá nhân gắn sẵn địa chỉ Email của người đó. Khi **Partner A** tạo lịch hẹn mới, hệ thống tự động biết người nhận là **Partner B** để gửi email thông báo (và ngược lại).

### 5.2. Kiến Trúc 5 Tab Điều Hướng Chính
Giữ nguyên cơ chế điều hướng thông minh của Designathon 2026: **Bottom Navigation Bar 5 tab** trên Mobile và **Top Pill Tabs 5 tab** trên Desktop (`>= 900px`), đi kèm hiệu ứng viên thuốc (`slidePill` Squash & Stretch) nhảy giữa các tab và trang trượt ngang (`pageIn`).

```mermaid
flowchart LR
    T1["Tab 1: Lịch hẹn hiện tại\n(Tối đa 3 Bảng hiệu + Timeline + Nút Tạo lịch)"]
    T2["Tab 2: Lịch sử cuộc hẹn\n(Sửa/Xóa các lịch chưa diễn ra, xếp theo lúc tạo)"]
    T3["Tab 3: Kho kỷ niệm\n(Buổi hẹn đã qua + Điểm số + Lý do + Ảnh/Thử thách)"]
    T4["Tab 4: Góc đôi mình\n(Thẻ nhân vật cặp đôi + Thống kê hành trình)"]
    T5["Tab 5: Tùy chỉnh giao diện\n(Style, Phối màu, Concept Art, Phông chữ)"]
    T1 --- T2 --- T3 --- T4 --- T5
```

---

### 5.3. Tab 1: Lịch Hẹn Hiện Tại (Current Dates & Live Timeline)

#### A. Nút Nổi Bật "Tạo Lịch Hẹn Mới" & Cửa Sổ Pop-up Khởi Tạo
* Đặt ở vị trí nổi bật đầu trang (hoặc Floating Action Pill đồng bộ với Header). Khi bấm vào sẽ mở một cửa sổ Pop-up (`dialog.sheet` nảy lên với curve `modalIn` / `sheetIn`) chứa form tạo lịch hẹn:
  1. **Tên buổi hẹn** (VD: *"Chuyến vi vu cuối tuần"*, *"Date kỷ niệm tháng 11"*).
  2. **Chế độ hiển thị:**
     * **Công khai (Public):** Người kia xem được toàn bộ kế hoạch ngay lập tức.
     * **Bí mật (Secret):** Bắt buộc chọn thêm **Thời điểm mở khóa (`reveal_at`)** (phải trước hoặc bằng thời điểm bắt đầu chặng đầu tiên). Trước mốc này, người nhận hoàn toàn không xem được nội dung.
  3. **Mức độ thân thiết / Chủ đề buổi hẹn (Intimacy / Vibe Level):** Chọn 1 trong các mức cài sẵn (hoặc tự thêm tag):
     * *Date nghiêm túc (Romantic / Deep Talk)*
     * *Relax day (Thư giãn / Chữa lành)*
     * *Chill day (Dạo phố / Cafe nhẹ nhàng)*
     * *Cocktail day (Bar / Pub / Hơi men lãng mạn)*
     * *Du lịch (Travel / Khám phá)*
     * *30 sắc thái (Spicy / Táo bạo / Gần gũi sâu)*
  4. **Danh sách các chặng trong Timeline:** Thêm/sắp xếp từng chặng (xem cấu trúc ở mục D).
* Ngay khi bấm **"Khởi tạo lịch hẹn"**:
  * Lưu lịch hẹn vào cơ sở dữ liệu (hiển thị ngay trong **Tab 2: Lịch sử cuộc hẹn** và trên **Tab 1** nếu nằm trong top 3 lịch gần nhất).
  * Hiển thị thông báo (Toast + hiệu ứng pháo giấy nhẹ) xác nhận đã tạo.
  * **Gửi Email tự động** về hộp thư của đối phương báo có lịch hẹn mới (nếu là lịch Bí mật thì nội dung mail giữ kín chi tiết, chỉ báo thời điểm sẽ mở khóa kèm nút bấm vào xem đồng hồ đếm ngược; nếu là lịch Công khai thì tóm tắt thời gian, mức độ thân thiết và link xem chi tiết).

#### B. Khu Vực Hero: Tối Đa 3 Chiếc Bảng Hiệu Treo Vật Lý (Up to 3 Hanging Signs)
* Lấy tối đa **3 lịch hẹn chưa kết thúc có mốc thời gian hẹn gần nhất** để hiển thị thành **tối đa 3 chiếc bảng hiệu treo** trên dây (tương ứng 1, 2 hoặc 3 lịch hẹn đang chờ).
* **Cách bố trí & tương tác 3 bảng hiệu:**
  * Trên Desktop: Có thể hiển thị dạng chồng thẻ có chiều sâu hoặc carousel ngang ngay ở cột trái `sticky`, kèm thanh chọn nhanh (`[Hẹn #1] [Hẹn #2] [Hẹn #3]`); trên Mobile: vuốt ngang (`scroll-snap`) hoặc bấm nút chấm chọn giữa tối đa 3 bảng hiệu, mỗi bảng hiệu đều treo trên 2 sợi dây riêng và **đều có thể nắm kéo đung đưa vật lý (`sgStep`)** cùng dải ruy-băng 3D chạy phía sau!
  * Khi người dùng chọn/chuyển sang bảng hiệu nào, phần **Timeline bên dưới** sẽ hiển thị nội dung tương ứng của buổi hẹn đó.

#### C. Logic Đếm Ngược Trên Bảng Hiệu (Public vs Secret)
* **Nếu là Lịch Công Khai (hoặc Lịch Bí Mật đã tới giờ mở khóa / do chính người tạo đang xem):**
  * **Trước giờ hẹn (`before`):** Bảng hiệu hiển thị tên buổi hẹn, tag Mức độ thân thiết, và đồng hồ đếm ngược tới **giờ bắt đầu buổi hẹn** (số cuộn kiểu odometer).
  * **Trong giờ hẹn (`during`):** Hiển thị chặng đang diễn ra, đồng hồ đếm ngược thời gian còn lại của chặng đó, thanh tiến độ (`progressbar`) tự động chạy theo `%` thời gian thực, và dòng báo chặng tiếp theo ở chân bảng hiệu.
  * **Nghỉ chuyển chặng (`gap`):** Báo *"Sắp bắt đầu chặng tiếp theo"* kèm đếm ngược.
  * **Vừa kết thúc (`after` - chờ chấm điểm):** Hiển thị thông báo mời cả hai chấm điểm buổi hẹn để đóng gói vào Kho kỷ niệm.
* **Nếu là Lịch Bí Mật (và người đang xem là Người Nhận, chưa tới giờ `reveal_at`):**
  * Bảng hiệu khoác giao diện **"Lịch Hẹn Bí Mật 🔒"** (chỉ hiện người tạo và ngày hẹn hoặc ẩn cả tên theo thiết lập), đồng hồ đếm ngược chạy thẳng tới **thời điểm mở khóa bí mật (`reveal_at`)**.
  * Phần Timeline bên dưới hiển thị một thẻ khóa lớn giống hệt component `.brief` khóa đề thi của Designathon: *"Kế hoạch đang được giữ kín — Mở khóa lúc HH:MM, Ngày DD/MM"*.
  * **Chuyển tiếp tự động:** Đúng giây `now == reveal_at`, thẻ khóa bung hiệu ứng mở ổ khóa, lộ toàn bộ Timeline và chiếc bảng hiệu tự động chuyển sang đếm ngược tới **giờ bắt đầu buổi hẹn**.

#### D. Cấu Trúc Mỗi Chặng Trên Timeline (Timeline Stage Card)
Mỗi chặng (`.st`) nằm trên trục dọc có đường ray màu (`.tl`), bao gồm:
1. **Thời gian:** Giờ bắt đầu – Giờ kết thúc + Thời lượng tự tính (VD: `18:30–20:30 · 2 giờ`).
2. **Trạng thái tự động theo thời gian thực:**
   * Đã qua (`past`): Dấu tích hoàn thành.
   * Đang diễn ra (`now`): Ghim đỏ (`.pin`) nảy xuống + nhãn *"Hai đứa đang ở đây"* nghiêng `-2deg` + thẻ nổi khối (`--shadow-lg`).
   * Sắp tới (`next`): Nút tròn viền màu theo Vibe của chặng.
3. **Tiêu đề chặng & Nhãn Vibe (Element/Mood):** Gắn icon + màu sắc tương ứng (VD: *Ăn uống*, *Di chuyển*, *Hoạt động chính*, *Chill/Tâm sự*, *Bất ngờ*).
4. **Địa điểm:** Tên địa điểm + nút mở nhanh Google Maps (nếu có nhập link/địa chỉ).
5. **Dresscode:** Nhãn hiển thị trang phục gợi ý cho chặng đó (VD: *"Smart Casual tông Trắng/Be"*, *"Đồ thoải mái đi dạo"*).
6. **Mô tả:** Đoạn văn ngắn mô tả hoạt động hoặc lưu ý.
7. **What to do (Optional - Mở rộng/Thu gọn):** Nếu người tạo có nhập danh sách việc cần làm ở chặng này, hiển thị nút bấm hình viên thuốc *"Xem việc cần làm"* (`.more`). Khi bấm vào sẽ bung mượt (`bounceOpen`) danh sách các ô checkbox để hai bạn tick trực tiếp trong lúc đi chơi.

---

### 5.4. Sự Kiện Ngẫu Nhiên Trong Lúc Hẹn (In-Date Random Events)

Khi một buổi hẹn đang ở trạng thái **Đang diễn ra (`during`)**:
* Hệ thống dựa trên **Mức độ thân thiết** của buổi hẹn (*Date nghiêm túc, Relax day, Du lịch, 30 sắc thái, Chill day, Cocktail day...*) để chọn ra các thử thách/sự kiện ngẫu nhiên phù hợp:
  * **Kiểu 1 — Cùng Selfie (Photo Prompt):** VD: *"Ngay lúc này, hãy cụng ly / tựa đầu vào nhau và chụp một tấm selfie thật tự nhiên nhé!"* → Cho phép chụp/tải ảnh lên ngay từ điện thoại.
  * **Kiểu 2 — Câu hỏi kết nối (Couple Question):** VD: (Với *Date nghiêm túc*: *"Điều gì ở đối phương trong tuần qua làm bạn thấy ấm lòng nhất?"*; với *30 sắc thái*: câu hỏi táo bạo/thân mật hơn) → Cả hai (hoặc một người đại diện) nhập câu trả lời ngắn hoặc ghi âm/text.
  * **Kiểu 3 — Thử thách nhỏ (Mini Challenge):** VD: *"Nhìn vào mắt nhau 30 giây không ai được cười"*, *"Đút cho nhau món ngon nhất trên bàn"* → Nút bấm xác nhận *"Đã hoàn thành thử thách! (+1 Kỷ niệm)"*.
* **Cơ chế kích hoạt & Thông báo:**
  * Phát thông báo qua **Web Push Notification + Email** (và rung/hiện Banner nổi bật kèm âm báo nhẹ nếu đang mở web) vào các mốc ngẫu nhiên trong khung giờ hẹn.
  * Đồng thời có nút **"🎲 Rút thẻ tương tác ngẫu nhiên"** ngay trên màn hình buổi hẹn đang diễn ra để hai bạn chủ động rút thêm thử thách bất cứ lúc nào muốn khuấy động không khí.
* **Lưu trữ tự động:** Mọi tấm ảnh selfie, câu trả lời và thử thách hoàn thành trong buổi hẹn đều được gắn mốc thời gian và lưu thẳng vào hồ sơ Kỷ niệm của buổi hẹn đó.

---

### 5.5. Kết Thúc Buổi Hẹn, Chấm Điểm & Quy Tắc Điểm Thấp (Post-Date Rating & Low-Score Rule)

Khi đồng hồ vượt qua mốc kết thúc của chặng cuối cùng trong Timeline:
1. **Thông báo mời đánh giá:** Hệ thống gửi thông báo (Web Push + Email + Banner trên web) mời từng người vào đánh giá buổi hẹn hôm đó.
2. **Thang điểm riêng & Điểm trung bình:**
   * Mỗi người (**Partner A** và **Partner B**) chấm điểm độc lập trên thang điểm **1 – 10** (có thể chấm lẻ 0.5 hoặc nguyên) kèm lời nhắn cảm nhận về buổi hẹn.
   * **Điểm tổng kết chính thức của buổi hẹn** được tính tự động bằng **trung bình cộng điểm của cả hai**:
     $$\text{Điểm trung bình} = \frac{\text{Điểm Partner A} + \text{Điểm Partner B}}{2}$$
3. **Quy tắc bắt buộc khi chấm điểm thấp (Mandatory Low-Score Reason):**
   * Nếu một người chọn mức điểm **dưới ngưỡng quy định** *(Lựa chọn của Builder: mặc định điểm `< 6.0 / 10` được tính là điểm thấp, có thể chỉnh ngưỡng này trong cài đặt)*, nút gửi đánh giá sẽ bị khóa cho đến khi người đó điền vào ô **"Lý do chưa hài lòng / Điều mong muốn cải thiện cho lần hẹn sau"**.
   * Sau khi duyệt gửi (approve), **Lý do này được hiển thị công khai và rõ ràng cho cả hai người** ngay trên thẻ tổng kết của buổi hẹn trong **Kho kỷ niệm**, giúp đối phương thấu hiểu và rút kinh nghiệm cho những buổi hẹn tiếp theo.

---

### 5.6. Tab 2: Lịch Sử Cuộc Hẹn Đã Tạo (Created Dates History / Queue)
* **Mục đích:** Tách biệt hoàn toàn với tab *Kho kỷ niệm*. Tab này quản lý toàn bộ các lịch hẹn đã được khởi tạo nhưng **chưa tới giờ diễn ra (Upcoming / Scheduled)**.
* **Thứ tự sắp xếp:** Sắp xếp theo **thời gian khởi tạo (`created_at` - mới tạo xếp trên hoặc theo thứ tự thời gian đặt lệnh tạo)**.
* **Quyền thao tác (Sửa / Xóa):**
  * Với lịch **Công khai**: Cả hai đều có thể xem, bấm **Sửa (Edit)** (mở lại pop-up chỉnh sửa các chặng, thời gian, dresscode...) hoặc **Xóa (Delete)** (có bước xác nhận tránh bấm nhầm, và gửi thông báo cho đối phương biết lịch đã cập nhật/hủy).
  * Với lịch **Bí mật (chưa tới giờ mở khóa)**:
    * **Người tạo:** Thấy đầy đủ thông tin, có toàn quyền **Sửa** hoặc **Xóa** lịch hẹn.
    * **Người nhận:** Vẫn thấy thẻ lịch hẹn tồn tại trong danh sách (để biết đã được tạo lúc nào và khi nào mở khóa), nhưng nội dung bên trong bị che mờ/khóa và không thể bấm Sửa để xem trộm trước giờ mở.

---

### 5.7. Tab 3: Kho Kỷ Niệm (Memories Archive)
* Hiển thị bộ sưu tập tất cả các buổi hẹn **đã kết thúc**, thiết kế như các tấm thẻ bài / trang nhật ký kỷ niệm:
  * Trên thẻ ngoài cùng: Tên buổi hẹn, ngày tháng, tag Mức độ thân thiết, ảnh selfie tiêu biểu (khung Polaroid nghiêng nhẹ), **Điểm trung bình cộng** (hiển thị to bằng font Display giống điểm Leaderboard trang gốc) kèm điểm thành phần của từng người.
  * Nếu buổi hẹn có **Lý do điểm thấp**, hiển thị một hộp góp ý nổi bật (viền nét đứt giống `.lbnote`) ngay trong chi tiết kỷ niệm để hai bạn luôn nhớ điều cần cải thiện.
  * Khi bấm vào một buổi hẹn trong Kho kỷ niệm, mở Sheet/Modal xem lại toàn bộ: Timeline hôm đó, album các tấm ảnh selfie & câu trả lời từ các **Sự kiện ngẫu nhiên**, cảm nhận của hai người, và cho phép bổ sung thêm ảnh kỷ niệm hậu kỳ nếu muốn.

---

### 5.8. Tab 4: Góc Đôi Mình (Our Corner)
* Kế thừa tinh thần vui nhộn của mục **Buddies & Leaderboard** từ Designathon 2026:
  * **2 Thẻ Nhân Vật của 2 bạn (`.bcard`):** Mỗi người có ảnh avatar riêng; khi bấm vào thẻ, thẻ nảy lên (`bdBoing`), lồng khung ảnh dễ thương (`frame`) và bật ra bong bóng thoại (`.bbub`) hiển thị câu nói cửa miệng hoặc "chiêu thức" đặc trưng của người đó (hai bạn có thể tự sửa câu nói này).
  * **Bảng Thống Kê Tình Yêu:** Tổng số ngày bên nhau, tổng số buổi hẹn đã hoàn thành, điểm trung bình hạnh phúc qua các buổi hẹn, thống kê "Mức độ thân thiết" nào được hai bạn chọn nhiều nhất, và danh sách những "Góp ý cần nhớ" gần đây để lần hẹn tới trọn vẹn hơn.

---

### 5.9. Tab 5: Tùy Chỉnh Giao Diện (Theme & Style Studio)
* Cho phép mỗi người tự điều chỉnh diện mạo trang web theo sở thích cá nhân (hoặc áp dụng chung cho cả hai, tùy nút gạt *"Chỉ áp dụng cho máy của mình"* hay *"Đổi giao diện cho cả hai"*):
  1. **Style & Phối màu (Color Palette Presets + Custom):**
     * *Warm Sun & Paper (Mặc định giống Designathon 2026):* Kem ấm `#F6F1E4`, Vàng nắng `#FFD366`, Đỏ cam `#FC322A`, Tím `#7F5BFD`.
     * *Romantic Rose & Matcha:* Hồng phấn ấm, đỏ rượu vang, xanh matcha và kem sữa.
     * *Midnight Cocktail (Dark Velvet):* Tím đêm `#1A1220`, vàng champagne, hồng neon dịu.
     * *Ocean Breeze / Pastel:* Xanh biển dịu, cam đào, cát trắng.
     * Kèm bảng chọn màu tùy chỉnh cho màu nền, màu thẻ và màu nhấn (`--bg`, `--card`, `--sun`, `--hot`, `--violet`).
  2. **Concept Art & Linh Vật (Mascot / Theme Pack):**
     * Chọn bộ nhân vật/biểu tượng xuất hiện ở màn Preloader, trên bảng hiệu và các nhãn chặng:
       * *Bộ 1 — Tứ Đại Nguyên Tố (Đất, Lửa, Nước, Khí)* giống trang gốc.
       * *Bộ 2 — Cặp Đôi Thú Cưng (Mèo & Cún / Gấu & Thỏ).*
       * *Bộ 3 — Tarot / Vũ Trụ (Mặt Trời, Mặt Trăng, Vì Sao, Đám Mây).*
     * Tùy chỉnh dòng chữ chạy trên dải ruy-băng 3D (VD: `"TÊN BẠN ♥ TÊN NGƯỜI YÊU  ✦  OUR DATE BOARD"`).
  3. **Phông chữ (Typography):**
     * Chọn cặp phông chữ Tiêu đề (Display) & Nội dung (Sans):
       * *Playful Hand-drawn:* `LonlyBop` / `Patrick Hand` + `Manrope` (giống hệt Designathon).
       * *Editorial Romantic:* `Playfair Display` / `Fraunces` (Serif sang trọng) + `Plus Jakarta Sans`.
       * *Cute Rounded:* `Fredoka` / `Baloo 2` + `Quicksand`.

---

## 6. Các Quyết Định Mặc Định Của Builder (Builder's Calls)

Để bạn không phải bận tâm vào các chi tiết vụn vặt, mình đã chốt sẵn các thiết lập mặc định hợp lý sau (bạn có thể yêu cầu đổi bất kỳ mục nào):

1. **Ngưỡng điểm thấp bắt buộc nhập lý do:** Mặc định là **dưới 6.0 / 10** (tức từ `1.0` đến `5.5` điểm sẽ bắt buộc phải điền lý do thì nút gửi mới mở khóa; có thể chỉnh lại con số ngưỡng này trong trang cài đặt).
2. **Tần suất phát Sự kiện ngẫu nhiên trong buổi hẹn:** Mặc định tự động kích hoạt **1 sự kiện ngẫu nhiên cho mỗi chặng chính** (vào khoảng giữa thời gian của chặng đó), cộng với nút *"🎲 Rút thẻ tương tác"* trên màn hình để hai bạn bấm thêm không giới hạn nếu muốn chơi tiếp.
3. **Cách hiển thị tối đa 3 bảng hiệu trên Tab 1:** Khi có 2 hoặc 3 lịch hẹn sắp tới, cả 3 bảng hiệu sẽ xuất hiện dưới dạng bộ thẻ treo có nút chuyển nhanh `1 / 2 / 3` (hoặc vuốt ngang trên mobile); bảng hiệu đang được chọn sẽ nằm ở chính giữa, kết nối trực tiếp với dải ruy-băng 3D và hiển thị Timeline của buổi hẹn đó ở ngay bên dưới.
4. **Cơ chế định danh không cần tài khoản phức tạp:** Sử dụng màn hình chọn Avatar (Bạn hoặc Người yêu) + mã PIN 4 số riêng tư ở lần đầu truy cập, lưu vào thiết bị để các lần sau mở lên là vào thẳng.

---

## 7. Những Phần Giao Cho Builder Tự Quyết Khi Triển Khai (What's Left to the Builder)

* Cấu trúc bảng chi tiết trong PostgreSQL (Supabase Schema: `couples`, `dates`, `date_stages`, `random_events_bank`, `date_event_logs`, `date_ratings`, `theme_settings`) và các chính sách Row-Level Security / Server Route lọc dữ liệu lịch Bí mật.
* Chi tiết mã GLSL Vertex/Fragment Shader cho dải ruy-băng 3D và các hằng số lò xo giảm chấn (`k`, `damping`) sao cho độ nảy tương đương bản gốc Designathon 2026.
* Bộ câu hỏi và thử thách khởi tạo sẵn (seed data) khoảng 60–80 thẻ chia đều cho 6 mức độ thân thiết (*Date nghiêm túc, Relax day, Du lịch, 30 sắc thái, Chill day, Cocktail day*), kèm tính năng cho phép hai bạn tự thêm thẻ thử thách mới.
* Cấu hình Service Worker (PWA) cho Web Push Notification và mẫu HTML Email gửi qua Resend.
