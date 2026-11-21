import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { ArtWorldProvider } from '@/components/ArtWorldProvider';
import { HangingSignsHero } from '@/components/tab1-current/HangingSignsHero';
import { ART_STYLES } from '@/lib/art-worlds';
import type { DatePlan, DateStage } from '@/types/domain';

const day = '2026-11-18';
function stage(hour: string, end: string, title: string, sortOrder = 0): DateStage {
  return {
    id: `stage-${sortOrder}`, dateId: 'current', sortOrder, title,
    startAt: `${day}T${hour}:00Z`, endAt: `${day}T${end}:00Z`,
    vibe: 'main', locationName: '', todos: [],
  };
}

const date: DatePlan = {
  id: 'current', creatorId: 'partner_a', title: 'Chủ Nhật tui iu #1',
  visibility: 'public', revealAt: null, vibe: 'relax', status: 'scheduled',
  createdAt: '2026-11-01T00:00:00Z',
  stages: [stage('08:00', '09:00', 'Tham quan bảo tàng'), stage('10:00', '11:00', 'Đi ăn', 1)],
};
const past: DatePlan = {
  ...date, id: 'past', status: 'archived', stages: [], firstStageStartAt: '2026-11-17T08:00:00Z',
};
const next: DatePlan = {
  ...date, id: 'next', stages: [], firstStageStartAt: '2026-11-19T08:00:00Z',
};
const locked: DatePlan = {
  ...date, title: 'Nội dung chưa mở', visibility: 'secret', revealAt: `${day}T10:00:00Z`,
  creatorId: 'partner_b', vibe: 'travel',
};
const partners = { partner_a: { displayName: 'Duy' }, partner_b: { displayName: 'Thư' } };

function render(time: string, props: Partial<React.ComponentProps<typeof HangingSignsHero>> = {}, artStyle = 'anime') {
  return renderToStaticMarkup(React.createElement(ArtWorldProvider, {
    artStyle,
    children: React.createElement(HangingSignsHero, {
      heroDates: [date], selectedDateId: date.id, viewerId: 'partner_a',
      onSelectDateId() {}, onRateDateClick() {}, onCreateDateClick() {},
      ribbonText: 'Thương nhau mỗi ngày', nowMs: Date.parse(`${day}T${time}:00Z`),
      ...props,
    }),
  }));
}

describe('existing hanging boards outside Anime', () => {
  // gothic branches on its own; see tests/gothic-*.test.*
  it.each(ART_STYLES.filter((style) => style !== 'anime' && style !== 'gothic'))('keeps the %s hero markup byte for byte', (style) => {
    const markup = [
      render('08:30', { heroDates: [] }, style),
      render('08:30', { heroDates: [date, next] }, style),
      render('07:00', { heroDates: [locked] }, style),
      render('11:30', {}, style),
    ];
    const hash = createHash('sha256').update(JSON.stringify(markup)).digest('hex');
    expect(hash).toMatchSnapshot();
  });

  it('keeps all shared styles byte for byte and scopes every title-page rule to Anime', () => {
    for (const path of ['src/app/globals.css', 'src/styles/art-worlds.css', 'src/styles/app-overrides.css']) {
      expect(createHash('sha256').update(readFileSync(path, 'utf8').replaceAll('\r\n', '\n')).digest('hex'), path)
        .toMatchSnapshot();
    }
    const css = readFileSync('src/worlds/anime/skin.css', 'utf8');
    const titlePage = css.split('/* Manga title page */')[1] ?? '';
    expect(titlePage).toContain('.manga-splash');
    const rules = [...titlePage.matchAll(/([^{}]+)\{[^{}]*\}/g)];
    for (const [, selectors] of rules) {
      for (const selector of selectors.split(',')) expect(selector.trim()).toMatch(/^:root\[data-art-style='anime'\](?=[:\s])/);
    }
  });
});

describe('Anime chapter cover', () => {
  it.each([
    ['07:00', date, '予告', 'Sắp tới', 'Buổi hẹn bắt đầu sau'],
    ['08:30', date, '連載中', 'Đang diễn ra', 'Tham quan bảo tàng'],
    ['09:30', date, '連載中', 'Đang diễn ra', 'Nghỉ một chút, sắp tới: Đi ăn'],
    ['11:30', date, '完', 'Đã xong', 'Chấm điểm buổi hẹn'],
    ['07:00', locked, '秘', 'Bí mật', 'Lịch hẹn bí mật'],
    ['07:00', next, '予告', 'Sắp tới', 'Buổi hẹn bắt đầu sau'],
  ] as const)('shows the right stamp and face at %s', (time, current, stamp, status, face) => {
    const html = render(time, { heroDates: [current] });
    expect(html).toMatch(new RegExp(`<[^>]+aria-hidden="true"[^>]*>${stamp}</`));
    expect(html).toContain(`>${status}</`);
    expect(html.replace(/<[^>]*>/g, '')).toContain(face);
    if (current === locked) {
      expect(html).toContain('secret-locked');
      expect(html).not.toContain(current.title);
      expect(html).not.toContain('Du lịch');
      expect(html).not.toContain(date.stages[0].title);
    }
  });

  it('uses the current stage and percent on the ruler and labels countdowns in Vietnamese', () => {
    const live = render('08:30');
    expect(live).toContain('50%');
    expect(live).toMatch(/role="progressbar" aria-label="Tiến độ chặng hiện tại" aria-valuenow="50"/);
    const upcoming = render('07:00');
    expect(upcoming).toMatch(/role="timer" aria-label="00 ngày 01 giờ 00 phút"/);
  });

  it('numbers all dates chronologically, including archived dates and masked schedule data', () => {
    const masked = { ...locked, stages: [], firstStageStartAt: date.stages[0].startAt };
    const html = render('07:00', { heroDates: [masked, next], coupleDates: [next, masked, past] });
    expect(html.match(/第\d+話/g)).toEqual(['第2話', '第3話', '第3話']);
  });

  it('omits unavailable chapter numbers and only hints at swiping when there is another board', () => {
    const single = render('08:30');
    expect(single).not.toMatch(/第[^<]*話|vuốt ngang/);
    const multiple = render('08:30', { heroDates: [date, next], coupleDates: [date, { ...next, firstStageStartAt: 'invalid' }] });
    expect(multiple).not.toMatch(/第[^<]*話/);
    expect(multiple).toContain('vuốt ngang xem bảng hẹn →');
  });

  it('credits the actual names and keeps the art, ink, lettering and Japanese decoration hidden', () => {
    const html = render('08:30', { partners, coupleDates: [date] });
    expect(html).toMatch(/aria-hidden="true"[^>]*>作<\/span>・Duy × Thư/);
    expect(html).toMatch(/Thư<\/[^>]+>.*nữ chính.*aria-hidden="true"[^>]*> · ヒロイン/);
    expect(html).toMatch(/Duy<\/[^>]+>.*nam chính.*aria-hidden="true"[^>]*> · ヒーロー/);
    expect(html).toMatch(/aria-hidden="true"[^>]*>「はやく行こ！」/);
    expect(html).toMatch(/<img[^>]*\/anime\/selfie\.webp[^>]*aria-hidden="true"/);
    for (const asset of ['yura', 'kyun', 'gogogo']) {
      expect(html).toMatch(new RegExp(`<span aria-hidden="true"[^>]*><span[^>]*?/${asset}\\.webp`));
    }
    expect(html).toContain('↑ kéo thử đi, bảng đung đưa đó~');
  });
});
