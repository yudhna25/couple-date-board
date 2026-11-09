import { DEFAULT_PRELOADER } from './defaults';
import { illustrationWorld } from './illustration/world';
import { animeWorld } from './anime/world';
import { cyberpunkWorld } from './cyberpunk/world';
import { retroWorld } from './retro/world';
import { lollipopWorld } from './lollipop/world';
import { pixelWorld } from './pixel/world';
// @world-imports
import type { WorldPack } from './types';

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
