# Intro riêng cho 5 thế giới: Pixel, Cyberpunk, Retro 80s, Lollipop, Illustration

Ngày: 2026-11-19 · Nhánh: `feat/world-skins` (chưa phát hành tới khi Jue xác nhận)

**Nguồn quyết định (Jue, 19/11):**
- Chọn hướng "Code + mascot sẵn": không vẽ tranh mới.
- Duyệt 5 kịch bản ("Duyệt, làm mock").
- Duyệt bản mock chạy được ("Duyệt mock"): `docs/superpowers/mocks/2026-11-19-world-intros/` (commit 2d8690c).

Spec này là lượt riêng cho intro các thế giới khác mà `2026-11-17-manga-world-design.md` §1 đã hẹn.

**Mock là chuẩn chuyển động.** Thời điểm, nhịp, easing, bố cục và hình vẽ của từng cảnh lấy theo mock. Spec này chỉ ghi những gì mock không trả lời: cảnh gắn vào app thế nào, phần nào giữ như cũ, và các quyết định kỹ thuật.

## 1. Mục tiêu

Mỗi thế giới có một intro của riêng mình, như Anime đã có các khung truyện. Mỗi intro có kiểu chữ, màu, nhịp và cách chuyển cảnh riêng của thế giới đó (Pixel thì pixel từ đầu tới cuối).

**Phạm vi:** 5 thế giới Pixel, Cyberpunk, Retro 80s, Lollipop, Illustration. Intro Anime giữ nguyên.

**Mọi hình trong cảnh đều vẽ bằng code (SVG/CSS)**, chỉ trừ mascot. Mascot dùng 12 tư thế có sẵn của từng thế giới. Không thêm ảnh mới, không thêm font mới.

## 2. Khung chung (giống Anime)

| Thời gian | Việc gì xảy ra |
|---|---|
| 0–4,2 s | Phần diễn riêng của thế giới (mục 3). Tấm bảng bắt đầu xuống từ khoảng 3,6 s và đã đứng yên chậm nhất lúc 4,2 s, hai bạn đứng dưới bảng. |
| 4,2 s | Tấm bảng cất cánh và bay tới tấm biển thật trên trang chủ: 1,25 s trên điện thoại, 0,95 s trên máy tính. Đây là đoạn bay dùng chung. Chữ trên bảng rơi ra lúc cất cánh, như hiện tại. Cảnh và hai bạn đứng lại, rồi mờ đi cùng nền trong 0,56 s (Pixel mờ theo nấc), nên bảng bay đi khỏi hai bạn. |
| 4,37 s | Trang chủ bắt đầu hiện ra. |
| 5,9 s | Ruy-băng trang chủ được kéo ra cùng hai bạn chạy (tư thế `adventure` của thế giới đó), như Anime. |
| 6,9 s / 7,5 s | Intro kết thúc trên điện thoại / máy tính. |

**Khi không có tấm biển để bay tới** (khách): tấm bảng bay lên khỏi màn hình, rồi intro kết thúc lúc 5,45 s (điện thoại) / 5,15 s (máy tính), như hiện tại.

**Khác với mock, Jue cần xác nhận:**
- Trong mock, chữ ruy-băng hiện trên tấm bảng lúc 5,0 s, rồi bảng bay lên lúc 5,6 s. Đó chỉ là cách mock mô phỏng gọn đoạn cuối.
- Trong app, đoạn cuối giữ đúng như Anime đang chạy: bảng bay về trang chủ trước, ruy-băng chạy trên trang chủ sau.
- Nhờ vậy cả sáu thế giới kết thúc giống nhau, và đoạn bay, đáp, ruy-băng đã chạy ổn không phải làm lại.

**Tấm bảng trong cảnh là tấm bảng thật của intro:** khung biển của thế giới, pill tên đôi bạn, chữ "Our Date Board" và dòng ghi chú. Nó không phải hình vẽ tấm biển trong mock. Mỗi thế giới chỉ quyết định cách tấm bảng xuất hiện (mục 3).

