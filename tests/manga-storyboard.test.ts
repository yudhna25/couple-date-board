import { existsSync, readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import {
  classifyStage, directScenes, normalise, type PanelImage, type PanelSet, type SceneState, type StoryboardManifest,
} from '@/lib/manga-storyboard';
import type { StageVibe } from '@/types/domain';
import { SEED_DATES } from '@/lib/seed-data';
import { sceneLetteringRect } from '@/lib/manga-scene-layout';
import animeManifest from '@/worlds/anime/panels.manifest.json';

const classifications: (Partial<PanelSet> & { id: string })[] = [
  { id: 'meal', keywords: ['an', 'quan'], stageVibes: ['food'] },
  { id: 'cinema', keywords: ['phim', 'cgv'] },
  { id: 'park', keywords: ['di dao', 'cong vien'], stageVibes: ['chill'] },
  { id: 'museum', keywords: ['bao tang'], stageVibes: ['main'] },
  { id: 'anniversary', keywords: ['sinh nhat'], stageVibes: ['surprise'] },
  { id: 'ride', keywords: ['don'], stageVibes: ['move'] },
  { id: 'beach', keywords: ['bien', 'vung tau'] },
  { id: 'travel', keywords: ['tau'] },
  { id: 'cafe', keywords: ['ca phe'] },
  { id: 'rooftop-bar', keywords: ['bar'] },
  { id: 'romance', keywords: ['om nhau'], dateVibes: ['spicy_30'] },
  { id: 'emotion' },
];

const manifest: StoryboardManifest = {
  version: 1,
  sets: classifications.map((set) => ({
    label: set.id, keywords: [], stageVibes: [], dateVibes: null,
    shots: { wide: [], insert: [], close: [], tall: [] }, ...set,
  })),
};

const stage = (id: string, vibe: StageVibe = 'main', title = 'Một chặng') => ({ id, vibe, title });
const statesFor = (count: number, live = -1): SceneState[] =>
  Array.from({ length: count }, (_, i) => i === live ? 'live' : i < live ? 'past' : 'upcoming');
const art = (src: string, safe: readonly number[] = [0.1, 0.2, 0.4, 0.35]): PanelImage => ({
  src, w: 1000, h: 1000, focus: [0.6, 0.6], safe,
});
const withArt = (shots: Record<string, Partial<PanelSet['shots']>>): StoryboardManifest => ({
  ...manifest,
  sets: manifest.sets.map((set) => ({ ...set, shots: { ...set.shots, ...shots[set.id] } })),
});
const sampleDay = {
  stages: SEED_DATES[0].stages.slice(0, 7),
  states: statesFor(7, 3), dateVibe: SEED_DATES[0].vibe, seed: SEED_DATES[0].id, manifest: animeManifest,
};

describe('manga storyboard', () => {
  it('normalises Vietnamese case and accents, including đ', () => {
    expect(normalise('ĐI BIỂN Vũng Tàu')).toBe('di bien vung tau');
    expect(normalise('Đón em ở Đà Lạt'.normalize('NFD'))).toBe('don em o da lat');
  });

  it('matches whole normalised keywords in the title before the location', () => {
    expect(classifyStage({ title: 'Đi biển Vũng Tàu', locationName: 'CGV', vibe: 'main' }, null, manifest)).toBe('beach');
    expect(classifyStage({ title: 'Chặng A', locationName: 'Bảo tàng', vibe: 'move' }, null, manifest)).toBe('museum');
    expect(classifyStage({ title: 'Quán cà phê', vibe: 'food' }, null, manifest)).toBe('cafe');
    expect(classifyStage({ title: 'Xem phim & đi dạo', vibe: 'main' }, null, manifest)).toBe('cinema');
    expect(classifyStage({ title: 'Bạn bè', vibe: 'chill' }, null, manifest)).toBe('park');
  });

  it.each([
    ['Đi đảo Phú Quốc', '', 'main', null, 'beach'],
    ['Cho em một món quà bất ngờ', '', 'surprise', null, 'anniversary'],
    ['Trả phòng khách sạn', '', 'chill', null, 'stay'],
    ['Ăn tối', 'Rooftop Sky Bar', 'food', 'cocktail', 'rooftop-bar'],
    ['Ăn tối', 'Quán nướng', 'food', null, 'hotpot-bbq'],
    ['Vì sẽ là một ngày dài nên nghỉ trưa là điều cần thiết', '', 'chill', null, 'park'],
    ['Chở em', '', 'main', null, 'ride'],
    ['Chợ đêm', '', 'main', null, 'night-market'],
    ['Đi dạo', '', 'main', null, 'park'],
    ['Trà sữa', '', 'main', null, 'cafe'],
    ['Hát karaoke', '', 'main', null, 'music'],
    ['Đi bơi', '', 'main', null, 'active'],
    ['Cho em', 'Bảo tàng', 'move', null, 'museum'],
    ['Mua hạt giống', '', 'main', null, 'emotion'],
    ['Bói bài', '', 'chill', null, 'park'],
    ['Đi bói', '', 'main', null, 'emotion'],
    ['Chờ đêm ở công viên', '', 'main', null, 'park'],
    // Chat spelling stretches letters; the stage still names its activity.
    ['Xem phimm', 'Chưa bíc nhenn :3', 'main', null, 'cinema'],
    ['Đi cà phêee', '', 'chill', null, 'cafe'],
    ['Hát karaokeee', '', 'main', null, 'music'],
    ['Đi dạooo', '', 'chill', null, 'park'],
    ['Đi ăn lẩuuu', '', 'food', null, 'hotpot-bbq'],
  ] as const)('classifies Vietnamese title %s with venue %s', (title, locationName, vibe, dateVibe, set) => {
    expect(classifyStage({ title, locationName, vibe }, dateVibe, animeManifest)).toBe(set);
  });

  it('uses the five vibe defaults in the absence of a match and emotion when a default is missing', () => {
    for (const [vibe, id] of [
      ['food', 'meal'], ['move', 'ride'], ['main', 'museum'], ['chill', 'park'], ['surprise', 'anniversary'],
    ] as const) {
      expect(classifyStage({ title: '', vibe }, 'serious', manifest)).toBe(id);
    }
    expect(classifyStage({ title: '', vibe: 'main' }, null, { ...manifest, sets: [] })).toBe('emotion');
  });

  it('gates romance by date vibe and prefers rooftop-bar for Cocktail day', () => {
    for (const dateVibe of [null, 'serious', 'relax', 'chill', 'cocktail', 'travel'] as const) {
      expect(classifyStage({ title: 'Ôm nhau', vibe: 'main' }, dateVibe, manifest)).not.toBe('romance');
    }
    expect(classifyStage({ title: 'Ôm nhau', vibe: 'main' }, 'spicy_30', manifest)).toBe('romance');
    expect(classifyStage({ title: 'Chặng A', vibe: 'main' }, 'spicy_30', manifest)).toBe('romance');
    expect(classifyStage({ title: 'Quán cà phê & bar', vibe: 'food' }, 'cocktail', manifest)).toBe('rooftop-bar');
  });

  it.each([{ dateVibes: null }, { dateVibes: ['relax', 'spicy_30'] }])('hard-gates romance even when the manifest permits $dateVibes', ({ dateVibes }) => {
    const romance = manifest.sets.find(({ id }) => id === 'romance')!;
    const permissive = {
      ...manifest,
      sets: [{ ...romance, dateVibes, stageVibes: ['main'] }, ...manifest.sets.filter(({ id }) => id !== 'romance')],
    };
    expect.soft(classifyStage({ title: 'Ôm nhau', vibe: 'main' }, 'relax', permissive)).toBe('museum');
    expect.soft(classifyStage({ title: 'Một chặng', vibe: 'main' }, 'relax', permissive)).toBe('museum');
    expect(classifyStage({ title: 'Ôm nhau', vibe: 'main' }, 'spicy_30', permissive)).toBe('romance');
  });

  it('keeps stage order and folds an empty library into one lettering panel, plus the live payoff', () => {
    expect(directScenes({ stages: [], states: [], dateVibe: null, seed: 7, manifest })).toEqual([]);
    const stages = [stage('museum')];
    for (const state of ['upcoming', 'live', 'past'] as const) {
      const [scene] = directScenes({ stages, states: [state], dateVibe: null, seed: 7, manifest });
      expect(scene).toMatchObject({ stageId: 'museum', state });
      expect(scene.rows.flatMap((row) => row.panels)).toHaveLength(state === 'live' ? 2 : 1);
      expect(Object.keys(scene.rows[0].panels[0].slots)).toEqual(expect.arrayContaining(['caption', 'kakimoji']));
    }
  });

  it('varies consecutive openings, shots and row splits over 12 stages', () => {
    const stages = Array.from({ length: 12 }, (_, i) => stage(String(i), i < 6 ? 'move' : 'chill'));
    const many = (set: string) => Object.fromEntries((['wide', 'insert', 'close', 'tall'] as const)
      .map((shot) => [shot, Array.from({ length: 8 }, (_, i) => art(`${set}/${shot}-${i}.webp`))]));
    const scenes = directScenes({ stages, states: statesFor(12, 4), dateVibe: null, seed: 7, manifest: withArt({ ride: many('ride'), park: many('park') }) });
    expect(scenes.map((scene) => scene.stageId)).toEqual(stages.map(({ id }) => id));
    const rows = scenes.flatMap((scene) => scene.rows);
    const shots = rows.flatMap((row) => row.panels.map((panel) => panel.shot));
    for (let i = 1; i < rows.length; i++) expect(rows[i].split).not.toBe(rows[i - 1].split);
    for (let i = 2; i < shots.length; i++) expect(new Set(shots.slice(i - 2, i + 1)).size).toBeGreaterThan(1);
    for (let i = 1; i < scenes.length; i++) {
      expect(scenes[i].rows[0].panels[0].shot).not.toBe(scenes[i - 1].rows[0].panels[0].shot);
    }
    for (const [i, scene] of scenes.entries()) {
      for (const row of scene.rows.filter((row) => row.split !== 'full')) {
        expect(row.gutter).toBe(i < 6 ? 'diagonal' : 'straight');
      }
    }
  });

  it('keeps base rows steady as stages move from upcoming to live to past', () => {
    const stages = [stage('one', 'move'), stage('two', 'main'), stage('three', 'chill')];
    const input = { stages, dateVibe: null, seed: 'a day', manifest: withArt({
      ride: { wide: [art('ride/street.webp')] },
      museum: { insert: [art('museum/tickets.webp')], tall: [art('museum/hall.webp')] },
      park: { wide: [art('park/back.webp')] },
      emotion: { close: [art('emotion/eyes.webp')] },
    }) };
    const before = directScenes({ ...input, states: statesFor(3) });
    for (let live = 0; live <= stages.length; live++) {
      const current = { ...input, states: statesFor(3, live) };
      const scenes = directScenes(current);
      expect(scenes).toEqual(directScenes(current));
      expect(scenes.map((scene) => scene.rows[0])).toEqual(before.map((scene) => scene.rows[0]));
    }
  });

  it('uses the live set’s tall image full-bleed after the two lead-in panels', () => {
    const tickets = art('museum/tickets.webp');
    const eyes = art('emotion/eyes.webp');
    const hall = art('museum/hall.webp');
    const [scene] = directScenes({
      stages: [stage('museum')], states: ['live'], dateVibe: null, seed: 7,
      manifest: withArt({ museum: { insert: [tickets], tall: [hall] }, emotion: { close: [eyes] } }),
    });
    expect(scene.rows[0].panels).toMatchObject([{ shot: 'insert', image: tickets }, { shot: 'close', image: eyes }]);
    expect(scene.rows[1]).toMatchObject({ split: 'full', panels: [{ shot: 'tall', image: hall }] });
  });

  it('prefers reviewed mobile opener art, uses it once, and leaves desktop direction intact', () => {
    const reviewed = { ...art('cinema/theatre.webp'), mobileCaption: [0.3, 0.02, 0.65, 0.4] };
    const reaction = art('cinema/reaction.webp');
    const input = {
      stages: [stage('one', 'surprise', 'Xem phim'), stage('two', 'main', 'Xem phim')],
      states: statesFor(2), dateVibe: null, seed: 7,
      manifest: withArt({ cinema: { wide: [reviewed], close: [reaction] } }),
    };
    const desktop = directScenes(input);
    expect(desktop[0].rows[0].panels[0].image).toBe(reaction);
    const phone = directScenes({ ...input, mobile: true });
    expect(phone[0].rows[0].panels[0]).toMatchObject({ image: reviewed, slots: { caption: reviewed.mobileCaption } });
    expect(phone[1].rows[0].panels[0].slots.caption).toBeNull();
    expect(phone.flatMap((scene) => scene.rows[0].panels).filter((panel) => panel.image === reviewed)).toHaveLength(1);
    expect(directScenes({ ...input, mobile: false })).toEqual(desktop);
  });

  it('rotates at least three phone compositions with no adjacent repeat', () => {
    const splits = directScenes({ ...sampleDay, mobile: true }).map(({ rows }) => rows[0].split);
    for (let i = 1; i < splits.length; i++) expect.soft(splits[i], `stage ${i + 1}`).not.toBe(splits[i - 1]);
    expect(new Set(splits).size).toBeGreaterThanOrEqual(3);
  });

  it('changes phone opening shot when unused reviewed activity or emotion art offers an alternative', () => {
    const used = new Set<string>();
    const library: StoryboardManifest = sampleDay.manifest;
    let previousShot: string | undefined;
    for (const [i, { rows }] of directScenes({ ...sampleDay, mobile: true }).entries()) {
      const opener = rows[0].panels[0];
      const activity = classifyStage(sampleDay.stages[i], sampleDay.dateVibe, library);
      const hasAlternative = library.sets.filter(({ id }) => id === activity || id === 'emotion').some(({ shots }) =>
        Object.entries(shots).some(([shot, images]) => shot !== previousShot && shot !== 'tall'
          && images.some(({ src, mobileCaption }) => mobileCaption && !used.has(src))));
      if (hasAlternative) expect.soft(opener.shot, `stage ${i + 1}`).not.toBe(previousShot);
      if (opener.image) used.add(opener.image.src);
      previousShot = opener.shot;
    }
  });

  it('keeps all seven phone caption slots in the visible, reviewed opener art, including past stages with photos', () => {
    const photos = new Map(sampleDay.stages.slice(0, 3).map(({ id }) => [id, [`/api/media/log/${id}`]]));
    for (const { rows, stageId } of directScenes({ ...sampleDay, mobile: true, photos })) {
      const row = rows[0];
      const { image, photo, slots } = row.panels[0];
      expect.soft(row.captionOpener, stageId).toBe(true);
      expect.soft(photo, stageId).toBeUndefined();
      expect.soft(image?.mobileCaption, stageId).toBeDefined();
      expect.soft(slots, stageId).toEqual({ caption: image?.mobileCaption });
      for (const width of [337, 352]) {
        const frame = { width, height: width * (row.panels[0].shot === 'close' ? 0.7 : 0.6) - 4 };
        const cut = row.gutter === 'diagonal' ? 'bottom' : undefined;
        expect.soft(sceneLetteringRect(slots.caption ?? null, frame, image, cut, 'caption', true), stageId).not.toBeNull();
      }
    }
  });

  it('keeps the complete seven-stage desktop direction', () => {
    const desktop = directScenes({ ...sampleDay, mobile: false });
    expect(createHash('sha256').update(JSON.stringify(desktop)).digest('hex')).toMatchInlineSnapshot(`"c5489f5cbb404f618e9da254137e648b85c9df41321239fc0354eff1f4087b80"`);
  });

  it('keeps the reviewed opener when a past phone scene only has wide art for its detail', () => {
    const insert = { ...art('meal/insert.webp'), mobileCaption: [0.03, 0.03, 0.4, 0.25] };
    const [scene] = directScenes({
      stages: [stage('meal', 'food')], states: ['past'], dateVibe: null, seed: 7, mobile: true,
      manifest: withArt({ meal: { insert: [insert], wide: [art('meal/wide.webp')] } }),
      photos: new Map([['meal', ['/api/media/log/meal']]]),
    });
    expect(scene.rows[0].panels[0]).toMatchObject({ image: insert, slots: { caption: insert.mobileCaption } });
    expect(scene.rows[0].panels[1].photo).toBe('/api/media/log/meal');
  });

  it('follows the stage vibe’s opening-shot preference among reviewed activity panels', () => {
    const [wide, close] = ['wide', 'close'].map((shot) => ({
      ...art(`anniversary/${shot}.webp`), mobileCaption: [0.03, 0.03, 0.4, 0.25],
    }));
    const [scene] = directScenes({
      stages: [stage('gift', 'surprise')], states: ['upcoming'], dateVibe: null, seed: 7, mobile: true,
      manifest: withArt({ anniversary: { wide: [wide], close: [close] } }),
    });
    expect(scene.rows[0].panels[0].image).toBe(close);
  });

  it('uses emotion for missing shots and never reuses a path, even across sets', () => {
    const blush = art('emotion/blush.webp');
    const scenes = directScenes({
      stages: [stage('film', 'main', 'Xem phim'), stage('museum'), stage('another')],
      states: statesFor(3, 1), dateVibe: null, seed: 5,
      manifest: withArt({ cinema: { wide: [art('cinema/theatre.webp')], close: [blush] }, emotion: { close: [blush] } }),
    });
    const panels = scenes.flatMap((scene) => scene.rows.flatMap((row) => row.panels));
    const paths = panels.flatMap((panel) => panel.image ? [panel.image.src] : []);
    expect(paths).toEqual(['cinema/theatre.webp', 'emotion/blush.webp']);
    expect(panels.filter((panel) => panel.image === null)).toHaveLength(3);
    for (const scene of scenes) expect(scene.rows[0].panels.every((panel) => panel.image) || scene.rows[0].panels.length === 1).toBe(true);
  });

  it('varies equally suitable artwork by seed', () => {
    const inputs = {
      stages: [stage('park', 'chill')], states: statesFor(1), dateVibe: null,
      manifest: withArt({ park: { wide: [art('park/day.webp'), art('park/night.webp')] } }),
    };
    const choices = Array.from({ length: 12 }, (_, seed) => directScenes({ ...inputs, seed })[0].rows[0].panels[0].image?.src);
    expect(new Set(choices)).toEqual(new Set(['park/day.webp', 'park/night.webp']));
  });

  it('keeps each lettering slot inside its panel’s safe area and clear of other slots', () => {
    const [scene] = directScenes({
      stages: [{
        ...stage('park', 'chill'), description: 'Nhớ mang nước',
        todos: [{ id: 'bag', text: 'Xếp túi', doneByA: false, doneByB: false }],
      }],
      states: ['upcoming'], dateVibe: null, seed: 4,
      manifest: withArt({ park: { wide: [art('park/day.webp')], close: [art('park/reaction.webp', [0.1, 0.2, 0.4, 0.5])] } }),
    });
    const [opener, detail] = scene.rows[0].panels;
    expect(opener.slots.caption).toBeTruthy();
    expect(detail.slots).toMatchObject({ kakimoji: expect.any(Array), balloon: expect.any(Array), cloud: null });
    for (const panel of [opener, detail]) {
      const [left, top, width, height] = panel.image!.safe;
      let lastBottom = top;
      for (const rect of Object.values(panel.slots)) {
        if (!rect) continue;
        const [x, y, w, h] = rect;
        expect(w).toBeGreaterThan(0);
        expect(h).toBeGreaterThan(0);
        expect(x).toBeGreaterThanOrEqual(left);
        expect(y).toBeGreaterThanOrEqual(lastBottom);
        expect(x + w).toBeLessThanOrEqual(left + width);
        expect(y + h).toBeLessThanOrEqual(top + height);
        lastBottom = y + h;
      }
    }
  });

  it('keeps lettering off edge-to-edge eyes and gives notes a narration slot', () => {
    const [scene] = directScenes({
      stages: [{ ...stage('museum'), description: 'Mang nước nha' }], states: ['upcoming'],
      dateVibe: null, seed: 7,
      manifest: withArt({
        museum: { insert: [art('museum/tickets.webp')] },
        emotion: { close: [art('emotion/eyes.webp', [0, 0, 0, 0])] },
      }),
    });
    expect(scene.rows[0].panels[0].slots.caption).toBeTruthy();
    expect(scene.rows[0].panels[1].slots).toEqual({ balloon: null });
  });

  it('keeps one usable slot on the ticket art and sends excess lettering to a strip', () => {
    const [scene] = directScenes({
      stages: [stage('museum')], states: ['upcoming'], dateVibe: null, seed: 7,
      manifest: withArt({
        museum: { insert: [art('museum/tickets.webp', [0, 0, 0.4, 0.3])] },
        emotion: { close: [art('emotion/eyes.webp', [0, 0, 0, 0])] },
      }),
    });
    const { caption, kakimoji } = scene.rows[0].panels[0].slots;
    expect.soft(caption?.[3]).toBeCloseTo(0.27);
    expect(kakimoji).toBeNull();
  });

  it('uses each real photo once and only in a past close or insert panel', () => {
    const photos = new Map([
      ['past', ['/api/media/log/one']], ['second-past', ['/api/media/log/one']],
      ['live', ['/api/media/log/two']], ['upcoming', ['/api/media/log/three']],
    ]);
    const [past, secondPast, live, upcoming] = directScenes({
      stages: Array.from(photos.keys(), (id) => stage(id)), states: statesFor(4, 2),
      dateVibe: null, seed: 7, photos,
      manifest: withArt({ museum: { wide: Array.from({ length: 4 }, (_, i) => art(`museum/wide-${i}.webp`)) } }),
    });
    expect(past.rows[0].panels[0].slots.caption).toBeTruthy();
    expect(past.rows[0].panels[1]).toEqual({
      shot: 'close', photo: '/api/media/log/one', slots: { kakimoji: null },
    });
    for (const scene of [secondPast, live, upcoming]) {
      expect(scene.rows.flatMap((row) => row.panels).some((panel) => panel.photo)).toBe(false);
    }
  });
});

describe('Anime panel manifest', () => {
  it('registers the 23 activities plus emotion and the specified defaults', () => {
    const library: StoryboardManifest = animeManifest;
    expect(library.version).toBe(1);
    expect(library.sets.map(({ id }) => id).sort()).toEqual([
      'active', 'anniversary', 'beach', 'cafe', 'cinema', 'emotion', 'festival', 'fine-dining',
      'home', 'hotpot-bbq', 'meal', 'museum', 'music', 'night-market', 'park', 'photo', 'play',
      'ride', 'romance', 'rooftop-bar', 'shopping', 'spa', 'stay', 'travel',
    ]);
    expect(library.sets.filter(({ dateVibes }) => dateVibes !== null).map(({ id, dateVibes }) => [id, dateVibes]))
      .toEqual([['romance', ['spicy_30']]]);
    const defaults = Object.fromEntries(library.sets.flatMap(({ id, stageVibes }) => stageVibes.map((vibe) => [vibe, id])));
    // A main stage that names no activity shows the couple (emotion), never a museum.
    expect(defaults).toEqual({ food: 'meal', move: 'ride', chill: 'park', surprise: 'anniversary' });
    for (const set of library.sets) {
      expect(set.keywords.every((keyword) => keyword === normalise(keyword))).toBe(true);
    }
  });

  it('points to WebPs under the size cap and keeps the eye band under emotion close', () => {
    const library: StoryboardManifest = animeManifest;
    const images = library.sets.flatMap(({ shots }) => Object.values(shots).flat());
    // Art comes and goes as it passes or fails the style gate; every entry must still resolve to a file.
    expect(images.length).toBeGreaterThan(0);
    for (const { src } of images) expect(existsSync(new URL(`../public/worlds/anime/panels/${src}`, import.meta.url))).toBe(true);
    expect(library.sets.find(({ id }) => id === 'emotion')?.shots.close[0].src).toBe('emotion/close-band-eyes.webp');
    for (const { src, w, h, focus, safe } of images) {
      const file = readFileSync(new URL(`../public/worlds/anime/panels/${src}`, import.meta.url));
      expect(file.subarray(8, 12).toString()).toBe('WEBP');
      expect(file.length).toBeLessThanOrEqual(200_000);
      expect(Math.max(w, h)).toBeLessThanOrEqual(1536);
      expect(focus).toHaveLength(2);
      expect(safe).toHaveLength(4);
      expect([...focus, ...safe].every((fraction) => fraction >= 0 && fraction <= 1)).toBe(true);
      expect(safe[0] + safe[2]).toBeLessThanOrEqual(1);
      expect(safe[1] + safe[3]).toBeLessThanOrEqual(1);
    }
  });
});

describe('a long day that outruns the art library', () => {
  // Twelve stops in one town, mostly cafés: more panels than the shipped library holds unused.
  const titles = [
    'Cà phê sáng phố cổ', 'Cà phê muối bên sông', 'Dạo phố đèn lồng', 'Cà phê trứng gác mái', 'Ăn cao lầu',
    'Cà phê view ruộng', 'Thả đèn hoa đăng', 'Cà phê acoustic', 'Ăn bánh mì Phượng', 'Cà phê khuya',
    'Dạo chợ đêm', 'Cà phê cuối ngày',
  ];
  const vibes: StageVibe[] = ['food', 'food', 'chill', 'food', 'food', 'chill', 'surprise', 'food', 'food', 'food', 'chill', 'food'];
  const longDay = {
    stages: titles.map((title, i) => ({
      id: `h${i}`, title, vibe: vibes[i], locationName: 'Phố cổ Hội An',
      description: i % 3 === 0 ? 'Nhớ mang áo khoác' : undefined,
      todos: i % 4 === 0 ? [{ id: `t${i}`, text: 'Đặt bàn', doneByA: false, doneByB: false }] : undefined,
    })),
    states: statesFor(12, 6), dateVibe: null, seed: 'hoi-an', manifest: animeManifest as StoryboardManifest,
  };

  it.each([false, true])('never leaves an empty art frame (mobile: %s)', (mobile) => {
    const scenes = directScenes({ ...longDay, mobile });
    const seen = new Set<string>();
    for (const { rows, stageId } of scenes) {
      const [lead] = rows;
      expect(Object.keys(lead.panels.flatMap((panel) => Object.keys(panel.slots)).reduce((all, slot) => ({ ...all, [slot]: true }), {})), stageId)
        .toContain('caption');
      for (const row of rows) {
        const drawn = row.panels.filter((panel) => panel.image || panel.photo);
        if (row.panels.length > 1) expect(drawn, `${stageId} ${row.split}`).toHaveLength(row.panels.length);
        for (const panel of row.panels) {
          if (panel.image || panel.photo) continue;
          // An undrawn panel only survives alone, as lettering (the stage's caption and SFX, or the live いま!!), never as a hole.
          expect(row.panels, `${stageId} undrawn panel shares a row`).toHaveLength(1);
          const words = row === lead ? ['caption', 'kakimoji'] : ['kakimoji'];
          expect(Object.keys(panel.slots), `${stageId} blank tone panel`).toEqual(expect.arrayContaining(words));
        }
        for (const panel of drawn) {
          const src = panel.image?.src ?? panel.photo!;
          expect(seen.has(src), `${src} repeats`).toBe(false);
          seen.add(src);
        }
      }
    }
  });
});
