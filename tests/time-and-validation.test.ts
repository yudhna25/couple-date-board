import { describe, it, expect } from 'vitest';
import { resolveDateState, formatStageDuration, selectHeroDates } from '@/lib/time';
import { validateDatePayload } from '@/lib/validation';

describe('Timeline Phase & Secret Countdown Resolution', () => {
  const sampleDate = {
    id: 'd1',
    creatorId: 'partner_a' as const,
    title: 'Date kỷ niệm tháng 11',
    visibility: 'secret' as const,
    revealAt: '2026-11-14T12:00:00+07:00',
    vibe: 'serious' as const,
    status: 'scheduled' as const,
    createdAt: '2026-11-07T10:00:00+07:00',
    stages: [
      {
        id: 's1', dateId: 'd1', sortOrder: 0,
        startAt: '2026-11-14T18:30:00+07:00',
        endAt: '2026-11-14T20:30:00+07:00',
        title: 'Ăn tối lãng mạn', vibe: 'food' as const,
        locationName: 'Quán X', todos: []
      },
      {
        id: 's2', dateId: 'd1', sortOrder: 1,
        startAt: '2026-11-14T21:00:00+07:00',
        endAt: '2026-11-14T22:30:00+07:00',
        title: 'Cocktail đêm', vibe: 'chill' as const,
        locationName: 'Bar Y', todos: []
      }
    ]
  };

  it('locks secret date for recipient before revealAt and targets revealAt for countdown', () => {
    const now = Date.parse('2026-11-14T10:00:00+07:00');
    const state = resolveDateState(sampleDate, 'partner_b', now);
    expect(state.isSecretLocked).toBe(true);
    expect(state.countdownTargetMs).toBe(Date.parse('2026-11-14T12:00:00+07:00'));
  });

  it('automatically unlocks at exact second now === revealAt and switches countdown to first stage startAt', () => {
    const now = Date.parse('2026-11-14T12:00:00+07:00');
    const state = resolveDateState(sampleDate, 'partner_b', now);
    expect(state.isSecretLocked).toBe(false);
    expect(state.phase).toBe('before');
    expect(state.countdownTargetMs).toBe(Date.parse('2026-11-14T18:30:00+07:00'));
  });

  it('computes during, gap, and after phases accurately', () => {
    const midStage1 = Date.parse('2026-11-14T19:30:00+07:00');
    const duringState = resolveDateState(sampleDate, 'partner_a', midStage1);
    expect(duringState.phase).toBe('during');
    expect(duringState.stageProgressPct).toBe(50);
    expect(duringState.activeStage?.id).toBe('s1');
    expect(duringState.nextStage?.id).toBe('s2');

    const inGap = Date.parse('2026-11-14T20:45:00+07:00');
    expect(resolveDateState(sampleDate, 'partner_a', inGap).phase).toBe('gap');

    const afterAll = Date.parse('2026-11-14T22:31:00+07:00');
    expect(resolveDateState(sampleDate, 'partner_a', afterAll).phase).toBe('after');
  });

  it('formats GMT+7 stage time range and duration in Vietnamese', () => {
    expect(formatStageDuration('2026-11-14T18:30:00+07:00', '2026-11-14T20:30:00+07:00'))
      .toBe('18:30–20:30 · 2 giờ');
  });

  it('rejects secret date when revealAt is after first stage startAt or stage endAt <= startAt', () => {
    const invalidReveal = validateDatePayload({
      title: 'Bí mật lỗi',
      visibility: 'secret',
      revealAt: '2026-11-14T19:00:00+07:00',
      vibe: 'serious',
      stages: [{
        title: 'Chặng 1', vibe: 'food', locationName: 'A',
        startAt: '2026-11-14T18:30:00+07:00', endAt: '2026-11-14T20:00:00+07:00'
      }]
    });
    expect(invalidReveal.valid).toBe(false);
    expect(invalidReveal.errors).toContain('Thời điểm mở khóa phải trước hoặc bằng giờ bắt đầu chặng đầu tiên');
  });

  it('selects at most 3 nearest unfinished dates for Hero hanging signs', () => {
    const many = [1, 2, 3, 4].map((n) => ({
      ...sampleDate,
      id: `d${n}`,
      stages: [{ ...sampleDate.stages[0], startAt: `2026-11-1${n}T18:30:00+07:00`, endAt: `2026-11-1${n}T20:30:00+07:00` }]
    }));
    const hero = selectHeroDates(many, Date.parse('2026-11-10T00:00:00+07:00'));
    expect(hero.map((d) => d.id)).toEqual(['d1', 'd2', 'd3']);
  });
});
