import { IntimacyLevel, RandomEventCard, RandomEventType } from '@/types/domain';

/** Cards a date can draw: its own vibe plus the shared pile (falls back to the whole deck). */
export function eventPoolFor(bank: RandomEventCard[], level: IntimacyLevel): RandomEventCard[] {
  const pool = bank.filter((item) => item.level === level || item.level === 'all');
  return pool.length > 0 ? pool : bank;
}

export interface PickOptions {
  /** Prefer a different kind of card than the one just shown (question → challenge → selfie…). */
  avoidType?: RandomEventType;
  /** Never hand back the card that is on screen right now, even once the deck starts over. */
  avoidId?: string;
}

export function pickRandomEvent(
  bank: RandomEventCard[],
  level: IntimacyLevel,
  alreadyDrawnIds: string[] = [],
  rng: () => number = Math.random,
  options: PickOptions = {}
): RandomEventCard {
  const poolSource = eventPoolFor(bank, level);

  const drawnSet = new Set(alreadyDrawnIds);
  const unseen = poolSource.filter((item) => !drawnSet.has(item.id));
  let candidatePool = unseen.length > 0 ? unseen : poolSource;

  if (options.avoidId && candidatePool.length > 1) {
    candidatePool = candidatePool.filter((item) => item.id !== options.avoidId);
  }
  if (options.avoidType) {
    const otherType = candidatePool.filter((item) => item.type !== options.avoidType);
    if (otherType.length > 0) candidatePool = otherType;
  }

  const index = Math.min(
    candidatePool.length - 1,
    Math.max(0, Math.floor(rng() * candidatePool.length))
  );
  return candidatePool[index];
}

export function computeStageMidpointTriggerMs(
  stageStartIso: string,
  stageEndIso: string
): number {
  const startMs = Date.parse(stageStartIso);
  const endMs = Date.parse(stageEndIso);
  return Math.round(startMs + (endMs - startMs) / 2);
}
