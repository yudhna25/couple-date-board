'use client';

import { Icon } from '@/components/Icon';
import React, { useEffect, useState } from 'react';
import { Portal } from '@/components/Portal';
import { formatActivityTimestamp } from '@/lib/activity-client';
import type { ActivityView } from '@/lib/activity-types';
import type { PartnerId, PartnerProfile } from '@/types/domain';
import { BellIcon } from './BellIcon';

interface ActivityToastsProps {
  events: ActivityView[];
  partners: Record<PartnerId, PartnerProfile>;
  paused: boolean;
  onDismiss: (id: string) => void;
  onOpen: (event: ActivityView) => void;
}

/** One quiet popup at a time. Mounting it never moves keyboard focus. */
export function ActivityToasts({ events, partners, paused, onDismiss, onOpen }: ActivityToastsProps) {
  const event = events[0];
  return event ? <Toast key={event.id} event={event} remaining={events.length - 1} partners={partners}
    paused={paused} onDismiss={onDismiss} onOpen={onOpen} /> : null;
}

function Toast({ event, remaining, partners, paused, onDismiss, onOpen }: Omit<ActivityToastsProps, 'events'> & {
  event: ActivityView; remaining: number;
}) {
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  useEffect(() => {
    if (paused || hovered || focused) return;
    const timer = window.setTimeout(() => onDismiss(event.id), 9000);
    return () => window.clearTimeout(timer);
  }, [event.id, paused, hovered, focused, onDismiss]);

  return (
    <Portal>
      <aside className="notification-toast-viewport" aria-label="Hoạt động mới" hidden={paused}>
        <div className="notification-toast" onMouseEnter={() => setHovered(true)} onMouseLeave={() => setHovered(false)}
          onFocusCapture={() => setFocused(true)} onBlurCapture={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget)) setFocused(false);
          }}>
          <span className="notification-toast-icon"><BellIcon size={20} /></span>
          <div className="notification-toast-content">
            <div role="status" aria-live="polite" aria-atomic="true">
              <span className="notification-eyebrow">{partners[event.actorId].displayName}</span>
              <p className="notification-message">{event.message}</p>
              <time dateTime={event.createdAt} className="notification-time">{formatActivityTimestamp(event.createdAt)}</time>
            </div>
            <div className="notification-toast-actions">
              <button type="button" className="notification-text-button" onClick={() => onOpen(event)}>Mở mục liên quan</button>
              {remaining > 0 && <span className="notification-time">Còn {remaining} hoạt động</span>}
            </div>
          </div>
          <button type="button" className="notification-close" aria-label="Đóng thông báo" onClick={() => onDismiss(event.id)}>
            <Icon name="close" size={16} strokeWidth={2.2} />
          </button>
        </div>
      </aside>
    </Portal>
  );
}
