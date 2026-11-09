import type { RibbonPoint } from '@/lib/silk-ribbon';

export interface HeroHandoff {
  signRect: DOMRect | null;
  ribbonPath: RibbonPoint[] | null;
  ribbonViewport: DOMRect | null;
}
interface HeroTargets {
  sign: HTMLElement | null;
  ribbon: HTMLElement;
  points: RibbonPoint[];
}
let source: (() => HeroTargets) | null = null;
const listeners = new Set<() => void>();

/** Read on demand so scroll, carousel, CSS layout transitions and sign transforms
 * are current without forcing layout in the hero's animation loop. Coordinates
 * are viewport CSS pixels. Each read returns a snapshot for intro interpolation. */
export function getHeroHandoff(): HeroHandoff {
  if (!source) return { signRect: null, ribbonPath: null, ribbonViewport: null };
  const { sign, ribbon, points } = source();
  const viewport = ribbon.getBoundingClientRect();
  const path: RibbonPoint[] = points.map((p) => [p[0] + viewport.left, p[1] + viewport.top, p[2]]);
  return { signRect: sign?.getBoundingClientRect() ?? null, ribbonPath: path, ribbonViewport: viewport };
}

/** Fires on first measured layout and teardown; late subscribers are notified
 * immediately when ready. Read getHeroHandoff() inside the callback. */
export function subscribeHeroHandoff(listener: () => void): () => void {
  listeners.add(listener);
  if (source) listener();
  return () => { listeners.delete(listener); };
}

/** Register only after the first measure/path fill. The owner removes itself on
 * unmount; a stale cleanup cannot remove a newer hero's registration. */
export function registerHeroHandoff(read: () => HeroTargets): () => void {
  source = read;
  for (const listener of listeners) listener();
  return () => {
    if (source !== read) return;
    source = null;
    for (const listener of listeners) listener();
  };
}