## 3. Kịch bản từng thế giới

Mốc thời gian lấy theo mock.

### 3.1 Pixel: "STAGE 1"

Chỉ chuyển động theo nấc (`steps()`), không easing mượt. Hình ảnh giữ nét pixel (`image-rendering: pixelated`), mọi hình bám lưới 4 px.

| Thời gian | Nội dung |
|---|---|
| 0,0 s | Màn đen, tim pixel, "PRESS START" nhấp nháy, "STAGE 1". |
| 0,6 s | Màn chơi 8-bit quét vào theo 4 nấc: đất ô gạch, cỏ, đồi bậc thang, mây khối. Có HUD "STAGE 1 · MEADOW / 1–1" và "♥ 00 HEARTS". |
| 1,0 s | Jue (`boy`) và Minthư (`girl`) bước vào từ hai bên theo từng nấc. |
| 1,8 s | Jue nhảy đụng khối "?". Đồng xu tim bật ra kèm hạt đồng xu, điểm tăng thành 01. |
| 2,6 s | Hai bạn gặp nhau và ôm (`hug`). Tư thế ôm cùng tỉ lệ với lúc đi, chỉ có thể to hơn một chút. |
| 3,2 s | Băng rôn "STAGE CLEAR". |
| 3,6 s | Cờ đích mọc lên. Tấm bảng rơi xuống theo 4 nấc thành bảng đích. |

Tư thế dùng: `boy`, `girl`, `hug`.

### 3.2 Cyberpunk: "MATCH 100%"

Cắt cảnh nhanh, glitch.

| Thời gian | Nội dung |
|---|---|
| 0,0 s | Màn tối. Phần khởi động phủ kín khung: dòng chữ mono lớn "> boot dateboard.sys" và "> scanning partners…", một thanh quét hoặc sóng tín hiệu, và hai ô đối tác còn trống (chỉ có viền). |
| 1,0 s | Hai thẻ ID ảnh nổi lấp vào hai ô. Mỗi thẻ có mặt của một bạn (`boyFace`, `girlFace`), tên, số 01/02 và dòng "BIOMETRIC SIGNAL", kèm scanline và glitch cắt lát. |
| 2,0 s | Thanh MATCH đếm từ 00% lên 100%. |
| 2,8 s | Hai thẻ nhập làm một bằng glitch thành tư thế `love` trong khung neon. Dòng "MATCH 100% · SIGNAL LOCKED" hiện ra. |
| 3,6 s | Tấm bảng neon chớp tắt hai lần rồi sáng hẳn. |

Tư thế dùng: `boyFace`, `girlFace`, `love`.

**Tên trên thẻ ID** lấy từ pill của ruy-băng (ví dụ "minthuw ♥ jue"), tách theo dấu ♥:
- Nếu tách ra đúng 2 tên và mỗi tên không quá 12 ký tự: tên đầu vào thẻ mặt Minthư, tên sau vào thẻ mặt Jue.
- Nếu không: thẻ chỉ ghi 01 và 02.

### 3.3 Retro 80s: "PLAY ▶"

Ấm, hơi nảy.

| Thời gian | Nội dung |
|---|---|
| 0,0 s | Băng VHS trượt vào đầu máy. |
| 0,5 s | Màn TV CRT chuyển xanh, hiện "PLAY ▶" và các vạch tracking lăn qua. |
| 1,2 s | Tựa phim trên màn CRT: chữ chrome trên nền sọc hoàng hôn và lưới phối cảnh. |
| 2,0 s | Bìa băng mixtape xoay vào, in tư thế `selfie`, có chữ "SIDE A" và "MIX". |
| 3,0 s | Tua băng ("◀◀ REW", "FF ▶▶"), hình giật nhẹ. |
| 3,6 s | Màn TV co lại thành một vạch rồi một chấm, sau đó mở ra hiện tấm bảng. Tấm bảng bước ra khỏi TV tới chỗ đáp. TV và băng mixtape vẫn ở trong khung. |

