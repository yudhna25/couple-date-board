export interface SpringSignState {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  vr: number;
  dragging: boolean;
}

export interface PerfProfile {
  lite: boolean;
  antialias: boolean;
  ribbonSegments: 120 | 200;
  maxDpr: number;
  minFrameIntervalMs: number;
}

export function rubber(delta: number, radius: number = 120): number {
  if (delta === 0) return 0;
  return Math.sign(delta) * radius * (1 - Math.exp(-Math.abs(delta) / radius));
}

export function stepSignPhysics(
  state: SpringSignState,
  dtSec: number,
  target?: SpringSignState
): SpringSignState {
  if (state.dragging) {
    return state;
  }

  const dt = Math.min(Math.max(dtSec, 0.001), 0.05);
  let { x, y, vx, vy, r, vr } = state;

  // Exact Designathon 2026 spring constants
  vx += (-170 * x - 9 * vx) * dt;
  vy += (-190 * y - 10 * vy) * dt;
  x += vx * dt;
  y += vy * dt;

  // Torque from horizontal velocity & angular restoring force
  vr += (-180 * r - 8 * vr + vx * 0.35) * dt;
  r += vr * dt;

  if (
    Math.abs(x) < 0.01 &&
    Math.abs(y) < 0.01 &&
    Math.abs(vx) < 0.05 &&
    Math.abs(vy) < 0.05 &&
    Math.abs(r) < 0.01 &&
    Math.abs(vr) < 0.05
  ) {
    x = 0;
    y = 0;
    vx = 0;
    vy = 0;
    r = 0;
    vr = 0;
  }

  if (!target) return { x, y, vx, vy, r, vr, dragging: false };
  target.x = x; target.y = y; target.vx = vx; target.vy = vy;
  target.r = r; target.vr = vr; target.dragging = false;
  return target;
}

export function applyWindPush(
  state: SpringSignState,
  pointerVx: number,
  pointerVy: number
): SpringSignState {
  if (state.dragging) return state;
  const clampedVx = Math.max(-600, Math.min(600, pointerVx));
  const clampedVy = Math.max(-400, Math.min(400, pointerVy));
  return {
    ...state,
    vx: state.vx + clampedVx * 0.28,
    vy: state.vy + clampedVy * 0.16,
    vr: state.vr + clampedVx * 0.04,
  };
}

export function computePerfProfile(opts: {
  viewportWidth: number;
  coarsePointer: boolean;
  devicePixelRatio: number;
}): PerfProfile {
  const lite = opts.viewportWidth < 900 || opts.coarsePointer;
  return {
    lite,
    antialias: !lite,
    ribbonSegments: lite ? 120 : 200,
    maxDpr: lite ? Math.min(opts.devicePixelRatio || 1, 1.5) : Math.min(opts.devicePixelRatio || 1, 2.0),
    minFrameIntervalMs: lite ? 30 : 16,
  };
}

export const LITE_IDLE_FRAME_MS = 48;

export function evaluateLoopState(opts: {
  isHeroVisible: boolean;
  isDocumentHidden: boolean;
  reducedMotion: boolean;
  lite: boolean;
  busy: boolean;
  deltaMs: number;
  /** The page is being scrolled: idle decoration waits so scrolling gets the whole frame. */
  scrolling?: boolean;
}, target = { shouldKeepRaf: false, shouldDrawFrame: false }): { shouldKeepRaf: boolean; shouldDrawFrame: boolean } {
  target.shouldKeepRaf = false;
  target.shouldDrawFrame = false;
  if (!opts.isHeroVisible || opts.isDocumentHidden) {
    return target;
  }

  if (opts.reducedMotion && !opts.busy) {
    return target;
  }
  target.shouldKeepRaf = true;
  if (!opts.busy && opts.scrolling) {
    return target;
  }

  // Phones: the idle ribbon wave and drifting characters run at ~20 fps; touches still get full rate.
  if (opts.lite && !opts.busy && opts.deltaMs < LITE_IDLE_FRAME_MS) {
    return target;
  }
  target.shouldDrawFrame = true;
  return target;
}

export function computeSlidePillTransform(
  fromRect: Pick<DOMRect, 'left' | 'width'>,
  toRect: Pick<DOMRect, 'left' | 'width'>,
  progress: number
): { x: number; width: number; scaleX: number; scaleY: number } {
  const t = Math.max(0, Math.min(1, progress));
  const ease = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
  const bell = Math.sin(t * Math.PI);

  const x = fromRect.left + (toRect.left - fromRect.left) * ease;
  const width = fromRect.width + (toRect.width - fromRect.width) * ease;
  const scaleX = 1 + 0.3 * bell;
  const scaleY = 1 - 0.16 * bell;

  return { x, width, scaleX, scaleY };
}
