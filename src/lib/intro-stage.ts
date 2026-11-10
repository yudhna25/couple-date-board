export type Box = { x: number; y: number; w: number; h: number };

export interface IntroStage {
  desktop: boolean;            // vw >= 900
  board: Box;                  // where the clone is laid out (the real sign's rect, or centred fallback)
  centerOffset: { dx: number; dy: number; scale: number }; // transform that puts the clone mid-screen
  girl: Box; boy: Box;         // standing boxes under the centred board, overlapping its bottom edge by 12 px
  floorY: number;              // y the couple land on
  flightPeakY: number;         // top of the flight arc (desktop) or off-screen y (mobile)
  hasTarget: boolean;          // signRect !== null
  vh: number;                  // viewport height, so falls can leave the screen
}

function clamp(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v));
}

export function introStage(input: {
  vw: number;
  vh: number;
  signRect: Box | null;
  girlAspect: number;
  boyAspect: number;
}): IntroStage {
  const { vw, vh, signRect } = input;
  const girlAspect = Number.isFinite(input.girlAspect) && input.girlAspect > 0 ? input.girlAspect : 1;
  const boyAspect = Number.isFinite(input.boyAspect) && input.boyAspect > 0 ? input.boyAspect : 1;

  const desktop = vw >= 900;
  const hasTarget = signRect !== null;
  const overlap = 12;

  const fallbackW = Math.min(vw - 32, 390);
  const fallbackH = fallbackW * 0.58;
  const boardW = signRect ? signRect.w : fallbackW;
  const boardH = signRect ? signRect.h : fallbackH;

  // Big, Designathon-scale characters: each about 40 % of a phone's width.
  let coupleHeight = desktop ? clamp(vh * 0.42, 200, 400) : clamp(vw * 0.6, 120, 260);
  let scale = desktop ? clamp((vh - 70 - coupleHeight) / boardH, 1, 1.3) : 1;

  // Ensure the centred board + couple (overlapping by 12 px) fit within the viewport height (e.g. 812×375 landscape).
  const maxBoardScaleW = (vw - 16) / Math.max(1, boardW);
  if (scale > maxBoardScaleW) {
    scale = Math.max(0.5, maxBoardScaleW);
  }
  const scaledBoardH = boardH * scale;
  const availableCoupleH = vh - 16 - (scaledBoardH - overlap);
  if (coupleHeight > availableCoupleH) {
    coupleHeight = Math.max(Math.min(96, Math.max(48, vh - scaledBoardH)), availableCoupleH);
  }
  if (scaledBoardH + coupleHeight - overlap > vh - 8) {
    scale = Math.min(scale, (vh - 8 - (coupleHeight - overlap)) / Math.max(1, boardH));
  }

  // Ensure couple widths + gap also fit horizontally inside the viewport.
  const maxPairWidth = Math.max(48, vw - 24);
  if (coupleHeight * (girlAspect + boyAspect) > maxPairWidth) {
    coupleHeight = maxPairWidth / (girlAspect + boyAspect);
  }

  const centredW = boardW * scale;
  const centredH = boardH * scale;
  const groupH = centredH + coupleHeight - overlap;
  const centredX = (vw - centredW) / 2;
  const centredY = clamp((vh - groupH) / 2, 0, Math.max(0, vh - groupH));

  const centredCx = centredX + centredW / 2;
  const centredCy = centredY + centredH / 2;

  const board: Box = signRect
    ? { x: signRect.x, y: signRect.y, w: signRect.w, h: signRect.h }
    : { x: (vw - boardW) / 2, y: centredCy - boardH / 2, w: boardW, h: boardH };

  const dx = centredCx - (board.x + board.w / 2);
  const dy = centredCy - (board.y + board.h / 2);

  const girlW = coupleHeight * girlAspect;
  const boyW = coupleHeight * boyAspect;
  // They lean into each other: a small negative gap overlaps the pair.
  const gap = -Math.round(Math.min(girlW, boyW) * (desktop ? 0.08 : 0.14));
  const pairW = girlW + gap + boyW;
  const pairLeft = clamp((vw - pairW) / 2, 0, Math.max(0, vw - pairW));

  const coupleY = centredY + centredH - overlap;
  const floorY = coupleY + coupleHeight;

  const girl: Box = {
    x: pairLeft,
    y: coupleY,
    w: girlW,
    h: coupleHeight,
  };
  const boy: Box = {
    x: Math.min(vw - boyW, pairLeft + girlW + gap),
    y: coupleY,
    w: boyW,
    h: coupleHeight,
  };

  const flightPeakY = desktop
    ? Math.min(centredY, board.y) - Math.max(48, boardH * 0.35)
    : -(centredH + 24);

  return {
    desktop,
    board,
    centerOffset: { dx, dy, scale },
    girl,
    boy,
    floorY,
    flightPeakY,
    hasTarget,
    vh,
  };
}