Tư thế dùng: `selfie`.

### 3.4 Lollipop: máy kẹo

Co giãn nảy kiểu kẹo dẻo.

| Thời gian | Nội dung |
|---|---|
| 0,0 s | Máy kẹo gumball nảy vào khung. Máy không có chữ, chỉ có một trái tim nhỏ và khe bỏ xu. |
| 0,6 s | Núm vặn xoay hai vòng, mỗi vòng nén dẹt. |
| 1,2 s | Viên kẹo lăn ra, lắc lư như thạch. |
| 1,8 s | Vỏ kẹo bật mở, cốm bắn ra, hai bạn (`love`) nhảy ra và nảy. |
| 2,8 s | Mưa cốm đường. |
| 3,6 s | Tấm bảng rơi xuống như nắp hộp kẹo thạch, nén dẹt mạnh khi chạm đất. |

Tư thế dùng: `love`.

### 3.5 Illustration: sách tranh

Nhẹ nhàng, tinh nghịch.

| Thời gian | Nội dung |
|---|---|
| 0,0 s | Cuốn sách tranh gập trên bàn, bìa ghi "Chuyện hai đứa". |
| 0,5 s | Bìa mở ra, hai trang lật nhanh, tới trang đôi "Một ngày của hai đứa". |
| 1,3 s | Nét chì vẽ dần dáng hai bạn (`greet`). |
| 2,1 s | Màu nước loang vào hình vẽ. |
| 2,8 s | Hai bạn bật ra khỏi trang, nhảy nhẹ một cái. |
| 3,6 s | Sách khép lại, bìa sách hóa thành tấm bảng. |

Tư thế dùng: `greet`.

## 4. Bố cục trên màn hình

**Khung vẽ.** Mỗi cảnh được vẽ trên một khung 390 × 844, như mock. Khung được phóng theo tỉ lệ `min(vw / 390, vh / 844)` và đặt giữa màn hình. Không cắt mất mascot hay tấm bảng ở bất kỳ cỡ màn hình nào.

**Phần ngoài khung** không để trống: nền của thế giới trải ra kín màn hình.
- Pixel: trời và đất ô gạch.
- Cyberpunk: lưới sàn.
- Retro: tường phòng.
- Lollipop: nền chấm kẹo.
- Illustration: mặt bàn.

**Chỗ đáp của tấm bảng.** Mỗi cảnh khai báo chỗ tấm bảng đáp, tính theo đơn vị khung. Theo mock, khung bảng rộng 316 và cao 202, đặt tại x 37, y 320; riêng Pixel đặt ở y 219. Đoạn bay chung bắt đầu từ đúng chỗ đó, giống cách Anime bay từ khung 4. Vì vậy tấm bảng rời đi từ đúng nơi nó vừa đáp.

**Máy tính:** dùng cùng khung đặt giữa màn hình, phần nền trải rộng hai bên. Lượt này chưa dựng bố cục ngang riêng (xem mục 9).

## 5. Cách làm trong code

### 5.1 Chọn kịch bản

`WorldPack.introScript` thành `'manga' | 'scene'` và bắt buộc phải có ở mọi thế giới:
- Anime: `'manga'`.
- Năm thế giới còn lại: `'scene'`.

`introBeats('scene')` trả về `land 4,2 s` và `ribbon 5,9 s`, như `'manga'`. `introDuration` vì thế cho 6,9 s (điện thoại) và 7,5 s (máy tính) khi có ruy-băng.

### 5.2 Bỏ bộ máy chung cũ

Bộ máy chung cũ không còn thế giới nào dùng nên bỏ hẳn, cùng các test của nó. Bộ máy đó gồm:
- Bảng nảy ra giữa màn hình.
- Chữ nhảy lên từng từ.
- Hai bạn nhảy vào từ hai bên rồi tung bảng.
- Các hạt trang trí.

