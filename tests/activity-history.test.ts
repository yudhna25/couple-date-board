import { beforeEach, describe, expect, it } from 'vitest';
import { activityMemory } from '@/lib/activity-memory';
import { recordActivity, readActivity, markActivityRead } from '@/lib/activity-store';

describe('two-person notification history', () => {
  beforeEach(() => {
    const state = activityMemory(); state.events = []; state.requests.clear(); state.reads = {};
  });
  it('deduplicates retry and keeps read state separate per person', async () => {
    const activity = { actorId: 'partner_a' as const, action: 'date.created' as const, requestId: 'a', secret: true, dateId: 'd' };
    await recordActivity(activity); await recordActivity(activity);
    expect((await readActivity('partner_b', { limit: 30 })).events).toHaveLength(1);
    await markActivityRead('partner_b', '10000');
    expect((await readActivity('partner_b', { limit: 30 })).unreadCount).toBe(0);
    expect((await readActivity('partner_a', { limit: 30 })).readCursor).toBe('0');
    await recordActivity({ ...activity, requestId: 'b' });
    expect((await readActivity('partner_b', { limit: 30 })).unreadCount).toBe(1);
  });
  it('does not lose incremental events when there are more events than a poll page', async () => {
    for (let i = 0; i < 5; i++) await recordActivity({ actorId: 'partner_a', action: 'card.drawn', requestId: `r${i}`, secret: false });
    const first = await readActivity('partner_b', { after: '0', limit: 2 });
    expect(first.events.map((e) => e.id)).toEqual(['1', '2']);
    expect(first.latestCursor).toBe('2');
    const next = await readActivity('partner_b', { after: first.latestCursor, limit: 2 });
    expect(next.events.map((e) => e.id)).toEqual(['3', '4']);
  });
});
