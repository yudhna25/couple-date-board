import React from 'react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { ThemeConfig } from '@/types/domain';

// Keep the page, provider, and theme-tab callbacks real. Only schedule hooks and
// substitute browser/network boundaries, as the suite runs in Node without a DOM.
const hooks = vi.hoisted(() => {
  type Slot = { value?: unknown; current?: unknown; deps?: unknown[]; cleanup?: void | (() => void) };
  const bank = () => ({ cursor: 0, slots: [] as Slot[], effects: [] as (() => void)[] });
  return { bank, current: bank() };
});
vi.mock('react', async original => {
  const actual = await original<typeof import('react')>();
  return { ...actual,
    useId: () => 'theme-test',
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
    useCallback(callback: unknown, deps: unknown[]) {
      const i = hooks.current.cursor++;
      const old = hooks.current.slots[i];
      if (!old || deps.some((d, k) => !Object.is(d, old.deps![k]))) {
        hooks.current.slots[i] = { value: callback, deps };
      }
      return hooks.current.slots[i].value;
    },
    useEffect(effect: () => void | (() => void), deps: unknown[]) {
      const bank = hooks.current;
      const i = bank.cursor++;
      const old = bank.slots[i];
      if (!old || deps.some((d, k) => !Object.is(d, old.deps![k]))) {
        bank.effects.push(() => {
          old?.cleanup?.();
          bank.slots[i] = { deps, cleanup: effect() };
        });
      }
    },
  };
});

import Page from '@/app/page';
import { ArtWorldProvider } from '@/components/ArtWorldProvider';
import { ThemeStudioView, type ThemeStudioViewProps } from '@/components/tab5-theme/ThemeStudioView';
import { bootIntro } from '@/lib/intro-memory';
import { ART_STYLES } from '@/lib/art-worlds';
import { SEED_THEME } from '@/lib/seed-data';

type Bank = ReturnType<typeof hooks.bank>;
type Element = React.ReactElement<Record<string, any>>;
let banks: Bank[];
let page: Bank;
let provider: Bank;
let attrs: Map<string, string>;
let storage: Map<string, string>;
let root: { getAttribute(key: string): string | null; setAttribute(key: string, value: string): void;
  removeAttribute(key: string): void; dataset: Record<string, string>; style: { setProperty(key: string, value: string): void } };

function render<T>(bank: Bank, draw: () => T): T {
  hooks.current = bank;
  bank.cursor = 0;
  const tree = draw();
  bank.effects.splice(0).forEach(effect => effect());
  return tree;
}
function renderPage() {
  const tree = render(page, Page);
  expect(tree.type).toBe(ArtWorldProvider);
  render(provider, () => ArtWorldProvider(tree.props));
  return tree as Element;
}
function find(tree: React.ReactNode, predicate: (element: Element) => boolean): Element | undefined {
  if (!React.isValidElement(tree)) return;
  const element = tree as Element;
  if (predicate(element)) return element;
  for (const child of React.Children.toArray(element.props.children)) {
    const found = find(child, predicate);
    if (found) return found;
  }
}
function boot(style: string) {
  const memory = JSON.stringify({ artStyle: style, startIso: null, vars: {} });
  storage.set('cdb-intro', memory);
  bootIntro(root, memory, ART_STYLES);
}
async function load(theme: ThemeConfig) {
  vi.stubGlobal('fetch', async () => ({ ok: true, json: async () => ({ viewerId: 'partner_a', theme }) }));
  renderPage(); renderPage();
  await Promise.resolve();
  await Promise.resolve();
  return renderPage();
}

beforeEach(() => {
  page = hooks.bank(); provider = hooks.bank(); banks = [page, provider];
  attrs = new Map(); storage = new Map();
  root = { getAttribute: key => attrs.get(key) ?? null,
    setAttribute: (key, value) => { attrs.set(key, value); },
    removeAttribute: key => { attrs.delete(key); }, dataset: {}, style: { setProperty() {} } };
  vi.stubGlobal('document', Object.assign(new EventTarget(), { documentElement: root, hidden: true }));
  vi.stubGlobal('window', { location: { search: '?tab=tab5' } });
  vi.stubGlobal('localStorage', { getItem: (key: string) => storage.get(key) ?? null,
    setItem: (key: string, value: string) => { storage.set(key, value); } });
});
afterEach(() => {
  for (const bank of banks) for (const slot of bank.slots) slot?.cleanup?.();
  vi.unstubAllGlobals();
});

