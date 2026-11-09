import { describe, expect, it } from 'vitest';
import { computeCoupleStats } from '@/lib/ratings';
import { daysTogether, validateRelationshipDate } from '@/lib/relationship';
import { moveToTrash, restoreFromTrash, trashForViewer } from '@/lib/trash';
import type { MemoryStore } from '@/lib/supabase';
import type { DateEventLog, DatePlan, DateRating, ScrapPage } from '@/types/domain';

describe('relationship calendar in GMT+7', () => {
  it.each([
    ['first day', '2026-11-09', '2026-11-08T17:00:00.000Z', 1],
    ['just before local midnight', '2026-11-09', '2026-11-09T16:59:59.999Z', 1],
    ['at local midnight', '2026-11-09', '2026-11-09T17:00:00.000Z', 2],
    ['UTC still on yesterday', '2026-11-08', '2026-11-09T17:00:00.000Z', 3],
    ['leap day', '2024-02-28', '2024-03-01T00:00:00+07:00', 3],
    ['century without leap day', '1900-02-28', '1900-03-01T00:00:00+07:00', 2],
    ['leap century', '2000-02-28', '2000-03-01T00:00:00+07:00', 3],
    ['year boundary', '2025-12-31', '2026-01-01T00:00:00+07:00', 2],
    ['legacy GMT+7 timestamp', '2026-11-08T00:00:00+07:00', '2026-11-09T17:00:00Z', 3],
    ['legacy timestamp converted to GMT+7', '2026-11-08T23:30:00-08:00', '2026-11-10T00:00:00+07:00', 2],
  ])('counts %s inclusively', (_label, start, now, expected) => {
    expect(computeCoupleStats([], [], start, Date.parse(now)).daysTogether).toBe(expected);
  });

  it.each(['', 'not a date', '2024-02-30', '2023-02-29', '2026-13-01', '2026-11-10'])(
    'does not fabricate a positive count for invalid or future start %j',
    (start) => {
      expect(computeCoupleStats([], [], start, Date.parse('2026-11-09T12:00:00+07:00')).daysTogether).toBe(0);
    }
  );

  it('changes only the day count while preserving derived ratings, counts, vibes and open notes', () => {
    const dates: DatePlan[] = [
      { id: 'date-1', creatorId: 'partner_a', title: 'Đi dạo', visibility: 'public', revealAt: null, vibe: 'chill', status: 'archived', createdAt: '', stages: [] },
      { id: 'date-2', creatorId: 'partner_b', title: 'Ăn tối', visibility: 'public', revealAt: null, vibe: 'chill', status: 'pending_rating', createdAt: '', stages: [] },
    ];
    const ratings: DateRating[] = [
      { id: 'r-a', dateId: 'date-1', partnerId: 'partner_a', score: 9, comment: '', lowScoreReason: null, createdAt: '' },
      { id: 'r-b', dateId: 'date-1', partnerId: 'partner_b', score: 5, comment: '', lowScoreReason: '  Đến muộn  ', createdAt: '' },
      { id: 'r-c', dateId: 'date-2', partnerId: 'partner_a', score: 5, comment: '', lowScoreReason: 'Đã nói chuyện', resolvedAt: '2026-11-08T10:00:00Z', createdAt: '' },
    ];
    expect(computeCoupleStats(dates, ratings, '2026-11-08', Date.parse('2026-11-09T17:00:00Z'))).toEqual({
      daysTogether: 3,
      completedDatesCount: 2,
      overallHappinessAvg: 7,
      favoriteVibe: 'chill',
      recentLowScoreNotes: [{ dateId: 'date-1', ratingId: 'r-b', dateTitle: 'Đi dạo', partnerId: 'partner_b', score: 5, reason: 'Đến muộn' }],
    });
  });
});

