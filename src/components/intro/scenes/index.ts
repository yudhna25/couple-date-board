import type { ArtStyle } from '@/types/domain';
import type { IntroScene } from './types';

export const SCENE_LOADERS: Partial<Record<ArtStyle, () => Promise<IntroScene>>> = {
  illustration: () => import('./illustration').then((m) => m.scene),
  pixel: () => import('./pixel').then((m) => m.scene),
  cyberpunk: () => import('./cyberpunk').then((m) => m.scene),
  retro: () => import('./retro').then((m) => m.scene),
  lollipop: () => import('./lollipop').then((m) => m.scene),
  gothic: () => import('./gothic').then((m) => m.scene),
};

export async function loadScene(world: ArtStyle): Promise<IntroScene | null> {
  if (!Object.hasOwn(SCENE_LOADERS, world)) return null;
  try {
    return (await SCENE_LOADERS[world]?.()) ?? null;
  } catch {
    return null;
  }
}
