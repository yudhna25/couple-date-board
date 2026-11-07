import { DatePlan, INTIMACY_LABELS } from '@/types/domain';
import { formatVnDateTime } from '@/lib/time';

export interface EmailPayload {
  to: string;
  subject: string;
  html: string;
}

export function buildNewDateEmailPayload(
  date: DatePlan,
  recipientEmail: string,
  appUrl: string
): EmailPayload {
  if (date.visibility === 'secret') {
    const revealLabel = date.revealAt ? formatVnDateTime(date.revealAt) : 'Giờ G';
    return {
      to: recipientEmail,
      subject: '🔒 Bạn vừa nhận được một Lịch Hẹn Bí Mật mới!',
      html: `
        <div style="font-family: sans-serif; background:#F6F1E4; padding:24px; border-radius:20px; color:#221429;">
          <h2>🔒 Một kế hoạch hẹn hò Bí Mật vừa được khởi tạo!</h2>
          <p>Người thương của bạn vừa lên một lịch hẹn bí mật dành riêng cho hai đứa.</p>
          <p>Toàn bộ tên buổi hẹn, mức độ thân thiết và các chặng đi chơi đang được niêm phong cho tới đúng:</p>
          <p style="font-size:18px; font-weight:bold; color:#7F5BFD;">⏰ Mở khóa lúc: ${revealLabel} (GMT+7)</p>
          <a href="${appUrl}" style="display:inline-block; margin-top:12px; padding:12px 20px; background:#FC322A; color:#fff; border-radius:999px; text-decoration:none; font-weight:bold;">
            Xem bảng hiệu đếm ngược →
          </a>
        </div>
      `,
    };
  }

  const vibeLabel = date.vibe ? INTIMACY_LABELS[date.vibe] : 'Hẹn hò';
  const firstStageTime =
    date.stages && date.stages[0]
      ? formatVnDateTime(date.stages[0].startAt)
      : 'Sắp diễn ra';

  return {
    to: recipientEmail,
    subject: `☀️ Lịch hẹn mới: ${date.title} (${vibeLabel})`,
    html: `
      <div style="font-family: sans-serif; background:#F6F1E4; padding:24px; border-radius:20px; color:#221429;">
        <h2>☀️ ${date.title}</h2>
        <p><strong>Chủ đề / Mức độ thân thiết:</strong> ${vibeLabel}</p>
        <p><strong>Thời gian bắt đầu:</strong> ${firstStageTime} (GMT+7)</p>
        <p><strong>Số chặng hành trình:</strong> ${date.stages.length} chặng</p>
        <a href="${appUrl}" style="display:inline-block; margin-top:12px; padding:12px 20px; background:#FFD366; color:#221429; border:2px solid #221429; border-radius:999px; text-decoration:none; font-weight:bold;">
          Mở Bảng Hẹn Hò xem chi tiết →
        </a>
      </div>
    `,
  };
}
