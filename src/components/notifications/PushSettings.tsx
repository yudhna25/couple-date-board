'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import type { PartnerId } from '@/types/domain';

interface PushConfig { configured: boolean; publicKey: string | null }
interface DeviceState { supported: boolean; needsHomeScreen: boolean; permission: NotificationPermission | 'unsupported' }
// A browser subscription alone cannot prove that the session-bound POST succeeded.
// Remember only successful saves in this page's lifetime; reload offers an explicit reconnect.
const confirmedEndpoints = new Map<PartnerId, string>();

function deviceState(): DeviceState {
  const ios = /iPad|iPhone|iPod/.test(navigator.userAgent)
    || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const standalone = window.matchMedia('(display-mode: standalone)').matches
    || Boolean((navigator as Navigator & { standalone?: boolean }).standalone);
  return {
    supported: window.isSecureContext && 'Notification' in window && 'serviceWorker' in navigator && 'PushManager' in window,
    needsHomeScreen: ios && !standalone,
    permission: 'Notification' in window ? Notification.permission : 'unsupported',
  };
}

function applicationServerKey(value: string): ArrayBuffer {
  const normalized = value.replace(/-/g, '+').replace(/_/g, '/');
  const raw = atob(normalized + '='.repeat((4 - normalized.length % 4) % 4));
  const key = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) key[i] = raw.charCodeAt(i);
  return key.buffer;
}

async function pushRequest(signal: AbortSignal, init?: RequestInit): Promise<unknown> {
  const response = await fetch('/api/push', { ...init, signal, credentials: 'same-origin', cache: 'no-store' });
  const body = await response.json().catch(() => null);
  if (!response.ok) throw new Error(body && typeof body.error === 'string' ? body.error : 'Chưa lưu được cài đặt thông báo. Thử lại nhé.');
  return body;
}

function waitForActive(registration: ServiceWorkerRegistration, signal: AbortSignal): Promise<void> {
  if (registration.active) return Promise.resolve();
  const worker = registration.installing ?? registration.waiting;
  if (!worker) return Promise.reject(new Error('Chưa sẵn sàng nhận thông báo. Thử lại nhé.'));
  return new Promise((resolve, reject) => {
    const finish = (error?: Error) => {
      clearTimeout(timer);
      worker.removeEventListener('statechange', changed);
      signal.removeEventListener('abort', aborted);
      if (error) reject(error); else resolve();
    };
    const changed = () => {
      if (worker.state === 'activated') finish();
      else if (worker.state === 'redundant') finish(new Error('Chưa khởi động được thông báo. Thử lại nhé.'));
    };
    const aborted = () => finish(new DOMException('Aborted', 'AbortError'));
    const timer = setTimeout(() => finish(new Error('Đăng ký thông báo mất quá lâu. Thử lại khi kết nối ổn định.')), 12000);
    worker.addEventListener('statechange', changed);
    signal.addEventListener('abort', aborted, { once: true });
    if (signal.aborted) aborted(); else changed();
  });
}

