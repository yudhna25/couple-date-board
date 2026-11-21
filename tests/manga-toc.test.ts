import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { ArtWorldProvider } from '@/components/ArtWorldProvider';
import { CreatedDatesQueue } from '@/components/tab2-history/CreatedDatesQueue';
import { ART_STYLES } from '@/lib/art-worlds';
import {
  formatTocDayLabel,
  formatTocMetaLine,
  pickTocThumbnail,
  tocStatusBadge,
} from '@/lib/manga-toc';
import { resolveDateState } from '@/lib/time';
import manifest from '@/worlds/anime/panels.manifest.json';
import type { DatePlan, DateStage, PartnerId, PartnerProfile } from '@/types/domain';

vi.mock('@/components/Portal', () => ({ Portal: ({ children }: { children: React.ReactNode }) => children }));

const partners: Record<PartnerId, PartnerProfile> = {
  partner_a: { id: 'partner_a', displayName: 'Anh', email: '', avatarUrl: '', catchphrase: '' },
  partner_b: { id: 'partner_b', displayName: 'Bé', email: '', avatarUrl: '', catchphrase: '' },
};

function makeStage(dateId: string, title: string, startAt: string, endAt: string, vibe: DateStage['vibe'] = 'main', sortOrder = 0, locationName = ''): DateStage {
  return { id: `${dateId}-s-${sortOrder}`, dateId, sortOrder, startAt, endAt, title, vibe, locationName, todos: [] };
}

const nowMs = Date.parse('2026-11-18T10:00:00+07:00');
const pastDate: DatePlan = {
  id: 'd-past', creatorId: 'partner_a', title: 'Chủ Nhật tui iu #1', visibility: 'public', revealAt: null,
  vibe: 'relax', status: 'pending_rating', createdAt: '2026-11-08T22:37:00+07:00',
  stages: [makeStage('d-past', 'Đi dạo công viên', '2026-11-08T07:00:00+07:00', '2026-11-08T09:00:00+07:00', 'chill')],
};
const secretDate: DatePlan = {
  id: 'd-secret', creatorId: 'partner_b', title: 'Bất ngờ riêng tư', visibility: 'secret', revealAt: '2026-11-20T09:00:00+07:00',
  vibe: 'spicy_30', status: 'scheduled', createdAt: '2026-11-15T12:00:00+07:00',
  stages: [makeStage('d-secret', 'Rooftop 45F', '2026-11-20T19:00:00+07:00', '2026-11-20T21:00:00+07:00', 'surprise')],
};
const upcomingDate: DatePlan = {
  id: 'd-next', creatorId: 'partner_a', title: 'Đà Lạt mộng mơ', visibility: 'public', revealAt: null,
  vibe: 'travel', status: 'scheduled', createdAt: '2026-11-17T08:00:00+07:00',
  stages: [makeStage('d-next', 'Đón em', '2026-12-14T06:30:00+07:00', '2026-12-14T08:00:00+07:00', 'move')],
};
const archivedDate: DatePlan = {
  ...pastDate, id: 'd-arch', status: 'archived',
};

function renderQueue(artStyle: string, viewerId: PartnerId = 'partner_a', dates: DatePlan[] = [upcomingDate, secretDate, pastDate, archivedDate]) {
  return renderToStaticMarkup(React.createElement(ArtWorldProvider, {
    artStyle,
    children: React.createElement(CreatedDatesQueue, {
      dates, viewerId, partners, nowMs, onEditDate: vi.fn(), onDeleteDate: vi.fn(),
    }),
  }));
}

describe('existing CreatedDatesQueue outside Anime', () => {
  // gothic branches on its own; see tests/gothic-*.test.*
  it.each(ART_STYLES.filter((style) => style !== 'anime' && style !== 'gothic'))('keeps the %s queue markup byte for byte', (style) => {
    const markup = [
      renderQueue(style, 'partner_a', []),
      renderQueue(style, 'partner_a'),
      renderQueue(style, 'partner_b'),
    ];
    const hash = createHash('sha256').update(JSON.stringify(markup)).digest('hex');
    expect(hash).toMatchSnapshot();
  });
});

