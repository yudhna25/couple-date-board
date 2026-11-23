'use client';

import { Icon } from '@/components/Icon';
import { useArtStyle } from '@/components/ArtWorldProvider';
import { gothicSound } from '@/components/gothic/sound';
import { thornPath, wave } from '@/components/gothic/thorns';
import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Portal } from '@/components/Portal';
import { PartnerId, PartnerProfile, TrashedDate } from '@/types/domain';

const UNDO_WINDOW_MS = 5 * 60 * 1000;
const wick = thornPath(wave([300, 7], [0, 7], 1.2, 6), { steps: 120, every: 8, len: 3.2 });

// The same date can be restored and deleted again; each deletion is a new notice.
function deletionKey(item: TrashedDate): string {
  return `${item.id}:${item.deletedAt}`;
}

function timeLeft(item: TrashedDate, now: number, receivedAt: number): number {
  return Math.min(UNDO_WINDOW_MS, item.remainingMs) - Math.max(0, now - receivedAt);
}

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
  const gothic = useArtStyle() === 'gothic';
  const burning = useRef<string | null>(null);
  const seenKeys = useRef<Set<string> | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [busy, setBusy] = useState<Set<string>>(new Set());
  const busyRef = useRef<Set<string>>(new Set());
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [hidden, setHidden] = useState<Set<string>>(new Set());
  const stackRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!items.length) return;
    let id: ReturnType<typeof setTimeout> | undefined;
    const tick = () => {
      const time = Date.now();
      setNow(time);
      // Each server-measured remainder has its own second boundary and expiry.
      let nextTick = Infinity;
      for (const item of items) {
        const left = timeLeft(item, time, receivedAt);
        if (left > 0) nextTick = Math.min(nextTick, left % 1000 || 1000);
      }
      if (Number.isFinite(nextTick)) id = setTimeout(tick, Math.max(1, Math.ceil(nextTick)));
    };
    tick();
    return () => clearTimeout(id);
  }, [items, receivedAt]);

  const active = items
    .map((t) => ({ ...t, left: timeLeft(t, now, receivedAt) }))
    .filter((t) => t.left > 0 && !hidden.has(deletionKey(t)));
  const visible = gothic ? active.slice(0, 1) : active.slice(0, 3);
  const moreCount = gothic ? Math.max(0, active.length - 1) : 0;

  const wickKey = gothic && visible[0] ? deletionKey(visible[0]) : null;
  useEffect(() => {
    // Establish baseline on mount (or first server snapshot) so existing trash items never strike a match.
    if (seenKeys.current === null && (items.length > 0 || receivedAt > 0)) {
      seenKeys.current = new Set(items.map(deletionKey));
    }
    const seen = seenKeys.current;
    const isNew = wickKey !== null && seen !== null && !seen.has(wickKey);
    if (seen) {
      for (const item of items) seen.add(deletionKey(item));
    }
    if (wickKey === burning.current) return;
    if (burning.current && !wickKey && gothic) gothicSound.play('snuff');
    if (wickKey) {
      if (isNew) gothicSound.play('del');
      else if (!burning.current) gothicSound.play('del', 1);
    }
    burning.current = wickKey;
  }, [gothic, wickKey, items, receivedAt]);
  useEffect(() => {
    if (!gothic) return;
    return () => {
      gothicSound.stopWick();
      burning.current = null;
    };
  }, [gothic]);

  // Publish the stack height so the toast and the create button can sit above it.
  const count = visible.length;
  useLayoutEffect(() => {
    const el = stackRef.current;
    const root = document.documentElement;
    if (!el || !count) {
      root.style.removeProperty('--undo-h');
      return;
    }
    root.style.setProperty('--undo-h', `${el.offsetHeight + 10}px`);
    const ro = new ResizeObserver(() => root.style.setProperty('--undo-h', `${el.offsetHeight + 10}px`));
    ro.observe(el);
    return () => {
      ro.disconnect();
      root.style.removeProperty('--undo-h');
    };
  }, [count]);

  async function undo(item: TrashedDate) {
    const key = deletionKey(item);
    if (busyRef.current.has(key) || timeLeft(item, Date.now(), receivedAt) <= 0) return;
    busyRef.current.add(key);
    setBusy(new Set(busyRef.current));
    setErrors((previous) => {
      const next = { ...previous };
      delete next[key];
      return next;
    });
    try {
      await onUndo(item.id);
      if (gothic) {
        const extinguish = burning.current === key;
        gothicSound.play('undo', Number(extinguish));
        if (extinguish) burning.current = null;
      }
      setHidden((previous) => new Set(previous).add(key));
    } catch (error) {
      setErrors((previous) => ({
        ...previous,
        [key]: error instanceof Error && error.message ? error.message : 'Chưa lấy lại được. Thử lại trước khi hết giờ nhé.',
      }));
    } finally {
      busyRef.current.delete(key);
      setBusy(new Set(busyRef.current));
    }
  }

  if (!visible.length) return null;

  return (
    <Portal>
      <div ref={stackRef} className="undo-stack couple-details" role="region" aria-label="Lịch hẹn và kỷ niệm vừa xóa">
        {visible.map((t) => {
          const key = deletionKey(t);
          const noun = t.kind === 'memory' ? 'kỷ niệm' : 'lịch hẹn';
          const who =
            t.deletedBy && t.deletedBy !== viewerId ? `${partners[t.deletedBy]?.displayName || 'Người ấy'} vừa xóa ${noun}` : `Đã xóa ${noun}`;
          const label = mmss(t.left);
          return (
            <div key={key} className="undo-bar" aria-busy={busy.has(key)}>
              <div className="undo-text">
                <span className="undo-who">
                  {who}
                  {gothic && moreCount > 0 && (
                    <span className="gothic-undo-more" aria-label={`còn ${moreCount} mục nữa`}>+{moreCount}</span>
                  )}
                </span>
                <strong className="undo-title">{t.title}</strong>
              </div>
              <button
                type="button"
                className="tactile-btn undo-btn"
                disabled={busy.has(key)}
                aria-label={`Hoàn tác xóa ${noun} ${t.title}, còn ${label}`}
                onClick={() => void undo(t)}
              >
                {busy.has(key) ? 'Đang lấy lại…' : 'Hoàn tác'}
                <span className="undo-time tabular-nums" aria-hidden="true">
                  {label}
                </span>
              </button>
              <button
                type="button"
                className="undo-close"
                aria-label="Ẩn thông báo này"
                disabled={busy.has(key)}
                onClick={() => setHidden((prev) => new Set(prev).add(key))}
              >
                <Icon name="close" size={14} />
              </button>
              {errors[key] && <p className="undo-error" role="alert">{errors[key]}</p>}
              {gothic ? (
                <div className="gothic-wick" aria-hidden="true">
                  <svg viewBox="0 0 300 14" preserveAspectRatio="none">
                    <path className="gothic-wick-ash" d={wick} />
                    <path d={wick} pathLength="1" strokeDasharray="1 1" strokeDashoffset={t.left / UNDO_WINDOW_MS - 1} />
                  </svg>
                  <span className="gothic-wick-ember" style={{ left: `${t.left / UNDO_WINDOW_MS * 100}%` }} />
                </div>
              ) : <span
                className="undo-meter"
                aria-hidden="true"
                style={{ transform: `scaleX(${Math.min(1, Math.max(0, t.left / UNDO_WINDOW_MS))})` }}
              />}
            </div>
          );
        })}
      </div>
    </Portal>
  );
}
