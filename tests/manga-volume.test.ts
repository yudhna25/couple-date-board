import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { ArtWorldProvider } from '@/components/ArtWorldProvider';
import { ScrapbookView } from '@/components/tab3-memories/ScrapbookView';
import { BookViewer } from '@/components/tab3-memories/scrap/BookViewer';
import { ART_STYLES } from '@/lib/art-worlds';
import { buildVolumeObi, extractObiQuote, findRateableDatesForScrapbook } from '@/lib/manga-volume';
import { defaultScrapPage } from '@/lib/scrapbook';
import type { DateEventLog, DatePlan, DateRating, PartnerId, PartnerProfile, ScrapPage } from '@/types/domain';

vi.mock('@/components/Portal', () => ({ Portal: ({ children }: { children: React.ReactNode }) => children }));

const partners: Record<PartnerId, PartnerProfile> = {
  partner_a: { id: 'partner_a', displayName: 'Anh', email: '', avatarUrl: '', catchphrase: '' },
  partner_b: { id: 'partner_b', displayName: 'Bé', email: '', avatarUrl: '', catchphrase: '' },
};

const dateOne: DatePlan = {
  id: 'd-1', creatorId: 'partner_a', title: 'Đêm Cocktail & Phim Ngoài Trời', visibility: 'public',
  revealAt: null, vibe: 'cocktail', status: 'archived', createdAt: '2026-10-20T10:00:00+07:00',
  stages: [{
    id: 's-1', dateId: 'd-1', sortOrder: 0, title: 'Rooftop cocktail', vibe: 'main',
    startAt: '2026-10-24T18:30:00+07:00', endAt: '2026-10-24T21:00:00+07:00', locationName: 'Skybar', todos: [],
  }],
};

const ratings: DateRating[] = [
  { id: 'r-1', dateId: 'd-1', partnerId: 'partner_a', score: 7.5, comment: 'Rất chill', lowScoreReason: null, createdAt: '2026-10-25T08:00:00+07:00' },
  { id: 'r-2', dateId: 'd-1', partnerId: 'partner_b', score: 7.1, comment: 'Vui lắm', lowScoreReason: null, createdAt: '2026-10-25T09:00:00+07:00' },
];

const eventLogs: DateEventLog[] = [
  {
    id: 'log-1', dateId: 'd-1', eventId: 'ev-1', type: 'question',
    promptText: 'Hương vị nhớ nhất?', answerText: 'Vị chanh dây chua ngọt đầu môi nhưng hậu vị rượu rum ấm nồng kéo dài mãi!',
    completedAt: '2026-10-24T20:00:00+07:00',
  },
];

const customPage: ScrapPage = {
  paper: 'blush',
  items: [
    { id: 'u1', kind: 'sticker', x: 50, y: 40, w: 60, rot: -4, z: 1, src: 'cheers' },
    { id: 'u2', kind: 'text', x: 50, y: 72, w: 80, rot: 1, z: 2, text: 'Đêm gió mát trên sân thượng', font: 'hand' },
  ],
};

function renderScrapbook(artStyle: string, dates: DatePlan[] = [dateOne], scrapbook: Record<string, ScrapPage> = { [dateOne.id]: customPage }) {
  return renderToStaticMarkup(React.createElement(ArtWorldProvider, {
    artStyle,
    children: React.createElement(ScrapbookView, {
      dates, ratings, eventLogs, partners, viewerId: 'partner_a', threshold: 6, scrapbook,
      onRateDateClick: vi.fn(), onSavePage: vi.fn(async () => {}), onDeleteDate: vi.fn(async () => {}),
    }),
  }));
}

function renderBook(artStyle: string) {
  const page = defaultScrapPage(dateOne, eventLogs, ratings, 6);
  return renderToStaticMarkup(React.createElement(ArtWorldProvider, {
    artStyle,
    children: React.createElement(BookViewer, {
      pages: [{ id: dateOne.id, title: dateOne.title, page }],
      coupleNames: ['Anh', 'Bé'],
      onClose: vi.fn(),
    }),
  }));
}

describe('existing Scrapbook outside Anime', () => {
  // gothic branches on its own; see tests/gothic-*.test.*
  it.each(ART_STYLES.filter((style) => style !== 'anime' && style !== 'gothic'))('keeps the %s scrapbook and book markup byte for byte', (style) => {
    const markup = [
      renderScrapbook(style, [], {}),
      renderScrapbook(style, [dateOne], {}),
      renderScrapbook(style, [dateOne], { [dateOne.id]: customPage }),
      renderBook(style),
    ];
    const hash = createHash('sha256').update(JSON.stringify(markup)).digest('hex');
    expect(hash).toMatchSnapshot();
  });
});

