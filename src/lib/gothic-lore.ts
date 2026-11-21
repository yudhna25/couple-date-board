import type { DatePlan, DateStage, StageVibe } from '@/types/domain';
import { VN_TIMEZONE } from './time';

export const STAGE_LORE: Record<StageVibe, readonly string[]> = {
  food: [
    'Đoá hồng nở giữa trưa, chỉ dành cho hai người.',
    'Một cánh hồng dưới đĩa bạc. Dấu hẹn của người đến trước.',
    'Vệt son trên miệng ly, mỏng như một cánh hồng.',
    'Nến đã tàn. Vị ngọt còn đọng trên môi.',
    'Chiếc ly còn ấm ở nơi môi người chạm.',
    'Người bẻ đôi chiếc bánh, giấu phần ngọt hơn về phía em.',
  ],
  move: [
    'Gai nào cũng không giữ nổi bước chân người đến đón.',
    'Một chiếc gai vướng gấu áo, mang theo hương vườn cũ.',
    'Trăng đọng trên then cửa. Người đã đợi ở phía bên kia.',
    'Cỗ xe đi qua rừng gai. Trong áo choàng vẫn còn hơi ấm.',
    'Mưa xoá lối về, hai bàn tay vẫn nhớ đường.',
    'Dấu chân người qua những bụi hồng, vừa đủ cho em theo.',
  ],
  main: [
    'Trong bóng tối của rạp, chỉ có hai bàn tay tìm nhau.',
    'Tấm vé gấp đôi, kẹp một cánh hồng đã khô.',
    'Điệu valse đã dứt. Tay người còn đặt trên eo em.',
    'Sau màn nhung, một đoá hồng dành riêng cho người ở lại.',
    'Đèn tắt từng ngọn. Hai bàn tay vẫn đan nhau.',
    'Sợi gai khâu vào gấu váy, giữ lại một vòng xoay.',
  ],
  chill: [
    'Rêu đã phủ ghế đá, trừ chỗ hai người tựa vai.',
    'Hai người trú mưa dưới mái hiên, bên nhánh hồng ướt.',
    'Tách trà nguội dần. Vai người vẫn ấm.',
    'Cánh hồng rơi vào lòng bàn tay đang mở.',
    'Gió qua hàng gai. Người khép áo choàng quanh em.',
    'Một khoảng lặng đủ dài để nghe hai nhịp thở.',
  ],
  surprise: [
    'Cuối con đường gai là một khu vườn.',
    'Chiếc hộp lót nhung cất một nụ hồng còn ướt sương.',
    'Người buộc dải lụa lên mắt em. Hương hồng chỉ lối.',
    'Chìa khoá giấu dưới cánh hồng, vừa khít ổ khoá cũ.',
    'Bên kia cánh cửa gai, người đã thắp sẵn một ngọn nến.',
    'Trong phong thư niêm sáp, một chiếc gai giữ nếp gấp.',
  ],
};

export const CHAPTER_LORE: readonly string[] = [
  'Sương núi sẽ giữ bí mật cho hai người.',
  'Gai vẫn chưa làm ai đau.',
  'Một đoá hồng ép giữa hai trang chưa kịp viết.',
  'Cành hồng khô còn mắc vào đường chỉ gáy sách.',
  'Vết gai trên bìa, đúng chỗ người từng đặt tay.',
  'Dấu sáp đã nứt. Hương hồng vẫn còn trong thư.',
  'Hai bàn tay để lại hơi ấm trên cùng một trang.',
  'Bụi đã phủ then cửa. Đoá hồng vẫn đợi người về.',
];

function seededLine(id: string, lines: readonly string[]): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < id.length; i++) hash = Math.imul(hash ^ id.charCodeAt(i), 0x01000193);
  return lines[(hash >>> 0) % lines.length];
}

export function stageLore(stage: DateStage): string {
  return stage.description?.trim() || seededLine(stage.id, STAGE_LORE[stage.vibe]);
}

export function chapterLore(date: DatePlan): string {
  return seededLine(date.id, CHAPTER_LORE);
}

const ROMAN = [
  [1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'], [100, 'C'], [90, 'XC'], [50, 'L'],
  [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I'],
] as const;

export function toRoman(n: number): string {
  if (!Number.isInteger(n) || n < 1 || n > 3999) return '';
  let result = '';
  for (const [value, symbol] of ROMAN) {
    result += symbol.repeat(Math.floor(n / value));
    n %= value;
  }
  return result;
}

const calendar = new Intl.DateTimeFormat('vi-VN', {
  weekday: 'long', day: 'numeric', month: 'numeric', timeZone: VN_TIMEZONE,
});

export function gothicDateParts(dateMs: number) {
  if (!Number.isFinite(dateMs)) return null;
  const parts = calendar.formatToParts(dateMs);
  return {
    weekday: parts.find(({ type }) => type === 'weekday')!.value,
    day: toRoman(Number(parts.find(({ type }) => type === 'day')!.value)),
    month: toRoman(Number(parts.find(({ type }) => type === 'month')!.value)),
  };
}

const NUMBER_WORDS = [
  'Không', 'Một', 'Hai', 'Ba', 'Bốn', 'Năm', 'Sáu', 'Bảy', 'Tám', 'Chín', 'Mười',
  'Mười một', 'Mười hai', 'Mười ba', 'Mười bốn', 'Mười lăm',
  'Mười sáu', 'Mười bảy', 'Mười tám', 'Mười chín', 'Hai mươi',
];

export function roseCount(total: number, bloomed: number): string {
  if (total === 0) return 'Chưa có đoá hồng nào.';
  const count = `${NUMBER_WORDS[total] ?? total} đoá hồng.`;
  return bloomed > 0 ? `${count} ${NUMBER_WORDS[bloomed] ?? bloomed} đoá đã nở.` : count;
}
