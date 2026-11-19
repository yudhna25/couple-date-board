import type { WorldPack } from '../types';

// Dữ liệu của world "__LABEL__" (chạy được cả ở server, KHÔNG import React ở đây).
// Mọi chỗ có chữ "SỬA" bên dưới là chỗ bạn nên thay.
export const __CAMEL__World: WorldPack = {
  silk: { kind: 'satin', base: '--hot', edge: '--border', sheen: 0.45 },
  introScript: 'scene',
  // SỬA: chữ ký intro của style (thiếu trường nào sẽ lấy mặc định của Illustration).
  intro: {
    board: 'pop',
    enter: 'hop',
    toss: 'spring',
    run: 'glide',
    particle: 'heart',
    overshoot: 0.06,
    squash: 0.14,
    steps: 0,
  },
  // SỬA: id giữ nguyên (khớp tên thư mục); label/description/paletteLabel hiện trong tab Theme.
  id: '__ID__',
  label: '__LABEL__',
  description: 'SỬA: một câu mô tả phong cách này (tiếng Việt).',
  paletteLabel: 'SỬA: tên bảng màu',
  // SỬA: cặp font gợi ý: 'playful' | 'editorial' | 'rounded'.
  fontPair: 'playful',

  // SỬA: font hiển thị (display) và font nội dung (body). BẮT BUỘC có subset tiếng Việt;
  // chỉ dùng font trong src/worlds/fonts-vi.ts. Font mới phải thêm vào cả fonts-vi.ts và src/app/fonts.ts.
  fonts: { display: 'Patrick Hand', body: 'Manrope' },

  // SỬA: bảng màu. --ink trên --bg và --ink trên --card phải đạt độ tương phản >= 4.5:1 (WCAG AA).
  colors: {
    '--bg': '#F6F1E4', '--card': '#FFFCF3', '--ink': '#221429', '--muted': '#6E5D78',
    '--sun': '#FFD366', '--hot': '#FC322A', '--violet': '#7F5BFD', '--earth': '#2E9E42',
    '--water': '#1D92FD', '--border': '#221429', '--danger': '#C8211B', '--danger-ink': '#B01A15',
  },

  // SỬA: chỉ liệt kê token muốn khác mặc định (src/worlds/defaults.ts); thiếu token nào thì lấy mặc định.
  // Ví dụ có thể thêm: '--world-card-radius': '4px', '--world-border-width': '3px', '--world-pattern': 'none',
  // '--motion-steps': '4' (chuyển động theo bước), '--font-body-scale': '1.15' (chữ nội dung to hơn).
  // Font stack phải đi qua biến tự host (var(--ff-...)) để không tải font từ ngoài.
  tokens: {
    '--motion-ease': 'cubic-bezier(.2,.8,.2,1)',
    '--motion-ease-pop': 'cubic-bezier(.34,1.56,.64,1)',
    '--motion-dur-fast': '140ms',
    '--motion-dur-base': '220ms',
    '--motion-dur-slow': '420ms',
    '--motion-steps': '0',
    '--font-display': "var(--ff-patrick), 'Patrick Hand', cursive, sans-serif",
    '--font-sans': "var(--ff-manrope), 'Manrope', -apple-system, BlinkMacSystemFont, sans-serif",
  },

  // 'pack' = dùng bộ mascot riêng tại public/chars/worlds/__ID__/ (cần đủ 12 ảnh .webp, xem README.md ở đó).
  // 'illustration' = dùng chung mascot của Illustration, không cần ảnh riêng.
  mascots: 'pack',
  // SỬA: cạnh ảnh mascot (px), thường 512.
  mascotSize: 512,

  // BẬT nếu font body của world này khó đọc (ví dụ font pixel): hiện công tắc "chữ dễ đọc" trong tab Theme.
  // readableToggle: true,
};
