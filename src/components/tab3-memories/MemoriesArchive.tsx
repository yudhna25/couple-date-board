'use client';

import React, { useState } from 'react';
import { summarizeDateRatings } from '@/lib/ratings';
import { formatStageDuration, formatVnDateTime } from '@/lib/time';
import {
  DateEventLog,
  DatePlan,
  DateRating,
  INTIMACY_LABELS,
  PartnerId,
  PartnerProfile,
} from '@/types/domain';

interface MemoriesArchiveProps {
  dates: DatePlan[];
  ratings: DateRating[];
  eventLogs: DateEventLog[];
  partners: Record<PartnerId, PartnerProfile>;
  threshold: number;
  onRateDateClick: (date: DatePlan) => void;
  onAddRetroPhoto: (dateId: string, dataUrl: string, caption: string) => Promise<void>;
}

export function MemoriesArchive({
  dates,
  ratings,
  eventLogs,
  partners,
  threshold,
  onRateDateClick,
  onAddRetroPhoto,
}: MemoriesArchiveProps) {
  const [selectedDate, setSelectedDate] = useState<DatePlan | null>(null);
  const [retroCaption, setRetroCaption] = useState('');

  const memoryDates = dates.filter(
    (d) => d.status === 'archived' || d.status === 'pending_rating'
  );

  function handleRetroFile(dateId: string, e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      if (typeof reader.result === 'string') {
        await onAddRetroPhoto(
          dateId,
          reader.result,
          retroCaption.trim() || 'Ảnh kỷ niệm bổ sung sau buổi hẹn'
        );
        setRetroCaption('');
      }
    };
    reader.readAsDataURL(file);
  }

  return (
    <section aria-label="Kho kỷ niệm">
      <div style={{ marginBottom: 18 }}>
        <h2 className="display-title" style={{ fontSize: '2rem' }}>
          📸 Kho Kỷ Niệm (Memories Archive)
        </h2>
        <p style={{ color: 'var(--muted)', fontSize: '0.92rem' }}>
          Nơi đóng gói toàn bộ hành trình, ảnh selfie, câu trả lời thử thách, điểm trung bình cộng <code>(A + B) / 2</code> và hộp góp ý công khai khi điểm thấp.
        </p>
      </div>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fill, minmax(310px, 1fr))',
          gap: 18,
        }}
      >
        {memoryDates.map((date) => {
          const dRatings = ratings.filter((r) => r.dateId === date.id);
          const summary = summarizeDateRatings(dRatings, threshold);
          const dLogs = eventLogs.filter((l) => l.dateId === date.id);
          const firstPhoto = dLogs.find((l) => l.mediaUrl)?.mediaUrl;

          return (
            <div key={date.id} className="tactile-card" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                  {date.vibe && (
                    <span
                      style={{
                        padding: '3px 10px',
                        borderRadius: 999,
                        fontSize: '0.75rem',
                        fontWeight: 800,
                        background: 'var(--sun)',
                        color: '#221429',
                        border: '1.5px solid #221429',
                      }}
                    >
                      ✦ {INTIMACY_LABELS[date.vibe]}
                    </span>
                  )}
                  <span style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--muted)' }}>
                    {date.stages[0] ? formatVnDateTime(date.stages[0].startAt) : formatVnDateTime(date.createdAt)}
                  </span>
                </div>

                {/* Polaroid Frame */}
                <div
                  style={{
                    background: '#fff',
                    color: '#221429',
                    padding: '10px 10px 16px',
                    borderRadius: 16,
                    border: '2px solid #221429',
                    transform: 'rotate(-1.2deg)',
                    boxShadow: 'var(--shadow-sm)',
                    marginBottom: 14,
                    textAlign: 'center',
                  }}
                >
                  {firstPhoto ? (
                    <img
                      src={firstPhoto}
                      alt={date.title}
                      style={{ width: '100%', height: 150, objectFit: 'cover', borderRadius: 10 }}
                    />
                  ) : (
                    <div
                      style={{
                        height: 110,
                        borderRadius: 10,
                        background: 'linear-gradient(135deg, #FFD366 0%, #FC322A 100%)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontSize: '2.4rem',
                      }}
                    >
                      💑📸
                    </div>
                  )}
                  <div className="display-title" style={{ fontSize: '1.35rem', marginTop: 8 }}>
                    {date.title}
                  </div>
                </div>

                {/* Score Leaderboard Badge */}
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '10px 14px',
                    borderRadius: 16,
                    background: 'var(--bg)',
                    border: '2px solid var(--border)',
                  }}
                >
                  <div>
                    <div style={{ fontSize: '0.75rem', fontWeight: 800, color: 'var(--muted)' }}>
                      ĐIỂM TRUNG BÌNH CẶP ĐÔI
                    </div>
                    <div className="display-title tabular-nums" style={{ fontSize: '2.1rem' }}>
                      {summary.averageScore !== null
                        ? `${summary.averageScore.toFixed(2)} / 10`
                        : 'Chờ đủ 2 người chấm'}
                    </div>
                  </div>
                  <div className="tabular-nums" style={{ textAlign: 'right', fontSize: '0.82rem', fontWeight: 800 }}>
                    <div>
                      {partners.partner_a.displayName}:{' '}
                      {summary.partnerAScore !== null ? summary.partnerAScore.toFixed(1) : '—'}
                    </div>
                    <div>
                      {partners.partner_b.displayName}:{' '}
                      {summary.partnerBScore !== null ? summary.partnerBScore.toFixed(1) : '—'}
                    </div>
                  </div>
                </div>

                {/* Public Low-Score Feedback Box (.lbnote) */}
                {summary.publicLowScoreReasons.length > 0 && (
                  <div className="lbnote" data-testid="low-score-feedback-box">
                    <div style={{ fontWeight: 800, fontSize: '0.8rem', color: 'var(--hot)', marginBottom: 4 }}>
                      📌 GÓP Ý CÔNG KHAI ĐỂ LẦN SAU TỐT HƠN:
                    </div>
                    {summary.publicLowScoreReasons.map((item, idx) => (
                      <div key={idx} style={{ fontSize: '0.86rem', fontWeight: 700, marginTop: 4 }}>
                        • <strong>{partners[item.partnerId].displayName} ({item.score.toFixed(1)}đ):</strong> “{item.reason}”
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div style={{ display: 'flex', gap: 8, marginTop: 14 }}>
                <button
                  type="button"
                  onClick={() => setSelectedDate(date)}
                  className="tactile-btn ghost"
                  style={{ flex: 1 }}
                >
                  📖 Xem nhật ký ({dLogs.length})
                </button>
                <button
                  type="button"
                  onClick={() => onRateDateClick(date)}
                  className="tactile-btn"
                >
                  ⭐ Chấm điểm
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Memory Detail Sheet */}
      {selectedDate && (
        <div className="sheet-backdrop" role="dialog" aria-modal="true">
          <div className="sheet-modal">
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 14 }}>
              <h3 className="display-title" style={{ fontSize: '1.8rem' }}>
                📖 Nhật Ký Kỷ Niệm: {selectedDate.title}
              </h3>
              <button
                type="button"
                onClick={() => setSelectedDate(null)}
                className="tactile-btn ghost"
              >
                ✕ Đóng
              </button>
            </div>

            <h4 style={{ fontWeight: 800, marginBottom: 8 }}>1. Các chặng đã đi qua</h4>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 16 }}>
              {selectedDate.stages.map((st) => (
                <div
                  key={st.id}
                  style={{
                    padding: 10,
                    borderRadius: 14,
                    background: 'var(--bg)',
                    border: '1.5px solid var(--border)',
                  }}
                >
                  <strong>{st.title}</strong> · {st.locationName} ({formatStageDuration(st.startAt, st.endAt)})
                </div>
              ))}
            </div>

            <h4 style={{ fontWeight: 800, marginBottom: 8 }}>
              2. Khoảnh khắc & Câu trả lời từ Sự kiện ngẫu nhiên
            </h4>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 16 }}>
              {eventLogs
                .filter((l) => l.dateId === selectedDate.id)
                .map((log) => (
                  <div
                    key={log.id}
                    style={{
                      padding: 12,
                      borderRadius: 14,
                      background: 'var(--bg)',
                      border: '2px solid var(--border)',
                    }}
                  >
                    <div style={{ fontSize: '0.8rem', fontWeight: 800, color: 'var(--violet)' }}>
                      Thử thách: {log.promptText}
                    </div>
                    {log.answerText && (
                      <div style={{ fontWeight: 700, marginTop: 4 }}>💬 {log.answerText}</div>
                    )}
                    {log.mediaUrl && (
                      <img
                        src={log.mediaUrl}
                        alt="Kỷ niệm"
                        style={{
                          maxWidth: 220,
                          borderRadius: 12,
                          border: '2px solid #221429',
                          marginTop: 8,
                        }}
                      />
                    )}
                  </div>
                ))}
            </div>

            <h4 style={{ fontWeight: 800, marginBottom: 8 }}>3. Cảm nhận của hai người</h4>
            <div style={{ display: 'grid', gap: 8, marginBottom: 16 }}>
              {ratings
                .filter((r) => r.dateId === selectedDate.id)
                .map((r) => (
                  <div
                    key={r.id}
                    style={{
                      padding: 12,
                      borderRadius: 14,
                      background: 'var(--bg)',
                      border: '1.5px solid var(--border)',
                    }}
                  >
                    <strong>
                      {partners[r.partnerId].displayName} ({r.score.toFixed(1)}/10):
                    </strong>{' '}
                    {r.comment || 'Không có lời nhắn thêm.'}
                    {r.lowScoreReason && (
                      <div style={{ color: 'var(--hot)', fontWeight: 800, marginTop: 4 }}>
                        📌 Góp ý điểm thấp: “{r.lowScoreReason}”
                      </div>
                    )}
                  </div>
                ))}
            </div>

            <div
              style={{
                padding: 14,
                borderRadius: 16,
                background: 'var(--bg)',
                border: '2px dashed var(--border)',
              }}
            >
              <div style={{ fontWeight: 800, marginBottom: 6 }}>
                ➕ Bổ sung thêm ảnh kỷ niệm hậu kỳ
              </div>
              <input
                type="text"
                placeholder="Chú thích bức ảnh..."
                value={retroCaption}
                onChange={(e) => setRetroCaption(e.target.value)}
                style={{
                  width: '100%',
                  padding: 8,
                  borderRadius: 10,
                  border: '1.5px solid var(--border)',
                  marginBottom: 8,
                }}
              />
              <input
                type="file"
                accept="image/*"
                onChange={(e) => handleRetroFile(selectedDate.id, e)}
              />
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
