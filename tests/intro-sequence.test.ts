import { describe, expect, it } from 'vitest';
import {
  INTRO_BEATS,
  flightSeconds,
  introDuration,
  pullSeconds,
} from '@/components/intro/sequence';

describe('intro sequence schedule', () => {
  it('declares the exact six-beat start times', () => {
    expect(INTRO_BEATS).toEqual({
      board: 0,
      title: 0.35,
      couple: 0.9,
      toss: 3.0,
      land: 3.3,
      ribbon: 5.0,
    });
  });

  it('returns desktop and mobile flight and ribbon pull durations', () => {
    expect(flightSeconds(true)).toBe(0.95);
    expect(flightSeconds(false)).toBe(1.25);
    expect(pullSeconds(true)).toBe(1.6);
    expect(pullSeconds(false)).toBe(1.0);
  });

  it('computes total intro duration with and without the ribbon beat', () => {
    expect(introDuration({ desktop: true, ribbon: true })).toBe(6.6);
    expect(introDuration({ desktop: false, ribbon: true })).toBe(6.0);
    expect(introDuration({ desktop: false, ribbon: false })).toBe(4.55);
    expect(introDuration({ desktop: true, ribbon: false })).toBe(4.25);
  });
});
