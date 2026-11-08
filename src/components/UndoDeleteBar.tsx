'use client';

import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Portal } from '@/components/Portal';
import { PartnerId, PartnerProfile, TrashedDate } from '@/types/domain';

const UNDO_WINDOW_MS = 5 * 60 * 1000;

interface UndoDeleteBarProps {
  /** Recently deleted dates, with remainingMs measured by the server at `receivedAt`. */
  items: TrashedDate[];
  receivedAt: number;
  viewerId: PartnerId;
  partners: Record<PartnerId, PartnerProfile>;
  onUndo: (id: string) => Promise<void>;
}

function mmss(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
}

/**
 * "Đã xóa … · Hoàn tác 4:59". Lives above the tab bar for the whole 5-minute window, counting down by
 * the second. Both partners see it, so either can rescue a date the other deleted by mistake.
 */
export function UndoDeleteBar({ items, receivedAt, viewerId, partners, onUndo }: UndoDeleteBarProps) {
  const [now, setNow] = useState(() => Date.now());
  const [busy, setBusy] = useState<string | null>(null);
  const [hidden, setHidden] = useState<Set<string>>(new Set());
  const stackRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!items.length) return;
    // Tick on the second boundary so the digits change together with a real clock.
    let id: ReturnType<typeof setTimeout>;
    const tick = () => {
      setNow(Date.now());
      id = setTimeout(tick, 1000 - (Date.now() % 1000) + 5);
    };
    tick();
    return () => clearTimeout(id);
  }, [items.length]);

  const visible = items
    .map((t) => ({ ...t, left: t.remainingMs - (now - receivedAt) }))
    .filter((t) => t.left > 0 && !hidden.has(t.id))
    .slice(0, 3);

  // Publish the stack height so the toast and the create button can sit above it.
  const count = visible.length;
  useLayoutEffect(() => {
    const el = stackRef.current;
    const root = document.documentElement;
    if (!el || !count) {
      root.style.removeProperty('--undo-h');
      return;
    }
    const ro = new ResizeObserver(() => root.style.setProperty('--undo-h', `${el.offsetHeight + 10}px`));
    ro.observe(el);
    return () => {
      ro.disconnect();
      root.style.removeProperty('--undo-h');
    };
  }, [count]);

  if (!visible.length) return null;

  return (
    <Portal>
      <div ref={stackRef} className="undo-stack" role="region" aria-label="Lịch hẹn vừa xóa">
        {visible.map((t) => {
          const who =
            t.deletedBy && t.deletedBy !== viewerId ? `${partners[t.deletedBy]?.displayName || 'Người ấy'} vừa xóa` : 'Đã xóa';
          const label = mmss(t.left);
          return (
            <div key={t.id} className="undo-bar">
              <div className="undo-text">
                <span className="undo-who">{who}</span>
                <strong className="undo-title">{t.title}</strong>
              </div>
              <button
                type="button"
                className="tactile-btn undo-btn"
                disabled={busy === t.id}
                aria-label={`Hoàn tác xóa ${t.title}, còn ${label}`}
                onClick={async () => {
                  setBusy(t.id);
                  try {
                    await onUndo(t.id);
                  } finally {
                    setBusy(null);
                  }
                }}
              >
                {busy === t.id ? 'Đang lấy lại…' : 'Hoàn tác'}
                <span className="undo-time tabular-nums" aria-hidden="true">
                  {label}
                </span>
              </button>
              <button
                type="button"
                className="undo-close"
                aria-label="Ẩn thông báo này"
                onClick={() => setHidden((prev) => new Set(prev).add(t.id))}
              >
                <svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true">
                  <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
                </svg>
              </button>
              <span
                className="undo-meter"
                aria-hidden="true"
                style={{ transform: `scaleX(${Math.max(0, t.left / UNDO_WINDOW_MS)})` }}
              />
            </div>
          );
        })}
      </div>
    </Portal>
  );
}
