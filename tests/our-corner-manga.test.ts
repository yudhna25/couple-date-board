import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { ArtWorldProvider } from '@/components/ArtWorldProvider';
import { OurCornerView } from '@/components/tab4-corner/OurCornerView';
import { ART_STYLES } from '@/lib/art-worlds';

function render(artStyle: string, viewerId: 'partner_a' | 'partner_b' = 'partner_a', empty = false) {
  const noop = async () => {};
  const corner = React.createElement(OurCornerView, {
    partners: {
      partner_a: { id: 'partner_a', displayName: 'Anh', gender: 'other', email: '', avatarUrl: '', catchphrase: 'Mình đi đâu nào?', nicknames: ['Gấu'] },
      partner_b: { id: 'partner_b', displayName: 'Bé', gender: 'male', email: '', avatarUrl: '', catchphrase: empty ? '' : 'Đi ăn nhé!' },
    },
    dates: empty ? [] : [{ id: 'date', creatorId: 'partner_a', title: 'Đêm Cocktail', visibility: 'public', revealAt: null,
      vibe: 'cocktail', status: 'archived', createdAt: '2026-11-16', stages: [] }],
    ratings: [
      { id: 'a', dateId: 'date', partnerId: 'partner_a', score: 9.5, comment: '', lowScoreReason: null, createdAt: '2026-11-17' },
      { id: 'b', dateId: 'date', partnerId: 'partner_b', score: 5, comment: '', lowScoreReason: 'Lần sau mang áo ấm.', createdAt: '2026-11-17' },
    ],
    relationshipStartIso: empty ? '' : '2024-02-14', nowMs: Date.parse('2026-11-18T10:00:00+07:00'), threshold: 6, viewerId,
    onChangeThreshold: noop, onResolveNote: noop, onSaveProfile: noop, onSaveRelationship: noop, onInteraction: noop,
  });
  return renderToStaticMarkup(React.createElement(ArtWorldProvider, { artStyle, children: corner }));
}

describe('Đôi mình in Anime / Manga', () => {
  it('uses the cover’s roles in each portrait, preserving edit, poke, hug and nickname names for either viewer', () => {
    for (const viewer of ['partner_a', 'partner_b'] as const) {
      const html = render('anime', viewer);
      expect(html).toContain('>Nhân vật chính</h2>');
      expect(html).toMatch(/aria-hidden="true"[^>]*>登場人物</);
      const [anh, be] = html.match(/<article\b.*?<\/article>/g)!;
      expect(anh).toMatch(/>Anh.*nam chính.*aria-hidden="true"[^>]*> · ヒーロー</);
      expect(be).toMatch(/>Bé.*nữ chính.*aria-hidden="true"[^>]*> · ヒロイン</);
      const [own, other, name] = viewer === 'partner_a' ? [anh, be, 'Bé'] : [be, anh, 'Anh'];
      expect(own).toContain('aria-label="Sửa hồ sơ của bạn"');
      expect(own).toContain('>Sửa hồ sơ</button>');
      expect(other).toContain(`aria-label="Chọc yêu ${name}"`);
      expect(other).toContain('>Gửi một cái ôm<');
      expect(other).toContain(`>Thêm biệt danh cho ${name}</label>`);
      expect(html).toContain('“Mình đi đâu nào?”');
    }
  });

  it('keeps the relationship edit, stats, threshold and note action on the printed page', () => {
    const html = render('anime');
    expect(html).toMatch(/>1009<.*ngày bên nhau.*>Sửa ngày bắt đầu</);
    expect(html).toMatch(/<table.*>データ<.*<th scope="row">Buổi hẹn hoàn thành<.*>1 buổi<.*>7\.25\/10<.*>Cocktail day<.*<\/table>/);
    expect(html).toMatch(/Lời nhắn cho lần sau.*aria-hidden="true"[^>]*>あとがき</);
    expect(html).toMatch(/<label[^>]*for="threshold-select"[^>]*>Viết lời nhắn khi chấm dưới<\/label><select[^>]*id="threshold-select"/);
    expect(html).toContain('Lần sau mang áo ấm.');
    expect(html).toContain('>Đã nói chuyện rồi</button>');
    expect(html).toMatch(/<img[^>]*close-sulk\.webp[^>]*alt=""/);
    const empty = render('anime', 'partner_a', true);
    expect(empty).toContain('Không còn lời nhắn nào đang chờ. Hai bạn đang làm rất tốt.');
    expect(empty).toContain('>Đa dạng<');
    expect(empty).toContain('>—<');
    expect(empty).not.toContain('>Đã nói chuyện rồi<');
  });

  it('preserves exact markup in the other worlds', () => {
    // gothic branches on its own; see tests/gothic-*.test.*
    expect(Object.fromEntries(ART_STYLES.filter((world) => world !== 'anime' && world !== 'gothic').map((world) => [world,
      (['partner_a', 'partner_b'] as const).map((viewer) => createHash('sha256')
        .update(render(world, viewer, viewer === 'partner_b')).digest('hex')),
    ]))).toMatchSnapshot();
  });

  it('scopes every new styling rule to anime', () => {
    const css = readFileSync('src/components/tab4-corner/our-corner-manga.css', 'utf8').replace(/\/\*[^]*?\*\//g, '');
    for (const [, selector] of css.matchAll(/(?:^|[{}])\s*([^{}]+)\s*(?=\{)/g)) {
      if (selector.trim().startsWith('@')) continue;
      expect(selector.trim()).toMatch(/^:root\[data-art-style="anime"\]/);
    }
  });
});
