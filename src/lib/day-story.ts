import type { DateStage, StageVibe } from '@/types/domain';
import type { ArtKey } from '@/worlds/art-worlds';

export type SkyPhase = 'dawn' | 'day' | 'dusk' | 'night';

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

/** Fractional hour in Asia/Ho_Chi_Minh (UTC+7, no DST), like every time on the cards. */
function vnHours(iso: string): number {
  const d = new Date(Date.parse(iso) + 7 * 3600_000);
  return d.getUTCHours() + d.getUTCMinutes() / 60;
}

/** "HH:mm" in Vietnam time. */
export function vnClock(iso: string): string {
  const h = vnHours(iso);
  return `${String(Math.floor(h)).padStart(2, '0')}:${String(Math.round((h % 1) * 60)).padStart(2, '0')}`;
}

/** The sky over a stage, from its local start time: phase, plus where the sun
 * (06:00→18:00) or, at night, the moon (18:00→06:00) sits on its arc, 0..1. */
export function skyPhase(startAt: string): { phase: SkyPhase; arc: number } {
  const h = vnHours(startAt);
  const phase: SkyPhase = h >= 5 && h < 9 ? 'dawn' : h >= 9 && h < 15 ? 'day' : h >= 15 && h < 19 ? 'dusk' : 'night';
  const arc = phase === 'night' ? clamp01(((h + 24 - 18) % 24) / 12) : clamp01((h - 6) / 12);
  return { phase, arc };
}

const POSES: Record<StageVibe, ArtKey> = { food: 'cheers', move: 'adventure', main: 'selfie', chill: 'hug', surprise: 'love' };

/** The couple's pose for a stage vibe. */
export function poseForVibe(vibe: StageVibe): ArtKey {
  return POSES[vibe] ?? 'selfie';
}

/** Which scene the pinned container shows at this scroll, and how far into it (0..1). */
export function sceneAt(scrollY: number, top: number, sceneH: number, count: number): { index: number; local: number } {
  if (count <= 1 || sceneH <= 0) return { index: 0, local: 0 };
  let p = Math.max(0, Math.min(count - 1, (scrollY - top) / sceneH));
  // Scroll lands on whole pixels while `top` is fractional: within 2px of a boundary is at rest on it.
  if (Math.abs(p - Math.round(p)) * sceneH < 2) p = Math.round(p);
  const index = Math.floor(p);
  return { index, local: p - index };
}

/** Index of a stage by id, else the fallback clamped to the stage range. */
export function stageIndexById(stages: DateStage[], id: string | null, fallback: number): number {
  const i = id ? stages.findIndex(s => s.id === id) : -1;
  return i >= 0 ? i : Math.max(0, Math.min(stages.length - 1, fallback));
}

/** The scene to open on: the stage in progress, else the first. */
export function openingScene(stages: DateStage[], activeStageId: string | null): number {
  return stageIndexById(stages, activeStageId, 0);
}
