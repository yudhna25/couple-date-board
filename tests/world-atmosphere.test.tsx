import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { WORLD_PACKS } from '@/worlds';
import { WORLD_UI } from '@/worlds/ui';

describe('world intro atmospheres', () => {
  it.each(WORLD_PACKS)('$id registers a bounded, palette-driven decorative scene', ({ id }) => {
    const Scene = WORLD_UI[id].atmosphere!;
    expect(Scene).toBeTypeOf('function');
    const markup = renderToStaticMarkup(<Scene />);
    expect(markup).toContain('aria-hidden="true"');
    expect(markup).toContain(`intro-atmosphere-${id}`);
    expect(markup).not.toMatch(/#[\da-f]{3,8}\b/i);
    expect(markup).not.toMatch(/<(?:img|image|canvas)\b/);
    const loops = markup.match(/data-atmosphere-loop=/g) ?? [];
    expect(loops.length).toBeGreaterThan(0);
    expect(loops.length).toBeLessThanOrEqual(24);
    // Even the static geometry/wrappers fit the budget; not just the movers.
    expect((markup.match(/<[a-z][^>]*>/g) ?? []).length).toBeLessThanOrEqual(24);
  });

  it.each(WORLD_PACKS)('$id renders the same artwork statically under reduced motion', ({ id }) => {
    const Scene = WORLD_UI[id].atmosphere!;
    expect(Scene).toBeTypeOf('function');
    const markup = renderToStaticMarkup(<Scene reducedMotion />);
    expect(markup).toContain('data-motion="static"');
    expect(markup).not.toMatch(/\banimation(?:-name)?\s*[:=]/);
    expect(markup).toMatch(/<(?:svg|i)\b/);
  });

  it.each(WORLD_PACKS)('$id keeps SVG motifs proportional on narrow and tall screens', ({ id }) => {
    const Scene = WORLD_UI[id].atmosphere!;
    const markup = renderToStaticMarkup(<Scene />);
    expect(markup).not.toMatch(/preserveAspectRatio="none"/);
    for (const [svg] of markup.matchAll(/<svg\b[^>]*>/g)) {
      expect(svg).toContain('preserveAspectRatio="xMidYMid slice"');
      if (id === 'pixel') expect(svg).toContain('shape-rendering="crispEdges"');
    }
  });

  it.each(['-webkit-mask-image', 'mask-image'])('%s keeps the text corridor clear without palette tokens', property => {
    const css = readFileSync('src/styles/intro.css', 'utf8');
    const rule = css.match(/\.intro-atmosphere\s*\{([^}]*)\}/s)![1];
    const mask = rule.split(';').map(declaration => declaration.trim()).find(declaration => declaration.startsWith(`${property}:`));
    expect(mask).toBeDefined();
    expect(mask).toContain('black 0 var(--intro-atmosphere-top, 25%)');
    expect(mask).toContain('transparent var(--intro-atmosphere-top, 25%) var(--intro-atmosphere-bottom, 75%)');
    expect(mask).toContain('black var(--intro-atmosphere-bottom, 75%) 100%');
    expect(mask).not.toContain('var(--ink');
  });

  it('gates every loop, disables interaction, and masks the central text corridor', () => {
    const css = readFileSync('src/styles/intro.css', 'utf8');
    const atmosphereCss = css.slice(css.indexOf('/* The fixed clear band'));
    expect(atmosphereCss).not.toMatch(/#[\da-f]{3,8}\b/i);
    expect(atmosphereCss).not.toMatch(/\b(?:transition|filter|background-position)\s*:/);
    expect(css).toMatch(/\.intro-atmosphere\s*\{[^}]*pointer-events:\s*none/s);
    expect(css).toMatch(/\.intro-atmosphere\s*\{[^}]*mask-image:[^;]*--intro-atmosphere-top[^;]*--intro-atmosphere-bottom/s);
    expect(css).toContain('@media (prefers-reduced-motion: no-preference)');
    expect(css).toContain('.intro-atmosphere[data-motion="running"] [data-atmosphere-loop]');
    expect(css).toContain('.intro-atmosphere[data-motion="paused"] [data-atmosphere-loop]');
    const motionRules = atmosphereCss.slice(atmosphereCss.indexOf('@media (prefers-reduced-motion: no-preference)'));
    expect(motionRules).toMatch(/data-motion="running"[\s\S]*animation:/);
    expect(atmosphereCss.slice(0, atmosphereCss.indexOf('@media'))).not.toMatch(/\banimation\s*:/);
    expect(css).toMatch(/animation-play-state:\s*paused/);
    const animations = css.matchAll(/@keyframes intro-atmosphere-[\w-]+\s*\{([\s\S]*?)(?=\n\s*@keyframes|\n\})/g);
    let count = 0;
    for (const [, body] of animations) {
      count++;
      const properties = [...body.matchAll(/(?:\{|;)\s*([a-z-]+)\s*:/g)].map(match => match[1]);
      expect(properties.every(p => p === 'transform' || p === 'opacity')).toBe(true);
    }
    expect(count).toBeGreaterThan(0);
  });
});
