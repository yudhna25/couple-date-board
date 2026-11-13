import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import * as React from 'react';
import type { DatePlan, DateStage } from '@/types/domain';
import { poseForVibe, sceneAt, skyPhase } from '@/lib/day-story';
import { resolveArtAsset } from '@/worlds/art-worlds';

// Run DayStory's own effects in node: only hook scheduling and the DOM are faked.
const hooks = vi.hoisted(() => ({ cursor: 0, slots: [] as unknown[], effects: [] as (() => void)[] }));
vi.mock('react', async (original) => {
  const actual = await original<typeof import('react')>();
  return { ...actual,
    useRef: (initial: unknown) => { const i = hooks.cursor++; return hooks.slots[i] ?? (hooks.slots[i] = { current: initial }); },
    useState: (initial: unknown) => {
      const i = hooks.cursor++;
      const state = (hooks.slots[i] ?? (hooks.slots[i] = { value: typeof initial === 'function' ? (initial as () => unknown)() : initial })) as { value: unknown };
      return [state.value, (v: unknown) => { state.value = typeof v === 'function' ? (v as (p: unknown) => unknown)(state.value) : v; }];
    },
    useLayoutEffect: (effect: () => void | (() => void), deps?: unknown[]) => {
      const i = hooks.cursor++;
      const prior = hooks.slots[i] as { deps?: unknown[]; cleanup?: () => void } | undefined;
      if (!prior || !deps || deps.some((d, k) => !Object.is(d, prior.deps?.[k]))) hooks.effects.push(() => { prior?.cleanup?.(); hooks.slots[i] = { deps, cleanup: effect() }; });
    },
    useEffect: (effect: () => void | (() => void), deps?: unknown[]) => {
      const i = hooks.cursor++;
      const prior = hooks.slots[i] as { deps?: unknown[]; cleanup?: () => void } | undefined;
      if (!prior || !deps || deps.some((d, k) => !Object.is(d, prior.deps?.[k]))) hooks.effects.push(() => { prior?.cleanup?.(); hooks.slots[i] = { deps, cleanup: effect() }; });
    },
  };
});
vi.mock('@/components/ArtWorldProvider', () => ({ useArtStyle: () => 'illustration' }));
import { DayStory } from '@/components/tab1-current/DayStory';
import { LiveTimeline } from '@/components/tab1-current/LiveTimeline';
import { StageCard } from '@/components/tab1-current/StageCard';
import { Sheet } from '@/components/Sheet';

type El = React.ReactElement<Record<string, any>>;
const iso = (h: number) => new Date(2026, 10, 13, h, 0).toISOString();
const mk = (id: string, h: number, vibe: DateStage['vibe']): DateStage => ({ id, dateId: 'd1', sortOrder: h, startAt: iso(h), endAt: iso(h + 1), title: id, vibe, locationName: 'X', todos: [] });
const STAGES = [mk('a', 7, 'move'), mk('b', 9, 'main'), mk('c', 12, 'food'), mk('d', 16, 'chill'), mk('e', 20, 'surprise')];
const dateOf = (stages: DateStage[]) => ({ id: 'd1', creatorId: 'partner_a', title: 'Hẹn', visibility: 'public', revealAt: null, vibe: null, status: 'scheduled', createdAt: '', stages }) as unknown as DatePlan;

let frames: Map<number, FrameRequestCallback>, serial: number;
let win: EventTarget & Record<string, any>, doc: EventTarget & Record<string, any>;
let stageStyle: { writes: Array<[string, string]>; setProperty: (k: string, v: string) => void };
let rootTop: number;
let rootStyle: Record<string, string>;
let props: { date: DatePlan; nowMs?: number };
const HEADER = 64, TABBAR = 72, VH = 812, SCENE = VH - HEADER - TABBAR;

