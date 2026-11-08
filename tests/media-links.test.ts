import { describe, it, expect } from 'vitest';
import { imageResponse, pageWithPhotoLinks, restorePhotoLinks } from '@/lib/media';
import type { ScrapPage } from '@/types/domain';

const photoA = 'data:image/webp;base64,' + 'A'.repeat(5000);
const photoB = 'data:image/jpeg;base64,' + 'B'.repeat(5000);
const page: ScrapPage = {
  paper: 'cream',
  items: [
    { id: 'p1', kind: 'photo', x: 10, y: 10, w: 40, rot: 0, z: 1, src: photoA },
    { id: 'p2', kind: 'photo', x: 60, y: 60, w: 40, rot: 5, z: 2, src: photoB },
    { id: 's1', kind: 'sticker', x: 50, y: 50, w: 20, rot: 0, z: 3, src: 'hug' },
  ],
};

describe('Scrapbook photo links', () => {
  it('sends links instead of photos and leaves the stored page untouched', () => {
    const out = pageWithPhotoLinks('date 1', page);
    expect(out.items[0].src).toMatch(/^\/api\/media\/scrap\/date%201\/p1\?v=/);
    expect(out.items[1].src).not.toBe(out.items[0].src);
    expect(out.items[2].src).toBe('hug');
    expect(page.items[0].src).toBe(photoA);
    expect(JSON.stringify(out).length).toBeLessThan(600);
  });

  it('changes the link when the photo changes', () => {
    const a = pageWithPhotoLinks('d', page).items[0].src;
    const b = pageWithPhotoLinks('d', { ...page, items: [{ ...page.items[0], src: photoB }] }).items[0].src;
    expect(a).not.toBe(b);
  });

  it('puts the stored photos back when an edited page is saved', () => {
    const edited = pageWithPhotoLinks('d1', page);
    edited.items[0] = { ...edited.items[0], x: 33 }; // moved
    const fresh = { id: 'p9', kind: 'photo', x: 1, y: 1, w: 10, rot: 0, z: 9, src: 'data:image/png;base64,CCCC' };
    const forged = { id: 'p8', kind: 'photo', x: 1, y: 1, w: 10, rot: 0, z: 9, src: '/api/media/scrap/other/p1?v=x' };
    const restored = restorePhotoLinks('d1', { ...edited, items: [...edited.items, fresh, forged] }, page) as ScrapPage;
    expect(restored.items[0]).toMatchObject({ id: 'p1', x: 33, src: photoA });
    expect(restored.items[1].src).toBe(photoB);
    expect(restored.items[3].src).toBe(fresh.src);
    // A link to another date's page is not resolved here; the sanitizer then drops it.
    expect(restored.items[4].src).toBe('/api/media/scrap/other/p1?v=x');
  });

  it('serves a stored photo as a cacheable image', async () => {
    const res = imageResponse('data:image/png;base64,iVBORw0KGgo=');
    expect(res.headers.get('Content-Type')).toBe('image/png');
    expect(res.headers.get('Cache-Control')).toContain('immutable');
    expect(new Uint8Array(await res.arrayBuffer())[1]).toBe(0x50);
    expect(imageResponse('javascript:alert(1)').status).toBe(404);
  });
});
