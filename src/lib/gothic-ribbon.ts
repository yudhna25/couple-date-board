import { fillRibbonSplineBuffer, ribbonPoints } from './ribbon-math';

/** Lowest point of the dancers' dress hem as a fraction of public/worlds/gothic/home.webp height. */
export const GOTHIC_HOME_HEM = 0.56;

export interface GothicRibbonLayoutInput {
  heroW: number;
  heroH: number;
  ribbonWidth: number;
  hemY: number;
  namesTopBase: number;
  namesSpan: { left: number; right: number } | null;
}

export interface GothicRibbonLayout {
  centerY: number;
  rise: number;
  startAt: { x: number; y: number };
  bend: [number, number, number, number, number];
  room: number;
}

const NAME_MIN_SCALE = 0.6;
const RIBBON_HALO_CLEARANCE_PX = 14;
const RIBBON_HEM_GAP_PX = 6;
const RIBBON_SPAN_PAD_PX = 12;

/** Shrinks couple names to fit on one line, down to 60% of the CSS design size. */
export function fitGothicNameSize(designPx: number, textWidth: number, containerWidth: number): number {
  if (!(designPx > 0) || !(textWidth > 0) || !(containerWidth > 0) || textWidth <= containerWidth) {
    return designPx;
  }
  const scale = Math.max(NAME_MIN_SCALE, containerWidth / textWidth);
  return +(designPx * scale).toFixed(2);
}

/**
 * Computes gothic velvet ribbon spline parameters so the band sits diagonally below the dancers'
 * dress hem and above the couple names, plus the extra stage height (`room`) needed when the
 * hem-to-names gap is too tight.
 */
export function computeGothicRibbonLayout(input: GothicRibbonLayoutInput): GothicRibbonLayout {
  const { heroW, heroH, ribbonWidth, hemY, namesTopBase, namesSpan } = input;
  const W = heroW;
  const w = ribbonWidth;

  const centerY = hemY + w * 0.5 + RIBBON_HEM_GAP_PX;
  const rise = W < 600 ? 0.45 * W : Math.min(0.45 * W, 0.36 * heroH);
  // Central slope dy/dx across [0.22W, 0.50W] matches the gentle middle run (~0.1205 on phones)
  // and scales proportionally when rise is height-capped on wide viewports.
  const midSlope = W > 0 ? (0.075 * rise) / (0.28 * W) : 0.12;
  const startAt = {
    x: -1.5 * w,
    y: centerY + midSlope * (0.5 * W + 1.5 * w) + 30,
  };
  const bend: [number, number, number, number, number] = [
    0,
    6 - 0.205 * rise,
    0,
    0.205 * rise - 4,
    0,
  ];

  let room = 0;
  if (namesSpan && Number.isFinite(namesTopBase) && W > 0) {
    const samplePts = ribbonPoints(W, heroH, {
      centerY,
      rise,
      startAt,
      wave: (k) => bend[k] ?? 0,
    }).map(([x, y]) => [x, y, 0] as [number, number, number]);

    const segments = 60;
    const buf = new Float32Array((segments + 1) * 3);
    fillRibbonSplineBuffer(samplePts, buf, segments);

    let maxBottom = -Infinity;
    for (let i = 0; i <= segments; i++) {
      const x = buf[i * 3];
      const y = buf[i * 3 + 1];
      if (x >= namesSpan.left - RIBBON_SPAN_PAD_PX && x <= namesSpan.right + RIBBON_SPAN_PAD_PX) {
        const bottom = y + w * 0.5;
        if (bottom > maxBottom) maxBottom = bottom;
      }
    }

    if (Number.isFinite(maxBottom)) {
      room = Math.max(0, Math.ceil(maxBottom + RIBBON_HALO_CLEARANCE_PX - namesTopBase));
    }
  }

  return {
    centerY,
    rise,
    startAt,
    bend,
    room,
  };
}
