import { randomUUID } from 'node:crypto';
import type { ActivityAction, ActivityView } from '@/lib/activity-types';
import type { DatePlan, PartnerId } from '@/types/domain';

export interface ActivityDraft {
  requestId: string;
  actorId: PartnerId;
  action: ActivityAction;
  dateId?: string;
  secret: boolean;
}

export function requestId(req: { headers: Headers }): string {
  const value = req.headers.get('x-cdb-request-id');
  return value && /^[\da-f]{8}-[\da-f]{4}-4[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/i.test(value) ? value : randomUUID();
}

export function activityFor(req: { headers: Headers }, actorId: PartnerId, action: ActivityAction, date?: DatePlan): ActivityDraft {
  return { requestId: requestId(req), actorId, action, dateId: date?.id, secret: date?.visibility === 'secret' };
}

/** No user-written title, note, card prompt, score or image is copied into notifications. */
export function activityMessage(action: ActivityAction, secret: boolean): string {
  const date = secret ? 'lịch bí mật' : 'lịch hẹn';
  const messages: Record<ActivityAction, string> = {
    'date.created': `vừa tạo một ${date}.`, 'date.updated': `vừa sửa một ${date}.`,
    'date.deleted': `vừa xóa một ${date}. Có thể hoàn tác trong 5 phút.`,
    'date.restored': `vừa khôi phục một ${date}.`,
    'memory.deleted': 'vừa xóa một kỷ niệm. Có thể hoàn tác trong 5 phút.',
    'memory.restored': 'vừa lấy lại một kỷ niệm.', 'todo.toggled': 'vừa cập nhật một việc cần làm.',
    'card.drawn': 'vừa rút một thẻ sự kiện.', 'card.completed': 'vừa lưu một thử thách vào kỷ niệm.',
    'rating.saved': 'vừa chấm điểm một buổi hẹn.', 'rating.resolved': 'vừa cất một lời nhắn sau khi nói chuyện.',
    'scrapbook.saved': 'vừa trang trí một trang scrapbook.', 'scrapbook.reset': 'vừa làm lại trang trí một trang sách.',
    'profile.updated': 'vừa cập nhật hồ sơ hoặc biệt danh.', 'relationship.updated': 'vừa sửa ngày bắt đầu bên nhau.',
    'theme.updated': 'vừa đổi giao diện chung.', 'hug.sent': 'vừa gửi một cái ôm cho người ấy.',
    'poke.sent': 'vừa chọc mascot một cái. Nhớ người ấy rồi!',
  };
  return messages[action] || 'vừa ghé bảng hẹn của đôi mình.';
}

export function activityDestination(action: ActivityAction): ActivityView['destination'] {
  if (/^(memory|scrapbook|rating)\./.test(action) || action === 'card.completed') return 'tab3';
  if (/^(profile|relationship|hug|poke)\./.test(action)) return 'tab4';
  if (action === 'theme.updated') return 'tab5';
  if (action === 'date.deleted') return 'tab2';
  return 'tab1';
}

export function validCursor(value: unknown): string | null {
  if (typeof value !== 'string' || !/^\d{1,19}$/.test(value)) return null;
  const id = BigInt(value);
  return id <= 9223372036854775807n ? id.toString() : null;
}

export interface StoredSubscription {
  endpoint: string;
  keys: { p256dh: string; auth: string };
  expirationTime: number | null;
}

/** Provider allowlist also prevents a supplied subscription from becoming a server-side URL fetch. */
export function validateSubscription(input: unknown): StoredSubscription | null {
  if (!input || typeof input !== 'object') return null;
  const s = input as { endpoint?: unknown; keys?: { p256dh?: unknown; auth?: unknown }; expirationTime?: unknown };
  if (typeof s.endpoint !== 'string' || s.endpoint.length > 2048) return null;
  let url: URL;
  try { url = new URL(s.endpoint); } catch { return null; }
  const host = url.hostname;
  const allowed = host === 'fcm.googleapis.com' || host === 'updates.push.services.mozilla.com'
    || host.endsWith('.push.services.mozilla.com') || host === 'web.push.apple.com'
    || host.endsWith('.notify.windows.com');
  if (url.protocol !== 'https:' || url.username || url.password || url.port || !allowed) return null;
  const p = s.keys?.p256dh, a = s.keys?.auth;
  if (typeof p !== 'string' || !/^[A-Za-z0-9_-]{86,90}={0,2}$/.test(p)
    || typeof a !== 'string' || !/^[A-Za-z0-9_-]{22}={0,2}$/.test(a)) return null;
  return { endpoint: s.endpoint, keys: { p256dh: p, auth: a }, expirationTime: typeof s.expirationTime === 'number' ? s.expirationTime : null };
}
