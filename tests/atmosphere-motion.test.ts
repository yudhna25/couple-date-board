import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type React from 'react';

const hooks = vi.hoisted(() => ({ value: 'paused', effect: undefined as undefined | (() => void | (() => void)) }));
vi.mock('react', async original => ({
  ...await original<typeof import('react')>(),
  useState: () => [hooks.value, (value: string) => { hooks.value = value; }],
  useLayoutEffect: (effect: () => void | (() => void)) => { hooks.effect = effect; },
}));

let doc: EventTarget & { hidden: boolean }, query: EventTarget & { matches: boolean };
let cleanup: undefined | void | (() => void);
beforeEach(() => {
  hooks.value = 'paused';
  doc = Object.assign(new EventTarget(), { hidden: false });
  query = Object.assign(new EventTarget(), { matches: false });
  vi.stubGlobal('document', doc);
  vi.stubGlobal('window', { matchMedia: () => query });
});
afterEach(() => { cleanup?.(); cleanup = undefined; vi.unstubAllGlobals(); });

it('pauses all CSS loops while hidden, resumes, and reacts to reduced motion', async () => {
  const { AtmosphereScene } = await import('@/worlds/atmosphere');
  const render = () => AtmosphereScene({ world: 'anime', children: null }) as React.ReactElement<{ 'data-motion': string }>;
  expect(render().props['data-motion']).toBe('paused');
  cleanup = hooks.effect!();
  expect(render().props['data-motion']).toBe('running');
  doc.hidden = true; doc.dispatchEvent(new Event('visibilitychange'));
  expect(render().props['data-motion']).toBe('paused');
  doc.hidden = false; doc.dispatchEvent(new Event('visibilitychange'));
  expect(render().props['data-motion']).toBe('running');
  query.matches = true; query.dispatchEvent(new Event('change'));
  expect(render().props['data-motion']).toBe('static');
  query.matches = false; query.dispatchEvent(new Event('change'));
  expect(render().props['data-motion']).toBe('running');
  cleanup?.(); cleanup = undefined;
  doc.hidden = true; doc.dispatchEvent(new Event('visibilitychange'));
  query.matches = true; query.dispatchEvent(new Event('change'));
  expect(render().props['data-motion']).toBe('running');
});

it('never starts loops on an initially hidden or reduced-motion document', async () => {
  const { AtmosphereScene } = await import('@/worlds/atmosphere');
  doc.hidden = true;
  AtmosphereScene({ world: 'pixel', children: null }); cleanup = hooks.effect!();
  expect(hooks.value).toBe('paused');
  cleanup?.();
  query.matches = true;
  AtmosphereScene({ world: 'pixel', children: null }); cleanup = hooks.effect!();
  expect(hooks.value).toBe('static');
});
