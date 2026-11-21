'use client';

import { WorldFrame } from '@/components/WorldFrame';
import { useArtStyle } from '@/components/ArtWorldProvider';
import { reducedMotion } from '@/components/gothic/motion';
import { gothicSound } from '@/components/gothic/sound';
import { Icon } from '@/components/Icon';
import { Portal } from '@/components/Portal';
import React, { useCallback, useEffect, useId, useRef, useState } from 'react';

interface SheetProps {
  /** Visible heading; also names the dialog for screen readers. */
  title: React.ReactNode;
  /** Omit to make the sheet non-dismissable (no Esc, no close button, no backdrop click). */
  onClose?: () => void;
  maxWidth?: number;
  /** Extra content placed beside the title, e.g. a status pill. */
  aside?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  /** The full-page entry gate sits directly under the app root. */
  inline?: boolean;
  /** Triggers the same close path after a successful save. */
  dismiss?: boolean;
}

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

function updateHeldChoice(event: React.PointerEvent<HTMLDivElement>) {
  if (!event.isPrimary || event.pointerType === 'mouse' || !(event.target instanceof Element)) return;
  // Touch does not reliably apply :active to radio labels during a hold.
  event.target.closest('label.chip, .gothic-pin-partners label')
    ?.toggleAttribute('data-gothic-held', event.type === 'pointerdown');
}

/**
 * Bottom sheet on phones, centred card on wider screens.
 * Traps focus, closes on Esc, restores focus to the opener, and locks page scroll.
 */
export function Sheet({ title, onClose, maxWidth = 640, aside, children, className, inline, dismiss }: SheetProps) {
  const gothic = useArtStyle() === 'gothic';
  const titleId = useId();
  const panelRef = useRef<HTMLDivElement | null>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const [closing, setClosing] = useState(false);
  const closeTimer = useRef<number | undefined>(undefined);

  // Play the exit animation, then tell the parent. Reduced motion closes at once.
  const requestClose = useCallback(() => {
    if (!onCloseRef.current || closeTimer.current !== undefined) return;
    if (gothic ? reducedMotion() : window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      onCloseRef.current();
      return;
    }
    setClosing(true);
    closeTimer.current = window.setTimeout(() => {
      closeTimer.current = undefined;
      onCloseRef.current?.();
    }, gothic ? 200 : 320);
  }, [gothic]);
  const requestCloseRef = useRef(requestClose);
  requestCloseRef.current = requestClose;

  useEffect(() => {
    if (gothic && !inline) gothicSound.play('cloth');
  }, [gothic, inline]);

  useEffect(() => {
    if (dismiss) requestCloseRef.current();
  }, [dismiss]);

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    const panel = panelRef.current;
    const prevOverflow = document.documentElement.style.overflow;
    document.documentElement.style.overflow = 'hidden';

    // Land on the first real field, not the close button, so typing can start immediately.
    const first =
      panel?.querySelector<HTMLElement>('[data-autofocus]') ||
      Array.from(panel?.querySelectorAll<HTMLElement>(FOCUSABLE) || []).find(
        (el) => !el.classList.contains('sheet-close')
      );
    (first || panel)?.focus({ preventScroll: true });

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && onCloseRef.current) {
        e.stopPropagation();
        requestCloseRef.current();
        return;
      }
      if (e.key !== 'Tab' || !panel) return;
      const items = Array.from(panel.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
        (el) => el.offsetParent !== null
      );
      if (items.length === 0) {
        e.preventDefault();
        return;
      }
      const firstEl = items[0];
      const lastEl = items[items.length - 1];
      if (e.shiftKey && document.activeElement === firstEl) {
        e.preventDefault();
        lastEl.focus();
      } else if (!e.shiftKey && document.activeElement === lastEl) {
        e.preventDefault();
        firstEl.focus();
      }
    };
    document.addEventListener('keydown', onKey);

    return () => {
      document.removeEventListener('keydown', onKey);
      window.clearTimeout(closeTimer.current);
      document.documentElement.style.overflow = prevOverflow;
      opener?.focus?.({ preventScroll: true });
    };
  }, []);

  const sheet = (
    <div
      className={`sheet-backdrop ${closing ? 'is-closing' : ''}`}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) requestClose();
      }}
    >
      <div
        ref={panelRef}
        className={`sheet-modal ${className || ''}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        inert={gothic && closing ? true : undefined}
        onPointerDown={gothic ? updateHeldChoice : undefined}
        onPointerUp={gothic ? updateHeldChoice : undefined}
        onPointerCancel={gothic ? updateHeldChoice : undefined}
        onLostPointerCapture={gothic ? updateHeldChoice : undefined}
        style={{ maxWidth }}
      >
        <div className="sheet-head" style={{ position: 'relative' }}>
          <WorldFrame part="sheet-head" />
          <h2 id={titleId} className="display-title sheet-title">
            {title}
          </h2>
          {aside}
          {onClose && (
            <button type="button" className="sheet-close" onClick={requestClose} aria-label="Đóng">
              <Icon name="close" size={18} />
            </button>
          )}
        </div>
        {children}
      </div>
    </div>
  );
  return inline ? sheet : <Portal>{sheet}</Portal>;
}

interface ConfirmSheetProps {
  title: string;
  body: React.ReactNode;
  confirmLabel: string;
  cancelLabel?: string;
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmSheet({
  title,
  body,
  confirmLabel,
  cancelLabel = 'Giữ lại',
  busy,
  onConfirm,
  onCancel,
}: ConfirmSheetProps) {
  return (
    <Sheet title={title} onClose={onCancel} maxWidth={440}>
      <div className="confirm-body">{body}</div>
      <div className="sheet-actions">
        <button type="button" className="tactile-btn ghost" onClick={onCancel} data-autofocus>
          {cancelLabel}
        </button>
        <button type="button" className="tactile-btn danger" onClick={onConfirm} disabled={busy}>
          {busy ? 'Đang xóa…' : confirmLabel}
        </button>
      </div>
    </Sheet>
  );
}