describe('manga-toc pure helpers', () => {
  it('picks panel library thumbnails via classifyStage and prefers main/non-move activity over opening transit', () => {
    const multiStage: DatePlan = {
      ...upcomingDate,
      stages: [
        makeStage('d-next', 'Đón em', '2026-12-14T06:30:00+07:00', '2026-12-14T07:00:00+07:00', 'move', 0),
        makeStage('d-next', 'Đà Lạt mộng mơ', '2026-12-14T08:00:00+07:00', '2026-12-14T12:00:00+07:00', 'main', 1, 'Hồ Xuân Hương'),
      ],
    };
    const thumb = pickTocThumbnail(multiStage, false, manifest);
    expect(thumb).not.toBeNull();
    expect(thumb?.setId).toBe('travel');
    expect(thumb?.src).toBe('/worlds/anime/panels/travel/wide-1.webp');
  });

  it('never leaks art for secret-locked dates and gates romance outside spicy_30', () => {
    expect(pickTocThumbnail(secretDate, true, manifest)).toBeNull();

    const nonSpicy: DatePlan = {
      ...upcomingDate,
      title: '30 sắc thái',
      vibe: 'chill',
      stages: [makeStage('d-next', '30 sắc thái', '2026-12-14T08:00:00+07:00', '2026-12-14T10:00:00+07:00', 'main')],
    };
    expect(pickTocThumbnail(nonSpicy, false, manifest)?.setId).not.toBe('romance');

    const spicy: DatePlan = { ...nonSpicy, vibe: 'spicy_30' };
    expect(pickTocThumbnail(spicy, false, manifest)?.setId).toBe('romance');
  });

  it('handles 0 stages and sets without wide shots or empty shot pools gracefully', () => {
    const zeroStages: DatePlan = { ...upcomingDate, id: 'd-zero', title: 'Buổi hẹn bất ngờ', vibe: 'serious', stages: [] };
    const zeroThumb = pickTocThumbnail(zeroStages, false, manifest);
    expect(zeroThumb).not.toBeNull();
    expect(zeroThumb?.src).toMatch(/^\/worlds\/anime\/panels\/.+\.webp$/);

    const mealOnly: DatePlan = {
      ...upcomingDate,
      id: 'd-meal',
      stages: [makeStage('d-meal', 'Ăn bún bò', '2026-12-14T12:00:00+07:00', '2026-12-14T13:00:00+07:00', 'food')],
    };
    const mealThumb = pickTocThumbnail(mealOnly, false, manifest);
    expect(mealThumb?.setId).toBe('meal');
    expect(mealThumb?.src).toMatch(/^\/worlds\/anime\/panels\/meal\/.+\.webp$/);

    const emptyPoolSet: DatePlan = {
      ...upcomingDate,
      id: 'd-stay',
      vibe: 'relax',
      stages: [makeStage('d-stay', 'Đi karaoke', '2026-12-14T19:00:00+07:00', '2026-12-14T21:00:00+07:00', 'main')],
    };
    expect(pickTocThumbnail(emptyPoolSet, false, manifest)?.src).toMatch(/^\/worlds\/anime\/panels\/music\/.+\.webp$/);
    const noMusicArt = { ...manifest, sets: manifest.sets.map((set) => set.id === 'music' ? { ...set, shots: { wide: [], insert: [], close: [], tall: [] } } : set) };
    const fallbackThumb = pickTocThumbnail(emptyPoolSet, false, noMusicArt);
    expect(fallbackThumb).not.toBeNull();
    expect(fallbackThumb?.src).toMatch(/^\/worlds\/anime\/panels\/emotion\/.+\.webp$/);
  });

  it('formats VN day labels, masks locked dates, and formats meta and status badges', () => {
    expect(formatTocDayLabel(upcomingDate, false)).toBe('14.12');
    expect(formatTocDayLabel(secretDate, true)).toBe('??.??');
    const utcBoundary: DatePlan = {
      ...upcomingDate,
      stages: [makeStage('u', 'Sáng sớm', '2026-11-07T20:00:00Z', '2026-11-07T22:00:00Z')],
    };
    expect(formatTocDayLabel(utcBoundary, false)).toBe('08.11');
    expect(formatTocDayLabel({ ...upcomingDate, createdAt: 'bad', stages: [] }, false)).toBe('--.--');

    const lockedState = resolveDateState(secretDate, 'partner_a', nowMs);
    expect(formatTocMetaLine(secretDate, lockedState, 'Bé', nowMs)).toContain('Mở khóa lúc');
    expect(formatTocMetaLine(secretDate, lockedState, 'Bé', nowMs)).not.toContain('chặng');
    expect(tocStatusBadge(secretDate, lockedState, nowMs)?.jp).toBe('秘');

    const creatorSecretState = resolveDateState(secretDate, 'partner_b', nowMs);
    expect(tocStatusBadge(secretDate, creatorSecretState, nowMs)).toEqual({
      jp: '秘', label: 'Người ấy chưa thấy', tone: 'secret-open',
    });

    const pastState = resolveDateState(pastDate, 'partner_a', nowMs);
    expect(tocStatusBadge(pastDate, pastState, nowMs)).toEqual({
      jp: '完', label: 'Đã xong', tone: 'done',
    });
  });
});

