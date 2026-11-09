import { describe, expect, it, vi } from 'vitest';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { ArtWorldProvider } from '@/components/ArtWorldProvider';
import { Icon } from '@/components/Icon';
import { WorldFrame } from '@/components/WorldFrame';
import { ICON_NAMES, missingIcons } from '@/worlds/ui';
import { WORLD_PACKS } from '@/worlds';
import type { ArtStyle } from '@/types/domain';

function render(artStyle: ArtStyle, node: React.ReactElement): string {
  return renderToStaticMarkup(React.createElement(ArtWorldProvider, { artStyle, children: node }));
}

describe('world icons', () => {
  it('Illustration draws every icon name', () => {
    expect(missingIcons('illustration')).toEqual([]);
  });

  it('falls back to Illustration for icons a world does not draw', () => {
    const closePath = 'M6 6l12 12M18 6L6 18';
    expect(render('illustration', React.createElement(Icon, { name: 'close' }))).toContain(closePath);
    expect(render('pixel', React.createElement(Icon, { name: 'close' }))).toContain(closePath);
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

  it('renders no frame for a world without one', () => {
    expect(render('illustration', React.createElement(WorldFrame, { part: 'sign' }))).toBe('');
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