describe('manga-volume pure helpers', () => {
  it('extracts a quote from custom text items first, stripping outer quotes, and falls back to logs, ratings, or stages', () => {
    expect(extractObiQuote({ date: dateOne, page: customPage, eventLogs, ratings })).toBe('Đêm gió mát trên sân thượng');

    const autoPage = defaultScrapPage(dateOne, eventLogs, ratings, 6);
    const quote = extractObiQuote({ date: dateOne, page: autoPage, eventLogs, ratings });
    expect(quote).toContain('Vị chanh dây chua ngọt');
    expect(quote).not.toMatch(/^""/);

    const emptyPage: ScrapPage = { paper: 'cream', items: [] };
    expect(extractObiQuote({ date: dateOne, page: emptyPage, eventLogs: [], ratings })).toBe('Rất chill');
    expect(extractObiQuote({ date: dateOne, page: emptyPage, eventLogs: [], ratings: [] })).toBe('Rooftop cocktail');
  });

  it('builds the volume obi metadata and handles zero pages cleanly', () => {
    expect(buildVolumeObi(undefined, 0, ratings, eventLogs, 6)).toBeNull();
    const obi = buildVolumeObi({ date: dateOne, page: customPage }, 2, ratings, eventLogs, 6);
    expect(obi).toEqual({
      volumeNumber: 1,
      quote: 'Đêm gió mát trên sân thượng',
      caption: 'Đêm Cocktail & Phim Ngoài Trời · 7.3/10',
      jpLabel: '全2話収録',
    });

    const unratedObi = buildVolumeObi({ date: dateOne, page: customPage }, 1, [], eventLogs, 6);
    expect(unratedObi?.caption).toBe('Đêm Cocktail & Phim Ngoài Trời · chờ đủ 2 người chấm');
  });

  it('finds only finished, unlocked, un-archived dates eligible to become new scrapbook pages', () => {
    const nowMs = Date.parse('2026-11-18T10:00:00+07:00');
    const finished: DatePlan = {
      ...dateOne, id: 'd-fin', status: 'scheduled',
      stages: [{ ...dateOne.stages[0], startAt: '2026-11-10T18:00:00+07:00', endAt: '2026-11-10T20:00:00+07:00' }],
    };
    const future: DatePlan = {
      ...dateOne, id: 'd-fut', status: 'scheduled',
      stages: [{ ...dateOne.stages[0], startAt: '2026-11-25T18:00:00+07:00', endAt: '2026-11-25T20:00:00+07:00' }],
    };
    const lockedFinished: DatePlan = {
      ...finished, id: 'd-lock', visibility: 'secret', creatorId: 'partner_b', revealAt: '2026-11-25T18:00:00+07:00',
    };
    const found = findRateableDatesForScrapbook([dateOne, finished, future, lockedFinished], 'partner_a', nowMs);
    expect(found.map((d) => d.id)).toEqual(['d-fin']);
  });
});