export function PushSettings({ viewerId, viewerName }: { viewerId: PartnerId; viewerName: string }) {
  const [config, setConfig] = useState<PushConfig | null>(null);
  const [device, setDevice] = useState<DeviceState | null>(null);
  const [subscription, setSubscription] = useState<PushSubscription | null>(null);
  const [confirmed, setConfirmed] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const lifetime = useRef<AbortController | null>(null);
  const loadAbort = useRef<AbortController | null>(null);
  const registrationRef = useRef<ServiceWorkerRegistration | null>(null);
  const busyRef = useRef(false);

  const load = useCallback(async () => {
    loadAbort.current?.abort();
    const controller = new AbortController();
    loadAbort.current = controller;
    const currentDevice = deviceState();
    setDevice(currentDevice);
    setLoading(true);
    setError(null);
    try {
      const [body, previousRegistration] = await Promise.all([
        pushRequest(controller.signal),
        currentDevice.supported
          ? navigator.serviceWorker.getRegistration('/')
          : Promise.resolve(null),
      ]);
      if (controller.signal.aborted) return;
      const value = body as PushConfig | null;
      if (!value || typeof value.configured !== 'boolean'
        || (value.publicKey !== null && typeof value.publicKey !== 'string')) {
        throw new Error('Chưa kiểm tra được cấu hình thông báo. Thử lại nhé.');
      }
      // Prepare the worker without asking permission, so the later subscribe click has
      // no registration download between the user gesture and the permission/subscription calls.
      let registration = previousRegistration ?? null;
      if (value.configured && value.publicKey && currentDevice.supported && !currentDevice.needsHomeScreen) {
        registration = await navigator.serviceWorker.register('/sw.js', { scope: '/' });
        if (controller.signal.aborted) return;
        await waitForActive(registration, controller.signal);
      }
      if (controller.signal.aborted) return;
      const currentSubscription = await registration?.pushManager.getSubscription() ?? null;
      if (controller.signal.aborted) return;
      registrationRef.current = registration;
      setConfig(value);
      setSubscription(currentSubscription);
      setConfirmed(Boolean(currentSubscription && confirmedEndpoints.get(viewerId) === currentSubscription.endpoint));
    } catch (cause) {
      if (!controller.signal.aborted) setError(cause instanceof Error && !(cause instanceof TypeError)
        ? cause.message : 'Chưa kiểm tra được thông báo trên thiết bị. Kiểm tra kết nối rồi thử lại.');
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  }, [viewerId]);

  useEffect(() => {
    const controller = new AbortController();
    lifetime.current = controller;
    void load();
    const focus = () => setDevice(deviceState());
    window.addEventListener('focus', focus);
    return () => {
      controller.abort();
      loadAbort.current?.abort();
      window.removeEventListener('focus', focus);
    };
  }, [load]);

  async function enable() {
    const signal = lifetime.current?.signal;
    if (!signal || signal.aborted || busyRef.current || !config?.configured || !config.publicKey
      || !device?.supported || device.needsHomeScreen) return;
    busyRef.current = true;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      // Keep the permission call directly in the click handler, before any network await.
      const permission = Notification.permission === 'default' ? await Notification.requestPermission() : Notification.permission;
      if (signal.aborted) return;
      setDevice(deviceState());
      if (permission !== 'granted') {
        setNotice(permission === 'denied'
          ? 'Bạn đã chặn thông báo. Có thể đổi quyền trong cài đặt trình duyệt; chuông trong web vẫn hoạt động.'
          : 'Chưa bật thông báo trên thiết bị. Bạn vẫn nhận chuyện mới trong web.');
        return;
      }
      const registration = registrationRef.current;
      if (!registration?.active) throw new Error('Chưa sẵn sàng nhận thông báo. Bấm kiểm tra lại rồi thử bật nhé.');
      const current = subscription ?? await registration.pushManager.subscribe({
        userVisibleOnly: true, applicationServerKey: applicationServerKey(config.publicKey),
      });
      if (signal.aborted) return;
      setSubscription(current);
      await pushRequest(signal, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ subscription: current.toJSON() }),
      });
      if (signal.aborted) return;
      for (const [owner, endpoint] of confirmedEndpoints) {
        if (endpoint === current.endpoint) confirmedEndpoints.delete(owner);
      }
      confirmedEndpoints.set(viewerId, current.endpoint);
      setConfirmed(true);
      setNotice(`Đã đăng ký thông báo trên thiết bị này cho ${viewerName}.`);
    } catch (cause) {
      if (!signal.aborted) {
        setConfirmed(false);
        confirmedEndpoints.delete(viewerId);
        setError(cause instanceof DOMException && cause.name === 'NotAllowedError'
          ? 'Chưa được cấp quyền thông báo. Kiểm tra quyền của trang trong cài đặt trình duyệt.'
          : cause instanceof Error && !(cause instanceof TypeError) ? cause.message
            : 'Chưa kết nối được thông báo trên thiết bị. Kiểm tra mạng rồi thử lại.');
      }
    } finally {
      busyRef.current = false;
      if (!signal.aborted) setBusy(false);
    }
  }

  async function disable() {
    const signal = lifetime.current?.signal;
    if (!signal || signal.aborted || !subscription || busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await pushRequest(signal, {
        method: 'DELETE', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ endpoint: subscription.endpoint }),
      });
      if (signal.aborted) return;
      confirmedEndpoints.delete(viewerId);
      setConfirmed(false);
      const removed = await subscription.unsubscribe();
      if (signal.aborted) return;
      if (!removed) throw new Error('Đã tắt gửi từ trang. Chưa gỡ được đăng ký trong trình duyệt; hãy thử tắt lại.');
      setSubscription(null);
      setNotice('Đã tắt thông báo trên thiết bị này. Chuông và lịch sử trong web vẫn hoạt động.');
    } catch (cause) {
      if (!signal.aborted) setError(cause instanceof Error && !(cause instanceof TypeError)
        ? cause.message : 'Chưa tắt được thông báo. Kiểm tra kết nối rồi thử lại.');
    } finally {
      busyRef.current = false;
      if (!signal.aborted) setBusy(false);
    }
  }

  const configured = Boolean(config?.configured && config.publicKey);
  const enabled = confirmed && Boolean(subscription) && device?.permission === 'granted';
  const canEnable = configured && device?.supported && !device.needsHomeScreen && device.permission !== 'denied';
  return (
    <section className="notification-push" aria-label="Thông báo trên thiết bị" aria-busy={loading || busy}>
      <div className="notification-push-heading">
        <h3>Thông báo trên thiết bị này</h3>
        <span className={`notification-push-status ${enabled && configured ? 'is-enabled' : ''}`}>
          {loading ? 'Đang kiểm tra…' : !configured ? 'Chưa sẵn sàng' : enabled ? 'Đã đăng ký'
            : device?.permission === 'denied' ? 'Đã chặn' : subscription ? 'Cần kết nối' : 'Chưa bật'}
        </span>
      </div>
      <p className="notification-history-note">Nhận tin khi không mở web. Trình duyệt và hệ điều hành quyết định việc hiển thị.</p>
      {!loading && config && !configured && <p className="notification-push-help">Thông báo trên điện thoại chưa được cấu hình. Chuông và lịch sử trong web vẫn hoạt động.</p>}
      {device?.needsHomeScreen && (
        <div className="notification-push-help">
          <p>iPhone/iPad cần iOS/iPadOS 16.4 trở lên và mở trang từ Màn hình chính.</p>
          <ol><li>Mở trang trong Safari, bấm Chia sẻ.</li><li>Chọn “Thêm vào Màn hình chính”.</li><li>Mở biểu tượng vừa thêm, rồi bấm Bật thông báo.</li></ol>
        </div>
      )}
      {device && !device.supported && !device.needsHomeScreen && <p className="notification-push-help">Trình duyệt này chưa hỗ trợ thông báo trên thiết bị. Bạn vẫn nhận thông báo khi mở web.</p>}
      {device?.permission === 'denied' && <p className="notification-push-help">Quyền thông báo đang bị chặn. Để bật lại, mở quyền của trang trong cài đặt trình duyệt hoặc thiết bị.</p>}
      {configured && device?.permission === 'granted' && !enabled && !loading && <p className="notification-push-help">Trình duyệt đã cấp quyền. Bấm kết nối để lưu đăng ký cho {viewerName}.</p>}
      <div className="notification-push-actions">
        {!enabled && <button type="button" className="notification-button" disabled={loading || busy || !canEnable} onClick={() => { void enable(); }}>
          {busy ? 'Đang cập nhật…' : device?.permission === 'granted' ? 'Kết nối thông báo' : 'Bật thông báo trên thiết bị này'}
        </button>}
        {subscription && <button type="button" className="notification-text-button" disabled={loading || busy} onClick={() => { void disable(); }}>
          {busy ? 'Đang cập nhật…' : 'Tắt trên thiết bị này'}
        </button>}
        {error && <button type="button" className="notification-text-button" disabled={busy || loading} onClick={() => { void load(); }}>Kiểm tra lại</button>}
      </div>
      {notice && <p className="notification-push-feedback" role="status">{notice}</p>}
      {error && <p className="notification-push-feedback is-error" role="status">{error}</p>}
    </section>
  );
}
