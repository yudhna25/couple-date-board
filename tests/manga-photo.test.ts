import { describe, expect, it, vi } from 'vitest';
import {
  computeFilterDimensions,
  mangaFilter,
  matchStagePhotos,
  MANGA_INK_RGB,
  MANGA_PAPER_RGB,
} from '@/lib/manga-photo';
import { processMangaFilterMessage } from '@/components/manga/manga-photo.worker';
import type { DateEventLog, DatePlan, DateStage } from '@/types/domain';

const at = (hour: number, minute = 0, day = 18) =>
  `2026-11-${String(day).padStart(2, '0')}T${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}:00+07:00`;

function makeStage(id: string, startHour: number, endHour: number, dateId = 'd1'): DateStage {
  return {
    id,
    dateId,
    sortOrder: startHour,
    startAt: at(startHour),
    endAt: at(endHour),
    title: id,
    vibe: 'food',
    locationName: 'Quán quen',
    todos: [],
  };
}

function makeLog(id: string, completedAt: string, mediaUrl?: string, dateId = 'd1'): DateEventLog {
  return {
    id,
    dateId,
    eventId: `ev-${id}`,
    type: 'selfie',
    promptText: 'Chụp ảnh cùng nhau',
    mediaUrl,
    completedAt,
  };
}

const publicDate: DatePlan = {
  id: 'd1',
  creatorId: 'partner_a',
  title: 'Hẹn hò cuối tuần',
  visibility: 'public',
  revealAt: null,
  vibe: 'chill',
  status: 'active',
  createdAt: at(7),
  stages: [],
};

function solidImage(w: number, h: number, r: number, g: number, b: number, a = 255): Uint8ClampedArray {
  const buf = new Uint8ClampedArray(w * h * 4);
  for (let i = 0; i < buf.length; i += 4) {
    buf[i] = r;
    buf[i + 1] = g;
    buf[i + 2] = b;
    buf[i + 3] = a;
  }
  return buf;
}

function splitStats(out: Uint8ClampedArray) {
  let ink = 0;
  let paper = 0;
  let other = 0;
  for (let i = 0; i < out.length; i += 4) {
    const [r, g, b, a] = [out[i], out[i + 1], out[i + 2], out[i + 3]];
    if (a !== 255) other++;
    else if (r === MANGA_INK_RGB[0] && g === MANGA_INK_RGB[1] && b === MANGA_INK_RGB[2]) ink++;
    else if (r === MANGA_PAPER_RGB[0] && g === MANGA_PAPER_RGB[1] && b === MANGA_PAPER_RGB[2]) paper++;
    else other++;
  }
  const total = out.length / 4;
  return { ink, paper, other, inkRatio: total ? ink / total : 0 };
}

