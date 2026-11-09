/* __ID__ world skin
   QUY TẮC: mọi selector PHẢI bắt đầu bằng :root[data-art-style='__ID__'] để không ảnh hưởng world khác
   (tests/world-packs.test.ts kiểm tra điều này).
   Không vẽ họa tiết/hiệu ứng (pattern, scanline, tick HUD...) đè lên chữ nội dung.
   Hiệu ứng chuyển động phải tắt trong @media (prefers-reduced-motion: reduce); chỉ giữ fade <= 0.4s. */

/* SỬA: thêm các rule trang trí riêng cho world này, ví dụ đổi nền toàn trang: */
:root[data-art-style='__ID__'] body {
  /* background-image: var(--world-pattern); */
}

/* SỬA: ví dụ tắt chuyển động khi người dùng chọn giảm chuyển động:
@media (prefers-reduced-motion: reduce) {
  :root[data-art-style='__ID__'] .some-animated-thing { animation: none; }
}
*/
