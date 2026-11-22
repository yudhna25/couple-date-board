export const GOTHIC_DROP_DURATION_SEC = 0.95;

export interface GothicDropPlan {
  animate: boolean;
  startY: number;
  durationSec: number;
  shedPetals: boolean;
}

export function computeGothicDrop({
  boardHeight,
  reduced,
}: {
  boardHeight: number;
  reduced: boolean;
}): GothicDropPlan {
  if (reduced) {
    return { animate: false, startY: 0, durationSec: 0, shedPetals: false };
  }
  const height = boardHeight > 0 ? boardHeight : 200;
  return {
    animate: true,
    startY: -Math.max(120, Math.min(240, Math.round(height * 0.72))),
    durationSec: GOTHIC_DROP_DURATION_SEC,
    shedPetals: true,
  };
}
