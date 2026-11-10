import { describe, expect, it, vi } from 'vitest';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { ArtWorldProvider } from '@/components/ArtWorldProvider';
import { Icon } from '@/components/Icon';
import { WorldFrame } from '@/components/WorldFrame';
import { ICON_NAMES, missingIcons } from '@/worlds/ui';
import { WORLD_PACKS } from '@/worlds';
import { pixelIcon } from '@/lib/pixel-icon';
import { pixelWorld } from '@/worlds/pixel/world';
import illustrationUi from '@/worlds/illustration/ui';
import { ARTWORLD_TOKEN_KEYS } from '@/worlds/types';
import type { ArtStyle } from '@/types/domain';

function render(artStyle: ArtStyle, node: React.ReactElement): string {
  return renderToStaticMarkup(React.createElement(ArtWorldProvider, { artStyle, children: node }));
}

describe('world icons', () => {
  it('Illustration draws every icon name', () => {
    expect(missingIcons('illustration')).toEqual([]);
  });

  it('falls back to Illustration for icons a world does not draw', () => {
    const closePath = 'M6 14l6-6 6 6';
    expect(render('illustration', React.createElement(Icon, { name: 'arrow-up' }))).toContain(closePath);
    expect(render('pixel', React.createElement(Icon, { name: 'arrow-up' }))).toContain(closePath);
  });

  it('is decorative without a label and an image with one', () => {
    const plain = render('illustration', React.createElement(Icon, { name: 'bell' }));
    expect(plain).toContain('aria-hidden="true"');
    expect(plain).not.toContain('role=');
    expect(plain).toContain('class="ui-icon"');
    const labelled = render('illustration', React.createElement(Icon, { name: 'bell', label: 'Thông báo' }));
    expect(labelled).toContain('role="img"');
    expect(labelled).toContain('aria-label="Thông báo"');
    expect(labelled).not.toContain('aria-hidden');
  });

  it('keeps default stroke weights and honours a strokeWidth override', () => {
    expect(render('illustration', React.createElement(Icon, { name: 'close' }))).toContain('stroke-width="3"');
    expect(render('illustration', React.createElement(Icon, { name: 'bell' }))).toContain('stroke-width="2.2"');
    expect(render('illustration', React.createElement(Icon, { name: 'close', strokeWidth: 2.2 }))).toContain('stroke-width="2.2"');
  });

  it('applies the size', () => {
    expect(render('illustration', React.createElement(Icon, { name: 'plus', size: 22 }))).toContain('width="22" height="22"');
  });

  it('provides and renders Illustration’s decorative sign frame without fixed colors', () => {
    expect(illustrationUi.frames?.sign).toBeTypeOf('function');
    const markup = render('illustration', React.createElement(WorldFrame, { part: 'sign' }));
    expect(markup).toContain('world-frame-sign');
    expect(markup).toContain('illustration-sign-stitch');
    expect(markup).not.toMatch(/#[0-9a-f]{3,8}\b/i);
  });

  it('reports missing icons per world without failing', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    for (const pack of WORLD_PACKS) {
      const missing = missingIcons(pack.id);
      expect(missing.every((name) => ICON_NAMES.includes(name))).toBe(true);
      if (missing.length) console.warn(`[world:${pack.id}] icons falling back to Illustration: ${missing.join(', ')}`);
    }
    warn.mockRestore();
  });
});


describe('pixel world', () => {
  it('validates the 16 by 16 grid', () => {
    expect(() => pixelIcon(Array(15).fill('.'.repeat(16)))).toThrow();
    expect(() => pixelIcon(Array(16).fill('.'.repeat(15)))).toThrow();
  });

  it('merges horizontal pixels into a crisp filled path', () => {
    const rows = ['##..'.padEnd(16, '.'), ...Array(15).fill('.'.repeat(16))];
    const markup = renderToStaticMarkup(pixelIcon(rows));
    expect(markup).toContain('shape-rendering="crispEdges"');
    expect(markup).toContain('M0 0h2v1h-2z');
    expect(markup).not.toContain('stroke=');
  });

  it('provides the required icons and square radius tokens', () => {
    expect(missingIcons('pixel')).not.toEqual(expect.arrayContaining(['tab-now', 'tab-calendar', 'tab-scrapbook', 'tab-couple', 'tab-theme', 'close', 'plus', 'check', 'bell']));
    for (const name of ['tab-now', 'tab-calendar', 'tab-scrapbook', 'tab-couple', 'tab-theme', 'close', 'plus', 'check', 'bell'] as const) expect(missingIcons('pixel')).not.toContain(name);
    for (const key of ARTWORLD_TOKEN_KEYS.filter((key) => key.includes('radius'))) expect(pixelWorld.tokens?.[key]).toBe('0');
  });
});
