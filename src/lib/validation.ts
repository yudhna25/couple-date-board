import { CreateDateInput, INTIMACY_LABELS } from '@/types/domain';

export interface ValidationResult {
  valid: boolean;
  errors: string[];
}

export function validateDatePayload(input: CreateDateInput): ValidationResult {
  const errors: string[] = [];

  if (!input.title || input.title.trim().length === 0) {
    errors.push('Tên buổi hẹn không được để trống');
  }

  if (input.visibility !== 'public' && input.visibility !== 'secret') {
    errors.push('Chế độ hiển thị không hợp lệ');
  }

  if (!input.vibe || !(input.vibe in INTIMACY_LABELS)) {
    errors.push('Mức độ thân thiết không hợp lệ');
  }

  if (!Array.isArray(input.stages) || input.stages.length === 0) {
    errors.push('Buổi hẹn phải có ít nhất 1 chặng trong Timeline');
    return { valid: false, errors };
  }

  const parsedStages = input.stages.map((st, idx) => {
    const startMs = Date.parse(st.startAt);
    const endMs = Date.parse(st.endAt);

    if (!st.title || st.title.trim().length === 0) {
      errors.push(`Chặng ${idx + 1} chưa có tiêu đề`);
    }
    if (!st.locationName || st.locationName.trim().length === 0) {
      errors.push(`Chặng ${idx + 1} chưa có địa điểm`);
    }
    if (Number.isNaN(startMs) || Number.isNaN(endMs)) {
      errors.push(`Chặng ${idx + 1} có thời gian không hợp lệ`);
    } else if (endMs <= startMs) {
      errors.push(`Chặng ${idx + 1}: Giờ kết thúc phải sau giờ bắt đầu`);
    }

    return { startMs, endMs };
  });

  const sortedByStart = [...parsedStages].sort((a, b) => a.startMs - b.startMs);

  if (input.visibility === 'secret') {
    if (!input.revealAt) {
      errors.push('Lịch Bí mật bắt buộc phải chọn thời điểm mở khóa');
    } else {
      const revealMs = Date.parse(input.revealAt);
      if (Number.isNaN(revealMs)) {
        errors.push('Thời điểm mở khóa không hợp lệ');
      } else if (sortedByStart.length > 0 && revealMs > sortedByStart[0].startMs) {
        errors.push('Thời điểm mở khóa phải trước hoặc bằng giờ bắt đầu chặng đầu tiên');
      }
    }
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}
