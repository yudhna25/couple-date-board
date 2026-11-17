import { describe, expect, it } from 'vitest';
import {
  INTRO_BEATS,
  flightSeconds,
  introBeats,
  introDuration,
  pullSeconds,
} from '@/components/intro/sequence';
import { WORLD_PACKS } from '@/worlds';
import { animeWorld } from '@/worlds/anime/world';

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

  it('lets a world opt into its own script: manga lands later and pulls the ribbon later', () => {
    expect(introBeats()).toEqual(INTRO_BEATS);
    expect(introBeats('manga').land).toBe(4.2);
    expect(introBeats('manga').ribbon).toBe(5.9);
    expect(introDuration({ desktop: false, ribbon: true, script: 'manga' })).toBe(6.9);
    expect(introDuration({ desktop: false, ribbon: true })).toBe(6.0);
    expect(animeWorld.introScript).toBe('manga');
    for (const pack of WORLD_PACKS.filter((p) => p.id !== 'anime')) expect(pack.introScript, pack.id).toBeUndefined();
  });
});
