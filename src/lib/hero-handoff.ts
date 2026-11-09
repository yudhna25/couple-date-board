import type { RibbonPoint } from '@/lib/silk-ribbon';
import type { SilkFrame } from '@/components/silk/silk-renderer';

export interface HeroHandoff {
  signRect: DOMRect | null;
  ribbonPath: RibbonPoint[] | null;
  ribbonViewport: DOMRect | null;
}
interface HeroTargets {
  sign: HTMLElement | null;
  ribbon: HTMLElement;
  points: RibbonPoint[];
  hold?: () => () => void;
  frame?: SilkFrame | null;
  strings?: SVGSVGElement | null;
}
let source: (() => HeroTargets) | null = null;
const listeners = new Set<() => void>();

/** Short-lived ownership while the gift unwraps. Always release, including Skip. */
export function acquireHeroHandoff() {
  if (!source) return null;
  let targets = source();
  if (!targets.sign || targets.points.length < 2) return null;
  const resume = targets.hold?.();
  targets = source();
  const snapshot = getHeroHandoff();
  const elements = [targets.sign!, targets.ribbon, targets.strings].filter((el): el is HTMLElement | SVGSVGElement => !!el);
  const opacities = elements.map(el => el.style.opacity);
  elements.forEach(el => { el.style.opacity = '0'; });
  let released = false;
  return { ...snapshot, frame: targets.frame ?? null,
    revealSign(progress: number) { if (!released) targets.sign!.style.opacity = String((Number(opacities[0] || 1))*Math.max(0,Math.min(1,progress))); },
    release() {
    if (released) return;
    released = true;
    resume?.();
    elements.forEach((el,i) => { el.style.opacity = opacities[i]; });
  } };
}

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
