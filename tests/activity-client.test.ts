import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  ActivityClient,
  compareActivityIds,
  createActivityState,
  formatActivityTimestamp,
  mergeActivityPage,
} from '@/lib/activity-client';
import type { ActivityPage, ActivityView } from '@/lib/activity-types';

function event(id: string, actorId: ActivityView['actorId'] = 'partner_b', action: ActivityView['action'] = 'date.updated'): ActivityView {
  return { id, actorId, action, message: `Hoạt động ${id}`, createdAt: '2026-11-09T18:05:06.000Z', destination: 'tab2', dateId: 'date-1' };
}

function page(events: ActivityView[], overrides: Partial<ActivityPage> = {}): ActivityPage {
  const latestCursor = events.reduce((latest, item) => BigInt(item.id) > BigInt(latest) ? item.id : latest, '0');
  return { events, latestCursor, readCursor: '0', unreadCount: events.length, nextBefore: null, ...overrides };
}

const response = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
const settle = async () => { for (let i = 0; i < 15; i++) await Promise.resolve(); };

afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); });

describe('activity metadata merge', () => {
  it('reconciles the board quietly after a hidden-tab gap filled by card draws', () => {
    const initial = mergeActivityPage(createActivityState(), page([event('1')]), 'baseline', 'partner_a');
    const recent = Array.from({ length: 30 }, (_, i) => event(String(32 - i), 'partner_b', 'card.drawn'));
    const resumed = mergeActivityPage(initial.state, page(recent), 'resume', 'partner_a');
    expect(resumed.refreshBoard).toBe(true);
    expect(resumed.newEvents).toEqual([]);
  });
  it('orders decimal sequences numerically beyond Number precision and dedupes overlapping history', () => {
    expect(compareActivityIds('10', '9')).toBe(1);
    expect(compareActivityIds('9007199254740993', '9007199254740992')).toBe(1);
    const first = mergeActivityPage(createActivityState(), page([event('9007199254740993'), event('10'), event('9')]), 'baseline');
    const older = mergeActivityPage(first.state, page([event('10'), event('8'), event('9')], { latestCursor: '9007199254740993', nextBefore: '8' }), 'history');
    expect(older.state.events.map((item) => item.id)).toEqual(['9007199254740993', '10', '9', '8']);
    expect(older.newEvents).toEqual([]);
    expect(older.state.nextBefore).toBe('8');
  });

  it('establishes a baseline and resumes after offline without historical popup floods', () => {
    const first = mergeActivityPage(createActivityState(), page([event('100'), event('99')], { unreadCount: 100 }), 'baseline');
    expect(first.newEvents).toEqual([]);
    const resumed = mergeActivityPage(first.state, page([event('400'), event('399')], { unreadCount: 400, nextBefore: '399' }), 'resume');
    expect(resumed.newEvents).toEqual([]);
    expect(resumed.refreshBoard).toBe(true);
    expect(resumed.state.unreadCount).toBe(400);
    expect(resumed.state.nextBefore).toBe('399');
  });

  it('shows each foreground event once, including own events, independently of read badges', () => {
    const initial = mergeActivityPage(createActivityState(), page([event('9')], { readCursor: '9', unreadCount: 0 }), 'baseline').state;
    const incoming = page([event('10', 'partner_a'), event('11')], { readCursor: '9', unreadCount: 2 });
    const next = mergeActivityPage(initial, incoming, 'incremental', 'partner_a');
    expect(next.newEvents.map((item) => item.id)).toEqual(['10', '11']);
    expect(next.state.events.map((item) => item.id)).toEqual(['11', '10', '9']);
    expect(next.state.unreadCount).toBe(2);
    expect(next.refreshBoard).toBe(true);
    expect(mergeActivityPage(next.state, incoming, 'incremental', 'partner_a').newEvents).toEqual([]);
    expect(mergeActivityPage(initial, page([event('10', 'partner_a')]), 'incremental', 'partner_a').refreshBoard).toBe(false);
    expect(mergeActivityPage(initial, page([event('10', 'partner_b', 'card.drawn')]), 'incremental', 'partner_a').refreshBoard).toBe(false);
  });

  it('does not skip a partial incremental batch just because the server watermark is newer', () => {
    const initial = mergeActivityPage(createActivityState(), page([event('9')]), 'baseline').state;
    const partial = mergeActivityPage(initial, page([event('10'), event('11')], { latestCursor: '100', nextBefore: '1' }), 'incremental');
    expect(partial.state.latestCursor).toBe('11');
    expect(partial.state.nextBefore).toBe(initial.nextBefore);
  });

  it('keeps newer per-viewer read state when stale history or a poll arrives', () => {
    const current = { ...createActivityState(), initialized: true, events: [event('10')], latestCursor: '10', readCursor: '10', unreadCount: 0, nextBefore: '8' };
    const stale = page([event('9')], { latestCursor: '10', readCursor: '0', unreadCount: 10, nextBefore: '5' });
    const history = mergeActivityPage(current, stale, 'history').state;
    expect(history).toMatchObject({ latestCursor: '10', readCursor: '10', unreadCount: 0, nextBefore: '5' });
    const poll = mergeActivityPage(current, page([event('11')], { readCursor: '0', unreadCount: 11 }), 'incremental').state;
    expect(poll.readCursor).toBe('10');
    expect(poll.unreadCount).toBe(1);
  });

  it('prints the actual server instant in GMT+7 across a date boundary', () => {
    const label = formatActivityTimestamp('2026-11-09T18:05:06.000Z');
    expect(label).toContain('10/11/2026');
    expect(label).toContain('01:05:06');
    expect(label).toContain('GMT+7');
  });
});

