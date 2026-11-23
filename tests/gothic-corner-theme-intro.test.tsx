import { readFileSync } from 'node:fs';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import { ArtWorldProvider } from '@/components/ArtWorldProvider';
import { loadScene } from '@/components/intro/scenes';
import { LOOM, LOOM_STRETCH } from '@/components/intro/loom/timeline';
import { OurCornerView } from '@/components/tab4-corner/OurCornerView';
import { ThemeStudioView } from '@/components/tab5-theme/ThemeStudioView';
import { getArtWorld } from '@/lib/art-worlds';
import { getWorldPack } from '@/worlds';
import type { ThemeConfig } from '@/types/domain';

it('keeps the Theme tab save bar free of the shared closed box (spec §4)', async () => {
  const { readFileSync } = await import('node:fs');
  const css = readFileSync('src/worlds/gothic/skin.css', 'utf8');
  const rule = /:root\[data-art-style='gothic'\][^{]*\.theme-actions\s*\{([^}]*)\}/.exec(css);
  expect(rule?.[1]).toMatch(/border:\s*0/);
});

function render(view: React.ReactElement) {
  return renderToStaticMarkup(<ArtWorldProvider artStyle="gothic">{view}</ArtWorldProvider>);
}

function themeProps(overrides: Partial<ThemeConfig> = {}) {
  const theme: ThemeConfig = {
    artStyle: 'gothic', palettePreset: 'warm_sun', mascotPack: 'elements',
    ribbonText: 'OUR DATE BOARD', fontPair: getArtWorld('gothic').fontPair,
    applyScope: 'both', lowScoreThreshold: 6, ...overrides,
  };
  return { theme, onSaveTheme: vi.fn(), onPreviewTheme: vi.fn(), onReplayIntro: vi.fn() };
}

it('writes the love letter: names in script, counters, the accent heart', () => {
  const html = render(<OurCornerView
    partners={{
      partner_a: { id: 'partner_a', displayName: 'Jue', gender: 'male', email: '', avatarUrl: '', catchphrase: '' },
      partner_b: { id: 'partner_b', displayName: 'Minthư', gender: 'female', email: '', avatarUrl: '', catchphrase: '' },
    }}
    dates={[]} ratings={[]} relationshipStartIso="2026-11-20"
    nowMs={Date.parse('2026-11-21T10:00:00+07:00')} threshold={6} viewerId="partner_a"
    onChangeThreshold={vi.fn()} onResolveNote={vi.fn()} onSaveProfile={vi.fn()}
    onSaveRelationship={vi.fn()} onInteraction={vi.fn()} />);
  expect(html).toContain('gothic-letter');
  expect(html).toContain('gothic-beat');
  expect(html).toMatch(/>2<.*ngày bên nhau/);
  expect(html).toContain('aria-label="Chọc yêu Minthư"');
  expect(html).not.toContain('class="bcard buddy');
});

it('keeps the nickname hint short enough for the narrow letter column, and never spins the busy flame (Jue, 23/11)', () => {
  const html = render(<OurCornerView
    partners={{
      partner_a: { id: 'partner_a', displayName: 'Jue', gender: 'male', email: '', avatarUrl: '', catchphrase: '' },
      partner_b: { id: 'partner_b', displayName: 'Minthư', gender: 'female', email: '', avatarUrl: '', catchphrase: '' },
    }}
    dates={[]} ratings={[]} relationshipStartIso="2026-11-20"
    nowMs={Date.parse('2026-11-21T10:00:00+07:00')} threshold={6} viewerId="partner_a"
    onChangeThreshold={vi.fn()} onResolveNote={vi.fn()} onSaveProfile={vi.fn()}
    onSaveRelationship={vi.fn()} onInteraction={vi.fn()} />);
  // The column already carries the partner's name; "cho Bé" was cut off on a 375 px phone.
  expect(html).toContain('placeholder="Biệt danh mới"');
  expect(html).not.toContain('placeholder="Biệt danh mới cho');
  const css = readFileSync('src/worlds/gothic/skin.css', 'utf8');
  expect(css).toMatch(/\.text-input,\s*\.sheet-modal select\)\s*\{[^}]*text-overflow:\s*ellipsis/);
  expect(css).not.toMatch(/\.tactile-btn\[type='submit'\]:disabled::before\s*\{[^}]*gothic-spin/);
});

it('lists gothic first, offers its four spot colours, and the two sound switches', () => {
  const html = render(<ThemeStudioView {...themeProps()} />);
  expect([...html.matchAll(/data-world="([^"]+)"/g)].slice(0, 2).map((match) => match[1]))
    .toEqual(['gothic', 'illustration']);
  for (const label of ['Đỏ máu', 'Hồng tro', 'Tím đêm', 'Vàng đồng', 'Âm thanh', 'Nhạc nền']) expect(html).toContain(label);
  expect(html.match(/role="switch"/g)).toHaveLength(2);
});

it('shows the lift note for a dark custom spot', () => {
  const html = render(<ThemeStudioView {...themeProps({ palettePreset: 'custom', customVars: { '--hot': '#1A0000' } })} />);
  expect(html).toContain('Màu này hơi tối trên nền đen, nên đã được nâng sáng một chút để vẫn nhìn rõ.');
});

it('registers the gothic loom intro with the spec beats', async () => {
  expect(getWorldPack('gothic').introScript).toBe('loom');
  await expect(loadScene('gothic')).resolves.toBeNull();
  expect(LOOM.moon).toEqual([0.05, 0.7]);
  expect(LOOM.passes.map(([a]) => a)).toEqual([6.0, 6.56, 7.06, 7.52, 7.95]);
  expect(LOOM.form).toEqual([8.4, 9.25]);
  expect(LOOM.end).toBe(10.2);
  expect(LOOM_STRETCH).toBe(1.5);
  expect(LOOM.end * LOOM_STRETCH).toBeCloseTo(15.3, 5);
});
