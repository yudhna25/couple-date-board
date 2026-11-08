'use client';

import React, { useState } from 'react';
import { ConfirmSheet } from '@/components/Sheet';
import { canMutateDate } from '@/lib/secret-guard';
import { formatVnDateTime, resolveDateState } from '@/lib/time';
import {
  DatePlan,
  INTIMACY_LABELS,
  PartnerId,
  PartnerProfile,
} from '@/types/domain';

interface CreatedDatesQueueProps {
  dates: DatePlan[];
  viewerId: PartnerId;
  partners: Record<PartnerId, PartnerProfile>;
  nowMs: number;
  onEditDate: (date: DatePlan) => void;
  onDeleteDate: (dateId: string) => Promise<void> | void;
}

export function CreatedDatesQueue({
  dates,
  viewerId,
  partners,
  nowMs,
  onEditDate,
  onDeleteDate,
}: CreatedDatesQueueProps) {
  const [confirmTarget, setConfirmTarget] = useState<DatePlan | null>(null);
  const [deleting, setDeleting] = useState(false);

  // Tab 2 shows all non-archived dates sorted by createdAt descending
  const upcomingQueue = [...dates]
    .filter((d) => d.status !== 'archived')
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));

  return (
    <section aria-label="Lịch sử cuộc hẹn đã tạo">
      <div style={{ marginBottom: 18 }}>
        <h2 className="display-title" style={{ fontSize: '2rem' }}>
          Lịch hẹn đã tạo
        </h2>
        <p style={{ color: 'var(--muted)', fontSize: '0.92rem' }}>
          Mới tạo nằm trên cùng. Lịch bí mật chỉ người lên kế hoạch được xem và sửa trước giờ mở khóa.
        </p>
      </div>

      {upcomingQueue.length === 0 ? (
        <div className="tactile-card" style={{ textAlign: 'center', padding: 32 }}>
          Chưa có lịch hẹn sắp tới nào trong hàng chờ.
        </div>
      ) : (
        <div style={{ display: 'grid', gap: 16 }}>
          {upcomingQueue.map((date) => {
            const state = resolveDateState(date, viewerId, nowMs);
            const mutable = canMutateDate(date, viewerId, nowMs);
            const creator = partners[date.creatorId];

            return (
              <div key={date.id} className="tactile-card">
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'flex-start',
                    flexWrap: 'wrap',
                    gap: 10,
                  }}
                >
                  <div>
                    <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 6 }}>
                      <span
                        style={{
                          padding: '3px 10px',
                          borderRadius: 999,
                          fontSize: '0.75rem',
                          fontWeight: 800,
                          background: date.visibility === 'secret' ? '#221429' : 'var(--sun)',
                          color: date.visibility === 'secret' ? '#FFD366' : '#221429',
                          border: '1.5px solid #221429',
                        }}
                      >
                        {date.visibility === 'secret' ? 'Bí mật' : 'Công khai'}
                      </span>
                      {!state.isSecretLocked && date.vibe && (
                        <span
                          style={{
                            padding: '3px 10px',
                            borderRadius: 999,
                            fontSize: '0.75rem',
                            fontWeight: 800,
                            background: 'var(--bg)',
                            border: '1.5px solid var(--border)',
                          }}
                        >
                          {INTIMACY_LABELS[date.vibe]}
                        </span>
                      )}
                      <span style={{ fontSize: '0.78rem', color: 'var(--muted)', fontWeight: 700 }}>
                        Tạo bởi {creator?.displayName || date.creatorId} lúc {formatVnDateTime(date.createdAt)}
                      </span>
                    </div>

                    <h3 className="display-title" style={{ fontSize: '1.5rem' }}>
                      {state.isSecretLocked ? 'Lịch hẹn bí mật' : date.title}
                    </h3>

                    {state.isSecretLocked ? (
                      <p style={{ fontSize: '0.88rem', color: 'var(--muted)', marginTop: 4 }}>
                        Mở khóa lúc <strong>{formatVnDateTime(date.revealAt!)}</strong>
                      </p>
                    ) : (
                      <p style={{ fontSize: '0.88rem', color: 'var(--muted)', marginTop: 4 }}>
                        Số chặng: <strong>{date.stages.length} chặng</strong>
                        {date.stages[0] && ` · Bắt đầu: ${formatVnDateTime(date.stages[0].startAt)}`}
                      </p>
                    )}
                  </div>

                  <div style={{ display: 'flex', gap: 8 }}>
                    {mutable ? (
                      <>
                        <button
                          type="button"
                          onClick={() => onEditDate(date)}
                          className="tactile-btn ghost"
                          style={{ padding: '7px 14px', fontSize: '0.84rem' }}
                        >
                          Sửa
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmTarget(date)}
                          className="tactile-btn ghost danger-text"
                          style={{ padding: '7px 14px', fontSize: '0.84rem' }}
                        >
                          Xóa
                        </button>
                      </>
                    ) : (
                      <span
                        style={{
                          fontSize: '0.8rem',
                          fontWeight: 800,
                          padding: '8px 12px',
                          borderRadius: 12,
                          background: 'var(--bg)',
                          border: '1.5px dashed var(--border)',
                        }}
                      >
                        Chỉ người lên kế hoạch được sửa
                      </span>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {confirmTarget && (
        <ConfirmSheet
          title="Xóa lịch hẹn này?"
          body={
            <>
              <p>
                <strong>{confirmTarget.title}</strong> cùng {confirmTarget.stages.length} chặng và danh sách việc cần
                làm sẽ bị xóa khỏi bảng của cả hai bạn.
              </p>
              <p className="confirm-note">Lỡ tay thì vẫn có 5 phút để bấm Hoàn tác.</p>
            </>
          }
          confirmLabel="Xóa lịch hẹn"
          busy={deleting}
          onCancel={() => setConfirmTarget(null)}
          onConfirm={async () => {
            setDeleting(true);
            try {
              await onDeleteDate(confirmTarget.id);
            } finally {
              setDeleting(false);
              setConfirmTarget(null);
            }
          }}
        />
      )}
    </section>
  );
}