describe('matchStagePhotos', () => {
  it('matches event logs with mediaUrl whose completedAt falls inside past stage windows, including edges', () => {
    const s1 = makeStage('s1', 9, 10);
    const s2 = makeStage('s2', 10, 11);
    const beforeStart = makeLog('l0', new Date(Date.parse(s1.startAt) - 1).toISOString(), '/api/media/log/l0');
    const atStart = makeLog('l1', s1.startAt, '/api/media/log/l1');
    const inside = makeLog('l2', at(9, 30), '/api/media/log/l2');
    const atEndBoundary = makeLog('l3', s1.endAt, '/api/media/log/l3');
    const noMedia = makeLog('l4', at(9, 45), undefined);
    const blankMedia = makeLog('l5', at(9, 50), '   ');
    const otherDate = makeLog('l6', at(9, 15), '/api/media/log/l6', 'other-date');

    const result = matchStagePhotos(
      publicDate,
      [s1, s2],
      [inside, beforeStart, atEndBoundary, atStart, noMedia, blankMedia, otherDate],
      { viewerId: 'partner_a', nowMs: Date.parse(at(12)) }
    );

    expect(result.get('s1')).toEqual(['/api/media/log/l1', '/api/media/log/l2']);
    expect(result.get('s2')).toEqual(['/api/media/log/l3']);
  });

  it('only includes stages that are already over', () => {
    const past = makeStage('past', 8, 9);
    const live = makeStage('live', 9, 11);
    const upcoming = makeStage('upcoming', 12, 13);
    const logs = [
      makeLog('p1', at(8, 30), 'data:image/webp;base64,PAST'),
      makeLog('p2', at(9, 30), 'data:image/webp;base64,LIVE'),
      makeLog('p3', at(12, 30), 'data:image/webp;base64,UP'),
    ];

    const justBeforePastEnds = matchStagePhotos(publicDate, [past, live, upcoming], logs, {
      viewerId: 'partner_a',
      nowMs: Date.parse(past.endAt) - 1,
    });
    expect(justBeforePastEnds.size).toBe(0);

    const exactEnd = matchStagePhotos(publicDate, [past, live, upcoming], logs, {
      viewerId: 'partner_a',
      nowMs: Date.parse(past.endAt),
    });
    expect(exactEnd.get('past')).toEqual(['data:image/webp;base64,PAST']);
    expect(exactEnd.has('live')).toBe(false);
    expect(exactEnd.has('upcoming')).toBe(false);
  });

  it('never yields photos for secret-locked dates, and reveals only to creator or after revealAt', () => {
    const s1 = makeStage('s1', 9, 10);
    const logs = [makeLog('p1', at(9, 30), '/api/media/log/p1')];
    const secretDate: DatePlan = {
      ...publicDate,
      visibility: 'secret',
      creatorId: 'partner_a',
      revealAt: at(11),
    };

    const lockedForRecipient = matchStagePhotos(secretDate, [s1], logs, {
      viewerId: 'partner_b',
      nowMs: Date.parse(at(10, 30)),
    });
    expect(lockedForRecipient.size).toBe(0);

    const lockedFlag = matchStagePhotos({ ...publicDate, isLockedSecret: true }, [s1], logs, {
      viewerId: 'partner_a',
      nowMs: Date.parse(at(12)),
    });
    expect(lockedFlag.size).toBe(0);

    const lockedUnknownViewer = matchStagePhotos(secretDate, [s1], logs, {
      nowMs: Date.parse(at(10, 30)),
    });
    expect(lockedUnknownViewer.size).toBe(0);

    const visibleToCreator = matchStagePhotos(secretDate, [s1], logs, {
      viewerId: 'partner_a',
      nowMs: Date.parse(at(10, 30)),
    });
    expect(visibleToCreator.get('s1')).toEqual(['/api/media/log/p1']);

    const unlockedAtReveal = matchStagePhotos(secretDate, [s1], logs, {
      viewerId: 'partner_b',
      nowMs: Date.parse(at(11)),
    });
    expect(unlockedAtReveal.get('s1')).toEqual(['/api/media/log/p1']);
  });
});

