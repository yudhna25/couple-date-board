import { classifyStage, type PanelImage, type Shot, type StoryboardManifest } from '@/lib/manga-storyboard';
import { formatVnDateTime, getSortedStages, type ResolvedDateState, VN_TIMEZONE } from '@/lib/time';
import type { DatePlan, DateStage, StageVibe } from '@/types/domain';

export interface TocThumbnail {
  src: string;
  focus: readonly [number, number];
  setId: string;
}

export interface TocStatusBadge {
  jp: string;
  label: string;
  tone: 'live' | 'upcoming' | 'done' | 'secret' | 'secret-open';
}

const VIBE_PRIORITY: Record<StageVibe, number> = {
  main: 0,
  surprise: 1,
  chill: 2,
  food: 3,
  move: 4,
};

const SHOT_ORDER: readonly Shot[] = ['wide', 'close', 'insert', 'tall'];

const vnDayMonthFormatter = new Intl.DateTimeFormat('en-GB', {
  timeZone: VN_TIMEZONE,
  day: '2-digit',
  month: '2-digit',
});

function seededIndex(key: string, length: number): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < key.length; i++) hash = Math.imul(hash ^ key.charCodeAt(i), 0x01000193);
  return (hash >>> 0) % length;
}

function pickImageFromSet(setId: string, manifest: StoryboardManifest, seedKey: string): TocThumbnail | null {
  const set = manifest.sets.find((entry) => entry.id === setId);
  if (!set) return null;
  for (const shot of SHOT_ORDER) {
    const pool: readonly PanelImage[] = set.shots[shot];
    if (pool.length === 0) continue;
    const chosen = pool[seededIndex(seedKey, pool.length)];
    return {
      src: `/worlds/anime/panels/${chosen.src}`,
      focus: [chosen.focus[0] ?? 0.5, chosen.focus[1] ?? 0.5],
      setId,
    };
  }
  return null;
}

/** Chooses thumbnail art from the panel library by the date's stages via classifyStage. */
export function pickTocThumbnail(
  date: DatePlan,
  isSecretLocked: boolean,
  manifest: StoryboardManifest,
): TocThumbnail | null {
  if (isSecretLocked || date.isLockedSecret) return null;

  const sortedStages = getSortedStages(date.stages || []);
  const orderedStages: DateStage[] = [...sortedStages].sort(
    (a, b) => (VIBE_PRIORITY[a.vibe] ?? 5) - (VIBE_PRIORITY[b.vibe] ?? 5),
  );

  if (orderedStages.length === 0) {
    const titleSetId = classifyStage({ title: date.title, vibe: 'main', locationName: '' }, date.vibe, manifest);
    return pickImageFromSet(titleSetId, manifest, date.id) ?? pickImageFromSet('emotion', manifest, date.id);
  }

  for (const stage of orderedStages) {
    const setId = classifyStage(stage, date.vibe, manifest);
    if (setId === 'emotion') continue;
    const picked = pickImageFromSet(setId, manifest, `${date.id}:${stage.id}`);
    if (picked) return picked;
  }

  return pickImageFromSet('emotion', manifest, date.id);
}

/** Formats DD.MM in Vietnam timezone for the contents leader, masking locked secret dates. */
export function formatTocDayLabel(date: DatePlan, isSecretLocked: boolean): string {
  if (isSecretLocked || date.isLockedSecret) return '??.??';
  const sorted = getSortedStages(date.stages || []);
  const iso = sorted[0]?.startAt || date.firstStageStartAt || date.createdAt;
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return '--.--';
  const parts = Object.fromEntries(vnDayMonthFormatter.formatToParts(ms).map((part) => [part.type, part.value]));
  return parts.day && parts.month ? `${parts.day}.${parts.month}` : '--.--';
}

/** Formats the row metadata line while keeping secret dates redacted before reveal. */
export function formatTocMetaLine(
  date: DatePlan,
  resolved: ResolvedDateState,
  creatorName: string,
  _nowMs: number,
): string {
  if (resolved.isSecretLocked || date.isLockedSecret) {
    const unlockMs = date.revealAt ? Date.parse(date.revealAt) : NaN;
    const unlockLabel = Number.isFinite(unlockMs) ? formatVnDateTime(date.revealAt!) : 'chưa rõ';
    return `Mở khóa lúc ${unlockLabel} · tạo bởi ${creatorName}`;
  }

  const sorted = getSortedStages(date.stages || []);
  const firstStart = sorted[0]?.startAt;
  const startPart = firstStart && Number.isFinite(Date.parse(firstStart))
    ? ` · Bắt đầu ${formatVnDateTime(firstStart)}`
    : '';
  const createdPart = Number.isFinite(Date.parse(date.createdAt))
    ? ` lúc ${formatVnDateTime(date.createdAt)}`
    : '';
  return `${sorted.length} chặng${startPart} · tạo bởi ${creatorName}${createdPart}`;
}

/** Derives the manga status stamp and accessible Vietnamese label for a TOC row. */
export function tocStatusBadge(
  date: DatePlan,
  resolved: ResolvedDateState,
  nowMs: number,
): TocStatusBadge {
  if (resolved.isSecretLocked || date.isLockedSecret) {
    return { jp: '秘', label: 'Chỉ người lên kế hoạch được sửa', tone: 'secret' };
  }
  if (resolved.phase === 'after' || date.status === 'pending_rating') {
    return { jp: '完', label: 'Đã xong', tone: 'done' };
  }
  if (resolved.phase === 'during' || resolved.phase === 'gap') {
    return { jp: '連載中', label: 'Đang diễn ra', tone: 'live' };
  }
  if (date.visibility === 'secret') {
    const revealMs = date.revealAt ? Date.parse(date.revealAt) : NaN;
    if (Number.isFinite(revealMs) && nowMs < revealMs) {
      return { jp: '秘', label: 'Người ấy chưa thấy', tone: 'secret-open' };
    }
  }
  return { jp: '予告', label: 'Sắp tới', tone: 'upcoming' };
}
