import { describe, it, expect } from 'vitest';
import { publicPartner, sanitizeScrapPage, validateProfilePatch } from '@/lib/profile';

describe('Profile edits', () => {
  it('lets you edit your own name, gender and avatar', () => {
    const r = validateProfilePatch(
      { displayName: '  Bé   Mây ', gender: 'female', avatarUrl: 'data:image/webp;base64,AAAA' },
      'partner_b',
      'partner_b'
    );
    expect(r).toEqual({ ok: true, patch: { displayName: 'Bé Mây', gender: 'female', avatarUrl: 'data:image/webp;base64,AAAA' } });
  });

  it('lets your partner add pet names but not change your name or face', () => {
    expect(validateProfilePatch({ nicknames: ['Cún', 'Cún', ' Mèo '] }, 'partner_a', 'partner_b')).toEqual({
      ok: true,
      patch: { nicknames: ['Cún', 'Mèo'] },
    });
    expect(validateProfilePatch({ displayName: 'Hacked' }, 'partner_a', 'partner_b').ok).toBe(false);
    expect(validateProfilePatch({ avatarUrl: '' }, 'partner_a', 'partner_b').ok).toBe(false);
  });

  it('rejects empty names, unknown genders and non-image avatars', () => {
    expect(validateProfilePatch({ displayName: '   ' }, 'partner_a', 'partner_a').ok).toBe(false);
    expect(validateProfilePatch({ gender: 'robot' }, 'partner_a', 'partner_a').ok).toBe(false);
    expect(validateProfilePatch({ avatarUrl: 'javascript:alert(1)' }, 'partner_a', 'partner_a').ok).toBe(false);
  });

  it('shows only gate essentials before sign-in', () => {
    const pub = publicPartner({
      id: 'partner_a', displayName: 'Anh', email: 'a@x.vn', avatarUrl: '', catchphrase: 'secret', nicknames: ['Gấu'], gender: 'male', pinHash: 'h',
    });
    expect(pub).toEqual({ id: 'partner_a', displayName: 'Anh', gender: 'male', avatarUrl: '', email: '', catchphrase: '' });
  });
});

describe('Scrapbook pages', () => {
  it('clamps geometry, keeps known kinds and drops unsafe photo sources', () => {
    const r = sanitizeScrapPage({
      paper: 'kraft',
      items: [
        { id: 'a', kind: 'text', x: 500, y: -50, w: 1, rot: 999, z: 2, text: 'Hi', font: 'comic' },
        { id: 'b', kind: 'photo', x: 50, y: 50, w: 40, rot: 0, z: 1, src: 'https://evil.example/x.png' },
        { id: 'c', kind: 'script', x: 1, y: 1, w: 1, rot: 0, z: 0 },
        { id: 'd', kind: 'sticker', x: 20, y: 20, w: 30, rot: -5, z: 3, src: 'hug' },
      ],
    });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.page.paper).toBe('kraft');
    expect(r.page.items.map((i) => i.id)).toEqual(['a', 'd']);
    expect(r.page.items[0]).toMatchObject({ x: 110, y: -10, w: 4, rot: 180, font: 'hand' });
  });

  it('falls back to cream paper and rejects pages without items', () => {
    expect(sanitizeScrapPage({ paper: 'gold', items: [] })).toEqual({ ok: true, page: { paper: 'cream', items: [] } });
    expect(sanitizeScrapPage({ paper: 'cream' }).ok).toBe(false);
  });
});
