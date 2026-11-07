import { describe, it, expect } from 'vitest';
import { validateRatingInput, summarizeDateRatings, computeCoupleStats } from '@/lib/ratings';

describe('Post-Date Ratings & Mandatory Low-Score Feedback Rule', () => {
  it('blocks rating submission when score < 6.0 and lowScoreReason is missing or whitespace', () => {
    expect(validateRatingInput({ score: 5.5, comment: 'Hơi buồn', lowScoreReason: '   ' }, 6.0)).toEqual({
      valid: false,
      error: 'Bắt buộc nhập lý do chưa hài lòng khi chấm dưới 6.0 điểm'
    });

    expect(validateRatingInput({ score: 5.5, comment: 'Ồn', lowScoreReason: 'Quán quá ồn, phục vụ chậm' }, 6.0)).toEqual({
      valid: true
    });

    expect(validateRatingInput({ score: 6.0, comment: 'Ổn áp', lowScoreReason: null }, 6.0)).toEqual({
      valid: true
    });
  });

  it('computes exact mean score (A + B) / 2 only when both partners have rated and surfaces public low-score reasons', () => {
    const single = summarizeDateRatings([
      { id: 'r1', dateId: 'd1', partnerId: 'partner_a', score: 8.5, comment: 'Vui', lowScoreReason: null, createdAt: '' }
    ]);
    expect(single.isComplete).toBe(false);
    expect(single.averageScore).toBeNull();

    const both = summarizeDateRatings([
      { id: 'r1', dateId: 'd1', partnerId: 'partner_a', score: 8.5, comment: 'Vui', lowScoreReason: null, createdAt: '' },
      { id: 'r2', dateId: 'd1', partnerId: 'partner_b', score: 5.5, comment: 'Mệt', lowScoreReason: 'Di chuyển xa dưới trời mưa', createdAt: '' }
    ]);
    expect(both.isComplete).toBe(true);
    expect(both.averageScore).toBe(7.0);
    expect(both.publicLowScoreReasons).toEqual([
      { partnerId: 'partner_b', score: 5.5, reason: 'Di chuyển xa dưới trời mưa' }
    ]);
  });

  it('aggregates Our Corner love statistics and favorite intimacy vibe', () => {
    const dates = [
      { id: 'd1', creatorId: 'partner_a' as const, title: 'Date 1', visibility: 'public' as const, revealAt: null, vibe: 'chill' as const, status: 'archived' as const, createdAt: '', stages: [] },
      { id: 'd2', creatorId: 'partner_b' as const, title: 'Date 2', visibility: 'public' as const, revealAt: null, vibe: 'chill' as const, status: 'archived' as const, createdAt: '', stages: [] }
    ];
    const ratings = [
      { id: '1', dateId: 'd1', partnerId: 'partner_a' as const, score: 9, comment: '', lowScoreReason: null, createdAt: '' },
      { id: '2', dateId: 'd1', partnerId: 'partner_b' as const, score: 8, comment: '', lowScoreReason: null, createdAt: '' },
      { id: '3', dateId: 'd2', partnerId: 'partner_a' as const, score: 5, comment: '', lowScoreReason: 'Quên đặt bàn trước', createdAt: '' },
      { id: '4', dateId: 'd2', partnerId: 'partner_b' as const, score: 7, comment: '', lowScoreReason: null, createdAt: '' }
    ];
    const stats = computeCoupleStats(dates, ratings, '2026-01-01T00:00:00+07:00', Date.parse('2026-11-07T00:00:00+07:00'));
    expect(stats.completedDatesCount).toBe(2);
    expect(stats.overallHappinessAvg).toBe(7.25);
    expect(stats.favoriteVibe).toBe('chill');
    expect(stats.recentLowScoreNotes[0].reason).toBe('Quên đặt bàn trước');
  });
});
