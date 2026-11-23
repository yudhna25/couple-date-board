import { readFileSync } from 'node:fs';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, expect, it, vi } from 'vitest';
import { ArtWorldProvider } from '@/components/ArtWorldProvider';
import type { SilkWeave } from '@/components/silk/silk-renderer';
import { buildVelvetTile, clearVelvetTileCache, velvetTokens } from '@/components/silk/velvet-tile';
import { HangingSignsHero } from '@/components/tab1-current/HangingSignsHero';
import { acquireHeroHandoff, registerHeroHandoff } from '@/lib/hero-handoff';
import { getWorldPack } from '@/worlds';

const weave: SilkWeave = { lanes: [32, 400, -1, 400, -1], form: -1, amp: 0 };
let unregister: (() => void) | undefined;
afterEach(() => { unregister?.(); unregister = undefined; });

function registerFakeHero(sendWeave = vi.fn()) {
  const element = (opacity: string) => ({
    style: { opacity },
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 375, height: 400 }),
  });
  const sign = element('.8'), strings = element('.7'), ribbon = element('');
  unregister = registerHeroHandoff(() => ({
    sign: sign as unknown as HTMLElement,
    strings: strings as unknown as SVGSVGElement,
    ribbon: ribbon as unknown as HTMLElement,
    points: [[0, 0, 0], [375, 0, 0]],
    weave: sendWeave,
  }));
  return { sign, strings, ribbon };
}

it('gives gothic the velvet material', () => {
  expect(getWorldPack('gothic').silk).toEqual({ kind: 'velvet', base: '--bg', edge: '--ink', sheen: 0.6 });
});

it('turns every separator into a fleuron', () => {
  const fleurons = (text: string) => velvetTokens(text).filter((token) => token.kind === 'fleuron');
  expect(fleurons('minthuw ♥ jue ✦ OUR DATE BOARD')).toHaveLength(2);
  expect(fleurons('a | b · c • d')).toHaveLength(3);
  expect(fleurons('♥✦❦♡★☆•·|')).toHaveLength(9);
  expect(velvetTokens('Minh Thư ♡ Jue').filter((token) => token.kind === 'text').map((token) => token.value))
    .toEqual(['Minh Thư', 'Jue']);
});

it('finishes the weave when the lease lets go', () => {
  const calls: (SilkWeave | null)[] = [];
  registerFakeHero(vi.fn((value: SilkWeave | null) => calls.push(value)));
  const lease = acquireHeroHandoff({ keepSign: true })!;
  lease.setRibbonWeave(weave);
  lease.release();
  lease.setRibbonWeave(weave);
  lease.release();
  acquireHeroHandoff({ keepSign: true })!.release();
  expect(calls).toEqual([weave, null, null]);
});

it('keeps the sign and strings visible under a keepSign lease', () => {
  const { sign, strings, ribbon } = registerFakeHero();
  const lease = acquireHeroHandoff({ keepSign: true })!;
  expect(sign.style.opacity).toBe('.8');
  expect(strings.style.opacity).toBe('.7');
  expect(ribbon.style.opacity).toBe('0');
  lease.setRibbonWeave(weave);
  expect(ribbon.style.opacity).toBe('');
  lease.release();
  expect(sign.style.opacity).toBe('.8');
  expect(strings.style.opacity).toBe('.7');
});

it('draws the SVG fallback as black velvet with a silver rim, embroidery and Spectral SC lettering spaced 0.2 em', () => {
  const html = renderToStaticMarkup(createElement(ArtWorldProvider, {
    artStyle: 'gothic',
    children: createElement(HangingSignsHero, {
      heroDates: [{
        id: 'date', creatorId: 'partner_a', title: 'Dinner', visibility: 'public', revealAt: null,
        vibe: null, status: 'scheduled', createdAt: '2026-11-22T00:00:00Z', stages: [],
      }],
      selectedDateId: 'date', onSelectDateId: vi.fn(),
      viewerId: 'partner_a', ribbonText: 'Minh Thư ♥ Jue', nowMs: 0,
    }),
  }));
  const css = readFileSync('src/worlds/gothic/skin.css', 'utf8');
  expect(html).toContain('gothic-velvet-rim');
  expect(html).toContain('gothic-velvet-thorns');
  expect(html).toContain('Minh Thư ❦ Jue');
  expect(css).toMatch(/gothic-velvet-text[^}]*letter-spacing:\s*0?\.2em/);
});

it('caches the velvet tile canvas by text, font, width and DPR across mounts', () => {
  clearVelvetTileCache();
  const created: object[] = [];
  const ctxProxy = new Proxy({}, {
    get: (_t, key) =>
      key === 'measureText'
        ? (s: string) => ({ width: s.length * 30, actualBoundingBoxAscent: 80, actualBoundingBoxDescent: 20 })
        : vi.fn(),
    set: () => true,
  });
  vi.stubGlobal('document', {
    createElement: vi.fn(() => {
      const c = { width: 0, height: 0, getContext: () => ctxProxy };
      created.push(c);
      return c;
    }),
  });
  vi.stubGlobal('Path2D', class {});
  try {
    const a = buildVelvetTile('Minh Thư ♥ Jue', '"Spectral SC", serif', 36, 1.5);
    const b = buildVelvetTile('Minh Thư ♥ Jue', '"Spectral SC", serif', 36, 1.5);
    expect(b).toBe(a);
    expect(created).toHaveLength(1);

    // Changing any key component (text, font, width, DPR) builds a fresh tile.
    expect(buildVelvetTile('Other', '"Spectral SC", serif', 36, 1.5)).not.toBe(a);
    expect(buildVelvetTile('Minh Thư ♥ Jue', 'Georgia, serif', 36, 1.5)).not.toBe(a);
    expect(buildVelvetTile('Minh Thư ♥ Jue', '"Spectral SC", serif', 52, 1.5)).not.toBe(a);
    expect(buildVelvetTile('Minh Thư ♥ Jue', '"Spectral SC", serif', 36, 1)).not.toBe(a);
    expect(created).toHaveLength(5);
  } finally {
    clearVelvetTileCache();
    vi.unstubAllGlobals();
  }
});
