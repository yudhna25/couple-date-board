# Thêm một style (world) mới

Mỗi world là một "pack" tự đủ trong `src/worlds/<id>/`. Thêm world mới chỉ cần thêm một pack, không phải sửa code ở nơi khác.

## 1. Chạy lệnh

```bash
npm run world:new -- neon-noir
```

Id dùng chữ thường, số và dấu gạch ngang, bắt đầu bằng chữ cái, dài 2-32 ký tự (`^[a-z][a-z0-9-]{1,31}$`). Lệnh sẽ:

- tạo `src/worlds/neon-noir/` từ các template trong `scripts/world-template/`;
- tạo `public/chars/worlds/neon-noir/README.md` (danh sách 12 ảnh mascot cần có);
- tự đăng ký vào `src/worlds/index.ts`, `src/worlds/ui.tsx` và `src/worlds/skins.css` (qua các dòng marker `@world-imports`, `@world-list`, `@world-skins`, đừng xoá các marker này).

## 2. Mỗi file làm gì

| File | Vai trò |
| --- | --- |
| `world.ts` | Dữ liệu thuần: tên, mô tả, font, bảng màu, token, chữ ký `intro`, kiểu mascot. Chạy được ở server. |
| `skin.css` | CSS trang trí riêng cho world. |
| `ui.tsx` | Phần giao diện client: gom `icons`, `bow` (và `frames` nếu có). |
| `icons.tsx` | Icon riêng của world. Icon nào không vẽ sẽ dùng icon của Illustration. |
| `bow.tsx` | Chiếc nơ của màn chào (preloader). Template là hình tạm, hãy thay. |
| `public/chars/worlds/<id>/*.webp` | 12 ảnh mascot: `greet, love, shy, sulk, hug, selfie, cheers, adventure, boy, girl, boyFace, girlFace`. |

Trong `world.ts` có tuỳ chọn `readableToggle: true`: bật nếu font body khó đọc (ví dụ font pixel). Khi bật, tab Theme hiện công tắc "chữ dễ đọc" lưu trên thiết bị (`cdb-readable-body`) và chỉ áp dụng cho world đó. Nếu bật cho world mới, hãy thêm rule `data-readable-body` có tiền tố đúng world trong CSS.

## 3. Quy tắc bắt buộc

- **Font tiếng Việt**: font display và body phải có subset `vietnamese`. Chỉ dùng font trong `src/worlds/fonts-vi.ts` (Patrick Hand, Manrope, Dela Gothic One, Tektur, Chakra Petch, Bungee, Plus Jakarta Sans, Baloo 2, Nunito, Tiny5, VT323, Fraunces). Muốn font khác: kiểm tra có subset Vietnamese, rồi thêm vào `fonts-vi.ts` và `src/app/fonts.ts`. Font stack trong token phải đi qua biến tự host `var(--ff-...)`.
- **Tương phản AA**: `--ink` trên `--bg` và trên `--card` phải đạt tối thiểu 4.5:1 với bảng màu mặc định.
- **Không trang trí đè lên chữ**: pattern, scanline, tick HUD, đường tốc độ không được vẽ dưới hoặc trên chữ nội dung.
- **Giảm chuyển động**: với `prefers-reduced-motion: reduce`, tắt glitch, chuyển động theo bước và nảy; chỉ giữ fade từ 0,4 giây trở xuống.
- **Tiền tố selector**: mọi selector trong `skin.css` phải bắt đầu bằng `:root[data-art-style='<id>']`. Test sẽ kiểm tra.
- **Icon**: nên là dạng đặc (fill) hoặc chịu được `strokeWidth` do nơi gọi truyền vào. Component `Icon` có chỗ gọi với `strokeWidth` 2.2, 2.6 và 3.2, nên icon nét mảnh cố định sẽ trông lệch.

## 4. Fallback hoạt động thế nào

- Icon thiếu trong pack: dùng icon cùng tên của Illustration (không báo lỗi).
- Token thiếu trong `tokens`: lấy giá trị mặc định từ `src/worlds/defaults.ts`.
- Chữ ký `intro`: khai báo khối `intro: { board, enter, toss, run, particle, overshoot, squash, steps }` (và tuỳ chọn `introFit`) trong `world.ts`. Nếu bỏ trống `intro` hoặc có trường ngoài danh sách/khoảng cho phép, trường đó tự rơi về `DEFAULT_INTRO` (chữ ký của Illustration).
- Mascot: `mascots: 'illustration'` dùng chung ảnh Illustration; `mascots: 'pack'` cần đủ 12 ảnh, ảnh lỗi sẽ rơi về ảnh Illustration.
- Theme đã lưu có `artStyle` không còn đăng ký (pack bị xoá): hiển thị như Illustration ở mọi nơi, không báo lỗi.

## 5. Cơ sở dữ liệu

Trước khi lưu theme dùng world mới, chạy migration `supabase/migrations/20261109120000_open_art_style.sql`. Migration này bỏ danh sách cố định các style và chỉ kiểm tra định dạng id; việc id có tồn tại hay không do registry trong code quyết định. Chưa chạy thì lưu world mới sẽ bị cơ sở dữ liệu từ chối.

## 6. Kiểm tra kết quả

```bash
npx vitest run tests/world-packs.test.ts
```

Test kiểm tra: đủ token, font có tiếng Việt, đủ 12 mascot trên đĩa, tương phản AA, selector `skin.css`. Khi chưa có ảnh mascot, chỉ kiểm tra mascot của world mới báo lỗi; các kiểm tra còn lại phải xanh. Sau đó xem thử trong tab Theme trên `npm run dev`.
