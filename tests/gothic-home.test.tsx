import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import { ArtWorldProvider } from '@/components/ArtWorldProvider';
import { HangingSignsHero } from '@/components/tab1-current/HangingSignsHero';
import { LiveTimeline } from '@/components/tab1-current/LiveTimeline';
import type { ArtStyle, DatePlan, DateStage, PartnerId } from '@/types/domain';

const iso = (time: string) => `2026-11-23T${time}:00+07:00`;
const at = (time: string) => Date.parse(iso(time));
const noStagesDay: DatePlan = {
  id: 'day', creatorId: 'partner_a', title: 'Điệu valse dưới trăng', visibility: 'public',
  revealAt: null, vibe: 'relax', status: 'active', createdAt: iso('06:00'), stages: [],
};

function stage(title: string, vibe: DateStage['vibe'], start: string, end: string): DateStage {
  return {
    id: vibe, dateId: 'day', title, vibe, sortOrder: 0, startAt: iso(start), endAt: iso(end),
    locationName: 'Nhà hát', todos: [],
  };
}

const day = {
  ...noStagesDay,
  stages: [
    stage('Đi dạo', 'chill', '14:00', '15:00'),
    stage('Đón em', 'move', '10:00', '11:00'),
    stage('Ăn trưa', 'food', '12:00', '13:00'),
  ],
};

const secretDay: DatePlan = { ...day, visibility: 'secret', revealAt: iso('10:00') };

function render(style: ArtStyle, children: React.ReactNode) {
  return renderToStaticMarkup(<ArtWorldProvider artStyle={style}>{children}</ArtWorldProvider>);
}

function timelineProps(date: DatePlan, nowMs: number, viewerId: PartnerId = 'partner_a') {
  return { date, nowMs, viewerId, onToggleTodo: vi.fn() };
}

it('puts the home painting behind the hanging sign and writes the names and countdown', () => {
  const html = render('gothic', <HangingSignsHero heroDates={[day]} selectedDateId={day.id}
    onSelectDateId={vi.fn()} viewerId="partner_a" ribbonText="Minthư & Jue" nowMs={at('09:00')}
    partners={{ partner_a: { displayName: 'Minthư' }, partner_b: { displayName: 'Jue' } }} />);
  expect(html).toContain('/worlds/gothic/home.webp');
  expect(html).toContain('world-frame-sign');
  expect(html).toContain('id="vine-l"');
  expect(html).toContain('id="vine-r"');
  expect(html).toMatch(/Minthư[\s\S]*&amp;[\s\S]*Jue/);
  expect(html).toContain('trước điệu valse đầu tiên');
  expect(html).toContain('Xem hành trình');
});

it('maps stage states to rose rows and shows the vibe painting only on the live stage', () => {
  const html = render('gothic', <LiveTimeline {...timelineProps(day, at('12:20'))} />);
  expect(html).toContain('data-state="open"');
  expect(html).toContain('data-state="now"');
  expect(html).toContain('data-state="bud"');
  expect(html.match(/\/worlds\/gothic\/vibe-/g)).toHaveLength(1);
  expect(html).toMatch(/Hai đứa đang ở đây[\s\S]*Còn 40 phút/);
  expect(html).toContain('/worlds/gothic/vibe-food.webp');
  expect(html).toContain('/worlds/gothic/journey.webp');
  expect(html).toContain('XXIII');
  expect(html).toContain('Thứ Hai');
  expect(html).toContain('Hành trình hôm nay');
  expect(html).toContain('Ba đoá hồng. Một đoá đã nở.');
  expect(html).toContain('clip-path:inset(0 0 0% 0)');
  expect(html).toContain('clip-path:inset(0 0 50% 0)');
  expect(html).toContain('clip-path:inset(0 0 100% 0)');
  expect(html).not.toMatch(/class="st(?: |")|STAGE_VIBE|here-badge/);
});

it('preserves the default secret rules and gives a date without stages a readable journey', () => {
  for (const viewer of ['partner_a', 'partner_b'] as const) {
    const props = timelineProps(secretDay, at('09:00'), viewer);
    const gothic = render('gothic', <LiveTimeline {...props} />);
    const standard = render('illustration', <LiveTimeline {...props} />);
    expect(gothic.includes(secretDay.title)).toBe(standard.includes(secretDay.title));
    expect(gothic.includes('Đón em')).toBe(standard.includes('Đón em'));
    expect(gothic.includes('secret-lock-brief')).toBe(standard.includes('secret-lock-brief'));
    if (viewer === 'partner_b') expect(gothic).toContain('/worlds/gothic/shy.webp');
  }
  expect(render('gothic', <LiveTimeline {...timelineProps(noStagesDay, at('09:00'))} />))
    .toContain(noStagesDay.title);
});
