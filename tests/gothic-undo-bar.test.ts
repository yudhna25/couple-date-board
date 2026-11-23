import * as React from 'react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { PartnerId, PartnerProfile, TrashedDate } from '@/types/domain';

const hooks = vi.hoisted(() => ({ cursor: 0, slots: [] as unknown[], layoutEffects: [] as (() => void)[], effects: [] as (() => void)[] }));
const soundMock = vi.hoisted(() => ({ play: vi.fn(), stopWick: vi.fn() }));
const world = vi.hoisted(() => ({ style: 'gothic' }));

vi.mock('react', async (original) => {
  const actual = await original<typeof import('react')>();
  return {
    ...actual,
    useRef: (initial: unknown) => {
      const i = hooks.cursor++;
      return hooks.slots[i] ?? (hooks.slots[i] = { current: initial });
    },
    useState: (initial: unknown) => {
      const i = hooks.cursor++;
      const state = (hooks.slots[i] ?? (hooks.slots[i] = { value: typeof initial === 'function' ? (initial as () => unknown)() : initial })) as { value: unknown };
      return [
        state.value,
        (next: unknown) => {
          state.value = typeof next === 'function' ? (next as (prev: unknown) => unknown)(state.value) : next;
        },
      ];
    },
    useLayoutEffect: (effect: () => void | (() => void), deps: unknown[]) => {
      const i = hooks.cursor++;
      const prior = hooks.slots[i] as { deps: unknown[]; cleanup?: () => void } | undefined;
      if (!prior || deps.some((d, k) => !Object.is(d, prior.deps[k]))) {
        hooks.layoutEffects.push(() => { prior?.cleanup?.(); hooks.slots[i] = { deps, cleanup: effect() }; });
      }
    },
    useEffect: (effect: () => void | (() => void), deps: unknown[]) => {
      const i = hooks.cursor++;
      const prior = hooks.slots[i] as { deps: unknown[]; cleanup?: () => void } | undefined;
      if (!prior || deps.some((d, k) => !Object.is(d, prior.deps[k]))) {
        hooks.effects.push(() => { prior?.cleanup?.(); hooks.slots[i] = { deps, cleanup: effect() }; });
      }
    },
  };
});

vi.mock('@/components/ArtWorldProvider', () => ({ useArtStyle: () => world.style }));
vi.mock('@/components/Portal', () => ({ Portal: ({ children }: { children: React.ReactNode }) => children }));
vi.mock('@/components/gothic/sound', () => ({ gothicSound: soundMock }));

import { UndoDeleteBar } from '@/components/UndoDeleteBar';

const PARTNERS: Record<PartnerId, PartnerProfile> = {
  partner_a: { id: 'partner_a', displayName: 'Minthư', gender: 'female', email: '', avatarUrl: '', catchphrase: '' },
  partner_b: { id: 'partner_b', displayName: 'Jue', gender: 'male', email: '', avatarUrl: '', catchphrase: '' },
};

function makeTrash(id: string, title: string, remainingMs = 280_000): TrashedDate {
  return {
    id,
    title,
    kind: 'date',
    deletedBy: 'partner_a',
    deletedAt: `2026-11-23T10:00:0${id.slice(-1)}Z`,
    remainingMs,
  };
}

type AnyEl = React.ReactElement<Record<string, any>>;

function collectElements(node: React.ReactNode, out: AnyEl[] = []): AnyEl[] {
  if (!React.isValidElement(node)) {
    if (Array.isArray(node)) node.forEach((child) => collectElements(child, out));
    return out;
  }
  const el = node as AnyEl;
  out.push(el);
  collectElements(el.props.children, out);
  return out;
}

function renderBar(items: TrashedDate[], receivedAt: number, onUndo = vi.fn(async () => {})) {
  hooks.cursor = 0;
  const tree = UndoDeleteBar({
    items,
    receivedAt,
    viewerId: 'partner_a',
    partners: PARTNERS,
    onUndo,
  });
  hooks.layoutEffects.splice(0).forEach((fn) => fn());
  hooks.effects.splice(0).forEach((fn) => fn());
  return tree;
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2026-11-23T10:01:00Z'));
  hooks.cursor = 0;
  hooks.slots = [];
  hooks.layoutEffects = [];
  hooks.effects = [];
  world.style = 'gothic';
  soundMock.play.mockReset();
  soundMock.stopWick.mockReset();
  vi.stubGlobal('document', {
    documentElement: { style: { setProperty: vi.fn(), removeProperty: vi.fn() } },
  });
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} });
});

