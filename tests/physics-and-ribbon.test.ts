import { describe, it, expect } from 'vitest';
import {
  rubber,
  stepSignPhysics,
  computePerfProfile,
  evaluateLoopState,
  computeSlidePillTransform
} from '@/lib/physics';
import { fillRibbonSplineBuffer } from '@/lib/ribbon-math';

describe('Tactile Sign Physics & Low-End Device Guarantee', () => {
  it('can step springs and loop decisions into their existing storage', () => {
    const spring = { x: 10, y: 20, vx: 0, vy: 0, r: 0, vr: 0, dragging: false };
    expect(stepSignPhysics(spring, 0.01, spring)).toBe(spring);
    expect(spring.x).toBeCloseTo(9.83); expect(spring.y).toBeCloseTo(19.62);
    expect(spring.vx).toBeCloseTo(-17); expect(spring.vy).toBeCloseTo(-38);
    expect(spring.vr).toBeCloseTo(-0.0595); expect(spring.r).toBeCloseTo(-0.000595);
    const decision = { shouldKeepRaf: false, shouldDrawFrame: true };
    expect(evaluateLoopState({ isHeroVisible: false, isDocumentHidden: false, reducedMotion: false,
      lite: true, busy: false, deltaMs: 50 }, decision)).toBe(decision);
    expect(decision).toEqual({ shouldKeepRaf: false, shouldDrawFrame: false });
  });
  it('stretches tab pill horizontally (1.3x) and squashes vertically (0.84x) at mid-flight', () => {
    const from = { left: 0, width: 100 } as DOMRect;
    const to = { left: 200, width: 100 } as DOMRect;
    const mid = computeSlidePillTransform(from, to, 0.5);
    expect(mid.scaleX).toBeCloseTo(1.3, 1);
    expect(mid.scaleY).toBeCloseTo(0.84, 2);
  });
  it('applies rubberband diminishing resistance as drag distance increases', () => {
    const near = rubber(20, 120);
    const far = rubber(240, 120);
    expect(near).toBeGreaterThan(15);
    expect(far).toBeLessThan(120);
  });

  it('converges displaced hanging sign back toward (0,0) with spring oscillation', () => {
    let s = { x: 45, y: 30, vx: 0, vy: 0, r: 8, vr: 0, dragging: false };
    for (let i = 0; i < 120; i++) {
      s = stepSignPhysics(s, 1 / 60);
    }
    expect(Math.abs(s.x)).toBeLessThan(0.5);
    expect(Math.abs(s.y)).toBeLessThan(0.5);
  });

  it('enables lite mode on mobile (<900px or coarse pointer) with 120 segments and DPR <= 1.5', () => {
    const mobile = computePerfProfile({ viewportWidth: 390, coarsePointer: true, devicePixelRatio: 3 });
    expect(mobile.lite).toBe(true);
    expect(mobile.antialias).toBe(false);
    expect(mobile.ribbonSegments).toBe(120);
    expect(mobile.maxDpr).toBe(1.5);

    const desktop = computePerfProfile({ viewportWidth: 1440, coarsePointer: false, devicePixelRatio: 2 });
    expect(desktop.lite).toBe(false);
    expect(desktop.antialias).toBe(true);
    expect(desktop.ribbonSegments).toBe(200);
  });

  it('halts RAF completely when Hero is offscreen, tab hidden, or reduced-motion idle, and throttles lite idle to 30fps', () => {
    expect(evaluateLoopState({
      isHeroVisible: false, isDocumentHidden: false, reducedMotion: false, lite: true, busy: false, deltaMs: 50
    }).shouldKeepRaf).toBe(false);

    expect(evaluateLoopState({
      isHeroVisible: true, isDocumentHidden: false, reducedMotion: true, lite: true, busy: false, deltaMs: 50
    }).shouldKeepRaf).toBe(false);

    // Lite idle at 16ms (under the ~20 fps idle rate) keeps RAF alive but skips drawing frame
    const throttled = evaluateLoopState({
      isHeroVisible: true, isDocumentHidden: false, reducedMotion: false, lite: true, busy: false, deltaMs: 16
    });
    expect(throttled.shouldKeepRaf).toBe(true);
    expect(throttled.shouldDrawFrame).toBe(false);

    // Lite while dragging (busy = true) unlocks 60+ FPS immediately
    const dragging = evaluateLoopState({
      isHeroVisible: true, isDocumentHidden: false, reducedMotion: false, lite: true, busy: true, deltaMs: 16
    });
    expect(dragging.shouldDrawFrame).toBe(true);
  });

  it('writes Catmull-Rom spline vertices in-place into preallocated Float32Array without reallocation', () => {
    const buf = new Float32Array((120 + 1) * 3);
    fillRibbonSplineBuffer([[0, 0, 0], [50, 20, 0], [100, -10, 0], [150, 0, 0]], buf, 120);
    expect(buf[0]).toBeCloseTo(0);
    expect(buf[buf.length - 3]).toBeCloseTo(150);
  });
});

describe('catmullRomToSvgPath', () => {
  it('passes through every control point as a bezier endpoint', async () => {
    const { catmullRomToSvgPath } = await import('@/lib/ribbon-math');
    const d = catmullRomToSvgPath([[0, 0], [50, 20], [100, 0]]);
    expect(d.startsWith('M0.0,0.0')).toBe(true);
    expect(d).toContain(' 50.0,20.0');
    expect(d.endsWith(' 100.0,0.0')).toBe(true);
    expect(d.match(/C/g)?.length).toBe(2);
  });
});

describe('ribbonPoints', () => {
  it('fills reusable 3D control tuples with the same physics points without changing depth', async () => {
    const { ribbonPoints } = await import('@/lib/ribbon-math');
    const target: [number, number, number][] = Array.from({ length: 5 }, () => [0, 0, 7]);
    const tuples = [...target];
    expect(ribbonPoints(400, 500, { lead: { x: 20, y: 10 }, wave: () => 5 }, target)).toBe(target);
    expect(target[0]).toEqual([-24, 359.28, 7]);
    expect(target[2]).toEqual([211, 320.5, 7]);
    ribbonPoints(400, 500, {}, target);
    expect(target[2]).toEqual([200, 310, 7]);
    target.forEach((point, i) => expect(point).toBe(tuples[i]));
  });
  it('spans past both edges and keeps a gentle slope on narrow screens', async () => {
    const { ribbonPoints } = await import('@/lib/ribbon-math');
    const phone = ribbonPoints(375, 520);
    expect(phone[0][0]).toBeLessThan(0);
    expect(phone[4][0]).toBeGreaterThan(375);
    const slope = Math.abs(phone[4][1] - phone[0][1]) / (phone[4][0] - phone[0][0]);
    expect(slope).toBeLessThan(0.3);
    const desktop = ribbonPoints(1440, 470);
    expect(desktop[0][1]).toBeGreaterThan(desktop[4][1]);
  });
});
