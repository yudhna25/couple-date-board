import { describe, it, expect } from 'vitest';
import { pickRandomEvent, computeStageMidpointTriggerMs, eventPoolFor } from '@/lib/random-events';
import { buildNewDateEmailPayload } from '@/lib/notifications';
import { EVENT_BANK } from '@/lib/event-bank';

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

describe('Challenge deck', () => {
  const levels = ['serious', 'relax', 'chill', 'cocktail', 'travel', 'spicy_30'] as const;

  it('has unique ids and keeps every card id that older event logs point to', () => {
    const ids = EVENT_BANK.map((c) => c.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const prefix of ['ser', 'rel', 'chi', 'cok', 'trv', 'spi']) {
      for (const n of ['01', '02', '03']) expect(ids).toContain(`ev-${prefix}-${n}`);
    }
    expect(EVENT_BANK.every((c) => c.promptText.trim().length > 10)).toBe(true);
  });

  it('gives every kind of date a big, mixed deck', () => {
    for (const level of levels) {
      const pool = eventPoolFor(EVENT_BANK, level);
      expect(pool.length).toBeGreaterThanOrEqual(40);
      for (const type of ['question', 'selfie', 'challenge'] as const) {
        expect(pool.filter((c) => c.type === type).length).toBeGreaterThanOrEqual(8);
      }
      expect(pool.some((c) => c.level === 'all')).toBe(true);
      expect(pool.some((c) => c.level !== level && c.level !== 'all')).toBe(false);
    }
  });

  it('switches card type and never repeats the card on screen', () => {
    const pool = eventPoolFor(EVENT_BANK, 'chill');
    const card = pickRandomEvent(EVENT_BANK, 'chill', [], () => 0, { avoidType: 'question' });
    expect(card.type).not.toBe('question');

    const everything = pool.map((c) => c.id);
    for (let i = 0; i < 20; i++) {
      const again = pickRandomEvent(EVENT_BANK, 'chill', everything, Math.random, { avoidId: card.id });
      expect(again.id).not.toBe(card.id);
    }
  });

  it('draws through the whole deck without a repeat', () => {
    const pool = eventPoolFor(EVENT_BANK, 'travel');
    const seen: string[] = [];
    for (let i = 0; i < pool.length; i++) {
      const last = pool.find((c) => c.id === seen[seen.length - 1]);
      seen.push(pickRandomEvent(EVENT_BANK, 'travel', seen, Math.random, { avoidType: last?.type }).id);
    }
    expect(new Set(seen).size).toBe(pool.length);
  });
});
