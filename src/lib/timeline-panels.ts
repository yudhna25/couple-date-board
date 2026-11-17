import type { DateStage, StageVibe } from '@/types/domain';
import type { ArtKey } from '@/lib/art-worlds';

export type TimelinePanel = 'wide' | 'narrow';

/** Panel sizes for a two-column page: main and live stages span the row, the rest pair up; a lone one spans too, so no holes. */
export function timelinePanels(stages: DateStage[], liveId: string | null): TimelinePanel[] {
  const forced = stages.map((s) => s.vibe === 'main' || s.id === liveId);
  const out: TimelinePanel[] = forced.map((f) => (f ? 'wide' : 'narrow'));
  let runStart = 0;
  for (let i = 0; i <= stages.length; i++) {
    if (i < stages.length && !forced[i]) continue;
    if ((i - runStart) % 2 === 1) out[i - 1] = 'wide';
    runStart = i + 1;
  }
  return out;
}

const POSES: Record<StageVibe, ArtKey> = { food: 'cheers', move: 'adventure', main: 'selfie', chill: 'hug', surprise: 'love' };

/** The couple's pose for a stage vibe. */
export function poseForVibe(vibe: StageVibe): ArtKey {
  return POSES[vibe] ?? 'selfie';
}
