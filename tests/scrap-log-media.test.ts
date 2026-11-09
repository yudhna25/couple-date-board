import { describe, it, expect } from 'vitest';
import { restoreEventPhotoLinks } from '@/lib/media';
import { sanitizeScrapPage } from '@/lib/profile';

describe('saving an automatic scrapbook page', () => {
  it('keeps challenge photos when decorating and rejects photos belonging to another date', async () => {
    const page = { paper: 'cream', items: [
      { id: 'p1', kind: 'photo', x: 50, y: 40, w: 60, rot: 0, z: 1, src: '/api/media/log/own' },
      { id: 'p2', kind: 'photo', x: 50, y: 80, w: 60, rot: 0, z: 2, src: '/api/media/log/other' },
    ] };
    const resolved = await restoreEventPhotoLinks('d1', page, async (id) => ({ dateId: id === 'own' ? 'd1' : 'd2', media: 'data:image/webp;base64,AAAA' }));
    const result = sanitizeScrapPage(resolved);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.page.items).toHaveLength(1);
      expect(result.page.items[0].src).toBe('data:image/webp;base64,AAAA');
    }
  });
});
