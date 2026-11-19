import { describe, expect, it } from 'vitest';
import { mangaStageProgress, mangaStageTimes, sceneLetteringRect } from '@/lib/manga-scene-layout';
import type { PanelImage, SlotRect } from '@/lib/manga-storyboard';

const image: PanelImage = { src: 'wide.webp', w: 800, h: 400, focus: [0.75, 0.25], safe: [0.25, 0.1, 0.5, 0.5] };
const slot: SlotRect = [0.25, 0.1, 0.5, 0.5];

describe('elapsed stage progress', () => {
  const startAt = '2026-11-18T12:00:00+07:00';
  const endAt = '2026-11-18T13:30:00+07:00';

  it.each([
    ['before the start', startAt, endAt, Date.parse(startAt) - 1, 0],
    ['after the end', startAt, endAt, Date.parse(endAt) + 1, 1],
    ['with an unparseable start', '', endAt, Date.parse(endAt), 0],
    ['with no duration', startAt, startAt, Date.parse(startAt), 0],
    ['with an invalid clock', startAt, endAt, NaN, 0],
  ])('returns a safe fraction %s', (_label, startAt, endAt, nowMs, expected) => {
    expect(mangaStageProgress(mangaStageTimes({ startAt, endAt }), nowMs)).toBe(expected);
  });
});

describe('lettering on a cropped panel', () => {
  it('projects the safe slot using cover and clips it to the visible paper and the diagonal gutter', () => {
    expect(sceneLetteringRect(slot, { width: 240, height: 200 }, image, 'left'))
      .toEqual({ x: 10, y: 20, width: 170, height: 100 });
    expect(sceneLetteringRect(slot, { width: 400, height: 100 }, image))
      .toEqual({ x: 100, y: 0, width: 200, height: 95 });
  });

  it('uses a strip if the crop removes the slot or the director supplied no safe area', () => {
    const frame = { width: 240, height: 200 };
    expect(sceneLetteringRect([0, 0.1, 0.25, 0.5], frame, image)).toBeNull();
    expect(sceneLetteringRect(null, frame)).toBeNull();
    expect(sceneLetteringRect(slot, { width: 0, height: 0 }, image)).toBeNull();
  });

  it('measures paper slots in frame coordinates', () => {
    expect(sceneLetteringRect([0.1, 0.2, 0.5, 0.25], { width: 200, height: 160 }))
      .toEqual({ x: 20, y: 32, width: 100, height: 40 });
  });

  it('sends cropped or narrow kakimoji and flash slots to the strip', () => {
    const frame = { width: 200, height: 160 };
    expect.soft(sceneLetteringRect([0, 0, 0.4, 0.1], frame, undefined, undefined, 'kakimoji')).toBeNull();
    expect.soft(sceneLetteringRect([0, 0, 0.25, 0.4], frame, undefined, undefined, 'kakimoji')).toBeNull();
    expect(sceneLetteringRect([0, 0, 0.4, 0.4], frame, undefined, undefined, 'kakimoji'))
      .toEqual({ x: 0, y: 0, width: 80, height: 64 });
  });

  it('uses the phone opener crop and requires 12 CSS pixels of clearance from the projected focus', () => {
    const frame = { width: 300, height: 120 };
    expect.soft(sceneLetteringRect([0.05, 0.04, 0.5, 0.5], frame, image, undefined, 'caption', true))
      .toEqual({ x: 15, y: 6, width: 150, height: 75 });
    expect(sceneLetteringRect([0.05, 0.04, 0.68, 0.5], frame, image, undefined, 'caption', true)).toBeNull();
  });

  it('keeps phone lettering outside both sides of the slanted seam', () => {
    const frame = { width: 300, height: 200 };
    expect(sceneLetteringRect([0, 0, 1, 1], frame, null, 'bottom'))
      .toEqual({ x: 0, y: 0, width: 300, height: 172 });
    expect(sceneLetteringRect([0, 0, 1, 1], frame, null, 'top'))
      .toEqual({ x: 0, y: 28, width: 300, height: 172 });
  });
});
