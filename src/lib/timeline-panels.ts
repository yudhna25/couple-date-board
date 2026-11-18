import type { DateStage, StageVibe } from '@/types/domain';
import type { ArtKey } from '@/lib/art-worlds';
import type { KakimojiName } from '@/components/manga/Kakimoji';

export type TimelinePanel = 'wide' | 'narrow';

/** Panel sizes for a two-column page: main and live stages span the row, the rest pair up; a lone one spans too, so no holes. */
export function timelinePanels(stages: DateStage[], live: string | ReadonlySet<string> | null): TimelinePanel[] {
  const forced = stages.map((s) => s.vibe === 'main' || (typeof live === 'string' ? s.id === live : live?.has(s.id)));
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

const LETTERING: Record<StageVibe, KakimojiName> = {
  food: 'mogumogu', move: 'tatata', main: 'don', chill: 'howa', surprise: 'exq',
};

export function kakimojiForVibe(vibe: StageVibe): KakimojiName {
  return LETTERING[vibe] ?? 'don';
}

/** Each vibe opens on its signature SFX, then cycles through related ones as it recurs in a day. */
const LETTERING_POOLS: Record<StageVibe, readonly KakimojiName[]> = {
  food: ['mogumogu', 'wakuwaku', 'kyun'],
  move: ['tatata', 'wakuwaku'],
  main: ['don', 'dokidoki', 'wakuwaku'],
  chill: ['howa', 'yura', 'kyun'],
  surprise: ['exq', 'dokidoki', 'kyun'],
};

export function letteringForStages(stages: readonly Pick<DateStage, 'vibe'>[]): KakimojiName[] {
  const seen: Partial<Record<StageVibe, number>> = {};
  return stages.map(({ vibe }) => {
    const pool = LETTERING_POOLS[vibe];
    if (!pool) return kakimojiForVibe(vibe);
    const count = seen[vibe] ?? 0;
    seen[vibe] = count + 1;
    return pool[count % pool.length];
  });
}

export function timelinePanelState(stage: DateStage, nowMs: number) {
  if (nowMs >= Date.parse(stage.endAt)) return 'past';
  return nowMs >= Date.parse(stage.startAt) ? 'live' : 'upcoming';
}
