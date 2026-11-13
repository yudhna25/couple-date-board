import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

// I4: html is overflow-x: clip, so body overflow no longer reaches the viewport;
// locking body made it a non-scrolling scroll container and unpinned every sticky.
it.each(['src/components/Sheet.tsx', 'src/components/tab3-memories/scrap/BookViewer.tsx', 'src/components/tab3-memories/scrap/ScrapEditor.tsx'])(
  '%s locks scrolling on <html>, not body',
  (file) => {
    const src = readFileSync(file, 'utf8');
    expect(src).not.toMatch(/document\.body\.style\.overflow = 'hidden'/);
    expect(src).toMatch(/document\.documentElement\.style\.overflow = 'hidden'/);
  },
);
