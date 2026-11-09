import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import { SilkRibbon } from '@/components/silk/SilkRibbon';

const runtimeImport = vi.hoisted(() => vi.fn());
vi.mock('@/components/silk/silk-renderer', () => {
  runtimeImport();
  throw new Error('SSR must not load three.js or the silk renderer');
});

it('renders nothing on the server and never loads the GPU runtime', () => {
  expect(renderToString(createElement(SilkRibbon, {
    points: [[0, 0, 0], [100, 0, 0]], ribbonText: 'Thương nhau',
  }))).toBe('');
  expect(runtimeImport).not.toHaveBeenCalled();
});
