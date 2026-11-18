import { readdirSync, readFileSync, statSync } from 'node:fs';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import sharp from 'sharp';
import { expect, it } from 'vitest';

const names = ['yura', 'ima', 'tatata', 'mogumogu', 'howa', 'don', 'kyun', 'gogogo', 'puran', 'dokidoki', 'wakuwaku', 'exq'] as const;
const dir = 'public/worlds/anime/sfx';

it('ships only the approved lettering as small WebPs with an alpha channel', async () => {
  expect(readdirSync(dir).sort()).toEqual(names.map((name) => `${name}.webp`).sort());
  for (const name of names) {
    const file = `${dir}/${name}.webp`;
    const { format, hasAlpha } = await sharp(file).metadata();
    expect(format, name).toBe('webp');
    expect(hasAlpha, name).toBe(true);
    expect(statSync(file).size, name).toBeLessThan(40_000);
    expect(readFileSync(file).includes(Buffer.from('VP8L')), name).toBe(true);
  }
});

it('maps every hand-lettered name to its decorative currentColor mask', async () => {
  const { Kakimoji, KAKIMOJI_ASSETS } = await import('@/components/manga/Kakimoji');
  expect(Object.keys(KAKIMOJI_ASSETS).sort()).toEqual([...names].sort());
  for (const name of names) {
    const { width, height } = await sharp(`${dir}/${name}.webp`).metadata();
    expect(KAKIMOJI_ASSETS[name]).toEqual([width, height]);
    const html = renderToStaticMarkup(React.createElement(Kakimoji, { name, color: 'var(--hot)', rotate: -7 }));
    expect(html).toContain('aria-hidden="true"');
    expect(html).toContain(`/worlds/anime/sfx/${name}.webp`);
    expect(html).toContain('color:var(--hot)');
    expect(html).toContain('rotate(-7deg)');
    expect(html).toContain('background-color:currentColor');
  }
});