describe('Anime Scrapbook as 単行本 volume', () => {
  it('renders the 単行本 heading, tankōbon cover with logo, 作・{partners}, volume number, obi band, and Đọc cả tập / Thêm trang buttons', () => {
    const html = renderScrapbook('anime', [dateOne], {});
    expect(html).toContain('Tuyển tập');
    expect(html).toContain('kỷ niệm');
    expect(html).toMatch(/aria-hidden="true"[^>]*>単行本/);
    expect(html).toMatch(/Date<span[^>]*>♥<\/span>Board/);
    expect(html).toMatch(/aria-hidden="true"[^>]*>作・<\/span>Anh × Bé/);
    expect(html).toContain('manga-vol-num');
    expect(html).toContain('Vị chanh dây chua ngọt');
    expect(html).toContain('Đêm Cocktail &amp; Phim Ngoài Trời · 7.3/10');
    expect(html).toMatch(/aria-hidden="true"[^>]*>全1話収録/);
    expect(html).toContain('Đọc cả tập');
    expect(html).toContain('Thêm trang');
    expect(html).not.toContain('Xem cả quyển');
  });

  it('frames each scrapbook page as a numbered manga page while preserving user-made stickers, photos, and text inside', () => {
    const withPhoto: ScrapPage = {
      paper: 'kraft',
      items: [
        { id: 'p1', kind: 'photo', x: 35, y: 40, w: 45, rot: -3, z: 1, src: '/api/media/scrap/d-1/p1' },
        ...customPage.items,
      ],
    };
    const html = renderScrapbook('anime', [dateOne], { [dateOne.id]: withPhoto });
    expect(html).toContain('manga-scrap-page');
    expect(html).toContain('第1話');
    expect(html).toContain('paper-kraft');
    expect(html).toContain('src="/api/media/scrap/d-1/p1"');
    expect(html).toContain('src="/chars/worlds/anime/cheers.webp?v=2"');
    expect(html).toContain('Đêm gió mát trên sân thượng');
    expect(html).toContain('7.3/10');
    expect(html).toContain('Trang trí');
    expect(html).toContain('Nhật ký');
    expect(html).toContain('Sửa điểm');
    expect(html).toContain('Xóa kỷ niệm');
  });

  it('renders the anime tankōbon cover inside BookViewer and includes Thêm trang when empty', () => {
    const bookHtml = renderBook('anime');
    expect(bookHtml).toMatch(/Date<span[^>]*>♥<\/span>Board/);
    expect(bookHtml).toMatch(/aria-hidden="true"[^>]*>作・<\/span>Anh × Bé/);
    expect(bookHtml).toContain('manga-vol-num');

    const emptyHtml = renderScrapbook('anime', [], {});
    expect(emptyHtml).toContain('Quyển sách còn trống');
    expect(emptyHtml).toContain('Thêm trang');
  });

  it('scopes all CSS rules to :root[data-art-style=\'anime\'] without hex literals, flat greys, or sub-11px functional text', () => {
    const css = readFileSync('src/components/tab3-memories/scrapbook-manga.css', 'utf8');
    expect(css).not.toMatch(/#[0-9a-f]{3,8}\b|data:image|border-color\s*:|\bgr[ae]y\b|\brgba?\(/i);
    expect(css).toContain('@media (prefers-reduced-motion: reduce)');
    const stripped = css.replace(/\/\*[\s\S]*?\*\//g, '').replace(/@media[^{]*\{([\s\S]*?\})\s*\}/g, '$1');
    for (const [, selectors, body] of stripped.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
      for (const selector of selectors.split(',')) {
        expect(selector.trim(), selector).toMatch(/^:root\[data-art-style='anime'\](?=[:\s])/);
      }
      if (!selectors.includes('vjp') && !selectors.includes("[lang='ja']") && !selectors.includes('.manga-vol-obi i') && !selectors.includes('cqw')) {
        for (const [, px] of body.matchAll(/(?:font-size|font\s*:[^;]*?\b)\s*(\d+(?:\.\d+)?)px/g)) {
          expect(Number(px), selectors).toBeGreaterThanOrEqual(11);
        }
      }
    }
  });

  it('keeps obi AA-contrast token var(--hot-ink) and preserves doodles and unrated pages cleanly', () => {
    const css = readFileSync('src/components/tab3-memories/scrapbook-manga.css', 'utf8');
    expect(css).toMatch(/\.manga-vol-obi\s*\{[^}]*color:\s*var\(--hot-ink/s);

    const withDoodle: ScrapPage = {
      paper: 'night',
      items: [
        { id: 'd1', kind: 'doodle', x: 20, y: 20, w: 18, rot: 10, z: 1, src: 'heart', color: '#FC322A' },
        { id: 't1', kind: 'text', x: 50, y: 50, w: 80, rot: 0, z: 2, text: 'Một dòng kỷ niệm rất dài có dấu tiếng Việt để kiểm tra việc rút gọn ở dải obi trên bìa sách nhé', font: 'hand' },
      ],
    };
    const unratedDate: DatePlan = { ...dateOne, id: 'd-unrated', status: 'pending_rating', title: 'Buổi hẹn chờ chấm điểm' };
    const html = renderToStaticMarkup(React.createElement(ArtWorldProvider, {
      artStyle: 'anime',
      children: React.createElement(ScrapbookView, {
        dates: [unratedDate], ratings: [], eventLogs: [], partners, viewerId: 'partner_a', threshold: 6,
        scrapbook: { [unratedDate.id]: withDoodle },
        onRateDateClick: vi.fn(), onSavePage: vi.fn(async () => {}), onDeleteDate: vi.fn(async () => {}),
      }),
    }));
    expect(html).toContain('paper-night');
    expect(html).toContain('scrap-doodle');
    expect(html).toContain('Chấm điểm');
    expect(html).toContain('Chờ đủ 2 người chấm');
    expect(html).toContain('…');
  });
});