function render() {
  hooks.cursor = 0;
  const tree = DayStory({ date: props.date, viewerId: 'partner_a', nowMs: props.nowMs ?? Date.parse(iso(6)), onToggleTodo: () => {} }) as El | null;
  const visit = (v: React.ReactNode) => {
    if (!React.isValidElement(v)) { if (Array.isArray(v)) v.forEach(visit); return; }
    const el = v as El;
    if (el.props.ref && typeof el.props.ref === 'object') {
      const cls = String(el.props.className ?? '');
      el.props.ref.current = cls.includes('day-story-stage')
        ? { style: stageStyle }
        : { style: { setProperty: (k: string, v: string) => { rootStyle[k] = v; } }, getBoundingClientRect: () => ({ top: rootTop - win.scrollY, height: SCENE * props.date.stages.length }) };
    }
    React.Children.forEach(el.props.children, visit);
  };
  if (tree) visit(tree);
  hooks.effects.splice(0).forEach(e => e());
  return tree;
}
const settle = () => { let t = render(); for (let i = 0; i < 3; i++) t = render(); return t; };
const tick = () => { const p = [...frames.values()]; frames.clear(); p.forEach(fn => fn(0)); };
const run = () => { settle(); tick(); settle(); tick(); return settle(); };
const all = (tree: React.ReactNode): El[] => { const out: El[] = []; const v = (n: React.ReactNode) => { if (!React.isValidElement(n)) { if (Array.isArray(n)) n.forEach(v); return; } out.push(n as El); React.Children.forEach((n as El).props.children, v); }; v(tree); return out; };
const scenes = (tree: React.ReactNode) => all(tree).filter(e => String(e.props.className ?? '').split(' ').includes('ds-scene'));
const current = (tree: React.ReactNode) => scenes(tree).find(s => s.props['data-state'] === 'current');
const scrollTo = (y: number) => { win.scrollY = y; win.dispatchEvent(new Event('scroll')); };

beforeEach(() => {
  vi.stubGlobal('React', React);
  hooks.cursor = 0; hooks.slots = []; hooks.effects = [];
  frames = new Map(); serial = 0; rootTop = 600; rootStyle = {}; props = { date: dateOf(STAGES) };
  stageStyle = { writes: [], setProperty(k: string, v: string) { this.writes.push([k, v]); } };
  const html = { style: {} as Record<string, string>, dataset: {} };
  win = Object.assign(new EventTarget(), { innerWidth: 375, innerHeight: VH, scrollX: 0, scrollY: 0,
    matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }),
    // like the browser: an instant scrollTo moves scrollY before the next frame
    scrollTo: vi.fn(({ top }: { top: number }) => { win.scrollY = top; }) });
  doc = Object.assign(new EventTarget(), { documentElement: html,
    querySelector: (sel: string) => sel === '.app-header' ? { getBoundingClientRect: () => ({ height: HEADER }) }
      : sel === '.tabbar' ? { getBoundingClientRect: () => ({ height: TABBAR }) } : null });
  vi.stubGlobal('window', win); vi.stubGlobal('document', doc);
  vi.stubGlobal('getComputedStyle', () => ({ position: 'fixed' }));
  vi.stubGlobal('requestAnimationFrame', (fn: FrameRequestCallback) => { frames.set(++serial, fn); return serial; });
  vi.stubGlobal('cancelAnimationFrame', (id: number) => frames.delete(id));
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} });
  vi.stubGlobal('Image', class { src = ''; });
});
afterEach(() => { for (const s of hooks.slots) (s as { cleanup?: () => void })?.cleanup?.(); vi.unstubAllGlobals(); });

it('renders one scene per stage, each with sky phase, pose and card', () => {
  const tree = run();
  const list = scenes(tree);
  expect(list).toHaveLength(5);
  list.slice(0, 2).forEach((scene, i) => {
    const els = all(scene);
    expect(els.find(e => String(e.props.className ?? '').includes('ds-sky'))!.props['data-phase']).toBe(skyPhase(STAGES[i].startAt).phase);
    expect(els.find(e => e.type === 'img')!.props.src).toBe(resolveArtAsset('illustration', poseForVibe(STAGES[i].vibe)).src);
    expect(els.find(e => e.type === StageCard)!.props.stage.id).toBe(STAGES[i].id);
  });
});

it('scroll sets the scene variables in one frame', () => {
  run();
  stageStyle.writes = [];
  scrollTo(rootTop + SCENE * 1.5); scrollTo(rootTop + SCENE * 1.6);
  tick();
  const idx = stageStyle.writes.filter(([k]) => k === '--scene-index');
  const local = stageStyle.writes.filter(([k]) => k === '--scene-local');
  expect(idx).toHaveLength(1); expect(local).toHaveLength(1);
  const want = sceneAt(rootTop + SCENE * 1.6, rootTop, SCENE, 5);
  expect(Number(idx[0][1])).toBe(want.index);
  expect(Number(local[0][1])).toBeCloseTo(want.local, 3);
});

