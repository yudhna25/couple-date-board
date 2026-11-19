import type { ArtKey } from '@/lib/art-worlds';
import type { Box } from '@/lib/intro-stage';
import type { Act } from '../acts';

export const CUT = 'steps(1, end)';
export const STEP = 'steps(4, end)';

export interface SceneTrack {
  target: string;
  at: number;
  ms: number;
  keyframes: Keyframe[] | ((index: number) => Keyframe[]);
  easing: string;
}

export interface SceneContext {
  src(pose: ArtKey): string;
  names: [string, string] | null;
}

export interface IntroScene {
  poses: readonly ArtKey[];
  slot: Box;
  mount(canvas: HTMLElement, ctx: SceneContext): void;
  tracks: readonly SceneTrack[];
  board(k: number): SceneTrack[];
  tick?(canvas: HTMLElement, ms: number): void;
  /** Writes the couple's names into a mounted scene (as text), again whenever the ribbon text changes. */
  names?(canvas: HTMLElement, names: [string, string] | null): void;
}

export function sceneAct(track: SceneTrack, index: number): Act {
  const keyframes = typeof track.keyframes === 'function' ? track.keyframes(index) : track.keyframes;
  const cut = track.easing === CUT;
  return {
    keyframes: cut ? keyframes.map((frame) => ({ ...frame, easing: CUT })) : keyframes,
    options: {
      delay: track.at,
      duration: track.ms,
      easing: cut ? 'linear' : track.easing,
      fill: 'forwards',
    },
  };
}
