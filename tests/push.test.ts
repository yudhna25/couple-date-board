import { describe, it, expect } from 'vitest';
import { pushPayload, deliveryResult } from '@/lib/web-push';

describe('private device notifications', () => {
  it('keeps lock-screen copy generic and links only to app tab destinations', () => {
    const payload = pushPayload('memory.deleted', '42');
    expect(payload.title).toBe('Our Date Board');
    expect(payload.body).toBe('Người ấy vừa có hoạt động mới trên bảng hẹn.');
    expect(payload.url).toBe('/?tab=tab3&activity=42');
    expect(payload.eventId).toBe('42');
  });
  it('expires gone subscriptions and retries temporary delivery failures', () => {
    expect(deliveryResult(410)).toBe('expired');
    expect(deliveryResult(404)).toBe('expired');
    expect(deliveryResult(503)).toBe('retry');
    expect(deliveryResult(429)).toBe('retry');
  });
});
