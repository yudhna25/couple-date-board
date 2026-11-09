import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, it } from 'vitest';
import { WORLD_PACKS, getWorldPack } from '@/worlds';
import { ARTWORLD_TOKEN_KEYS } from '@/worlds/types';
import { VI_FONTS } from '@/worlds/fonts-vi';
import { getArtWorld, ILLUSTRATION_ART, resolveArtAsset, resolveArtStyle, type ArtKey } from '@/lib/art-worlds';
import { contrastRatio, resolveThemeVariables, validateThemePatch } from '@/lib/theme';
import type { ThemeConfig } from '@/types/domain';

const legacyTheme: ThemeConfig = {
  palettePreset: 'warm_sun', mascotPack: 'elements', ribbonText: 'OUR DATE BOARD',
  fontPair: 'playful', applyScope: 'both', lowScoreThreshold: 6,
};

it('registers the six worlds in picker order', () =>
  expect(WORLD_PACKS.map(w => w.id)).toEqual(['illustration', 'anime', 'cyberpunk', 'retro', 'lollipop', 'pixel']));
it.each(WORLD_PACKS.map(w => [w.id, w] as const))('%s has every token after merge', (_id, w) => {
  const vars = getArtWorld(w.id).vars;
  for (const key of ARTWORLD_TOKEN_KEYS) expect(vars[key], key).toBeTruthy();
});
it.each(WORLD_PACKS.map(w => [w.id, w] as const))('%s uses fonts with Vietnamese', (_id, w) => {
  expect(VI_FONTS.has(w.fonts.display)).toBe(true);
  expect(VI_FONTS.has(w.fonts.body)).toBe(true);
});
it.each(WORLD_PACKS.map(w => [w.id, w] as const))('%s has all 12 mascots on disk', (_id, w) => {
  for (const key of Object.keys(ILLUSTRATION_ART)) expect(existsSync(join('public', resolveArtAsset(w.id, key as ArtKey).src))).toBe(true);
});
it.each(WORLD_PACKS.map(w => [w.id, w] as const))('%s body text passes AA on bg and card', (_id, w) => {
  const v = resolveThemeVariables({ ...legacyTheme, artStyle: w.id });
  expect(contrastRatio(v['--ink'], v['--bg'])).toBeGreaterThanOrEqual(4.5);
  expect(contrastRatio(v['--ink'], v['--card'])).toBeGreaterThanOrEqual(4.5);
});
it.each(WORLD_PACKS.map(w => [w.id]))('%s skin.css only targets its own world', (id) => {
  const css = readFileSync(`src/worlds/${id}/skin.css`, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  for (const sel of css.match(/(^|})\s*([^{}@]+)\{/g) ?? [])
    for (const part of sel.replace(/^}?\s*/, '').slice(0, -1).split(','))
      expect(part.trim().startsWith(`:root[data-art-style='${id}']`), part).toBe(true);
});
it('rejects unregistered styles on write and resolves them to Illustration on read', () => {
  expect(validateThemePatch({ artStyle: 'vaporwave' }, legacyTheme).ok).toBe(false);
  expect(resolveArtStyle('vaporwave')).toBe('illustration');
  expect(getWorldPack('__proto__').id).toBe('illustration');
});

it('preserves the original mascot names in generated alt text', () => {
  expect(resolveArtAsset('anime', 'hug').alt).toBe('Nagumo và Osaragi ôm nhau bay lơ lửng · Anime / Manga');
  expect(resolveArtAsset('pixel', 'hug').alt).toBe('Cặp đôi ôm nhau bay lơ lửng · Pixel');
});