describe('mangaFilter', () => {
  it('is pure, deterministic, and handles empty or zero dimensions safely', () => {
    const input = solidImage(24, 24, 128, 128, 128);
    const snapshot = new Uint8ClampedArray(input);
    const first = mangaFilter(input, 24, 24);
    const second = mangaFilter(input, 24, 24);

    expect(first).toBeInstanceOf(Uint8ClampedArray);
    expect(first).not.toBe(input);
    expect(input).toEqual(snapshot);
    expect(first).toEqual(second);
    expect(mangaFilter(new Uint8ClampedArray(0), 0, 0)).toEqual(new Uint8ClampedArray(0));
  });

  it('maps solid black to ink, solid white to paper, and mid-grey to a 45° dot screen', () => {
    const w = 48;
    const h = 48;
    const blackStats = splitStats(mangaFilter(solidImage(w, h, 0, 0, 0), w, h));
    expect(blackStats.other).toBe(0);
    expect(blackStats.ink).toBe(w * h);
    expect(blackStats.paper).toBe(0);

    const whiteStats = splitStats(mangaFilter(solidImage(w, h, 255, 255, 255), w, h));
    expect(whiteStats.other).toBe(0);
    expect(whiteStats.paper).toBe(w * h);
    expect(whiteStats.ink).toBe(0);

    const lightStats = splitStats(mangaFilter(solidImage(w, h, 185, 185, 185), w, h));
    const midStats = splitStats(mangaFilter(solidImage(w, h, 128, 128, 128), w, h));
    const darkStats = splitStats(mangaFilter(solidImage(w, h, 75, 75, 75), w, h));

    for (const s of [lightStats, midStats, darkStats]) {
      expect(s.other).toBe(0);
      expect(s.ink).toBeGreaterThan(0);
      expect(s.paper).toBeGreaterThan(0);
    }
    expect(darkStats.inkRatio).toBeGreaterThan(midStats.inkRatio);
    expect(midStats.inkRatio).toBeGreaterThan(lightStats.inkRatio);

    // A 45-degree screen is symmetric across diagonals: reflecting (x, y) -> (y, x) preserves the dot pattern.
    const mid = mangaFilter(solidImage(w, h, 128, 128, 128), w, h);
    let mismatches = 0;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        if (mid[(y * w + x) * 4] !== mid[(x * w + y) * 4]) mismatches++;
      }
    }
    expect(mismatches).toBe(0);
  });

  it('inks strong Sobel edges even between bright and midtone regions', () => {
    const w = 24;
    const h = 24;
    const buf = solidImage(w, h, 240, 240, 240);
    // Right half is bright-mid grey (200) -> step edge at x = 11..12 should ink.
    for (let y = 0; y < h; y++) {
      for (let x = 12; x < w; x++) {
        const idx = (y * w + x) * 4;
        buf[idx] = 80;
        buf[idx + 1] = 80;
        buf[idx + 2] = 80;
      }
    }
    const out = mangaFilter(buf, w, h);
    let seamInk = 0;
    for (let y = 2; y < h - 2; y++) {
      if (out[(y * w + 11) * 4] === MANGA_INK_RGB[0]) seamInk++;
    }
    expect(seamInk).toBe(h - 4);
  });

  it('stretches low-contrast tonal ranges into solids and highlights', () => {
    const w = 32;
    const h = 16;
    const buf = new Uint8ClampedArray(w * h * 4);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const v = x < w / 2 ? 32 : 224;
        const idx = (y * w + x) * 4;
        buf[idx] = v;
        buf[idx + 1] = v;
        buf[idx + 2] = v;
        buf[idx + 3] = 255;
      }
    }
    const out = mangaFilter(buf, w, h);
    // Far left interior should crush to solid ink; far right interior should lift to solid paper.
    expect(out[(8 * w + 3) * 4]).toBe(MANGA_INK_RGB[0]);
    expect(out[(8 * w + (w - 4)) * 4]).toBe(MANGA_PAPER_RGB[0]);
  });

  it('weights RGB channels by perceptual luminance and composites alpha over paper', () => {
    const w = 36;
    const h = 36;
    const green = splitStats(mangaFilter(solidImage(w, h, 0, 210, 0), w, h));
    const blue = splitStats(mangaFilter(solidImage(w, h, 0, 0, 210), w, h));
    expect(green.inkRatio).toBeLessThan(blue.inkRatio);

    const transparent = splitStats(mangaFilter(solidImage(w, h, 0, 0, 0, 0), w, h));
    expect(transparent.other).toBe(0);
    expect(transparent.paper).toBe(w * h);
  });
});

describe('computeFilterDimensions', () => {
  it('scales to panel display size times devicePixelRatio and caps long side at 1024 without upscaling', () => {
    expect(computeFilterDimensions(3000, 2000, 200, 150, 2)).toEqual({ width: 450, height: 300 });
    expect(computeFilterDimensions(3000, 2000, 200, 150, 1)).toEqual({ width: 225, height: 150 });
    expect(computeFilterDimensions(3000, 2000, 900, 700, 2)).toEqual({ width: 1024, height: 683 });
    expect(computeFilterDimensions(600, 400, 800, 600, 2)).toEqual({ width: 600, height: 400 });
    expect(computeFilterDimensions(2000, 1000, 0, 0, 2)).toEqual({ width: 1024, height: 512 });
    expect(computeFilterDimensions(0, 100, 200, 200, 2)).toEqual({ width: 0, height: 0 });
  });
});

describe('manga-photo worker message handler', () => {
  it('runs mangaFilter and transfers the filtered ArrayBuffer back', () => {
    const input = solidImage(16, 16, 128, 128, 128);
    const expected = mangaFilter(input, 16, 16);
    const postMessage = vi.fn();

    processMangaFilterMessage(
      { id: 7, width: 16, height: 16, buffer: new Uint8ClampedArray(input).buffer },
      { postMessage }
    );

    expect(postMessage).toHaveBeenCalledOnce();
    const [payload, transfer] = postMessage.mock.calls[0] as [
      { id: number; width: number; height: number; buffer?: ArrayBuffer },
      Transferable[],
    ];
    expect(payload.id).toBe(7);
    expect(payload.width).toBe(16);
    expect(payload.height).toBe(16);
    expect(payload.buffer).toBeInstanceOf(ArrayBuffer);
    expect(transfer).toEqual([payload.buffer]);
    expect(new Uint8ClampedArray(payload.buffer!)).toEqual(expected);
  });
});