it('preloads every scene’s pose, so a far dot jump never waits on the image', () => {
  const srcs: string[] = [];
  vi.stubGlobal('Image', class { set src(v: string) { srcs.push(v); } });
  run();
  for (const st of STAGES) expect(srcs).toContain(resolveArtAsset('illustration', poseForVibe(st.vibe)).src);
});

it('re-renders only when the scene index changes', () => {
  run();
  scrollTo(rootTop + SCENE * 2.1); tick();
  expect(current(settle())!.key).toBe('c');
  scrollTo(rootTop + SCENE * 2.4); tick();
  expect(current(settle())!.key).toBe('c');
});

it('reduced motion renders today’s LiveTimeline', () => {
  win.matchMedia = () => ({ matches: true, addEventListener() {}, removeEventListener() {} });
  const tree = run();
  expect(tree!.type).toBe(LiveTimeline);
});

it('a single stage is one unpinned scene', () => {
  props = { date: dateOf([STAGES[0]]) };
  const tree = run();
  expect(String(tree!.props.className)).toBe('day-story is-single');
});

it('snap is on only while mounted', () => {
  run();
  expect(doc.documentElement.style.scrollSnapType).toBe('y proximity');
  for (const s of hooks.slots) (s as { cleanup?: () => void })?.cleanup?.();
  expect(doc.documentElement.style.scrollSnapType).toBe('');
});

it('keeps the same stage when a stage is inserted before it', () => {
  run();
  scrollTo(rootTop + SCENE * 2); tick();
  expect(current(settle())!.key).toBe('c');
  props = { date: dateOf([mk('a0', 6, 'move'), ...STAGES]) };
  const tree = run();
  expect(current(tree)!.key).toBe('c');
  expect(win.scrollTo).toHaveBeenLastCalledWith({ top: rootTop + SCENE * 3, behavior: 'instant' });
});

it('switching to a date with fewer stages clamps the scene', () => {
  run();
  scrollTo(rootTop + SCENE * 4); tick();
  expect(current(settle())!.key).toBe('e');
  props = { date: dateOf([mk('x', 9, 'main'), mk('y', 10, 'food')]) };
  const tree = run();
  expect(current(tree)!.key).toBe('y');
});

const dots = (tree: React.ReactNode) => all(tree).filter(e => e.type === 'button' && String(e.props.className ?? '').includes('ds-dot'));
const hhmm = (h: number) => `${String(h).padStart(2, '0')}:00`;

it('shows a dot per stage with its title, time and current state', () => {
  const tree = run();
  const list = dots(tree);
  expect(list).toHaveLength(5);
  list.forEach((d, i) => expect(d.props['aria-label']).toBe(`${STAGES[i].title}, ${hhmm([7, 9, 12, 16, 20][i])}`));
  expect(list[0].props['aria-current']).toBe('step');
  expect(list[1].props['aria-current']).toBeUndefined();
});

it('tapping a dot scrolls smoothly to its scene', () => {
  const tree = run();
  dots(tree)[3].props.onClick();
  expect(win.scrollTo).toHaveBeenLastCalledWith({ top: rootTop + 3 * SCENE, behavior: 'smooth' });
});

it('Xem cả ngày opens the whole day in a Sheet, and closing removes it', () => {
  let tree = run();
  const btn = all(tree).find(e => e.type === 'button' && e.props.children === 'Xem cả ngày')!;
  btn.props.onClick();
  tree = settle();
  const sheet = all(tree).find(e => e.type === Sheet)!;
  expect(sheet).toBeDefined();
  expect(all(sheet.props.children).some(e => e.type === LiveTimeline)).toBe(true);
  sheet.props.onClose();
  expect(all(settle()).some(e => e.type === Sheet)).toBe(false);
});

it('opens on the live stage when the page is at its top', () => {
  props = { date: dateOf(STAGES), nowMs: Date.parse(iso(12)) + 60_000 };
  run();
  expect(win.scrollTo).toHaveBeenCalledTimes(1);
  expect(win.scrollTo).toHaveBeenLastCalledWith({ top: rootTop + 2 * SCENE, behavior: 'instant' });
});

