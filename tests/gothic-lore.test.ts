import { afterEach, expect, it, vi } from 'vitest';
import type { DatePlan, DateStage, StageVibe } from '@/types/domain';

const lore = () => import('@/lib/gothic-lore');
const once = () => import('@/components/gothic/once');

const stage: DateStage = {
  id: 's1', dateId: 'd1', sortOrder: 0, startAt: '', endAt: '', title: 'Bữa tối',
  vibe: 'food', locationName: '', todos: [],
};
const date: DatePlan = {
  id: 'd1', creatorId: 'partner_a', title: 'Hẹn nhau', visibility: 'public',
  revealAt: null, vibe: null, status: 'scheduled', createdAt: '', stages: [stage],
};

afterEach(() => vi.unstubAllGlobals());

it('keeps at least six distinct lines per stage vibe and eight chapter lines', async () => {
  const { STAGE_LORE, CHAPTER_LORE } = await lore();
  for (const vibe of ['food', 'move', 'main', 'chill', 'surprise'] as const) {
    expect(new Set(STAGE_LORE[vibe]).size).toBeGreaterThanOrEqual(6);
  }
  expect(new Set(CHAPTER_LORE).size).toBeGreaterThanOrEqual(8);
  expect(STAGE_LORE.move).toContain('Gai nào cũng không giữ nổi bước chân người đến đón.');
  expect(CHAPTER_LORE).toContain('Gai vẫn chưa làm ai đau.');
});

it('chooses stable lore by stage ID and prefers the trimmed stage description', async () => {
  const { STAGE_LORE, stageLore } = await lore();
  for (const vibe of Object.keys(STAGE_LORE) as StageVibe[]) {
    expect(STAGE_LORE[vibe]).toContain(stageLore({ ...stage, vibe }));
  }
  expect(stageLore({ ...stage, title: 'Bữa trưa', description: '   ' })).toBe(stageLore(stage));
  expect(stageLore({ ...stage, description: '  Nhớ mang ô  ' })).toBe('Nhớ mang ô');
  expect(new Set(['s1', 's2', 's3', 's4'].map((id) => stageLore({ ...stage, id }))).size).toBeGreaterThan(1);
});

it('chooses chapter lore by date ID independent of date details', async () => {
  const { CHAPTER_LORE, chapterLore } = await lore();
  const line = chapterLore(date);
  expect(CHAPTER_LORE).toContain(line);
  expect(chapterLore({ ...date, title: 'Tên mới', stages: [] })).toBe(line);
  expect(new Set(['d1', 'd2', 'd3', 'd4'].map((id) => chapterLore({ ...date, id }))).size).toBeGreaterThan(1);
});

it('writes subtractive Roman numerals from 1 through 3999', async () => {
  const { toRoman } = await lore();
  expect([1, 4, 9, 23, 49, 944, 3999].map(toRoman)).toEqual(['I', 'IV', 'IX', 'XXIII', 'XLIX', 'CMXLIV', 'MMMCMXCIX']);
});

it('writes rose counts using Vietnamese number words up through twenty', async () => {
  const { roseCount } = await lore();
  expect(roseCount(5, 2)).toBe('Năm đoá hồng. Hai đoá đã nở.');
  expect(roseCount(1, 0)).toBe('Một đoá hồng.');
  expect(roseCount(0, 0)).toBe('Chưa có đoá hồng nào.');
  expect(roseCount(20, 15)).toBe('Hai mươi đoá hồng. Mười lăm đoá đã nở.');
  expect(roseCount(21, 11)).toBe('21 đoá hồng. Mười một đoá đã nở.');
});

function stubStorage() {
  const data = new Map<string, string>();
  const storage = {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: vi.fn((key: string, value: string) => { data.set(key, value); }),
  };
  vi.stubGlobal('localStorage', storage);
  return { data, storage };
}

it('persists distinct effect keys once across module reloads', async () => {
  const { data, storage } = stubStorage();
  const { hasRun, markRun } = await once();
  expect(hasRun('bloom:s1')).toBe(false);
  markRun('bloom:s1');
  markRun('bloom:s1');
  markRun('unwrap:d1');
  expect(storage.setItem).toHaveBeenCalledTimes(2);
  expect(data.has('gothic-once')).toBe(true);
  vi.resetModules();
  const reloaded = await once();
  expect(reloaded.hasRun('bloom:s1')).toBe(true);
  expect(reloaded.hasRun('unwrap:d1')).toBe(true);
  expect(reloaded.hasRun('bloom:s2')).toBe(false);
});

it('recovers from corrupt once-per-device data', async () => {
  const { data } = stubStorage();
  const { hasRun, markRun } = await once();
  data.set('gothic-once', '[broken');
  expect(hasRun('bloom:s1')).toBe(false);
  markRun('bloom:s1');
  expect(hasRun('bloom:s1')).toBe(true);
});

it('remembers effects for the session when storage is unavailable, so nothing replays until a reload', async () => {
  const unavailable = () => { throw new Error('storage denied'); };
  vi.stubGlobal('localStorage', { getItem: unavailable, setItem: unavailable });
  vi.resetModules();
  const { hasRun, markRun } = await once();
  expect(hasRun('bloom:s1')).toBe(false);
  expect(() => markRun('bloom:s1')).not.toThrow();
  expect(hasRun('bloom:s1')).toBe(true);
  vi.stubGlobal('localStorage', undefined);
  expect(() => markRun('unwrap:d1')).not.toThrow();
  expect(hasRun('unwrap:d1')).toBe(true);
  vi.resetModules();
  const reloaded = await once();
  expect(reloaded.hasRun('bloom:s1')).toBe(false);
});
