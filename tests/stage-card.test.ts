import { describe, expect, it } from 'vitest';
import * as React from 'react';
import { readFileSync } from 'node:fs';
import { renderToStaticMarkup } from 'react-dom/server';
import { LiveTimeline } from '@/components/tab1-current/LiveTimeline';
import { ArtWorldProvider } from '@/components/ArtWorldProvider';
import { ART_STYLES } from '@/lib/art-worlds';
import type { DatePlan } from '@/types/domain';

const iso = (h: number) => new Date(2026, 10, 13, h, 0).toISOString();
const date: DatePlan = {
  id: 'd1', creatorId: 'partner_a', title: 'Hẹn', visibility: 'public', revealAt: null, vibe: null, status: 'scheduled', createdAt: '',
  stages: [
    { id: 's1', dateId: 'd1', sortOrder: 0, startAt: iso(7), endAt: iso(8), title: 'Đón em', vibe: 'move', locationName: 'Nhà', mapUrl: 'https://maps.example/1', dresscode: 'Trắng', todos: [] },
    { id: 's2', dateId: 'd1', sortOrder: 1, startAt: iso(9), endAt: iso(11), title: 'Bảo tàng', vibe: 'main', locationName: 'Q3', description: 'Đi bộ', todos: [{ id: 't1', text: 'Mua vé', doneByA: true, doneByB: false }, { id: 't2', text: 'Nước', doneByA: false, doneByB: false }] },
    { id: 's3', dateId: 'd1', sortOrder: 2, startAt: iso(12), endAt: iso(13), title: 'Ăn trưa', vibe: 'food', locationName: 'Quán', todos: [] },
  ],
} as unknown as DatePlan;
const FIXTURE = 'tests/fixtures/live-timeline.html';
const html = (artStyle: string) => renderToStaticMarkup(React.createElement(ArtWorldProvider, {
  artStyle,
  children: React.createElement(LiveTimeline, { date, viewerId: 'partner_a', nowMs: Date.parse(iso(10)), onToggleTodo: () => {} }),
}));

describe('StageCard extraction', () => {
  // gothic branches on its own; see tests/gothic-*.test.*
  it.each(ART_STYLES.filter((style) => style !== 'anime' && style !== 'gothic'))('keeps the %s stage cards byte-identical to the existing fixture', async (style) => {
    // The page-timeline panel wrapper and pose thumbnail sit around each card; the cards themselves stay byte-identical.
    const cards = html(style).replace(/<div class="tl-panel" data-panel="(?:wide|narrow)">/g, '').replace(/<img[^>]*tl-pose[^>]*\/><\/div>/g, '');
    expect(cards).toBe(readFileSync(FIXTURE, 'utf8'));
    const mod = await import('@/components/tab1-current/StageCard');
    expect(mod.StageCard).toBeTypeOf('function');
  });

  it('an expanded StageCard lists its todos with the viewer’s ticks', async () => {
    const { StageCard } = await import('@/components/tab1-current/StageCard');
    const out = renderToStaticMarkup(React.createElement(StageCard, {
      stage: date.stages[1], index: 1, nowMs: Date.parse(iso(10)), viewerId: 'partner_a', dateId: 'd1',
      expanded: true, onToggleExpand: () => {}, onToggleTodo: () => {},
    }));
    expect(out).toContain('Mua vé');
    expect(out).toContain('▲ Thu gọn việc cần làm (2)');
    expect(out.match(/checked=""/g)).toHaveLength(1);
  });
});
