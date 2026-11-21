import { expect, it } from 'vitest';
import { WORLD_PACKS, getWorldPack, isRegisteredWorld } from '@/worlds';
import { ARTWORLD_TOKEN_KEYS } from '@/worlds/types';
import { VI_FONTS } from '@/worlds/fonts-vi';
import { getArtWorld } from '@/lib/art-worlds';
import { contrastRatio, resolveThemeVariables, validateThemePatch } from '@/lib/theme';
import type { ThemeConfig } from '@/types/domain';

const legacyTheme: ThemeConfig = {
  palettePreset: 'warm_sun', mascotPack: 'elements', ribbonText: 'OUR DATE BOARD',
  fontPair: 'playful', applyScope: 'both', lowScoreThreshold: 6,
};

it('registers gothic as the seventh world', () => {
  expect(isRegisteredWorld('gothic')).toBe(true);
  expect(WORLD_PACKS.map((w) => w.id)[6]).toBe('gothic');
  expect(validateThemePatch({ artStyle: 'gothic' }, legacyTheme).ok).toBe(true);
});
it('uses the spec colours and fonts', () => {
  const v = getArtWorld('gothic').vars;
  expect([v['--bg'], v['--card'], v['--ink'], v['--muted']]).toEqual(['#000000', '#0F0F0F', '#F2F2F2', '#BDBDBD']);
  expect(getWorldPack('gothic').fonts).toEqual({ display: 'Grenze Gotisch', body: 'Spectral' });
  for (const f of ['Grenze Gotisch', 'Grenze', 'Imperial Script', 'Spectral', 'Spectral SC']) expect(VI_FONTS.has(f), f).toBe(true);
});
it('keeps every spot colour readable on black and shade', () => {
  for (const preset of ['warm_sun', 'romantic_rose', 'midnight_cocktail', 'ocean_breeze'] as const) {
    const vars = resolveThemeVariables({ ...legacyTheme, artStyle: 'gothic', palettePreset: preset });
    expect(contrastRatio(vars['--hot'], '#000000'), preset).toBeGreaterThanOrEqual(3);
    expect(contrastRatio(vars['--hot'], '#0F0F0F'), preset).toBeGreaterThanOrEqual(3);
  }
});
it('lifts a near-black custom spot and keeps a light one', () => {
  const dark = resolveThemeVariables({ ...legacyTheme, artStyle: 'gothic', palettePreset: 'custom', customVars: { '--hot': '#1A0000' } });
  expect(contrastRatio(dark['--hot'], '#0F0F0F')).toBeGreaterThanOrEqual(3);
  const light = resolveThemeVariables({ ...legacyTheme, artStyle: 'gothic', palettePreset: 'custom', customVars: { '--hot': '#FFF0F0' } });
  expect(light['--hot']).toBe('#FFF0F0');
});
it('sets radius 0 and no blurred shadows', () => {
  const v = getArtWorld('gothic').vars;
  for (const key of ARTWORLD_TOKEN_KEYS.filter((k) => k.includes('radius'))) expect(v[key], key).toBe('0');
  // An empty but valid shadow, not 'none': shared rules list var(--shadow-sm) after a ring
  // (e.g. `.palette-card.is-on { box-shadow: 0 0 0 3px var(--violet), var(--shadow-sm) }`),
  // and 'none' inside a list voids the whole declaration, so the selection ring would vanish.
  for (const key of ARTWORLD_TOKEN_KEYS.filter((k) => k.startsWith('--shadow-'))) expect(v[key], key).toBe('0 0 #0000');
});
