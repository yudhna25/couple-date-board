import { IntimacyLevel, RandomEventCard } from '@/types/domain';

export function pickRandomEvent(
  bank: RandomEventCard[],
  level: IntimacyLevel,
  alreadyDrawnIds: string[] = [],
  rng: () => number = Math.random
): RandomEventCard {
  const byLevel = bank.filter((item) => item.level === level);
  const poolSource = byLevel.length > 0 ? byLevel : bank;

  const drawnSet = new Set(alreadyDrawnIds);
  const unseen = poolSource.filter((item) => !drawnSet.has(item.id));
  const candidatePool = unseen.length > 0 ? unseen : poolSource;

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
