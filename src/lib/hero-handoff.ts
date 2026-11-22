import type { RibbonPoint } from '@/lib/silk-ribbon';
import type { RibbonTipCallback, SilkFrame, SilkWeave } from '@/components/silk/silk-renderer';

export interface HeroHandoff {
  signRect: DOMRect | null;
  ribbonPath: RibbonPoint[] | null;
  ribbonViewport: DOMRect | null;
}
export interface SignKick { vx: number; vy: number; vr: number }
interface HeroTargets {
  sign: HTMLElement | null;
  ribbon: HTMLElement;
  points: RibbonPoint[];
  hold?: (opts?: { rest?: boolean }) => () => void;
  frame?: SilkFrame | null;
  strings?: SVGSVGElement | null;
  /** Reveal fraction of the hero ribbon; the tip is in viewport CSS pixels. */
  reveal?: (reveal: number, onTip?: RibbonTipCallback) => void;
  weave?: (weave: SilkWeave | null) => void;
  /** Start the selected sign's spring with this velocity. */
  land?: (kick: SignKick) => void;
}
let source: (() => HeroTargets) | null = null;
const listeners = new Set<() => void>();
let activeLease: { keepSign: boolean; resume?: () => void } | null = null;

/** Short-lived ownership while the gift unwraps. Always release, including Skip. */
export function acquireHeroHandoff({ keepSign = false }: { keepSign?: boolean } = {}) {
  if (!source) return null;
  let targets = source();
  if (!targets.sign || targets.points.length < 2) return null;
  const leaseState: { keepSign: boolean; resume?: () => void } = {
    keepSign,
    resume: keepSign ? targets.hold?.({ rest: true }) : targets.hold?.(),
  };
  activeLease = leaseState;
  targets = source();
  const snapshot = getHeroHandoff();
  const elements = (keepSign ? [targets.ribbon] : [targets.sign, targets.ribbon, targets.strings])
    .filter((el): el is HTMLElement | SVGSVGElement => !!el);
  const opacities = elements.map(el => el.style.opacity);
  elements.forEach(el => { el.style.opacity = '0'; });
  const show = (el: HTMLElement | SVGSVGElement | null | undefined) => {
    const i = el ? elements.indexOf(el) : -1;
    if (i >= 0 && elements[i].style.opacity !== opacities[i]) elements[i].style.opacity = opacities[i];
  };
  let released = false;
  const currentTargets = () => (source ? source() : targets);
  return { ...snapshot, frame: targets.frame ?? null,
    revealSign(progress: number) { if (!released && !keepSign) targets.sign!.style.opacity = String((Number(opacities[0] || 1))*Math.max(0,Math.min(1,progress))); },
    /** Shows the hero ribbon and cuts it at `reveal` (0..1). */
    setRibbonReveal(reveal: number, onTip?: RibbonTipCallback) {
      if (released) return;
      const t = currentTargets();
      show(t.ribbon);
      t.reveal?.(reveal, onTip);
    },
    setRibbonWeave(weave: SilkWeave | null) {
      if (released) return;
      const t = currentTargets();
      t.weave?.(weave);
      show(t.ribbon);
    },
    /** Shows the real sign and its strings, ends the hold, and kicks its spring. */
    land(kick: SignKick) {
      if (released) return;
      const t = currentTargets();
      show(t.sign); show(t.strings);
      if (activeLease === leaseState) activeLease = null;
      leaseState.resume?.(); leaseState.resume = undefined;
      t.land?.(kick);
    },
    release() {
      if (released) return;
      released = true;
      const t = currentTargets();
      t.weave?.(null);
      if (activeLease === leaseState) activeLease = null;
      leaseState.resume?.(); leaseState.resume = undefined;
      t.reveal?.(1);
      elements.forEach((el, i) => { el.style.opacity = opacities[i]; });
    },
  };
}

export type HeroHandoffLease = NonNullable<ReturnType<typeof acquireHeroHandoff>>;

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
  if (activeLease) {
    const t = read();
    activeLease.resume = activeLease.keepSign ? t.hold?.({ rest: true }) : t.hold?.();
  }
  for (const listener of listeners) listener();
  return () => {
    if (source !== read) return;
    source = null;
    for (const listener of listeners) listener();
  };
}