describe('activity client lifecycle', () => {
  it('polls metadata every four seconds, never overlaps, and queues one immediate mutation signal', async () => {
    vi.useFakeTimers();
    let release!: (value: Response) => void;
    const fetcher = vi.fn()
      .mockImplementationOnce(() => new Promise<Response>((resolve) => { release = resolve; }))
      .mockResolvedValue(response(page([])));
    const client = new ActivityClient({ viewerId: 'partner_a', fetcher });
    client.start();
    client.refresh();
    client.refresh();
    await vi.advanceTimersByTimeAsync(8000);
    expect(fetcher).toHaveBeenCalledTimes(1);
    release(response(page([event('9')])));
    await settle();
    expect(fetcher).toHaveBeenCalledTimes(2);
    expect(fetcher.mock.calls[1][0]).toBe('/api/activity?after=9&limit=50');
    await vi.advanceTimersByTimeAsync(4000);
    expect(fetcher).toHaveBeenCalledTimes(3);
    client.stop();
  });

  it('suspends while hidden and resumes without toasts, coalescing one remote board refresh', async () => {
    vi.useFakeTimers();
    const fetcher = vi.fn()
      .mockResolvedValueOnce(response(page([event('9')])))
      .mockResolvedValueOnce(response(page([event('12'), event('11')])));
    const onToast = vi.fn();
    const onBoardChange = vi.fn();
    const client = new ActivityClient({ viewerId: 'partner_a', fetcher, onToast, onBoardChange });
    client.start();
    await settle();
    client.setActive(false);
    client.refresh();
    await vi.advanceTimersByTimeAsync(20000);
    expect(fetcher).toHaveBeenCalledTimes(1);
    client.setActive(true);
    await settle();
    expect(onToast).not.toHaveBeenCalled();
    expect(fetcher.mock.calls[1][0]).toBe('/api/activity');
    await vi.advanceTimersByTimeAsync(350);
    expect(onBoardChange).toHaveBeenCalledTimes(1);
    client.stop();
  });

  it('uses bounded ASC batches without losing events and dedupes poll plus push signals', async () => {
    vi.useFakeTimers();
    const batch = Array.from({ length: 50 }, (_, i) => event(String(i + 10)));
    const fetcher = vi.fn()
      .mockResolvedValueOnce(response(page([event('9')])))
      .mockResolvedValueOnce(response(page(batch, { latestCursor: '61' })))
      .mockResolvedValueOnce(response(page([event('60'), event('61')], { latestCursor: '61' })))
      .mockResolvedValueOnce(response(page([], { latestCursor: '61' })));
    const onToast = vi.fn();
    const onBoardChange = vi.fn();
    const client = new ActivityClient({ viewerId: 'partner_a', fetcher, onToast, onBoardChange });
    client.start();
    await settle();
    client.refresh();
    await settle();
    expect(fetcher.mock.calls[2][0]).toBe('/api/activity?after=59&limit=50');
    expect(onToast.mock.calls.flatMap(([events]) => events.map((item: ActivityView) => item.id))).toEqual(Array.from({ length: 52 }, (_, i) => String(i + 10)));
    client.refresh();
    await settle();
    await vi.advanceTimersByTimeAsync(350);
    expect(onBoardChange).toHaveBeenCalledTimes(1);
    expect(client.getSnapshot().events).toHaveLength(53);
    client.stop();
  });

  it('drains a full ASC page even when latestCursor is the last delivered row', async () => {
    const fetcher = vi.fn()
      .mockResolvedValueOnce(response(page([event('9')])))
      .mockResolvedValueOnce(response(page(Array.from({ length: 50 }, (_, i) => event(String(i + 10))), { latestCursor: '59' })))
      .mockResolvedValueOnce(response(page([event('60')])));
    const client = new ActivityClient({ viewerId: 'partner_a', fetcher });
    client.start();
    await settle();
    client.refresh();
    await settle();
    expect(fetcher.mock.calls[2]?.[0]).toBe('/api/activity?after=59&limit=50');
    expect(client.getSnapshot().latestCursor).toBe('60');
    client.stop();
  });

  it('does not temporarily count own actions as unread while reconciling a read write', async () => {
    let finishRead!: (value: Response) => void;
    const fetcher = vi.fn()
      .mockResolvedValueOnce(response(page([event('10')], { unreadCount: 1 })))
      .mockImplementationOnce(() => new Promise<Response>((resolve) => { finishRead = resolve; }))
      .mockResolvedValueOnce(response(page([event('11', 'partner_a')], { unreadCount: 1 })))
      .mockImplementationOnce(() => new Promise<Response>(() => {}));
    const client = new ActivityClient({ viewerId: 'partner_a', fetcher });
    client.start();
    await settle();
    const mark = client.markRead();
    client.refresh();
    await settle();
    finishRead(response({ ok: true }));
    await mark;
    expect(client.getSnapshot().unreadCount).toBe(0);
    client.stop();
  });

  it('ignores and cancels stale loads after switching viewer, including history and read writes', async () => {
    const pending: Array<{ resolve: (value: Response) => void; signal: AbortSignal }> = [];
    const fetcher = vi.fn((_url: string, init?: RequestInit) => new Promise<Response>((resolve) => pending.push({ resolve, signal: init!.signal! })));
    const onChange = vi.fn();
    const old = new ActivityClient({ viewerId: 'partner_a', fetcher, onChange });
    old.start();
    pending[0].resolve(response(page([event('9')], { nextBefore: '9' })));
    await settle();
    void old.loadMore();
    void old.markRead();
    old.stop();
    const changes = onChange.mock.calls.length;
    expect(pending[1].signal.aborted).toBe(true);
    expect(pending[2].signal.aborted).toBe(true);
    pending[1].resolve(response(page([event('1')])));
    pending[2].resolve(response({ readCursor: '9', unreadCount: 0 }));
    await settle();
    expect(onChange).toHaveBeenCalledTimes(changes);
    const next = new ActivityClient({ viewerId: 'partner_b', fetcher });
    next.start();
    expect(next.getSnapshot()).toMatchObject({ events: [], unreadCount: 0, readCursor: '0' });
    next.stop();
  });

  it('keeps history paging stable during polling and reconciles read-all without erasing newer unread events', async () => {
    let finishRead!: (value: Response) => void;
    const fetcher = vi.fn()
      .mockResolvedValueOnce(response(page([event('10')], { nextBefore: '10' })))
      .mockImplementationOnce(() => new Promise<Response>((resolve) => { finishRead = resolve; }))
      .mockResolvedValueOnce(response(page([event('11')], { unreadCount: 2 })))
      .mockResolvedValueOnce(response(page([], { latestCursor: '11', readCursor: '10', unreadCount: 1 })));
    const client = new ActivityClient({ viewerId: 'partner_a', fetcher });
    client.start();
    await settle();
    const marking = client.markRead();
    client.refresh();
    await settle();
    expect(client.getSnapshot().nextBefore).toBe('10');
    finishRead(response({ readCursor: '10', unreadCount: 0 }));
    await marking;
    await settle();
    expect(client.getSnapshot()).toMatchObject({ readCursor: '10', unreadCount: 1, latestCursor: '11' });
    expect(JSON.parse(fetcher.mock.calls[1][1]!.body as string)).toEqual({ through: '10' });
    client.stop();
  });

  it('retains data and a retryable error after failure; a later return is a quiet baseline', async () => {
    vi.useFakeTimers();
    const fetcher = vi.fn()
      .mockResolvedValueOnce(response(page([event('9')])))
      .mockRejectedValueOnce(new TypeError('offline'))
      .mockResolvedValueOnce(response(page([event('200')], { unreadCount: 200 })));
    const onToast = vi.fn();
    const client = new ActivityClient({ viewerId: 'partner_a', fetcher, onToast });
    client.start();
    await settle();
    client.refresh();
    await settle();
    expect(client.getSnapshot().error).toBeTruthy();
    expect(client.getSnapshot().events[0].id).toBe('9');
    client.refresh();
    await settle();
    expect(fetcher.mock.calls[2][0]).toBe('/api/activity');
    expect(client.getSnapshot().error).toBeNull();
    expect(onToast).not.toHaveBeenCalled();
    client.stop();
  });

  it('cancels older history pagination when a reconnect establishes a newer history boundary', async () => {
    let finishHistory!: (value: Response) => void;
    let historySignal!: AbortSignal;
    const fetcher = vi.fn()
      .mockResolvedValueOnce(response(page([event('100')], { nextBefore: '100' })))
      .mockImplementationOnce((_url: string, init: RequestInit) => {
        historySignal = init.signal!;
        return new Promise<Response>((resolve) => { finishHistory = resolve; });
      })
      .mockResolvedValueOnce(response(page([event('400')], { nextBefore: '400' })));
    const client = new ActivityClient({ viewerId: 'partner_a', fetcher });
    client.start();
    await settle();
    const history = client.loadMore();
    client.refresh(true);
    await settle();
    finishHistory(response(page([event('99')], { latestCursor: '100', nextBefore: '99' })));
    await history;
    expect(historySignal.aborted).toBe(true);
    expect(client.getSnapshot()).toMatchObject({ nextBefore: '400', loadingMore: false });
    client.stop();
  });

  it('discards a stalled incremental response and quietly reloads the latest page after a long gap', async () => {
    vi.useFakeTimers();
    let finishPoll!: (value: Response) => void;
    const fetcher = vi.fn()
      .mockResolvedValueOnce(response(page([event('9')])))
      .mockImplementationOnce(() => new Promise<Response>((resolve) => { finishPoll = resolve; }))
      .mockResolvedValueOnce(response(page([event('1000')], { unreadCount: 1000, nextBefore: '1000' })));
    const onToast = vi.fn();
    const client = new ActivityClient({ viewerId: 'partner_a', fetcher, onToast });
    client.start();
    await settle();
    await vi.advanceTimersByTimeAsync(20000);
    finishPoll(response(page([event('10')], { latestCursor: '1000' })));
    await settle();
    expect(onToast).not.toHaveBeenCalled();
    expect(fetcher.mock.calls[2][0]).toBe('/api/activity');
    expect(client.getSnapshot().latestCursor).toBe('1000');
    client.stop();
  });
});
