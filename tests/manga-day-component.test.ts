import { expect, it, vi } from 'vitest';
import { MangaDay } from '@/components/tab1-current/MangaDay';
import { matchStagePhotos } from '@/lib/manga-photo';
import { directScenes } from '@/lib/manga-storyboard';
import type { DatePlan, DateStage } from '@/types/domain';

const hooks = vi.hoisted(() => ({
  cursor: 0,
  memo: [] as { deps: readonly unknown[]; value: unknown }[],
  state: [] as unknown[],
}));

// Drive consecutive renders in the Node test environment without a DOM renderer.
vi.mock('react', async (original) => ({
  ...await original<typeof import('react')>(),
  useMemo(read: () => unknown, deps: readonly unknown[]) {
    const index = hooks.cursor++;
    const last = hooks.memo[index];
    if (!last || deps.some((dep, i) => !Object.is(dep, last.deps[i]))) hooks.memo[index] = { deps, value: read() };
    return hooks.memo[index].value;
  },
  useState(initial: unknown) {
    const index = hooks.cursor++;
    hooks.state[index] ??= initial;
    return [hooks.state[index], (value: unknown) => { hooks.state[index] = value; }];
  },
  useSyncExternalStore(_subscribe: unknown, _getSnapshot: unknown, getServerSnapshot: () => boolean) {
    return getServerSnapshot();
  },
}));
vi.mock('@/lib/manga-photo', async (original) => {
  const actual = await original<typeof import('@/lib/manga-photo')>();
  return { ...actual, matchStagePhotos: vi.fn(actual.matchStagePhotos) };
});
vi.mock('@/lib/manga-storyboard', async (original) => {
  const actual = await original<typeof import('@/lib/manga-storyboard')>();
  return { ...actual, directScenes: vi.fn(actual.directScenes) };
});

it('reuses photos and scenes between clock boundaries even with freshly sorted stage arrays', () => {
  const startAt = '2026-11-18T09:00:00+07:00', endAt = '2026-11-18T10:00:00+07:00';
  const stage: DateStage = {
    id: 'museum', dateId: 'day', title: 'Bảo tàng', sortOrder: 0, vibe: 'main', startAt, endAt,
    locationName: '', todos: [],
  };
  const date: DatePlan = {
    id: 'day', creatorId: 'partner_a', title: 'Ngày hẹn', visibility: 'public', revealAt: null,
    vibe: 'relax', status: 'active', createdAt: startAt, stages: [stage],
  };
  const start = Date.parse(startAt), end = Date.parse(endAt);
  const render = (nowMs: number, stages = [stage]) => {
    hooks.cursor = 0;
    return MangaDay({ date, stages, nowMs, viewerId: 'partner_a', expandedStageIds: {}, onToggleExpand: vi.fn(), onToggleTodo: vi.fn() });
  };

  render(start - 2000);
  render(start - 1000);
  expect.soft(matchStagePhotos).toHaveBeenCalledTimes(1);
  expect(directScenes).toHaveBeenCalledTimes(1);

  render(start);
  render(start + 1000);
  expect(matchStagePhotos).toHaveBeenCalledTimes(1);
  expect(directScenes).toHaveBeenCalledTimes(2);

  render(end);
  render(end + 1000);
  expect(matchStagePhotos).toHaveBeenCalledTimes(2);
  expect(directScenes).toHaveBeenCalledTimes(3);

  render(end + 2000, [{ ...stage, title: 'Bảo tàng mới' }]);
  expect(matchStagePhotos).toHaveBeenCalledTimes(3);
  expect(directScenes).toHaveBeenCalledTimes(4);
});
