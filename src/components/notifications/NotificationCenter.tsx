'use client';

import React, { useId, useState } from 'react';
import { Sheet } from '@/components/Sheet';
import { compareActivityIds, formatActivityTimestamp } from '@/lib/activity-client';
import type { ActivityView } from '@/lib/activity-types';
import type { PartnerId, PartnerProfile } from '@/types/domain';
import { ActivityToasts } from './ActivityToasts';
import { BellIcon } from './BellIcon';
import { PushSettings } from './PushSettings';
import { useActivityFeed } from './useActivityFeed';

export interface NotificationCenterProps {
  viewerId: PartnerId;
  partners: Record<PartnerId, PartnerProfile>;
  onBoardChange: () => void;
  onNavigate: (tab: 'tab1' | 'tab2' | 'tab3' | 'tab4' | 'tab5', dateId?: string) => void;
}

/** Mount as a header child; the parent imports src/styles/notifications.css once. */
export function NotificationCenter(props: NotificationCenterProps) {
  // A keyed boundary drops the previous person's badge, history, requests and popup queue together.
  return <ViewerNotificationCenter key={props.viewerId} {...props} />;
}

function ViewerNotificationCenter({ viewerId, partners, onBoardChange, onNavigate }: NotificationCenterProps) {
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const { snapshot, toasts, dismissToast, refresh, loadMore, markRead } = useActivityFeed(viewerId, onBoardChange);
  const { unreadCount } = snapshot;
  const openEvent = (event: ActivityView) => {
    void markRead(event.id);
    dismissToast(event.id);
    setOpen(false);
    onNavigate(event.destination, event.dateId);
  };

  return (
    <div className="notification-center">
      <button type="button" className="notification-bell" aria-haspopup="dialog" aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        aria-label={`Thông báo${unreadCount ? `, ${unreadCount} chưa đọc` : ''}${snapshot.error ? ', chưa cập nhật được' : ''}`}
        onClick={() => { setOpen(true); refresh(); }}>
        <BellIcon />
        {unreadCount > 0 && <span className="notification-badge" aria-hidden="true">{unreadCount > 99 ? '99+' : unreadCount}</span>}
        {snapshot.error && <span className="notification-connection-dot" aria-hidden="true" />}
      </button>

      {open && (
        <Sheet title="Chuyện mới của hai đứa" onClose={() => setOpen(false)} maxWidth={560} className="notification-sheet">
          <div id={panelId}>
            <div className="notification-history-tools">
              <p className="notification-subtitle">{partners[viewerId].displayName} · {unreadCount ? `${unreadCount} chưa đọc` : 'Đã đọc hết'}</p>
              <button type="button" className="notification-text-button"
                disabled={!snapshot.initialized || unreadCount === 0 || snapshot.markingRead}
                onClick={() => { void markRead(); }}>
                {snapshot.markingRead ? 'Đang đánh dấu…' : 'Đọc tất cả'}
              </button>
            </div>
            <p className="notification-history-note">Lịch sử chung, dấu đã đọc riêng cho mỗi người. Giờ GMT+7.</p>

            {snapshot.error && <Notice message={snapshot.error} onRetry={refresh} />}
            {snapshot.readError && <Notice message={snapshot.readError} onRetry={() => { void markRead(); }} />}
            {snapshot.loading && <p className="notification-empty" role="status">Đang lấy chuyện mới…</p>}
            {!snapshot.loading && !snapshot.error && snapshot.events.length === 0 && (
              <div className="notification-empty"><BellIcon size={28} /><p>Chưa có hoạt động nào.</p><span>Chuyện mới của hai đứa sẽ được giữ ở đây.</span></div>
            )}

            <ol className="notification-history" aria-label="Lịch sử hoạt động" aria-busy={snapshot.loading}>
              {snapshot.events.map((event) => {
                const unread = event.actorId !== viewerId && compareActivityIds(event.id, snapshot.readCursor) > 0;
                const actor = partners[event.actorId];
                return (
                  <li key={event.id} className={unread ? 'is-unread' : ''}>
                    <button type="button" className="notification-history-item" onClick={() => openEvent(event)}>
                      <span className={`notification-actor ${event.actorId === 'partner_b' ? 'is-b' : ''}`} aria-hidden="true">
                        {actor.displayName.trim().charAt(0).toLocaleUpperCase('vi-VN') || '♡'}
                      </span>
                      <span className="notification-history-content">
                        <span className="notification-eyebrow">{event.actorId === viewerId ? `${actor.displayName} · Bạn` : actor.displayName}
                          {unread && <span className="notification-unread-dot"><span className="visually-hidden">Chưa đọc</span></span>}
                        </span>
                        <span className="notification-message">{event.message}</span>
                        <time dateTime={event.createdAt} className="notification-time">{formatActivityTimestamp(event.createdAt)}</time>
                      </span>
                      <span className="notification-open-arrow" aria-hidden="true">↗</span>
                    </button>
                  </li>
                );
              })}
            </ol>
            {snapshot.historyError && <Notice message={snapshot.historyError} onRetry={() => { void loadMore(); }} />}
            {snapshot.nextBefore && (
              <button type="button" className="notification-button notification-more" disabled={snapshot.loadingMore}
                onClick={() => { void loadMore(); }}>
                {snapshot.loadingMore ? 'Đang lấy lịch sử…' : 'Xem hoạt động trước đó'}
              </button>
            )}
            <PushSettings viewerId={viewerId} viewerName={partners[viewerId].displayName} />
          </div>
        </Sheet>
      )}

      <ActivityToasts events={toasts} partners={partners} paused={open} onDismiss={dismissToast} onOpen={openEvent} />
    </div>
  );
}

function Notice({ message, onRetry }: { message: string; onRetry: () => void }) {
  return <div className="notification-notice" role="status"><p>{message}</p>
    <button type="button" className="notification-text-button" onClick={onRetry}>Thử lại</button></div>;
}
