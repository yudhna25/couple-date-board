import { describe, expect, it } from 'vitest';
import {
  INTRO_BEATS,
  flightSeconds,
  introDuration,
  pullSeconds,
} from '@/components/intro/sequence';
import { WORLD_PACKS } from '@/worlds';
import { animeWorld } from '@/worlds/anime/world';
import { gothicWorld } from '@/worlds/gothic/world';

describe('intro sequence schedule', () => {
  it('declares the two shared beats', () => {
    expect(INTRO_BEATS).toEqual({ land: 4.2, ribbon: 5.9 });
  });

  it('returns desktop and mobile flight and ribbon pull durations', () => {
    expect(flightSeconds(true)).toBe(0.95);
    expect(flightSeconds(false)).toBe(1.25);
    expect(pullSeconds(true)).toBe(1.6);
    expect(pullSeconds(false)).toBe(1.0);
  });

  it('computes total intro duration with and without the ribbon beat', () => {
    expect(introDuration({ desktop: true, ribbon: true })).toBe(7.5);
    expect(introDuration({ desktop: false, ribbon: true })).toBe(6.9);
    expect(introDuration({ desktop: false, ribbon: false })).toBe(5.45);
    expect(introDuration({ desktop: true, ribbon: false })).toBe(5.15);
  });

  it('selects manga for Anime, loom for Gothic, and scenes for the other worlds', () => {
    expect(animeWorld.introScript).toBe('manga');
    expect(gothicWorld.introScript).toBe('loom');
    for (const pack of WORLD_PACKS.filter((p) => p.id !== 'anime' && p.id !== 'gothic')) {
      expect(pack.introScript, pack.id).toBe('scene');
    }
  });
});
