'use client';

import { CoupleArt } from '@/components/CoupleArt';

import React, { useState } from 'react';
import {
  formatStageDuration,
  formatVnDateTime,
  getSortedStages,
  resolveDateState,
} from '@/lib/time';
import {
  DatePlan,
  PartnerId,
  STAGE_VIBE_LABELS,
} from '@/types/domain';

interface LiveTimelineProps {
  date: DatePlan;
  viewerId: PartnerId;
  nowMs: number;
  onToggleTodo: (dateId: string, stageId: string, todoId: string) => void;
}

export function LiveTimeline({
  date,
  viewerId,
  nowMs,
  onToggleTodo,
}: LiveTimelineProps) {
  const [expandedStageIds, setExpandedStageIds] = useState<Record<string, boolean>>({});
  const state = resolveDateState(date, viewerId, nowMs);

  function toggleExpand(stageId: string) {
    setExpandedStageIds((prev) => ({ ...prev, [stageId]: !prev[stageId] }));
  }

  if (state.isSecretLocked) {
    return (
      <div className="brief" data-testid="secret-lock-brief">
        <CoupleArt art="shy" decorative style={{ width: 120, height: 'auto', margin: '0 auto 8px', display: 'block' }} />
        <h3 className="display-title" style={{ fontSize: '1.65rem', marginBottom: 6 }}>
          Kế hoạch đang được giữ kín
        </h3>
        <p style={{ fontWeight: 700, color: 'var(--muted)' }}>
          Mở khóa tự động lúc <strong>{formatVnDateTime(date.revealAt!)}</strong> (GMT+7)
        </p>
        <p style={{ fontSize: '0.86rem', marginTop: 8, opacity: 0.85 }}>
          Đúng giây mở khóa, ổ khóa sẽ tự động bung ra và lộ diện toàn bộ hành trình các chặng!
        </p>
      </div>
    );
  }

  const stages = getSortedStages(date.stages || []);

  return (
    <div className="tl" aria-label="Timeline hành trình buổi hẹn">
      {stages.map((st, idx) => {
        const startMs = Date.parse(st.startAt);
        const endMs = Date.parse(st.endAt);
        const isPast = nowMs >= endMs;
        const isNow = nowMs >= startMs && nowMs < endMs;
        const vibeMeta = STAGE_VIBE_LABELS[st.vibe] || STAGE_VIBE_LABELS.main;
        const isExpanded = Boolean(expandedStageIds[st.id]);

        return (
          <div key={st.id} className={`st ${isNow ? 'now' : isPast ? 'past' : 'next'}`}>
            {isNow ? (
              <div className="pin" title="Đang diễn ra"><svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><path d="M12 21s-6.5-6.2-6.5-11a6.5 6.5 0 0 1 13 0c0 4.8-6.5 11-6.5 11z" fill="currentColor" /><circle cx="12" cy="10" r="2.4" fill="var(--hot)" /></svg></div>
            ) : (
              <div
                className="st-node"
                style={{
                  borderColor: isPast ? 'var(--earth)' : vibeMeta.color,
                  background: isPast ? 'var(--earth)' : 'var(--card)',
                  color: isPast ? '#fff' : 'var(--ink)',
                }}
              >
                {isPast ? '✓' : idx + 1}
              </div>
            )}

            {isNow && <div className="here-badge">Hai đứa đang ở đây</div>}

            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: 8,
                marginBottom: 6,
              }}
            >
              <span
                className="tabular-nums"
                style={{ fontWeight: 800, fontSize: '0.86rem', color: 'var(--muted)' }}
              >
                {formatStageDuration(st.startAt, st.endAt)}
              </span>

              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 4,
                  padding: '3px 10px',
                  borderRadius: 999,
                  fontSize: '0.78rem',
                  fontWeight: 800,
                  background: vibeMeta.color,
                  color: '#221429',
                  border: '1.5px solid #221429',
                }}
              >
                {vibeMeta.icon} {vibeMeta.label}
              </span>
            </div>

            <h3 className="display-title" style={{ fontSize: '1.45rem', marginBottom: 6 }}>
              {st.title}
            </h3>

            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                gap: 8,
                alignItems: 'center',
                marginBottom: 8,
              }}
            >
              <span style={{ fontWeight: 700, fontSize: '0.9rem' }}>
                {st.locationName}
              </span>
              {st.mapUrl && (
                <a
                  href={st.mapUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="tactile-btn ghost"
                  style={{ padding: '4px 10px', fontSize: '0.76rem', textDecoration: 'none' }}
                >
                  Mở bản đồ
                </a>
              )}
              {st.dresscode && (
                <span
                  style={{
                    fontSize: '0.78rem',
                    fontWeight: 700,
                    padding: '3px 10px',
                    borderRadius: 999,
                    background: 'var(--bg)',
                    border: '1.5px solid var(--border)',
                  }}
                >
                  Dresscode: {st.dresscode}
                </span>
              )}
            </div>

            {st.description && (
              <p style={{ fontSize: '0.9rem', opacity: 0.9, marginBottom: 10 }}>
                {st.description}
              </p>
            )}

            {st.todos && st.todos.length > 0 && (
              <div>
                <button
                  type="button"
                  onClick={() => toggleExpand(st.id)}
                  className="tactile-btn ghost more"
                  style={{ padding: '6px 12px', fontSize: '0.8rem' }}
                >
                  {isExpanded
                    ? `▲ Thu gọn việc cần làm (${st.todos.length})`
                    : `▼ Xem việc cần làm (${st.todos.length})`}
                </button>

                {isExpanded && (
                  <div
                    className="det"
                    style={{
                      marginTop: 10,
                      padding: 12,
                      borderRadius: 16,
                      background: 'var(--bg)',
                      border: '2px solid var(--border)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 8,
                    }}
                  >
                    {st.todos.map((todo) => {
                      const checked =
                        viewerId === 'partner_a' ? todo.doneByA : todo.doneByB;
                      return (
                        <label
                          key={todo.id}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: 10,
                            cursor: 'pointer',
                            fontWeight: 700,
                            fontSize: '0.88rem',
                          }}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => onToggleTodo(date.id, st.id, todo.id)}
                            style={{ width: 18, height: 18 }}
                          />
                          <span
                            style={{
                              textDecoration: checked ? 'line-through' : 'none',
                              opacity: checked ? 0.65 : 1,
                            }}
                          >
                            {todo.text}
                          </span>
                        </label>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
