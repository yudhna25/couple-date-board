import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import { ArtWorldProvider } from '@/components/ArtWorldProvider';
import { ART_STYLES } from '@/lib/art-worlds';
import { LiveTimeline } from '@/components/tab1-current/LiveTimeline';
import { MangaScene } from '@/components/tab1-current/MangaScene';
import { directScenes } from '@/lib/manga-storyboard';
import manifest from '@/worlds/anime/panels.manifest.json';
import type { DateEventLog, DatePlan, DateStage } from '@/types/domain';

const at = (hour: number, day = 18) => `2026-11-${day}T${String(hour).padStart(2, '0')}:00:00+07:00`;
const skin = readFileSync(new URL('../src/worlds/anime/skin.css', import.meta.url), 'utf8');
const date: DatePlan = {
  id: 'day', creatorId: 'partner_a', title: 'Chủ Nhật tui iu #1', visibility: 'public',
  revealAt: null, vibe: 'relax', status: 'active', createdAt: at(6), stages: [],
};

function stage(id: string, vibe: DateStage['vibe'], hour: number): DateStage {
  return {
    id, dateId: date.id, title: id, sortOrder: hour, vibe, startAt: at(hour),
    endAt: at(hour + 1), locationName: '', todos: [],
  };
}

function timeline(props: Partial<React.ComponentProps<typeof LiveTimeline>> = {}, artStyle = 'anime') {
  return renderToStaticMarkup(React.createElement(ArtWorldProvider, {
    artStyle,
    children: React.createElement(LiveTimeline, {
      date, viewerId: 'partner_a', nowMs: Date.parse(at(9)), onToggleTodo: vi.fn(), ...props,
    }),
  }));
}

