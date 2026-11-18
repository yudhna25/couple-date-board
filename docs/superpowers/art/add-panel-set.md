# Hướng dẫn thêm bộ tranh manga mới (`add-panel-set`)

Script `scripts/add-panel-set.mjs` giúp Jue tự cài một bộ tranh mới vào world anime: kiểm tra tên file, xoay đúng chiều EXIF, kiểm tra kích thước, viền, phong cách manga, nén sang WebP (≤ 200 KB) và ghi kích thước thực tế vào `src/worlds/anime/panels.manifest.json` (chạy lại nhiều lần không tạo trùng).

---

## 1. Chuẩn bị thư mục ảnh & quy ước tên file

Tạo một thư mục tạm chứa các file ảnh (`.png`, `.jpg`, `.jpeg` hoặc `.webp`). Tên file bắt buộc bắt đầu bằng loại cỡ cảnh và **chỉ dùng ký tự ASCII không dấu** (`a-z`, `0-9`, `-`, `_`; không dấu tiếng Việt, không khoảng trắng, không trùng tên sau khi đổi sang `.webp` kể cả khác hoa/thường):

- Ví dụ đổi tên tiếng Việt → ASCII: `wide-bãi-biển.png` → `wide-bai-bien.png`, `close-cà-phê.jpg` → `close-ca-phe.jpg`.

| Tiền tố tên file | Cỡ cảnh | Kích thước bắt buộc | Vùng trống mặc định (`safe`) | Tiêu điểm mặc định (`focus`) |
| --- | --- | --- | --- | --- |
| `wide-*` | Cảnh rộng giới thiệu nơi chốn | **1536 × 1024** | `[0, 0, 0.4, 0.35]` (góc trên trái 40% × 35%) | `[0.6, 0.7]` |
| `insert-*` | Đặc tả bàn tay / đồ vật (không mặt người) | **1024 × 1024** | `[0, 0, 0.4, 0.3]` | `[0.5, 0.5]` |
| `close-*` | Cận cảm xúc | **1024 × 1024** | `[0, 0, 0.3, 1]` (30% cạnh trái) | `[0.65, 0.45]` |
| `tall-*` | Khung lớn 大ゴマ (tuỳ chọn, cho chặng chính) | **1024 × 1536** | `[0, 0.66, 1, 0.34]` (1/3 phía dưới) | `[0.5, 0.35]` |

Ví dụ: `wide-1.png`, `wide-bai-bien.png`, `insert-1.png`, `close-1.png`, `tall-1.png`.

**Điều kiện bắt buộc để script nhận ảnh:**
- **Không trong suốt (`opaque`)**: nền đặc hoàn toàn, không kênh alpha rỗng.
- **Tràn mép (`full-bleed`)**: tranh vẽ chạm tới mép khung, không đóng viền đen hay chừa khung trắng xung quanh.
- **Không có chữ, bóng thoại, chữ hiệu ứng hay chữ ký** trong tranh (app tự đặt chữ lên vùng trống).
- **Cổng phong cách manga (`stylemetric`)**: script tự chuyển ảnh sang xám và thu gọn vừa trong `768 px` (sau khi tự xoay theo EXIF) để chặn tranh tô xám mượt kiểu ảnh chụp. Ảnh chỉ đạt khi thoả cả hai ngưỡng:
  - `edge% ≥ 10` (tỉ lệ điểm ảnh có độ lớn gradient sai phân trung tâm > 90).
  - `smoothMid% ≤ 8` (tỉ lệ điểm ảnh xám trung tính `50 ≤ L ≤ 205` có độ lệch chuẩn 5×5 < 9).
  - Xem đầy đủ cả 2 cổng (đo tự động + 8 tiêu chí soát bằng mắt) tại [quy chuẩn thư viện khung truyện](panel-library.md).

---

## 2. File `meta.json` (tuỳ chọn)

Nếu muốn chỉnh điểm lấy nét `focus` (cho `object-position`) hoặc vùng trống đặt chữ `safe` riêng cho từng ảnh, tạo file `meta.json` ngay trong thư mục ảnh. Tất cả toạ độ đều là tỉ lệ từ `0` đến `1`:

```json
{
  "wide-1": { "focus": [0.6, 0.7], "safe": [0, 0, 0.4, 0.35] },
  "close-1": { "focus": [0.35, 0.45], "safe": [0.7, 0, 0.3, 1] },
  "close-eyes": { "focus": [0.5, 0.5], "safe": [0, 0, 0, 0] }
}
```

- `focus`: `[x, y]` — vị trí gương mặt / chủ thể cần giữ khi crop.
- `safe`: `[x, y, w, h]` — hình chữ nhật vùng yên để app đặt ô chú thích, bóng thoại, mây todo hoặc SFX mà không che mặt. Dùng `[0, 0, 0, 0]` nếu tranh không được đặt chữ đè lên (ví dụ cận đôi mắt sát khung).

---

## 3. Chạy lệnh cài bộ tranh

```bash
node scripts/add-panel-set.mjs path/to/folder --id beach --label "Biển" --keywords "biển, vũng tàu" --stage-vibes "move,chill"
```