Trong code, đó là `boardAct`, `titleActs`, `enterAct`, `idleAct`, `tossActs`, `particleAct`, `introFx`/`fxAct`, `particles.tsx` và các phần tử, ref đi kèm trong `Intro.tsx`.

Vẫn giữ những phần đoạn cuối chung còn dùng: `flightAct`, `runPose` và chữ ký chuyển động `getIntroSignature`.

### 5.3 Mỗi cảnh là một module

Mỗi cảnh nằm ở `src/components/intro/scenes/<world>.tsx`, đi kèm `<world>.css` có phạm vi trong `.intro-scene-<world>`. Module xuất ra một đối tượng:

```ts
interface IntroScene {
  poses: ArtKey[];            // tư thế cần giải mã trước khi chạy
  slot: Box;                  // chỗ tấm bảng đáp, đơn vị khung 390 × 844
  markup(props: { world: ArtStyle; names: [string, string] | null }): React.JSX.Element; // cảnh tĩnh, aria-hidden
  tracks: SceneTrack[];       // chuyển động của cảnh: selector, bắt đầu (ms), độ dài (ms), keyframes, easing
  board: SceneTrack[];        // cách tấm bảng thật xuất hiện
  tick?(root: HTMLElement, ms: number): void; // bộ đếm: MATCH %, điểm tim
}
```

- `SceneTrack` có cùng dạng với hàm `track()` của mock, nên phần chuyển động chép từ mock sang mà không phải nghĩ lại.
- Các hàm thuần (`slot`, tách tên, tính phóng khung) đặt cạnh module để test được trong môi trường node.

### 5.4 Tải cảnh

- Chỉ tải cảnh của thế giới đang dùng, bằng `import()` động: mỗi thế giới một chunk. Bốn cảnh còn lại không bao giờ tải về.
- Việc tải bắt đầu ngay khi intro gắn vào trang, chạy song song với chờ font và giải mã tư thế.
- Font và tư thế giữ giới hạn chờ 600 ms như hiện tại. Riêng chunk cảnh được chờ tối đa 2,5 s. Nếu quá hạn hoặc tải lỗi, intro kết thúc như khi bị bỏ qua: trang hiện ra, không báo lỗi.

### 5.5 Chạy chuyển động

- Mọi track chạy qua `runAct` sẵn có, nên khi bỏ qua hay kết thúc, chúng được huỷ cùng lúc.
- `tick` chạy trên cùng vòng `requestAnimationFrame` và dừng khi intro kết thúc.
- Chỉ animate `transform`, `opacity` và `clip-path`. Mock dùng `clip-path` cho các lần quét, màu nước và màn CRT. Không animate thuộc tính bố cục.
- Pixel chỉ dùng `steps()`.

### 5.6 Màu và font

**Màu:**
- Màu nền, mực và màu nhấn của cảnh đọc từ token của thế giới, nên đổi theo bảng màu đôi bạn chọn.
- Các sắc riêng của cảnh được viết cố định trong file cảnh: gạch, gỗ bàn, chrome, vỏ máy.

**Font:** dùng font sẵn có của từng thế giới.
- Pixel: Tiny5 / VT323.
- Cyberpunk: Tektur / Chakra Petch.
- Retro: Bungee / Plus Jakarta Sans.
- Lollipop: Baloo 2 / Nunito.
- Illustration: Patrick Hand / Manrope.

**Chữ:** mọi chữ trong cảnh là chữ trang trí và được ẩn khỏi trình đọc màn hình, như phần còn lại của intro. Chữ không vẽ chết vào ảnh.

## 6. Những gì giữ nguyên