afterEach(() => {
  for (const slot of hooks.slots) (slot as { cleanup?: () => void })?.cleanup?.();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it('plays the match sound only for a new deletion, not on mount with existing trash or when the next pending deletion takes over', async () => {
  const now = Date.now();
  const existing = makeTrash('d1', 'Buổi hẹn cũ', 240_000);
  const newest = makeTrash('d2', 'Buổi hẹn mới', 299_000);

  // 1. Mounting with an existing trash item must NOT strike a match (only quiet wick).
  renderBar([existing], now);
  expect(soundMock.play).not.toHaveBeenCalledWith('del');
  expect(soundMock.play).not.toHaveBeenCalledWith('del', 0);
  expect(soundMock.play).toHaveBeenCalledWith('del', 1);

  soundMock.play.mockClear();

  // 2. A brand-new deletion arrives -> strikes the match.
  const onUndo = vi.fn(async () => {});
  const treeWithTwo = renderBar([newest, existing], now, onUndo);
  expect(soundMock.play).toHaveBeenCalledWith('del');

  soundMock.play.mockClear();

  // 3. Undoing the newest deletion lets the older pending deletion take over -> NO match replay.
  const undoBtn = collectElements(treeWithTwo).find((el) => el.type === 'button' && el.props.className?.includes('undo-btn'))!;
  expect(undoBtn).toBeDefined();
  await undoBtn.props.onClick();
  renderBar([existing], now, onUndo);
  expect(soundMock.play).toHaveBeenCalledWith('undo', 1);
  expect(soundMock.play).not.toHaveBeenCalledWith('del');
  expect(soundMock.play).not.toHaveBeenCalledWith('del', 0);
  expect(soundMock.play).toHaveBeenCalledWith('del', 1);
});

it('shows one undo bar for the newest deletion with a +N count in gothic, keeping older deletions undoable in order', async () => {
  const now = Date.now();
  const d3 = makeTrash('d3', 'Hẹn thứ ba', 299_000);
  const d2 = makeTrash('d2', 'Hẹn thứ hai', 290_000);
  const d1 = makeTrash('d1', 'Hẹn đầu tiên', 280_000);
  const undone: string[] = [];
  const onUndo = vi.fn(async (id: string) => { undone.push(id); });

  const textOf = (node: React.ReactNode): string => {
    if (typeof node === 'string' || typeof node === 'number') return String(node);
    if (Array.isArray(node)) return node.map(textOf).join('');
    if (React.isValidElement<Record<string, any>>(node)) return textOf(node.props.children);
    return '';
  };

  // Three deletions in gothic -> only one .undo-bar shown, for the newest, with "+2".
  let tree = renderBar([d3, d2, d1], now, onUndo);
  let bars = collectElements(tree).filter((el) => el.props.className === 'undo-bar');
  expect(bars).toHaveLength(1);
  expect(textOf(bars[0])).toContain('Hẹn thứ ba');
  const badge3 = collectElements(bars[0]).find((el) => el.props.className === 'gothic-undo-more');
  expect(badge3).toBeDefined();
  expect(textOf(badge3)).toContain('+2');

  // Undo acts on the newest (d3), then d2 takes over with "+1".
  const btn3 = collectElements(bars[0]).find((el) => el.type === 'button' && el.props.className?.includes('undo-btn'))!;
  await btn3.props.onClick();
  tree = renderBar([d2, d1], now, onUndo);
  bars = collectElements(tree).filter((el) => el.props.className === 'undo-bar');
  expect(bars).toHaveLength(1);
  expect(textOf(bars[0])).toContain('Hẹn thứ hai');
  const badge2 = collectElements(bars[0]).find((el) => el.props.className === 'gothic-undo-more');
  expect(badge2).toBeDefined();
  expect(textOf(badge2)).toContain('+1');

  // Undo d2 -> d1 takes over with no count badge.
  const btn2 = collectElements(bars[0]).find((el) => el.type === 'button' && el.props.className?.includes('undo-btn'))!;
  await btn2.props.onClick();
  tree = renderBar([d1], now, onUndo);
  bars = collectElements(tree).filter((el) => el.props.className === 'undo-bar');
  expect(bars).toHaveLength(1);
  expect(textOf(bars[0])).toContain('Hẹn đầu tiên');
  expect(collectElements(bars[0]).find((el) => el.props.className === 'gothic-undo-more')).toBeUndefined();

  // Undo d1 -> all three undone in newest-first order.
  const btn1 = collectElements(bars[0]).find((el) => el.type === 'button' && el.props.className?.includes('undo-btn'))!;
  await btn1.props.onClick();
  expect(undone).toEqual(['d3', 'd2', 'd1']);

  // Non-gothic worlds keep stacking up to 3 (spec §13).
  hooks.cursor = 0; hooks.slots = []; hooks.layoutEffects = []; hooks.effects = [];
  world.style = 'illustration';
  const otherTree = renderBar([d3, d2, d1], now, onUndo);
  const otherBars = collectElements(otherTree).filter((el) => el.props.className === 'undo-bar');
  expect(otherBars).toHaveLength(3);
});
