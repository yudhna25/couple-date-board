import { describe, expect, it } from 'vitest';
import * as React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { readFileSync } from 'node:fs';
import { letteringForStages, poseForVibe, timelinePanels } from '@/lib/timeline-panels';
import { LiveTimeline } from '@/components/tab1-current/LiveTimeline';
import type { DatePlan, DateStage } from '@/types/domain';

const iso = (h: number) => new Date(2026, 10, 13, h, 0).toISOString();
const st = (id: string, vibe: DateStage['vibe'], h = 8, title = id): DateStage =>
  ({ id, dateId: 'd', sortOrder: h, startAt: iso(h), endAt: iso(h + 1), title, vibe, locationName: 'X', todos: [] }) as DateStage;

describe('timelinePanels', () => {
  it('sizes panels so a two-column page never has holes', () => {
    expect(timelinePanels([], null)).toEqual([]);
    expect(timelinePanels([st('a', 'food')], null)).toEqual(['wide']);
    expect(timelinePanels([st('a', 'food'), st('b', 'move')], null)).toEqual(['narrow', 'narrow']);
    expect(timelinePanels([st('a', 'food'), st('b', 'main'), st('c', 'move')], null)).toEqual(['wide', 'wide', 'wide']);
    expect(timelinePanels([st('a', 'food'), st('b', 'move'), st('c', 'chill'), st('d', 'main')], null)).toEqual(['narrow', 'narrow', 'wide', 'wide']);
    expect(timelinePanels([st('a', 'food'), st('b', 'move'), st('c', 'chill')], 'a')).toEqual(['wide', 'narrow', 'narrow']);
  });

  it('keeps main and live stages wide and pairs the rest, for any count', () => {
    const vibes: DateStage['vibe'][] = ['food', 'move', 'main', 'chill', 'surprise', 'food', 'move', 'chill', 'surprise'];
    const stages = vibes.map((v, i) => st(`s${i}`, v, 6 + i));
    for (const live of [null, 's0', 's4', 's8']) {
      const panels = timelinePanels(stages, live);
      stages.forEach((s, i) => { if (s.vibe === 'main' || s.id === live) expect(panels[i]).toBe('wide'); });
      const runs = panels.join(',').split('wide').map((r) => r.split(',').filter(Boolean).length);
      for (const r of runs) expect(r % 2, `${live}: ${panels}`).toBe(0);
    }
  });

  it('poses the couple by stage vibe', () => {
    expect([poseForVibe('food'), poseForVibe('move'), poseForVibe('main'), poseForVibe('chill'), poseForVibe('surprise')])
      .toEqual(['cheers', 'adventure', 'selfie', 'hug', 'love']);
  });
});

describe('LiveTimeline panels', () => {
  const long = 'Đi dạo phố đi bộ Nguyễn Huệ rồi ghé hiệu sách cũ mua tặng nhau một cuốn';
  const date = { id: 'd', creatorId: 'partner_a', title: 'H', visibility: 'public', revealAt: null, vibe: null, status: 'scheduled', createdAt: '',
    stages: [st('a', 'food', 7), st('b', 'move', 9, long), st('c', 'main', 12)] } as unknown as DatePlan;
  const out = renderToStaticMarkup(React.createElement(LiveTimeline, { date, viewerId: 'partner_a', nowMs: Date.parse(iso(6)), onToggleTodo: () => {} }));

  it('wraps every stage in a sized panel with a lazy, decorative pose', () => {
    expect(out.match(/class="tl-panel" data-panel="(wide|narrow)"/g)).toHaveLength(3);
    expect(out).toContain('data-panel="narrow"');
    const poses = [...out.matchAll(/<img[^>]*class="[^"]*tl-pose[^"]*"[^>]*>/g)].map((m) => m[0]);
    expect(poses).toHaveLength(3);
    for (const img of poses) { expect(img).toContain('alt=""'); expect(img).toContain('loading="lazy"'); }
    expect(poses[0]).toContain('cheers');
  });
});

describe('page timeline styles', () => {
  const globals = readFileSync('src/app/globals.css', 'utf8');
  const anime = readFileSync('src/worlds/anime/skin.css', 'utf8');

  it('keeps the list look elsewhere: staggered entry on panels, poses hidden', () => {
    expect(globals).not.toMatch(/\.tl > \.st\b/);
    expect(globals).toMatch(/\.tl > \.tl-panel\s*\{[^}]*animation:\s*cardIn/);
    expect(globals).toMatch(/\.tl-pose\s*\{[^}]*display:\s*none/);
  });

  it('uses a two-leaf anime spread with full-width bleed and keyboard focus', () => {
    expect(anime).toMatch(/\.manga-day[^{}]*\{[^}]*grid-template-columns:\s*repeat\(2,\s*minmax\(0,\s*1fr\)\)/);
    expect(anime).toMatch(/\.manga-scene-row\[data-bleed\][^{}]*\{[^}]*margin-inline:/);
    expect(anime).toMatch(/\.manga-scene-panel\[data-cut-edge\][^{}]*\{[^}]*clip-path:\s*polygon\(/);
    expect(anime).toMatch(/\.manga-day[^{}]*\{[^}]*overflow-wrap:\s*anywhere/);
    expect(anime).toMatch(/\.manga-day a:focus-visible,[^{}]*\.manga-day input:focus-visible\s*\{[^}]*outline:/);
    expect(anime).toMatch(/@media \(min-width: 900px\)\s*\{\s*:root\[data-art-style='anime'\] \.manga-day/);
  });
});

describe('letteringForStages', () => {
  it('opens each vibe on its signature lettering', () => {
    const vibes: DateStage['vibe'][] = ['food', 'move', 'main', 'chill', 'surprise'];
    expect(letteringForStages(vibes.map((v, i) => st(`s${i}`, v, 6 + i)))).toEqual(['mogumogu', 'tatata', 'don', 'howa', 'exq']);
  });

  it('varies a vibe that recurs through the day instead of repeating its lettering', () => {
    const vibes: DateStage['vibe'][] = ['food', 'move', 'food', 'chill', 'food', 'move', 'food'];
    expect(letteringForStages(vibes.map((v, i) => st(`s${i}`, v, 6 + i))))
      .toEqual(['mogumogu', 'tatata', 'wakuwaku', 'howa', 'kyun', 'wakuwaku', 'mogumogu']);
  });
});
