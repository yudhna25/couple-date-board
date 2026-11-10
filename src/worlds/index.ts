import { DEFAULT_INTRO, DEFAULT_PRELOADER } from './defaults';
import { illustrationWorld } from './illustration/world';
import { animeWorld } from './anime/world';
import { cyberpunkWorld } from './cyberpunk/world';
import { retroWorld } from './retro/world';
import { lollipopWorld } from './lollipop/world';
import { pixelWorld } from './pixel/world';
// @world-imports
import type { IntroSignature, WorldPack } from './types';

export { DEFAULT_INTRO };

const INTRO_BOARDS = new Set<IntroSignature['board']>(['pop', 'slam', 'glitch', 'crt', 'bubble', 'drop']);
const INTRO_ENTERS = new Set<IntroSignature['enter']>(['hop', 'dash', 'blink', 'roll', 'bounce', 'step']);
const INTRO_TOSSES = new Set<IntroSignature['toss']>(['spring', 'impact', 'pulse', 'double', 'jelly', 'step']);
const INTRO_RUNS = new Set<IntroSignature['run']>(['glide', 'sprint', 'hover', 'skate', 'skip', 'sprite']);
const INTRO_PARTICLES = new Set<IntroSignature['particle']>(['heart', 'petal', 'spark', 'note', 'candy', 'coin']);

export const WORLD_PACKS: readonly WorldPack[] = [
  illustrationWorld,
  animeWorld,
  cyberpunkWorld,
  retroWorld,
  lollipopWorld,
  pixelWorld,
  // @world-list
];

export function isRegisteredWorld(id: unknown): id is string {
  return typeof id === 'string' && WORLD_PACKS.some((pack) => pack.id === id);
}

export function getWorldPack(id: unknown): WorldPack {
  return WORLD_PACKS.find((pack) => pack.id === id) ?? illustrationWorld;
}

export function getPreloaderSkin(id: unknown): import('./types').PreloaderSkin {
  return { ...DEFAULT_PRELOADER, ...getWorldPack(id).preloader };
}

function inRange(value: unknown, min: number, max: number): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= min && value <= max;
}

export function getIntroSignature(id: unknown): IntroSignature {
  const raw: Partial<Record<keyof IntroSignature, unknown>> | undefined =
    typeof id === 'object' && id !== null
      ? 'intro' in id || 'colors' in id
        ? ((id as { intro?: Partial<Record<keyof IntroSignature, unknown>> }).intro ?? undefined)
        : (id as Partial<Record<keyof IntroSignature, unknown>>)
      : getWorldPack(id).intro;

  if (!raw || typeof raw !== 'object') {
    return { ...DEFAULT_INTRO };
  }

  return {
    board: INTRO_BOARDS.has(raw.board as IntroSignature['board'])
      ? (raw.board as IntroSignature['board'])
      : DEFAULT_INTRO.board,
    enter: INTRO_ENTERS.has(raw.enter as IntroSignature['enter'])
      ? (raw.enter as IntroSignature['enter'])
      : DEFAULT_INTRO.enter,
    toss: INTRO_TOSSES.has(raw.toss as IntroSignature['toss'])
      ? (raw.toss as IntroSignature['toss'])
      : DEFAULT_INTRO.toss,
    run: INTRO_RUNS.has(raw.run as IntroSignature['run'])
      ? (raw.run as IntroSignature['run'])
      : DEFAULT_INTRO.run,
    particle: INTRO_PARTICLES.has(raw.particle as IntroSignature['particle'])
      ? (raw.particle as IntroSignature['particle'])
      : DEFAULT_INTRO.particle,
    overshoot: inRange(raw.overshoot, 0, 0.4) ? raw.overshoot : DEFAULT_INTRO.overshoot,
    squash: inRange(raw.squash, 0, 0.3) ? raw.squash : DEFAULT_INTRO.squash,
    steps:
      inRange(raw.steps, 0, 32) && Number.isInteger(raw.steps)
        ? raw.steps
        : DEFAULT_INTRO.steps,
  };
}