describe('relationship date validation', () => {
  const now = Date.parse('2026-11-09T17:00:00.000Z'); // November 10, 00:00 in GMT+7.

  it.each(['2026-11-10', '2024-02-29', '2000-02-29', '1900-02-28', '0099-01-01', '0001-01-01'])(
    'accepts the real calendar date %s, including today in GMT+7',
    (startDate) => expect(validateRelationshipDate(startDate, now)).toEqual({ ok: true, startDate })
  );

  it.each([
    null, undefined, 20261109, {}, [], '', '2026-2-01', '09/11/2026', '2026-11-10 ',
    '0000-01-01', '1900-02-29', '2023-02-29', '2024-04-31', '2024-00-01', '2024-01-00',
    '2024-13-01', '2024-01-32', '2026-11-09T00:00:00+07:00', '2026-11-11',
  ])('rejects malformed, impossible or future input %j', (input) => {
    expect(validateRelationshipDate(input, now)).toMatchObject({ ok: false, error: expect.any(String) });
  });

  it('makes tomorrow valid at GMT+7 midnight, to the millisecond', () => {
    expect(validateRelationshipDate('2026-11-10', now - 1).ok).toBe(false);
    expect(validateRelationshipDate('2026-11-10', now)).toEqual({ ok: true, startDate: '2026-11-10' });
  });

  it.each([NaN, Infinity, -Infinity])('rejects an invalid current clock %s without NaN counts', (clock) => {
    expect(validateRelationshipDate('2026-11-09', clock).ok).toBe(false);
    expect(daysTogether('2026-11-09', clock)).toBe(0);
  });

  it('does not interpret an unzoned legacy timestamp in the device timezone', () => {
    expect(daysTogether('2026-11-09T00:00:00', now)).toBe(0);
    expect(daysTogether('2024-02-30T00:00:00+07:00', now)).toBe(0);
  });
});

describe('complete memory undo', () => {
  it.each(['archived', 'pending_rating'] as const)('labels a deleted %s memory and preserves all data through restore and delete again', (status) => {
    const date: DatePlan = {
      id: 'memory', creatorId: 'partner_a', title: 'Kỷ niệm', visibility: 'public', revealAt: null,
      vibe: 'chill', status, createdAt: '2026-11-08T00:00:00Z',
      stages: [{ id: 'walk', dateId: 'memory', sortOrder: 0, startAt: '2026-11-08T10:00:00+07:00', endAt: '2026-11-08T11:00:00+07:00', title: 'Đi dạo', vibe: 'chill', locationName: 'Công viên', todos: [{ id: 'todo', text: 'Chụp ảnh', doneByA: true, doneByB: true }] }],
    };
    const log: DateEventLog = { id: 'photo', dateId: date.id, eventId: 'selfie', type: 'selfie', promptText: 'Chụp ảnh cùng nhau', mediaUrl: '/api/media/log/photo', answerText: 'Một ngày đẹp trời', completedAt: '2026-11-08T03:30:00Z' };
    const page: ScrapPage = { paper: 'cream', items: [{ id: 'photo-on-page', kind: 'photo', src: '/api/media/log/photo', x: 50, y: 50, w: 40, rot: 0, z: 1 }] };
    const rating: DateRating = { id: 'score', dateId: date.id, partnerId: 'partner_a', score: 9, comment: 'Vui lắm', lowScoreReason: null, createdAt: '2026-11-08T05:00:00Z' };
    const store: MemoryStore = {
      partners: {
        partner_a: { id: 'partner_a', displayName: 'Anh', email: '', avatarUrl: '', catchphrase: '' },
        partner_b: { id: 'partner_b', displayName: 'Bé', email: '', avatarUrl: '', catchphrase: '' },
      },
      theme: { palettePreset: 'warm_sun', mascotPack: 'elements', ribbonText: 'Hai đứa', fontPair: 'playful', applyScope: 'both', lowScoreThreshold: 6 },
      relationshipStartIso: '2026-01-01', eventBank: [],
      dates: [date], trash: [], eventLogs: [log], ratings: [rating], scrapbook: { memory: page },
    };
    const now = Date.parse('2026-11-09T10:00:00Z');

    moveToTrash(store, date.id, 'partner_a', now);
    expect(store.dates).toEqual([]);
    expect(trashForViewer(store, 'partner_b', now + 1_000)).toMatchObject([{ id: date.id, kind: 'memory', remainingMs: 299_000 }]);
    expect(restoreFromTrash(store, date.id, now + 299_999)).toEqual({ ok: true, date });
    expect(store.eventLogs).toEqual([log]);
    expect(store.ratings).toEqual([rating]);
    expect(store.scrapbook.memory).toEqual(page);

    moveToTrash(store, date.id, 'partner_b', now + 300_000);
    expect(trashForViewer(store, 'partner_a', now + 300_000)).toMatchObject([{ deletedAt: '2026-11-09T10:05:00.000Z', remainingMs: 300_000 }]);
    expect(restoreFromTrash(store, date.id, now + 600_000)).toEqual({ ok: false, reason: 'expired' });
  });
});
