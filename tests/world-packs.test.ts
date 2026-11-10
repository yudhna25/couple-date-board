import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, it } from 'vitest';
import { WORLD_PACKS, getIntroSignature, getWorldPack } from '@/worlds';
import { DEFAULT_INTRO } from '@/worlds/defaults';
import { ARTWORLD_TOKEN_KEYS, type IntroSignature } from '@/worlds/types';
import { VI_FONTS } from '@/worlds/fonts-vi';
import { getArtWorld, ILLUSTRATION_ART, resolveArtAsset, resolveArtStyle, type ArtKey } from '@/lib/art-worlds';
import { contrastRatio, resolveThemeVariables, validateThemePatch } from '@/lib/theme';
import type { ThemeConfig } from '@/types/domain';

const legacyTheme: ThemeConfig = {
  palettePreset: 'warm_sun', mascotPack: 'elements', ribbonText: 'OUR DATE BOARD',
  fontPair: 'playful', applyScope: 'both', lowScoreThreshold: 6,
};

it('registers the six built-in worlds first, in picker order', () =>
  expect(WORLD_PACKS.map(w => w.id).slice(0, 6)).toEqual(['illustration', 'anime', 'cyberpunk', 'retro', 'lollipop', 'pixel']));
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

it('Pixel pairs Tiny5 with VT323 at body scale 1.15', () => {
  expect(getWorldPack('pixel').fonts).toEqual({ display: 'Tiny5', body: 'VT323' });
  expect(getArtWorld('pixel').vars['--font-body-scale']).toBe('1.15');
});
it.each(WORLD_PACKS.map(w => [w.id, w] as const))('%s font stacks go through self-hosted variables', (_id, w) => {
  const vars = getArtWorld(w.id).vars;
  for (const key of ['--font-display', '--font-sans'] as const)
    expect(/var\(--ff-|'Nunito'/.test(vars[key]), `${w.id} ${key}: ${vars[key]}`).toBe(true);
  expect(/var\(--ff-|'Nunito'/.test(vars['--font-hand'])).toBe(true);
});
it('readableToggle is set for Pixel only', () =>
  expect(WORLD_PACKS.filter(w => w.readableToggle).map(w => w.id)).toEqual(['pixel']));

it('readable-body override is scoped to Pixel', () => {
  const css = readFileSync('src/styles/art-worlds.css', 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  const selectors = css.match(/[^{}]*data-readable-body[^{}]*(?=\{)/g) ?? [];
  expect(selectors.length).toBeGreaterThan(0);
  for (const sel of selectors) expect(sel.trim().startsWith(":root[data-art-style='pixel']"), sel).toBe(true);
});

it('every world resolves supported preloader variants', async () => {
  const { getPreloaderSkin } = await import('@/worlds');
  const { COUNTERS } = await import('@/components/preloader/variants');
  for (const world of WORLD_PACKS) { const skin = getPreloaderSkin(world.id); expect(COUNTERS[skin.counter]).toBeTypeOf('function'); }
});

const EXPECTED_INTRO_SIGNATURES: Record<string, IntroSignature> = {
  illustration: { board: 'pop', enter: 'hop', toss: 'spring', run: 'glide', particle: 'heart', overshoot: 0.06, squash: 0.14, steps: 0 },
  anime: { board: 'slam', enter: 'dash', toss: 'impact', run: 'sprint', particle: 'petal', overshoot: 0.02, squash: 0.06, steps: 0 },
  cyberpunk: { board: 'glitch', enter: 'blink', toss: 'pulse', run: 'hover', particle: 'spark', overshoot: 0.03, squash: 0.04, steps: 0 },
  retro: { board: 'crt', enter: 'roll', toss: 'double', run: 'skate', particle: 'note', overshoot: 0.08, squash: 0.1, steps: 0 },
  lollipop: { board: 'bubble', enter: 'bounce', toss: 'jelly', run: 'skip', particle: 'candy', overshoot: 0.16, squash: 0.24, steps: 0 },
  pixel: { board: 'drop', enter: 'step', toss: 'step', run: 'sprite', particle: 'coin', overshoot: 0, squash: 0, steps: 4 },
};

it.each(WORLD_PACKS.map(w => [w.id] as const))('%s resolves its declared IntroSignature', (id) => {
  expect(getIntroSignature(id)).toEqual(EXPECTED_INTRO_SIGNATURES[id]);
});

it('falls back to DEFAULT_INTRO when a pack has no intro or unknown id, and validates field by field', () => {
  expect(DEFAULT_INTRO).toEqual(EXPECTED_INTRO_SIGNATURES.illustration);
  expect(getIntroSignature('unregistered-world')).toEqual(DEFAULT_INTRO);
  const packWithoutIntro = { ...getWorldPack('anime'), intro: undefined };
  expect(getIntroSignature(packWithoutIntro)).toEqual(DEFAULT_INTRO);
  expect(getIntroSignature({ board: 'nope', overshoot: 9 })).toEqual(DEFAULT_INTRO);
  expect(
    getIntroSignature({
      board: 'nope',
      enter: 'dash',
      toss: 'bad',
      run: 'sprint',
      particle: 'unknown',
      overshoot: 9,
      squash: -0.1,
      steps: -2,
    }),
  ).toEqual({
    ...DEFAULT_INTRO,
    enter: 'dash',
    run: 'sprint',
  });
});
