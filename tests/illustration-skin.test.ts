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

it('draws four small undistorted corners with non-scaling strokes', () => {
  const markup = renderToStaticMarkup(frames.sign!());
  expect(markup).not.toContain('preserveAspectRatio="none"');
  expect(markup.match(/<svg\b/g)).toHaveLength(4);
  for (const [path] of markup.matchAll(/<path\b[^>]*>/g)) expect(path).toContain('vector-effect="non-scaling-stroke"');
  expect(declarations('.illustration-sign-flourish', 'width')).toContain('14px');
  expect(declarations('.illustration-sign-flourish', 'height')).toContain('14px');
  expect(declarations('.illustration-sign-flourish', 'position')).toContain('absolute');
  expect(declarations('.illustration-sign-flourish', 'fill')).toContain('none');
  expect(declarations('.illustration-sign-flourish', 'stroke')).toContain('currentColor');
  expect(declarations('.illustration-sign-flourish', 'stroke-width')).toContain('1.5');
  expect(declarations('.world-frame-sign', 'width')).toContain('calc(100% - 8px)');
  expect(declarations('.world-frame-sign', 'height')).toContain('calc(100% - 8px)');
});

it('keeps corners in the side gutters below the eyelets and away from sign content', () => {
  // The frame starts at (4,4); eyelets end at y=26 and content starts at x=22.
  for (const corner of ['tl', 'tr']) expect(declarations(`.illustration-sign-flourish.${corner}`, 'top')).toContain('24px');
  for (const corner of ['bl', 'br']) expect(declarations(`.illustration-sign-flourish.${corner}`, 'bottom')).toContain('0');
  for (const corner of ['tl', 'bl']) expect(declarations(`.illustration-sign-flourish.${corner}`, 'left')).toContain('0');
  for (const corner of ['tr', 'br']) expect(declarations(`.illustration-sign-flourish.${corner}`, 'right')).toContain('0');
});
