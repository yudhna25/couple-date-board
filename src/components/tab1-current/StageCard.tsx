'use client';

import { InkBalloon } from '@/components/manga/InkBalloon';
import { Icon } from '@/components/Icon';
import React from 'react';
import { formatStageDuration } from '@/lib/time';
import { DateStage, PartnerId, STAGE_VIBE_LABELS } from '@/types/domain';

export interface StageCardProps {
  stage: DateStage;
  index: number;
  nowMs: number;
  viewerId: PartnerId;
  dateId: string;
  expanded: boolean;
  onToggleExpand: (stageId: string) => void;
  onToggleTodo: (dateId: string, stageId: string, todoId: string) => void;
}

/** One stage of the schedule: shared by the timeline list and the day story scenes. */
export function StageCard({ stage: st, index, nowMs, viewerId, dateId, expanded, onToggleExpand, onToggleTodo }: StageCardProps) {
  const startMs = Date.parse(st.startAt);
  const endMs = Date.parse(st.endAt);
  const isPast = nowMs >= endMs;
  const isNow = nowMs >= startMs && nowMs < endMs;
  const vibeMeta = STAGE_VIBE_LABELS[st.vibe] || STAGE_VIBE_LABELS.main;

  return (
    <div className={`st ${isNow ? 'now' : isPast ? 'past' : 'next'}`}>
      {isNow ? (
        <div className="pin" title="Đang diễn ra"><Icon name="pin" size={14} /></div>
      ) : (
        <div
          className="st-node"
          style={{
            borderColor: isPast ? 'var(--earth)' : vibeMeta.color,
            background: isPast ? 'var(--earth)' : 'var(--card)',
            color: isPast ? '#fff' : 'var(--ink)',
          }}
        >
          {isPast ? '✓' : index + 1}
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
            borderRadius: 'var(--world-radius-99px)',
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
              borderRadius: 'var(--world-radius-99px)',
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

      <StageTodos stage={st} viewerId={viewerId} dateId={dateId} expanded={expanded}
        onToggleExpand={onToggleExpand} onToggleTodo={onToggleTodo} />
    </div>
  );
}

export function StageTodos({
  stage: st, viewerId, dateId, expanded, onToggleExpand, onToggleTodo, inkSeed,
}: Omit<StageCardProps, 'nowMs' | 'index'> & { inkSeed?: number }) {
  if (!st.todos?.length) return null;

  const inked = inkSeed !== undefined;
  const toggle = (
    <button
      type="button"
      onClick={() => onToggleExpand(st.id)}
      className={inked ? 'manga-todo-toggle' : 'tactile-btn ghost more'}
      style={inked ? undefined : { padding: '6px 12px', fontSize: '0.8rem' }}
      aria-expanded={inked ? expanded : undefined}
    >
      {expanded
        ? `▲ Thu gọn việc cần làm (${st.todos.length})`
        : `▼ Xem việc cần làm (${st.todos.length})`}
    </button>
  );

  const items = expanded && (
    <div
      className={inked ? 'manga-todo-items' : 'det'}
      style={inked ? undefined : {
        marginTop: 10,
        padding: 12,
        borderRadius: 'var(--world-radius-16px)',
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
              onChange={() => onToggleTodo(dateId, st.id, todo.id)}
              style={{ width: 18, height: 18 }}
            />
            <span
              style={{
                textDecoration: checked ? 'line-through' : 'none',
                opacity: checked && !inked ? 0.65 : 1,
              }}
            >
              {todo.text}
            </span>
          </label>
        );
      })}
    </div>
  );

  return inked ? (
    <InkBalloon kind="cloud" seed={inkSeed} className="manga-panel-cloud" options={{ tail: [22, -7], curveHeight: 48 }}>
      {toggle}{items}
    </InkBalloon>
  ) : <div>{toggle}{items}</div>;
}
