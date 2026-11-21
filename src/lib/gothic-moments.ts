import { getFirstStageStartMs, resolveDateState } from '@/lib/time';
import type { DatePlan, PartnerId } from '@/types/domain';

export interface GothicMoment {
  key: string;
  kind: 'start' | 'stage' | 'rated';
  main: string;
  sub: string;
  atMs: number;
}

const STAGE_WINDOW_MS = 30 * 60_000;

export function pickMoment(
  dates: readonly DatePlan[], viewerId: PartnerId, nowMs: number, seen: (key: string) => boolean,
): GothicMoment | null {
  let latest: GothicMoment | null = null;
  let expiredSeenAt = -Infinity;

  for (const date of dates) {
    if (date.status === 'archived' || date.deletedAt || date.isLockedSecret) continue;
    const { isSecretLocked, phase } = resolveDateState(date, viewerId, nowMs);
    if (isSecretLocked) continue;

    const startKey = `start:${date.id}`;
    if (phase === 'during' || phase === 'gap') {
      const atMs = getFirstStageStartMs(date);
      if (!latest || atMs > latest.atMs) {
        latest = { key: startKey, kind: 'start', atMs,
          main: 'Lời thề dưới hoa hồng', sub: 'Hai trái tim cùng một nhịp' };
      }
    } else if (phase === 'after' && date.stages?.length && seen(startKey)) {
      expiredSeenAt = Math.max(expiredSeenAt, getFirstStageStartMs(date));
    }

    for (const stage of date.stages ?? []) {
      const atMs = Date.parse(stage.endAt);
      if (!(atMs <= nowMs)) continue;
      const key = `stage:${stage.id}`;
      if (nowMs - atMs >= STAGE_WINDOW_MS) {
        if (atMs > expiredSeenAt && seen(key)) expiredSeenAt = atMs;
        continue;
      }
      if (!latest || atMs > latest.atMs || (atMs === latest.atMs && latest.kind === 'start')) {
        latest = { key, kind: 'stage', atMs,
          main: 'Một đoá hồng đã nở', sub: stage.title };
      }
    }
  }

  // A seen winner still takes precedence. Falling back would queue an older event.
  return latest && latest.atMs > expiredSeenAt && !seen(latest.key) ? latest : null;
}

export function ratedMoment(date: DatePlan, nowMs: number, viewerId: PartnerId = date.creatorId): GothicMoment {
  return { key: `rated:${date.id}:${viewerId}`, kind: 'rated', atMs: nowMs,
    main: 'Ký ức đã được ép vào trang sách', sub: date.title };
}
