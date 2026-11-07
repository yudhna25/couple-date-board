'use client';

import React, { useState } from 'react';
import { DatePlan, PartnerId } from '@/types/domain';
import { validateRatingInput } from '@/lib/ratings';

interface PostDateRatingSheetProps {
  date: DatePlan;
  partnerId: PartnerId;
  threshold: number;
  onClose: () => void;
  onSubmitted: () => Promise<void>;
}

export function PostDateRatingSheet({
  date,
  partnerId,
  threshold,
  onClose,
  onSubmitted,
}: PostDateRatingSheetProps) {
  const [score, setScore] = useState<number>(8.5);
  const [comment, setComment] = useState<string>('');
  const [lowScoreReason, setLowScoreReason] = useState<string>('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const isLowScore = score < threshold;
  const check = validateRatingInput({ score, comment, lowScoreReason }, threshold);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!check.valid) {
      setError(check.error || 'Dữ liệu không hợp lệ');
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch(`/api/dates/${date.id}/ratings`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          partnerId,
          score,
          comment,
          lowScoreReason: isLowScore ? lowScoreReason.trim() : null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Lỗi khi gửi đánh giá');
        setSubmitting(false);
        return;
      }
      await onSubmitted();
      onClose();
    } catch {
      setError('Không thể kết nối máy chủ');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="sheet-backdrop" role="dialog" aria-modal="true">
      <div className="sheet-modal" style={{ maxWidth: 520 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 14 }}>
          <h2 className="display-title" style={{ fontSize: '1.8rem' }}>
            ⭐ Chấm Điểm Buổi Hẹn: {date.title}
          </h2>
          <button type="button" onClick={onClose} className="tactile-btn ghost">
            ✕
          </button>
        </div>

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ textAlign: 'center', padding: 14, borderRadius: 18, background: 'var(--bg)', border: '2px solid var(--border)' }}>
            <div style={{ fontSize: '0.88rem', fontWeight: 700, marginBottom: 6 }}>
              Điểm số của bạn (Thang 1.0 – 10.0, bước nhảy 0.5):
            </div>
            <div className="display-title tabular-nums" style={{ fontSize: '3rem', color: isLowScore ? 'var(--hot)' : 'var(--ink)' }}>
              {score.toFixed(1)} / 10
            </div>
            <input
              type="range"
              min={1}
              max={10}
              step={0.5}
              value={score}
              onChange={(e) => setScore(Number(e.target.value))}
              style={{ width: '100%', marginTop: 8 }}
            />
          </div>

          <div>
            <label style={{ fontWeight: 800, display: 'block', marginBottom: 4 }}>
              Lời nhắn & Cảm nhận về buổi hẹn hôm nay:
            </label>
            <textarea
              rows={2}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="Khoảnh khắc nào làm bạn vui nhất hôm nay?"
              style={{
                width: '100%',
                padding: 10,
                borderRadius: 14,
                border: '2px solid var(--border)',
                fontFamily: 'inherit',
              }}
            />
          </div>

          {isLowScore && (
            <div className="lbnote">
              <label style={{ fontWeight: 800, color: 'var(--hot)', display: 'block', marginBottom: 6 }}>
                ⚠️ Lý do chưa hài lòng / Điều mong muốn cải thiện cho lần hẹn sau (Bắt buộc vì điểm &lt; {threshold.toFixed(1)}):
              </label>
              <textarea
                rows={3}
                value={lowScoreReason}
                onChange={(e) => setLowScoreReason(e.target.value)}
                placeholder="Hãy chia sẻ thẳng thắn và chân thành để đối phương hiểu và chuẩn bị tốt hơn vào lần hẹn tới nhé..."
                style={{
                  width: '100%',
                  padding: 10,
                  borderRadius: 12,
                  border: '2px solid var(--hot)',
                  fontFamily: 'inherit',
                }}
              />
              <div style={{ fontSize: '0.78rem', marginTop: 4, fontWeight: 700 }}>
                💡 Lưu ý: Lý do này sẽ hiển thị công khai cho cả hai bạn trong Kho kỷ niệm.
              </div>
            </div>
          )}

          {error && (
            <div style={{ color: 'var(--hot)', fontWeight: 800 }}>{error}</div>
          )}

          <button
            type="submit"
            disabled={!check.valid || submitting}
            className="tactile-btn hot"
            style={{ width: '100%', padding: 14 }}
          >
            {submitting
              ? 'Đang lưu điểm...'
              : !check.valid
              ? `🔒 Vui lòng nhập lý do điểm thấp (< ${threshold.toFixed(1)}) để mở khóa`
              : '✅ Duyệt gửi đánh giá & Lưu vào Kho Kỷ Niệm'}
          </button>
        </form>
      </div>
    </div>
  );
}
