import { expect, it } from 'vitest';
import { pickMoment, ratedMoment } from '@/lib/gothic-moments';
import type { DatePlan } from '@/types/domain';

const at = (time: string) => Date.parse(`2026-11-21T${time}:00+07:00`);
const iso = (time: string) => new Date(at(time)).toISOString();
const unseen = () => false;
const startSeen = (key: string) => key.startsWith('start:');

function dateWithStages(times: [string, string][], overrides: Partial<DatePlan> = {}): DatePlan {
  const id = overrides.id ?? 'd1';
  return {
    id, creatorId: 'partner_a', title: 'Hẹn nhau', visibility: 'public', revealAt: null,
    vibe: null, status: 'scheduled', createdAt: iso('08:00'),
    stages: times.map(([start, end], i) => ({
      id: `${id}-s${i + 1}`, dateId: id, title: `Chặng ${i + 1}`, sortOrder: i,
      startAt: iso(start), endAt: iso(end), vibe: 'food', locationName: '', todos: [],
    })),
    ...overrides,
  };
}

it.each([
  ['09:59', unseen, undefined],
  ['10:20', unseen, 'start'],
  ['10:20', startSeen, undefined],
  ['12:30', unseen, undefined],
] as const)('checks the start window at %s with the given device history', (time, seen, kind) => {
  const date = dateWithStages([['10:00', '11:00'], ['11:00', '12:00']]);
  expect(pickMoment([date], 'partner_a', at(time), seen)?.kind).toBe(kind);
});

it('keeps the latest stage for less than 30 minutes, including the last stage of a date', () => {
  const date = dateWithStages([['09:10', '09:50'], ['09:50', '10:00']]);
  expect(pickMoment([date], 'partner_a', at('10:10'), startSeen)).toEqual({
    kind: 'stage', key: 'stage:d1-s2', main: 'Một đoá hồng đã nở', sub: 'Chặng 2', atMs: at('10:00'),
  });
  expect(pickMoment([date], 'partner_a', at('10:10'), (key) => key === 'stage:d1-s2')).toBeNull();
  expect(pickMoment([date], 'partner_a', at('10:29'), startSeen)?.kind).toBe('stage');
  expect(pickMoment([date], 'partner_a', at('10:30'), startSeen)).toBeNull();
});

it('does not replay a start after a newer stage banner has already run and expired', () => {
  const date = dateWithStages([['09:00', '10:00'], ['10:00', '12:00']]);
  expect(pickMoment([date], 'partner_a', at('10:45'), (key) => key === 'stage:d1-s1')).toBeNull();
});

it('picks the newer event across dates and leaves the older event unqueued', () => {
  const past = dateWithStages([['09:00', '10:00']]);
  const current = dateWithStages([['10:05', '12:00']], { id: 'd2' });
  expect(pickMoment([past, current], 'partner_a', at('10:20'), unseen)).toEqual({
    kind: 'start', key: 'start:d2', main: 'Lời thề dưới hoa hồng',
    sub: 'Hai trái tim cùng một nhịp', atMs: at('10:05'),
  });
  expect(pickMoment([current, past], 'partner_a', at('10:20'), (key) => key === 'start:d2')).toBeNull();
});

it('keeps a secret hidden from the partner until its reveal time', () => {
  const secret = dateWithStages([['10:00', '11:00'], ['11:00', '12:00']], {
    visibility: 'secret', creatorId: 'partner_b', revealAt: iso('11:10'),
  });
  expect(pickMoment([secret], 'partner_a', at('10:20'), unseen)).toBeNull();
  expect(pickMoment([secret], 'partner_a', at('11:09'), unseen)).toBeNull();
  expect(pickMoment([secret], 'partner_a', at('11:10'), unseen)?.sub).toBe('Chặng 1');
  expect(pickMoment([secret], 'partner_b', at('10:20'), unseen)?.kind).toBe('start');
  expect(pickMoment([{ ...secret, isLockedSecret: true }], 'partner_a', at('11:10'), unseen)).toBeNull();
});

it('skips dates with no scheduled stages and dates removed from the board', () => {
  const date = dateWithStages([['10:00', '11:00']]);
  expect(pickMoment([
    dateWithStages([]), { ...date, status: 'archived' }, { ...date, deletedAt: iso('10:15') },
  ], 'partner_a', at('10:20'), unseen)).toBeNull();
});

it('makes the saved rating banner specific to the viewer', () => {
  const date = dateWithStages([], { title: 'Đi Đà Lạt' });
  expect(ratedMoment(date, 0)).toEqual({
    kind: 'rated', key: 'rated:d1:partner_a', main: 'Ký ức đã được ép vào trang sách', sub: 'Đi Đà Lạt', atMs: 0,
  });
  expect(ratedMoment(date, 0, 'partner_b').key).toBe('rated:d1:partner_b');
});
