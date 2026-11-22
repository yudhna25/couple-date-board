import { fillRibbonSplineBuffer, ribbonPoints } from './ribbon-math';

export interface NamesBox {
  left: number;
  right: number;
  top: number;
}

export interface GothicRibbonLayout {
  centerY: number;
  rise: number;
  startAt: { x: number; y: number };
}

const NAME_MIN_SCALE = 0.6;
const RIBBON_HALO_CLEARANCE_PX = 14;

/** Shrinks couple names to fit on one line, down to 60% of the CSS design size. */
export function fitGothicNameSize(designPx: number, textWidth: number, containerWidth: number): number {
  if (!(designPx > 0) || !(textWidth > 0) || !(containerWidth > 0) || textWidth <= containerWidth) {
    return designPx;
  }
  const scale = Math.max(NAME_MIN_SCALE, containerWidth / textWidth);
  return +(designPx * scale).toFixed(2);
}

/**
 * Computes gothic velvet ribbon spline parameters so the ribbon flows smoothly across
 * the painting while keeping its full band + silver halo strictly above the couple names.
 */
export function computeGothicRibbonOptions(
  heroW: number,
  heroH: number,
  ribbonWidth: number,
  namesBox?: NamesBox | null,
): GothicRibbonLayout {
  const narrow = heroW < 600;
  const rise = narrow
    ? Math.min(heroH * 0.42, heroW * 0.34)
    : Math.min(heroH * 0.36, heroW * 0.22);
  let centerY = heroH * (narrow ? 0.64 : 0.58);
  let startY = centerY + rise * 0.56;
  const startX = -ribbonWidth * 1.5;

  if (namesBox && Number.isFinite(namesBox.top)) {
    const samplePts = ribbonPoints(heroW, heroH, {
      centerY,
      rise,
      startAt: { x: startX, y: startY },
    }).map(([x, y]) => [x, y, 0] as [number, number, number]);

    const segments = 60;
    const buf = new Float32Array((segments + 1) * 3);
    fillRibbonSplineBuffer(samplePts, buf, segments);

    let maxYInNamesSpan = -Infinity;
    for (let i = 0; i <= segments; i++) {
      const x = buf[i * 3];
      const y = buf[i * 3 + 1];
      if (x >= namesBox.left - 12 && x <= namesBox.right + 12) {
        if (y > maxYInNamesSpan) maxYInNamesSpan = y;
      }
    }

    if (Number.isFinite(maxYInNamesSpan)) {
      const requiredClearance = ribbonWidth * 0.5 + RIBBON_HALO_CLEARANCE_PX;
      const overlap = maxYInNamesSpan + requiredClearance - namesBox.top;
      if (overlap > 0) {
        const minCenterY = ribbonWidth * 1.2;
        const shift = Math.min(overlap, Math.max(0, centerY - minCenterY));
        centerY -= shift;
        startY -= shift;
      }
    }
  }

  return {
    centerY,
    rise,
    startAt: { x: startX, y: startY },
  };
}
