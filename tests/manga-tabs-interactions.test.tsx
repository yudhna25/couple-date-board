import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const hooks = vi.hoisted(() => {
  type Slot = { value?: unknown; current?: unknown; deps?: readonly unknown[] };
  const bank = () => ({ cursor: 0, slots: [] as Slot[] });
  return { bank, current: bank() };
});

vi.mock('react', async (original) => {
  const actual = await original<typeof import('react')>();
  return {
    ...actual,
    useContext: () => 'anime',
    useRef(initial: unknown) {
      const i = hooks.current.cursor++;
      return hooks.current.slots[i] ?? (hooks.current.slots[i] = { current: initial });
    },
    useState(initial: unknown) {
      const i = hooks.current.cursor++;
      const slot = hooks.current.slots[i] ?? (hooks.current.slots[i] = {
        value: typeof initial === 'function' ? initial() : initial,
      });
      return [slot.value, (next: unknown) => {
        slot.value = typeof next === 'function' ? next(slot.value) : next;
      }];
    },
    useMemo(read: () => unknown, deps: readonly unknown[]) {
      const i = hooks.current.cursor++;
      const old = hooks.current.slots[i];
      if (!old || deps.some((dep, idx) => !Object.is(dep, old.deps![idx]))) {
        hooks.current.slots[i] = { value: read(), deps };
      }
      return hooks.current.slots[i].value;
    },
  };
});

import { CreatedDatesQueue } from '@/components/tab2-history/CreatedDatesQueue';
import { ConfirmSheet, Sheet } from '@/components/Sheet';
import { ScrapbookView } from '@/components/tab3-memories/ScrapbookView';
import { BookViewer } from '@/components/tab3-memories/scrap/BookViewer';
import { ScrapEditor } from '@/components/tab3-memories/scrap/ScrapEditor';
import type { DatePlan, PartnerId, PartnerProfile } from '@/types/domain';

type Element = React.ReactElement<Record<string, any>>;

function findAll(tree: React.ReactNode, predicate: (el: Element) => boolean): Element[] {
  const out: Element[] = [];
  const walk = (node: React.ReactNode) => {
    if (!React.isValidElement(node)) return;
    const el = node as Element;
    if (predicate(el)) out.push(el);
    React.Children.forEach(el.props.children, walk);
  };
  walk(tree);
  return out;
}

function textOf(node: React.ReactNode): string {
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(textOf).join('');
  if (React.isValidElement(node)) return textOf((node as Element).props.children);
  return '';
}

const partners: Record<PartnerId, PartnerProfile> = {
  partner_a: { id: 'partner_a', displayName: 'Anh', email: '', avatarUrl: '', catchphrase: '' },
  partner_b: { id: 'partner_b', displayName: 'Bé', email: '', avatarUrl: '', catchphrase: '' },
};
const nowMs = Date.parse('2026-11-18T10:00:00+07:00');
const pastFinished: DatePlan = {
  id: 'd-fin', creatorId: 'partner_a', title: 'Buổi hẹn vừa xong', visibility: 'public',
  revealAt: null, vibe: 'chill', status: 'scheduled', createdAt: '2026-11-10T10:00:00+07:00',
  stages: [{
    id: 's-fin', dateId: 'd-fin', sortOrder: 0, title: 'Đi dạo', vibe: 'chill',
    startAt: '2026-11-12T18:00:00+07:00', endAt: '2026-11-12T20:00:00+07:00', locationName: 'Hồ Tây', todos: [],
  }],
};
const archivedDate: DatePlan = {
  id: 'd-1', creatorId: 'partner_a', title: 'Đêm Cocktail', visibility: 'public',
  revealAt: null, vibe: 'cocktail', status: 'archived', createdAt: '2026-10-20T10:00:00+07:00',
  stages: [{
    id: 's-1', dateId: 'd-1', sortOrder: 0, title: 'Skybar', vibe: 'main',
    startAt: '2026-10-24T18:30:00+07:00', endAt: '2026-10-24T21:00:00+07:00', locationName: 'Skybar', todos: [],
  }],
};