describe('Anime day', () => {
  // gothic branches on its own; see tests/gothic-*.test.*
  it.each(ART_STYLES.filter((style) => style !== 'anime' && style !== 'gothic'))('preserves the complete %s timeline markup', (style) => {
    const stages = [
      stage('Đón em', 'move', 8),
      { ...stage('Bảo tàng', 'main', 9), description: 'Nhớ mang nước', mapUrl: 'https://maps.example/1',
        todos: [{ id: 'ticket', text: 'Mua vé', doneByA: false, doneByB: true }] },
      stage('Ăn trưa', 'food', 10),
    ];
    const html = timeline({ date: { ...date, stages } }, style);
    expect(createHash('sha256').update(html).digest('hex')).toMatchSnapshot();
  });

  it('inks every stage and pairs its decorative lettering with Vietnamese status and vibe', () => {
    const stages = [
      stage('past', 'move', 8), stage('live', 'main', 9), stage('food', 'food', 10),
      stage('chill', 'chill', 11), stage('surprise', 'surprise', 12),
    ];
    const html = timeline({ date: { ...date, stages } });
    const panels = [...html.matchAll(/<article[^>]* data-state="(past|live|upcoming)"[^>]*>([\s\S]*?)<\/article>/g)];
    expect(html).toContain('Lịch trình hôm nay — 5 chặng');
    expect(html).toContain('lang="ja">本日の予定');
    expect(panels.map(([, state]) => state)).toEqual(['past', 'live', 'upcoming', 'upcoming', 'upcoming']);
    for (const [i, panel] of panels.entries()) {
      const [, , body] = panel;
      const name = ['tatata', 'don', 'mogumogu', 'howa', 'exq'][i];
      expect(body).toContain(['Di chuyển', 'Hoạt động chính', 'Ăn uống', 'Chill / Tâm sự', 'Bất ngờ'][i]);
      expect(body).toMatch(new RegExp(`aria-hidden="true"[^>]*>[\\s\\S]*?mask-image:[^>]*sfx/${name}\\.webp`));
      expect([...body.matchAll(/data-shot="/g)]).toHaveLength(i === 1 ? 3 : 2);
    }
    expect(panels[0][2]).toContain('aria-hidden="true">済');
    expect(panels[0][2]).toContain('/worlds/anime/panels/ride/sc-move-wide.webp');
    expect(panels[0][2]).toContain('object-position:68% 70%');
    expect(panels[0][2]).toContain('Đã xong');
    expect(panels[1][2]).toContain('sfx/ima.webp');
    expect(panels[1][2]).toContain('Đang diễn ra');
    expect(panels[1][2]).toContain('data-split="full"');
    expect(panels[1][2]).toContain('manga-ruler');
    const [, , secondLeaf] = html.split('class="manga-day-leaf"');
    expect(secondLeaf.match(/class="manga-scene"/g)).toHaveLength(3);
    for (const [, , body] of panels.slice(2)) {
      expect(body).toContain('Sắp tới');
      expect(body).not.toMatch(/済|sfx\/ima\.webp|pencil/);
    }
  });

  it('gives each simultaneous live stage a full-width payoff row', () => {
    const stages = [
      { ...stage('Đi bộ', 'move', 8), endAt: at(11) },
      stage('Cà phê', 'food', 9), stage('Nghỉ', 'chill', 10),
    ];
    const html = timeline({ date: { ...date, stages } });
    expect(html.match(/data-split="full"/g)).toHaveLength(2);
  });

  it('prints a decorative margin rail with completed, elapsed and upcoming stages across the leaves', () => {
    const stages = [
      stage('Đón em', 'move', 8),
      { ...stage('Ăn trưa', 'food', 12), endAt: '2026-11-18T13:30:00+07:00' },
      stage('Đi dạo', 'chill', 14),
    ];
    const railsAt = (minute: number) => {
      const html = timeline({ date: { ...date, stages }, nowMs: Date.parse(at(12)) + minute * 60_000 });
      return html.split('class="manga-day-leaf"').slice(1).map((leaf) =>
        leaf.match(/<div class="manga-scene-rail" aria-hidden="true"[^>]*>[\s\S]*?<\/div>/g) ?? []);
    };
    const progress = (rail: string) => Number(rail.match(/--rail-progress:([\d.]+)%/)?.[1]);

    const rails = railsAt(40);
    expect(rails.map((leaf) => leaf.length)).toEqual([1, 2]);
    const [[past], [live, upcoming]] = rails;
    expect(past).toContain('class="manga-rail-node" lang="ja">済</span>');
    expect(past).toContain('class="manga-rail-ink"');
    expect(progress(past)).toBe(100);
    expect(live).toContain('class="manga-rail-node">2</span>');
    expect(live).toContain('sfx/ima.webp');
    expect(live).toContain('class="manga-rail-ink"');
    expect(progress(live)).toBeCloseTo(44.44, 2);
    expect(progress(railsAt(45)[1][0])).toBe(50);
    expect(upcoming).toContain('class="manga-rail-node">3</span>');
    expect(upcoming).not.toContain('class="manga-rail-ink"');
  });

  it('ends the rail early only on a desktop leaf, so the phone page keeps one unbroken rail', () => {
    const tail = '.manga-scene:last-child > .manga-scene-rail';
    const spreads = [...skin.matchAll(/@media \(min-width: 900px\) \{/g)].map(({ index: start }) => {
      let depth = 0;
      for (let i = skin.indexOf('{', start); i < skin.length; i++) {
        if (skin[i] === '{') depth++;
        if (skin[i] === '}' && --depth === 0) return [start, i];
      }
      return [start, skin.length];
    });
    const uses = [...skin.matchAll(/\.manga-scene:last-child > \.manga-scene-rail/g)].map(({ index }) => index);
    expect(uses.length, tail).toBeGreaterThan(0);
    for (const use of uses) expect(spreads.some(([start, end]) => use > start && use < end), `${tail} at ${use}`).toBe(true);
  });

  it.each([
    { startAt: undefined }, { endAt: undefined },
    { startAt: 'không rõ' }, { endAt: 'không rõ' },
    { endAt: at(8) },
  ])('renders an unscheduled stage safely with timestamps %j', (timestamps) => {
    const broken = { ...stage('Đi dạo', 'chill', 8), endAt: at(10), ...timestamps } as DateStage;
    const html = timeline({ date: { ...date, stages: [broken, stage('Chặng tiếp theo', 'main', 11)] } });
    expect(html).toContain('Chưa rõ giờ');
    expect(html).toContain('Chặng tiếp theo');
    expect(html).not.toMatch(/manga-ruler|data-state="live"|NaN/);
  });

  it('bleeds the live tall panel to the leaf edges and letters it with the flash', () => {
    const st = stage('Bảo tàng', 'main', 9);
    const image = { src: 'museum/tall.webp', w: 683, h: 1024, focus: [0.5, 0.5], safe: [0.5, 0.7, 0.4, 0.3] };
    const [scene] = directScenes({
      stages: [st], states: ['live'], seed: date.id, dateVibe: date.vibe,
      manifest: { version: 1, sets: [{
        id: 'museum', label: 'Bảo tàng', keywords: ['bao tang'], stageVibes: ['main'], dateVibes: null,
        shots: { wide: [], insert: [], close: [], tall: [image] },
      }] },
    });
    const html = renderToStaticMarkup(React.createElement(MangaScene, {
      scene, stage: st, index: 0, dateId: date.id, nowMs: Date.parse(at(9)), viewerId: 'partner_a',
      expanded: false, onToggleExpand: vi.fn(), onToggleTodo: vi.fn(),
    }));
    const bleed = html.split('data-bleed="true"');
    expect(bleed).toHaveLength(2);
    expect(bleed[0]).toContain('manga-scene-tone');
    expect(bleed[0]).not.toContain('<img');
    expect(bleed[1]).toContain('data-shot="tall"');
    expect(bleed[1]).toContain('/worlds/anime/panels/museum/tall.webp');
    expect(bleed[1]).toContain('sfx/ima.webp');
  });

  it('uses a filtered photo in a past scene only when its viewer can see the date', () => {
    const past = stage('Đón em', 'move', 8);
    const eventLogs: DateEventLog[] = [{
      id: 'selfie', dateId: date.id, eventId: 'event', type: 'selfie', promptText: 'Chụp ảnh',
      completedAt: at(8), mediaUrl: '/api/media/log/selfie',
    }];
    const secret = { ...date, visibility: 'secret' as const, revealAt: at(10), stages: [past] };
    const creator = timeline({ date: secret, eventLogs });
    expect(creator).toMatch(/role="img" aria-label="Ảnh kỷ niệm"[^>]*><canvas aria-hidden="true"/);
    expect(creator.match(/<canvas/g)).toHaveLength(1);
    expect(timeline({ date: secret, eventLogs, viewerId: 'partner_b' })).not.toContain('<canvas');
    expect(timeline({ date: secret, eventLogs, nowMs: Date.parse(at(8)) })).not.toContain('<canvas');
    expect(timeline({ date: secret, eventLogs: [{ ...eventLogs[0], dateId: 'other-date' }] })).not.toContain('<canvas');
  });

  it('keeps the map and todo disclosure in the panel and shows time remaining on a live ruler', () => {
    const onToggleTodo = vi.fn();
    const onToggleExpand = vi.fn();
    const props = {
      dateId: date.id, index: 0, nowMs: Date.parse(at(9)) + 35 * 60_000, viewerId: 'partner_b' as const,
      onToggleTodo, onToggleExpand,
      stage: {
        ...stage('Bảo tàng', 'main', 9), mapUrl: 'https://maps.example/1', description: 'Nhớ mang nước nha~',
        todos: [{ id: 'ticket', text: 'Mua vé', doneByA: false, doneByB: true }],
      },
    };
    const [scene] = directScenes({ stages: [props.stage], states: ['live'], manifest, seed: date.id, dateVibe: date.vibe });
    const html = (expanded: boolean) => renderToStaticMarkup(React.createElement(MangaScene, { ...props, scene, expanded }));
    expect(html(false)).toContain('href="https://maps.example/1" target="_blank" rel="noreferrer"');
    expect(html(false)).toContain('aria-expanded="false"');
    expect(html(false)).not.toContain('Mua vé');
    const open = html(true);
    expect(open).toContain('aria-expanded="true"');
    expect(open).toContain('manga-panel-cloud');
    expect(open).toContain('Nhớ mang nước nha~');
    expect(open).toContain('checked=""');
    expect(open).toContain('còn 25 phút');
    expect(open).toContain('width:42%');
  });

  it('reserves an unclipped todo strip and lets live lettering report its natural height', () => {
    const st = { ...stage('Bảo tàng', 'main', 9), todos: [{ id: 'ticket', text: 'Mua vé', doneByA: false, doneByB: false }] };
    const [scene] = directScenes({ stages: [st], states: ['live'], manifest: { ...manifest, sets: [] }, seed: date.id, dateVibe: date.vibe });
    const todoPanel = scene.rows[0].panels.find((panel) => 'cloud' in panel.slots);
    const overlay = skin.match(/\.manga-scene-lettering\[data-over-art\]\s*\{([^}]+)\}/)?.[1];
    expect(overlay).toBeDefined();
    expect.soft(overlay).not.toMatch(/max-height\s*:|overflow\s*:\s*(?:clip|hidden)/);
    expect(todoPanel?.slots.cloud).toBeNull();
  });

  it.each(['past', 'upcoming'] as const)('frames fallback phone lettering as a panel in a %s scene', (state) => {
    const st = { ...stage('Bảo tàng', 'main', 9), description: 'Nhớ mang nước',
      todos: [{ id: 'ticket', text: 'Mua vé', doneByA: false, doneByB: false }] };
    const [scene] = directScenes({ stages: [st], states: [state], manifest, seed: date.id, dateVibe: date.vibe, mobile: true });
    const html = renderToStaticMarkup(React.createElement(MangaScene, {
      scene, stage: st, index: 0, dateId: date.id, nowMs: Date.parse(at(9)), viewerId: 'partner_a',
      expanded: true, onToggleExpand: vi.fn(), onToggleTodo: vi.fn(),
    }));
    expect(html).toMatch(/class="manga-phone-lettering-panel"[^>]*>[\s\S]*?data-slot="kakimoji"[\s\S]*?Nhớ mang nước[\s\S]*?Mua vé/);
  });

  it('letters a phone stage with no art left without an empty tone frame', () => {
    const st = { ...stage('Bảo tàng', 'main', 9), description: 'Nhớ mang nước',
      todos: [{ id: 'ticket', text: 'Mua vé', doneByA: false, doneByB: false }] };
    const [scene] = directScenes({ stages: [st], states: ['upcoming'], manifest: { version: 1, sets: [] }, seed: date.id, dateVibe: date.vibe, mobile: true });
    const html = renderToStaticMarkup(React.createElement(MangaScene, {
      scene, stage: st, index: 0, dateId: date.id, nowMs: Date.parse(at(8)), viewerId: 'partner_a',
      expanded: true, onToggleExpand: vi.fn(), onToggleTodo: vi.fn(),
    }));
    expect(html).not.toContain('manga-scene-tone');
    expect(html).toContain('data-slot="caption"');
    expect(html).toMatch(/class="manga-phone-lettering-panel"[^>]*>[\s\S]*?data-slot="kakimoji"[\s\S]*?Nhớ mang nước[\s\S]*?Mua vé/);
  });

  it('teases the next upcoming chapter from the full date list using Vietnamese calendar days', () => {
    const nowMs = Date.parse(at(23));
    const archive = { ...date, id: 'old', createdAt: at(6, 16), status: 'archived' as const };
    const next = { ...date, id: 'next', title: 'Đà Lạt mộng mơ', createdAt: at(8, 20) };
    const later = { ...date, id: 'later', title: 'Chương muộn hơn', createdAt: at(9, 22) };
    const html = timeline({ nowMs, coupleDates: [later, next, date, archive] });
    expect(html).toContain('KỲ SAU ▶');
    expect(html).toContain('第3話');
    expect(html).toContain('Đà Lạt mộng mơ');
    expect(html).toContain('20.11 · còn 2 ngày');
    expect(html).toContain('◆二人の物語、まだまだ続く…!!◆');
    expect(html).toContain('つづく');
    expect(html).not.toContain('Chương muộn hơn');
    expect(timeline({ nowMs, date: later, coupleDates: [later, next, date, archive] })).not.toContain('KỲ SAU');
  });

  it('keeps the hashira in the footer flow below the art even on an empty day', () => {
    expect(timeline()).toMatch(/<footer class="manga-day-footer">[^]*?<span class="manga-hashira"[^]*?<\/footer>/);
    const column = skin.match(/\.manga-hashira\s*\{([^}]+)\}/g)?.at(-1);
    expect(column).toBeDefined();
    expect(column).not.toMatch(/position\s*:\s*(?:absolute|fixed)|inset\s*:/);
  });

  it('uses the secret title in the teaser and keeps the locked day from showing its stages', () => {
    const secret: DatePlan = {
      ...date, id: 'secret', title: 'Riêng tư', visibility: 'secret', creatorId: 'partner_b',
      revealAt: at(7, 20), stages: [stage('Chi tiết bí mật', 'chill', 9)], createdAt: at(6, 20),
    };
    secret.stages[0].startAt = at(9, 20);
    secret.stages[0].endAt = at(10, 20);
    const teaser = timeline({ coupleDates: [date, secret] });
    expect(teaser).toContain('Lịch hẹn bí mật');
    expect(teaser).not.toContain('Riêng tư');
    const locked = timeline({ date: secret, coupleDates: [date, secret] });
    expect(locked).toContain('Kế hoạch đang được giữ kín');
    expect(locked).not.toMatch(/Chi tiết bí mật|Lịch trình hôm nay|KỲ SAU/);
  });

  it.each([0, 1, 12])('preserves the chronology and stage count with %s stages', (count) => {
    const stages = Array.from({ length: count }, (_, index) => stage(`Chặng ${index}.`, 'food', index + 6));
    const html = timeline({ date: { ...date, stages: [...stages].reverse() } });
    expect(html).toContain(`Lịch trình hôm nay — ${count} chặng`);
    expect([...html.matchAll(/<h3>(Chặng [^<]+)<\/h3>/g)].map(([, title]) => title)).toEqual(stages.map((item) => item.title));
    expect(html.match(/class="manga-day-leaf"/g)).toHaveLength(2);
  });
});