Các cờ thường dùng:
- `--id <id>`: mã kebab-case (chỉ `a-z`, `0-9`, `-`, ví dụ `beach`, `fine-dining`, `hotpot-bbq`).
- `--label "<Tên>"`: tên hiển thị tiếng Việt của nhóm.
- `--keywords "<từ 1, từ 2>"`: từ khoá tìm trong tên chặng và địa điểm; script tự chuyển chữ thường, bỏ dấu tiếng Việt và đổi `đ → d`.
- `--stage-vibes "<v1,v2>"` *(tuỳ chọn)*: loại chặng mặc định (`food`, `move`, `main`, `chill`, `surprise`).
- `--date-vibes "<v1,v2>"` *(tuỳ chọn)*: giới hạn theo loại buổi hẹn (`serious`, `relax`, `chill`, `cocktail`, `travel`, `spicy_30`), hoặc `null` để dùng cho mọi buổi hẹn.
  - **Khoá an toàn cho nhóm `romance`**: bộ `romance` luôn bị khoá cứng ở `["spicy_30"]`. Script sẽ từ chối `--date-vibes` khác `spicy_30` (hoặc `null`) và lệnh gộp manifest không bao giờ gỡ bỏ giới hạn `spicy_30`.

> Chạy lại lệnh với cùng `--id` sẽ ghi đè ảnh WebP mới và gộp sạch vào `src/worlds/anime/panels.manifest.json` (không tạo mục trùng). Nếu ảnh phải thu nhỏ để vừa mức ≤ 200 KB, manifest tự lưu đúng `w`/`h` của file WebP sau nén. Nếu chưa có file manifest, script tự tạo `{"version":1,"sets":[]}`.

---

## 4. Mẫu brief gửi Codex để vẽ bộ tranh mới

Copy đoạn dưới đây, điền phần trong ngoặc `[...]` rồi dán gửi Codex:

```markdown
Vẽ một bộ khung truyện manga cho world anime của DateBoard, nhóm `[id-nhóm]` (`[Tên nhóm tiếng Việt]`).

## Tham chiếu phong cách & nhân vật (bắt buộc đọc trước khi vẽ)
- `docs/superpowers/art/panel-library.md` (hợp đồng phong cách 2 cổng, quy ước chung & cấu trúc cỡ cảnh)
- `docs/superpowers/art/manga-mascots-brief.md` và các ảnh mẫu `ref-couple-1.webp`, `ref-couple-2.webp`, `ref-minthu-3.webp` .. `ref-minthu-5.webp`, `ref-jue-6.webp`
- **Minthư:** tóc đen dài thẳng, mái bằng dày che lông mày, nơ đỏ rượu (`#8E1F33`) bên trái đầu, mắt to tròn nhìn hơi ngước lên, má hơi phúng phính.
- **Jue:** cao hơn Minthư khoảng một cái đầu, tóc đen ngắn dày hơi rối trên đỉnh, kính gọng chữ nhật đen, MỘT khuyên nhỏ ở tai TRÁI (bên phải khi nhìn thẳng), mặt cằm V gọn, áo sơ mi cổ trụ.

## Phong cách vẽ (house style)
- Trang manga in Nhật Bản (shoujo/josei hiện đại): nét G-pen/maru-pen thon có đậm nhạt, mảng đen đặc (ベタ), tông chấm mịn và gạch nét.
- **Đen trắng thuần tuý**, ngoại lệ duy nhất là nơ đỏ rượu `#8E1F33` của Minthư (và thoáng ửng má thật nhẹ nếu hợp cảnh).
- **Đạt Cổng 1 (`stylemetric`)**: `edge% ≥ 10` và `smoothMid% ≤ 8`; cấm xám chuyển mượt kiểu airbrush/ảnh chụp.
- **Tràn mép (full-bleed), nền đặc (opaque)**: không viền khung đen/trắng, không chừa lề, không chữ, không bóng thoại, không chữ hiệu ứng, không chữ ký.

## Danh sách tranh cần vẽ (tên file ASCII không dấu)
1. `wide-1.png` (**1536×1024**): [mô tả cảnh rộng giới thiệu bối cảnh]. Chừa góc trên trái **40% × 35%** thoáng sáng/yên để đặt ô chú thích.
2. `insert-1.png` (**1024×1024**): [mô tả đặc tả bàn tay hoặc đồ vật — KHÔNG vẽ mặt người].
3. `close-1.png` (**1024×1024**): [mô tả cận cảm xúc của Minthư / Jue / hai người]. Chừa khoảng **30%** một bên thoáng để đặt bóng thoại.
4. *(Tuỳ chọn nếu làm chặng chính)* `tall-1.png` (**1024×1536**, góc máy thấp アオリ): [mô tả khoảnh khắc cao trào]. 1/3 phía dưới là tông xám yên để đặt chữ.

Ghi chú thêm `focus` `[x, y]` và `safe` `[x, y, w, h]` vào `meta.json` để cài bằng `node scripts/add-panel-set.mjs`.
```