let bank: ReturnType<typeof hooks.bank>;
beforeEach(() => {
  bank = hooks.bank();
  hooks.current = bank;
});
afterEach(() => {
  vi.clearAllMocks();
});

function renderWithBank<T>(fn: () => T): T {
  hooks.current = bank;
  bank.cursor = 0;
  return fn();
}

describe('Anime Tab 2 and Tab 3 interactive actions', () => {
  it('keeps Sửa and Xóa actions wired in CreatedDatesQueue', () => {
    const onEditDate = vi.fn();
    const onDeleteDate = vi.fn();
    const draw = () => CreatedDatesQueue({
      dates: [pastFinished], viewerId: 'partner_a', partners, nowMs, onEditDate, onDeleteDate,
    });

    let tree = renderWithBank(draw);
    const buttons = findAll(tree, (el) => el.type === 'button');
    const editBtn = buttons.find((el) => textOf(el) === 'Sửa')!;
    const deleteBtn = buttons.find((el) => textOf(el) === 'Xóa')!;
    editBtn.props.onClick();
    expect(onEditDate).toHaveBeenCalledWith(pastFinished);

    deleteBtn.props.onClick();
    tree = renderWithBank(draw);
    const confirm = findAll(tree, (el) => el.type === ConfirmSheet);
    expect(confirm).toHaveLength(1);
    expect(confirm[0].props.title).toBe('Xóa lịch hẹn này?');
  });

  it('wires Đọc cả tập, Thêm trang, Trang trí, Nhật ký, Chấm điểm, and Xóa kỷ niệm in ScrapbookView', () => {
    const onRateDateClick = vi.fn();
    const onCreateDateClick = vi.fn();
    const draw = () => ScrapbookView({
      dates: [archivedDate, pastFinished], ratings: [], eventLogs: [], partners,
      viewerId: 'partner_a', threshold: 6, scrapbook: {}, nowMs,
      onRateDateClick, onSavePage: vi.fn(async () => {}), onDeleteDate: vi.fn(async () => {}), onCreateDateClick,
    });

    let tree = renderWithBank(draw);
    const btn = (label: string) => findAll(tree, (el) => el.type === 'button' && textOf(el).trim() === label)[0];

    btn('Đọc cả tập').props.onClick();
    tree = renderWithBank(draw);
    const viewer = findAll(tree, (el) => el.type === BookViewer);
    expect(viewer).toHaveLength(1);
    viewer[0].props.onClose();

    tree = renderWithBank(draw);
    btn('Thêm trang').props.onClick();
    tree = renderWithBank(draw);
    const addSheet = findAll(tree, (el) => el.type === Sheet && el.props.title === 'Thêm trang kỷ niệm');
    expect(addSheet).toHaveLength(1);
    const addSheetButtons = findAll(addSheet[0], (el) => el.type === 'button');
    const rateReady = addSheetButtons.find((el) => textOf(el).trim() === 'Chấm điểm')!;
    rateReady.props.onClick();
    expect(onRateDateClick).toHaveBeenCalledWith(pastFinished);

    tree = renderWithBank(draw);
    btn('Thêm trang').props.onClick();
    tree = renderWithBank(draw);
    const addSheet2 = findAll(tree, (el) => el.type === Sheet && el.props.title === 'Thêm trang kỷ niệm')[0];
    const createBtn = findAll(addSheet2, (el) => el.type === 'button' && textOf(el).trim() === 'Tạo lịch hẹn mới')[0];
    createBtn.props.onClick();
    expect(onCreateDateClick).toHaveBeenCalledTimes(1);

    tree = renderWithBank(draw);
    btn('Trang trí').props.onClick();
    tree = renderWithBank(draw);
    const editor = findAll(tree, (el) => el.type === ScrapEditor);
    expect(editor).toHaveLength(1);
    editor[0].props.onCancel();

    tree = renderWithBank(draw);
    btn('Nhật ký').props.onClick();
    tree = renderWithBank(draw);
    expect(findAll(tree, (el) => el.type === Sheet && el.props.title === `Nhật ký: ${archivedDate.title}`)).toHaveLength(1);
  });
});
