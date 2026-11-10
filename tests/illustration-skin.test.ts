import { readFileSync } from 'node:fs';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import postcss from 'postcss';
import { frames } from '@/worlds/illustration/frame';

const css = postcss.parse(readFileSync('src/worlds/illustration/skin.css', 'utf8'));
const declarations = (selector: string, property: string) => {
  const values: string[] = [];
  css.walkRules(rule => {
    if (rule.selectors.includes(`:root[data-art-style='illustration'] ${selector}`)) {
      rule.walkDecls(property, decl => { values.push(decl.value); });
    }
  });
  return values;
};

it('frames the sign with one stitch that stays inside its rounded silhouette', () => {
  const markup = renderToStaticMarkup(frames.sign!());
  // No corner glyphs: square brackets in a rounded corner poked outside the board.
  expect(markup).not.toContain('<svg');
  expect(markup).toContain('illustration-sign-stitch');
  expect(declarations('.illustration-sign-stitch', 'position')).toContain('absolute');
  expect(declarations('.illustration-sign-stitch', 'inset')).toContain('3px');
  expect(declarations('.illustration-sign-stitch', 'border')[0]).toMatch(/dashed/);
  // concentric with the sign's corners
  expect(declarations('.illustration-sign-stitch', 'border-radius')[0]).toContain('var(--world-sign-radius');
  expect(declarations('.world-frame-sign', 'width')).toContain('calc(100% - 8px)');
  expect(declarations('.world-frame-sign', 'height')).toContain('calc(100% - 8px)');
});

it('inks the stitch from the sign itself so it reads on light and secret signs', () => {
  expect(declarations('.world-frame-sign', 'color')).toContain('inherit');
  expect(declarations('.illustration-sign-stitch', 'border')[0]).toContain('currentColor');
});
