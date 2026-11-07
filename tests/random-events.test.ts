import { describe, it, expect } from 'vitest';
import { pickRandomEvent, computeStageMidpointTriggerMs } from '@/lib/random-events';
import { buildNewDateEmailPayload } from '@/lib/notifications';

describe('In-Date Random Events & Notification Payloads', () => {
  const bank = [
    { id: 'e1', level: 'serious' as const, type: 'question' as const, promptText: 'Câu hỏi sâu sắc 1' },
    { id: 'e2', level: 'serious' as const, type: 'selfie' as const, promptText: 'Chụp selfie cụng ly' },
    { id: 'e3', level: 'spicy_30' as const, type: 'challenge' as const, promptText: 'Nhìn mắt nhau 30s' }
  ];

  it('filters by date intimacy level and excludes already drawn event IDs until pool exhausted', () => {
    const picked = pickRandomEvent(bank, 'serious', ['e1'], () => 0);
    expect(picked.id).toBe('e2');

    // When all 'serious' events were already drawn, resets exclusion for that level
    const recycled = pickRandomEvent(bank, 'serious', ['e1', 'e2'], () => 0);
    expect(['e1', 'e2']).toContain(recycled.id);
  });

  it('computes midpoint trigger timestamp for each main stage', () => {
    const mid = computeStageMidpointTriggerMs('2026-11-14T18:00:00+07:00', '2026-11-14T20:00:00+07:00');
    expect(mid).toBe(Date.parse('2026-11-14T19:00:00+07:00'));
  });

  it('redacts details in email notification when date is Secret vs Public', () => {
    const secretDate = {
      id: 'd-sec', creatorId: 'partner_a' as const, title: 'Đi Đà Lạt bí mật',
      visibility: 'secret' as const, revealAt: '2026-11-14T08:00:00+07:00',
      vibe: 'travel' as const, status: 'scheduled' as const, createdAt: '2026-11-07T00:00:00+07:00',
      stages: [{ id: 's1', dateId: 'd-sec', sortOrder: 0, startAt: '2026-11-14T10:00:00+07:00', endAt: '2026-11-14T12:00:00+07:00', title: 'Sân bay', vibe: 'move' as const, locationName: 'Tân Sơn Nhất', todos: [] }]
    };

    const secretMail = buildNewDateEmailPayload(secretDate, 'b@couple.vn', 'https://couple.app');
    expect(secretMail.html).not.toContain('Đi Đà Lạt bí mật');
    expect(secretMail.html).not.toContain('Tân Sơn Nhất');
    expect(secretMail.html).toContain('08:00');

    const publicMail = buildNewDateEmailPayload({ ...secretDate, visibility: 'public' }, 'b@couple.vn', 'https://couple.app');
    expect(publicMail.html).toContain('Đi Đà Lạt bí mật');
    expect(publicMail.html).toContain('Du lịch');
  });
});