describe('Anime CreatedDatesQueue as 目次 contents page', () => {
  it('renders the 目次 heading, vertical Japanese decoration, and preserves accessible section name', () => {
    const html = renderQueue('anime', 'partner_a');
    expect(html).toContain('aria-label="Lịch sử cuộc hẹn đã tạo"');
    expect(html).toContain('Mục lục');
    expect(html).toContain('các chương');
    expect(html).toMatch(/aria-hidden="true"[^>]*>目次<small>もくじ<\/small>/);
  });

  it('prints the roman page number "i" using the home page .manga-nombre styling', () => {
    const html = renderQueue('anime', 'partner_a', [pastDate]);
    expect(html).toMatch(/<div class="[^"]*\bmanga-nombre\b[^"]*\bmanga-toc-nombre\b[^"]*" aria-hidden="true">i<\/div>/);
    const css = readFileSync('src/components/tab2-history/history-manga.css', 'utf8');
    const nombreRule = css.match(/\.manga-toc-nombre\s*\{([^}]*)\}/)?.[1] ?? '';
    expect(nombreRule).toContain('var(--font-num)');
    expect(nombreRule).toContain('margin-top: auto');
    expect(nombreRule).not.toContain('var(--font-display)');
  });

  it('renders chapter rows with matching chronology 第N話, thumbnails, dotted leaders, dates, and ink buttons', () => {
    const archEarlier: DatePlan = {
      ...archivedDate,
      id: 'd-0',
      stages: [makeStage('d-0', 'Cà phê đầu tiên', '2026-10-01T08:00:00+07:00', '2026-10-01T10:00:00+07:00', 'chill')],
    };
    const html = renderQueue('anime', 'partner_a', [upcomingDate, secretDate, pastDate, archEarlier]);
    expect(html).toContain('第4話');
    expect(html).toContain('第3話');
    expect(html).toContain('第2話');
    expect(html).not.toContain('第1話'); // d-0 is archived and filtered from the queue, yet shifts chronology!
    expect(html).toContain('Chương 4');
    expect(html).toContain('/worlds/anime/panels/ride/sc-move-wide.webp');
    expect(html).toContain('14.12');
    expect(html).toContain('08.11');
    expect(html).toContain('Sửa');
    expect(html).toContain('Xóa');
    expect(html).toContain('manga-toc-leader');
  });

  it('renders secret-locked dates as black focus panels with 秘 seal and leaks zero secret fields', () => {
    const html = renderQueue('anime', 'partner_a', [secretDate]);
    expect(html).toContain('manga-toc-thumb is-secret');
    expect(html).toMatch(/aria-hidden="true"[^>]*>秘/);
    expect(html).toContain('Lịch hẹn bí mật');
    expect(html).toContain('??.??');
    expect(html).toContain('Chỉ người lên kế hoạch được sửa');
    expect(html).not.toContain(secretDate.title);
    expect(html).not.toContain(secretDate.stages[0].title);
    expect(html).not.toContain('30 sắc thái');
  });

  it('stamps finished dates with the 完 hanko seal on the thumbnail corner and keeps accessible status', () => {
    const html = renderQueue('anime', 'partner_a', [pastDate]);
    expect(html).toMatch(/aria-hidden="true"[^>]*>完/);
    expect(html).toContain('Đã xong');
  });

  it('renders empty queue cleanly', () => {
    const html = renderQueue('anime', 'partner_a', []);
    expect(html).toContain('Chưa có lịch hẹn sắp tới nào trong hàng chờ.');
  });

  it('scopes all CSS rules to :root[data-art-style=\'anime\'] without hex literals, flat greys, or sub-11px functional text', () => {
    const css = readFileSync('src/components/tab2-history/history-manga.css', 'utf8');
    expect(css).not.toMatch(/#[0-9a-f]{3,8}\b|data:image|border-color\s*:|\bgr[ae]y\b|\brgba?\(/i);
    expect(css).toContain('@media (prefers-reduced-motion: reduce)');
    const stripped = css.replace(/\/\*[\s\S]*?\*\//g, '').replace(/@media[^{]*\{([\s\S]*?\})\s*\}/g, '$1');
    for (const [, selectors, body] of stripped.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
      for (const selector of selectors.split(',')) {
        expect(selector.trim(), selector).toMatch(/^:root\[data-art-style='anime'\](?=[:\s])/);
      }
      if (!selectors.includes('small') && !selectors.includes('vjp') && !selectors.includes("[lang='ja']")) {
        for (const [, px] of body.matchAll(/(?:font-size|font\s*:[^;]*?\b)\s*(\d+(?:\.\d+)?)px/g)) {
          expect(Number(px), selectors).toBeGreaterThanOrEqual(11);
        }
      }
    }
  });

  it('handles 40+ character Vietnamese titles and 0 or 12 stages without breaking markup', () => {
    const longTitleDate: DatePlan = {
      ...upcomingDate,
      id: 'd-long',
      title: 'Kỷ niệm tròn một nghìn ngày bên nhau ở Đà Lạt mộng mơ giữa rừng thông',
      stages: Array.from({ length: 12 }, (_, idx) =>
        makeStage('d-long', `Chặng ${idx + 1}`, `2026-12-14T${String(idx + 6).padStart(2, '0')}:00:00+07:00`, `2026-12-14T${String(idx + 7).padStart(2, '0')}:00:00+07:00`, idx === 0 ? 'move' : 'main', idx),
      ),
    };
    const zeroStageDate: DatePlan = { ...upcomingDate, id: 'd-empty-st', stages: [] };
    const html = renderQueue('anime', 'partner_a', [longTitleDate, zeroStageDate]);
    expect(html).toContain('12 chặng');
    expect(html).toContain('0 chặng');
    expect(html).toContain(longTitleDate.title);
  });
});