it('does not move a page the user already scrolled', () => {
  props = { date: dateOf(STAGES), nowMs: Date.parse(iso(12)) + 60_000 };
  win.scrollY = 40;
  run();
  expect(win.scrollTo).not.toHaveBeenCalled();
});

it('a live stage change while reading does not jump, but the live pin moves', () => {
  props = { date: dateOf(STAGES), nowMs: Date.parse(iso(9)) + 60_000 };
  win.scrollY = 40;
  let tree = run();
  expect(dots(tree)[1].props.className).toContain('is-live');
  props = { date: dateOf(STAGES), nowMs: Date.parse(iso(12)) + 60_000 };
  tree = run();
  expect(win.scrollTo).not.toHaveBeenCalled();
  expect(dots(tree)[2].props.className).toContain('is-live');
  expect(dots(tree)[1].props.className).not.toContain('is-live');
});

it('a viewport height change keeps the scene in view', () => {
  run();
  scrollTo(rootTop + SCENE * 3); tick(); settle();
  win.innerHeight = VH - 100;
  win.dispatchEvent(new Event('resize')); tick();
  const newScene = VH - 100 - HEADER - TABBAR;
  expect(win.scrollTo).toHaveBeenLastCalledWith({ top: rootTop + 3 * newScene, behavior: 'instant' });
  tick();
  expect(current(settle())!.key).toBe('d');
});

it('renders content only for the scenes around the current one (keeps scene changes cheap)', () => {
  const tree = run();
  const full = scenes(tree).filter(s => all(s).some(e => e.type === StageCard)).map(s => s.key);
  expect(full).toEqual(['a', 'b']);
  scrollTo(rootTop + SCENE * 3); tick();
  const after = scenes(settle()).filter(s => all(s).some(e => e.type === StageCard)).map(s => s.key);
  expect(after).toEqual(['c', 'd', 'e']);
});

it('writes the real header height for the sticky offset', () => {
  run();
  expect(rootStyle['--app-header-h']).toBe(`${HEADER}px`);
});

it('C1: snap points and the scene model agree (no header scroll-padding)', () => {
  run();
  expect(doc.documentElement.style.scrollPaddingTop ?? '').toBe('');
});

it('I1: a viewport change while reading below the story does not pull the page back', () => {
  run();
  win.scrollY = rootTop + SCENE * 4 + 900; // below the last scene
  win.dispatchEvent(new Event('scroll')); tick(); settle();
  win.scrollTo.mockClear();
  win.innerHeight = VH - 100; win.dispatchEvent(new Event('resize')); tick();
  expect(win.scrollTo).not.toHaveBeenCalled();
});

it('I1: a stage inserted while the user is above the story does not scroll the page', () => {
  run();
  win.scrollTo.mockClear();
  props = { date: dateOf([mk('a0', 6, 'move'), ...STAGES]) };
  run();
  expect(win.scrollTo).not.toHaveBeenCalled();
});

it('I2: crossing into the next scene never shows the old scene back for a frame', () => {
  run();
  scrollTo(rootTop + SCENE * 0.9); tick(); settle();
  stageStyle.writes = [];
  scrollTo(rootTop + SCENE * 1.05); tick(); // React has not re-rendered index 1 yet
  const t = stageStyle.writes.filter(([k]) => k === '--scene-t').at(-1)![1];
  expect(Number(t)).toBe(1); // hold the finished take-over until the new scene renders
  stageStyle.writes = [];
  settle(); // layout effect repaints with the real t of scene 1 synchronously
  expect(Number(stageStyle.writes.filter(([k]) => k === '--scene-t').at(-1)![1])).toBe(0);
});

it('I3: a locked secret date keeps the LiveTimeline brief', () => {
  props = { date: { ...dateOf([]), visibility: 'secret', creatorId: 'partner_b', revealAt: new Date(2030, 0, 1).toISOString() } as unknown as DatePlan };
  const tree = run();
  expect(tree!.type).toBe(LiveTimeline);
});

it('I5: only the current scene is interactive', () => {
  const tree = run();
  for (const sc of scenes(tree)) expect(Boolean(sc.props.inert)).toBe(sc.props['data-state'] !== 'current');
});

it('I6: browsers without overflow clip get the list (the stage could not pin)', () => {
  vi.stubGlobal('CSS', { supports: (p: string, v: string) => !(p === 'overflow-x' && v === 'clip') });
  const tree = run();
  expect(tree!.type).toBe(LiveTimeline);
});