it.each([undefined, 'removed-world'])('applies a loaded theme with artStyle %s as illustration after intro memory', async artStyle => {
  boot('pixel');
  await load({ ...SEED_THEME, artStyle });
  expect(root.getAttribute('data-art-style')).toBe('illustration');
});

it('applies a legacy local theme with intro memory even when boot did not set an attribute', async () => {
  storage.set('cdb-intro', JSON.stringify({ artStyle: 'illustration', startIso: null, vars: {} }));
  storage.set('cdb-local-theme', JSON.stringify({ ...SEED_THEME, artStyle: undefined }));
  await load({ ...SEED_THEME, artStyle: 'pixel' });
  expect(root.getAttribute('data-art-style')).toBe('illustration');
});

it('preserves the boot pixel attribute before a provider knows any theme', () => {
  boot('pixel');
  render(provider, () => ArtWorldProvider({ children: null }));
  expect(root.getAttribute('data-art-style')).toBe('pixel');
});

it('preserves boot pixel while the board request is pending, then resolves the legacy theme', async () => {
  boot('pixel');
  let reply!: (value: unknown) => void;
  vi.stubGlobal('fetch', () => new Promise(resolve => { reply = resolve; }));
  renderPage(); renderPage();
  expect(root.getAttribute('data-art-style')).toBe('pixel');
  reply({ ok: true, json: async () => ({ viewerId: 'partner_a', theme: { ...SEED_THEME, artStyle: undefined } }) });
  await Promise.resolve(); await Promise.resolve();
  renderPage();
  expect(root.getAttribute('data-art-style')).toBe('illustration');
});

it('switches a pixel theme to a legacy preview and restores it when the Theme tab closes', async () => {
  boot('pixel');
  const tree = await load({ ...SEED_THEME, artStyle: 'pixel' });
  expect(root.getAttribute('data-art-style')).toBe('pixel');
  const props = find(tree, el => el.type === ThemeStudioView)!.props as unknown as ThemeStudioViewProps;
  const studio = hooks.bank(); banks.push(studio);
  render(studio, () => ThemeStudioView(props));
  props.onPreviewTheme({ ...SEED_THEME, artStyle: undefined });
  renderPage();
  expect(root.getAttribute('data-art-style')).toBe('illustration');
  for (const slot of studio.slots) slot?.cleanup?.();
  studio.slots = [];
  renderPage();
  expect(root.getAttribute('data-art-style')).toBe('pixel');
});

it('leaves the active attribute in place when the root provider unmounts', () => {
  boot('pixel');
  render(provider, () => ArtWorldProvider({ artStyle: 'illustration', children: null }));
  for (const slot of provider.slots) slot?.cleanup?.();
  provider.slots = [];
  expect(root.getAttribute('data-art-style')).toBe('illustration');
});

it('restores a saved legacy theme when a pixel draft is cancelled or the Theme tab closes', async () => {
  boot('pixel');
  const tree = await load({ ...SEED_THEME, artStyle: undefined });
  const props = find(tree, el => el.type === ThemeStudioView)!.props as unknown as ThemeStudioViewProps;
  const studio = hooks.bank(); banks.push(studio);
  let preview = render(studio, () => ThemeStudioView(props));
  for (const exit of ['cancel', 'close']) {
    find(preview, el => el.type === 'input' && el.props.name === 'art-world' && el.props.value === 'pixel')!.props.onChange();
    preview = render(studio, () => ThemeStudioView(props));
    renderPage();
    expect(root.getAttribute('data-art-style')).toBe('pixel');
    if (exit === 'cancel') {
      find(preview, el => el.type === 'button' && el.props.className === 'tactile-btn ghost')!.props.onClick();
      preview = render(studio, () => ThemeStudioView(props));
    } else {
      for (const slot of studio.slots) slot?.cleanup?.();
      studio.slots = [];
    }
    renderPage();
    expect(root.getAttribute('data-art-style')).toBe('illustration');
  }
});