- Intro chỉ chạy lần đầu trong phiên. Nút "Xem lại intro" ở Giao diện chạy intro của thế giới đang dùng.
- Bỏ qua bằng chạm, Escape, Enter hoặc Space. Đổi cỡ cửa sổ hoặc chuyển sang tab khác cũng kết thúc intro.
- **Khi bật giảm chuyển động (`prefers-reduced-motion`), intro không chạy**, như hiện tại. Khung cuối đứng yên trong mock chỉ để xem thử.
- Trả focus về chỗ cũ, khoá cuộn trang khi intro đang chạy, và nhận chỗ tấm biển hero qua `hero-handoff`.

## 7. Kiểm chứng

**Test đơn vị:**
- `introBeats('scene')`.
- Với mỗi cảnh:
  - Chỗ đáp nằm trọn trong khung.
  - Mọi track của cảnh xong chậm nhất lúc 4,2 s.
  - Tấm bảng đã đứng yên chậm nhất lúc 4,2 s (theo mock, track bảng của Pixel, Retro và Lollipop kết thúc đúng 4,2 s).
  - Mỗi tư thế khai báo đều có ảnh qua `resolveArtAsset`.
- Pixel chỉ có easing dạng `steps`.
- Tách tên từ pill, gồm cả các trường hợp không hợp lệ.

**Test component:**
- Thế giới dùng `'scene'` vẽ cảnh của nó, không vẽ khung manga và không vẽ cặp đôi của bộ máy cũ.
- Bảng bay lúc 4,2 s, `onReveal` lúc 4,37 s, `onComplete` đúng `introDuration`, cả khi có và không có tấm biển hero.
- Chunk cảnh tải lỗi hoặc quá 2,5 s thì intro kết thúc như bị bỏ qua.
- Bỏ qua giữa chừng thì huỷ hết track và dừng `tick`.

**Xem bằng mắt:**
- Chụp intro trong app ở 0,4, 1,2, 2,0, 2,8, 3,6, 4,4, 5,2 và 6,0 s.
- Chụp trên cỡ 390 × 844 và 1440 × 900, rồi so với bảng khung hình của mock.
- Jue xem trên điện thoại thật.

**Hiệu năng:**
- Khi giả lập CPU chậm 4 lần trên cỡ điện thoại, không có tác vụ nào trên luồng chính dài quá 50 ms trong lúc cảnh diễn.
- Báo cáo kích thước chunk của từng cảnh.

**Build:** agent chỉ build hoặc chạy server bằng thư mục `distDir` riêng, không đụng `.next` dùng chung.

## 8. Ngoài phạm vi

- Tranh mới, kể cả tranh khung 4 của intro Anime (việc riêng).
- Âm thanh.
- Mọi thay đổi intro Anime.
- Đổi đoạn bay, đáp và ruy-băng chung.
- Bố cục ngang riêng cho máy tính.
- Phát hành.

## 9. Quyết định đã chốt (Jue có thể đổi khi duyệt spec)

1. **Đoạn cuối giữ như Anime**, không theo cách mock mô phỏng (mục 2).
   *Nếu sai:* phải làm lại đoạn cuối riêng cho từng thế giới.
2. **Bỏ bộ máy intro chung cũ.**
   *Nếu sai:* một thế giới mới sau này phải tự mang cảnh của mình, không có cảnh mặc định để dùng tạm.
3. **Khung 390 × 844 đặt giữa, nền trải kín.**
   *Nếu sai:* trên máy tính cảnh trông như một cột ở giữa màn hình, cần thêm một lượt dựng bố cục ngang.
4. **Mỗi thế giới một chunk, chờ tối đa 2,5 s rồi bỏ qua.**
   *Nếu sai:* mạng rất chậm ở lần mở đầu tiên sẽ không thấy intro.
5. **Tên trên thẻ Cyberpunk lấy theo thứ tự trong pill.**
   *Nếu sai:* ai viết "jue ♥ minthuw" sẽ thấy hai tên đổi chỗ trên thẻ.
6. **Sắc phụ của cảnh viết cố định.**
   *Nếu sai:* khi đổi bảng màu, gạch, gỗ, chrome… không đổi màu theo; chỉ nền, mực và màu nhấn đổi.
