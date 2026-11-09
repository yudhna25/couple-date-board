'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { ACTIVITY_SIGNAL, ActivityClient, createActivityState, type ActivitySnapshot } from '@/lib/activity-client';
import type { ActivityView } from '@/lib/activity-types';
import type { PartnerId } from '@/types/domain';

export function useActivityFeed(viewerId: PartnerId, onBoardChange: () => void) {
  const [snapshot, setSnapshot] = useState<ActivitySnapshot>(() => ({
    ...createActivityState(), loading: true, loadingMore: false, markingRead: false,
    error: null, historyError: null, readError: null,
  }));
  const [toasts, setToasts] = useState<ActivityView[]>([]);
  const clientRef = useRef<ActivityClient | null>(null);
  const onBoardChangeRef = useRef(onBoardChange);
  onBoardChangeRef.current = onBoardChange;

  useEffect(() => {
    const available = () => document.visibilityState !== 'hidden' && navigator.onLine !== false;
    let active = available();
    const client = new ActivityClient({
      viewerId,
      onChange: setSnapshot,
      onToast: (events) => setToasts((queue) => [...queue, ...events]),
      onBoardChange: () => onBoardChangeRef.current(),
    });
    clientRef.current = client;
    const resume = () => {
      const next = available();
      if (next !== active) { active = next; client.setActive(next); }
      else if (next) client.refresh(true);
      if (!next) setToasts([]);
    };
    const signal = () => client.refresh();
    const workerMessage = (event: MessageEvent) => {
      if (event.data?.type === ACTIVITY_SIGNAL) signal();
    };
    client.start(active);
    document.addEventListener('visibilitychange', resume);
    window.addEventListener('focus', resume);
    window.addEventListener('online', resume);
    window.addEventListener('offline', resume);
    window.addEventListener(ACTIVITY_SIGNAL, signal);
    navigator.serviceWorker?.addEventListener('message', workerMessage);
    return () => {
      client.stop();
      clientRef.current = null;
      document.removeEventListener('visibilitychange', resume);
      window.removeEventListener('focus', resume);
      window.removeEventListener('online', resume);
      window.removeEventListener('offline', resume);
      window.removeEventListener(ACTIVITY_SIGNAL, signal);
      navigator.serviceWorker?.removeEventListener('message', workerMessage);
    };
  }, [viewerId]);

  const dismissToast = useCallback((id: string) => setToasts((queue) => queue.filter((event) => event.id !== id)), []);
  const refresh = useCallback(() => clientRef.current?.refresh(), []);
  const loadMore = useCallback(() => clientRef.current?.loadMore(), []);
  const markRead = useCallback((through?: string) => clientRef.current?.markRead(through), []);
  return { snapshot, toasts, dismissToast, refresh, loadMore, markRead };
}
