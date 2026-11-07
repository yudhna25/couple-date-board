import { DatePlan, PartnerId } from '@/types/domain';
import { getSortedStages, resolveDateState } from '@/lib/time';

export const SECRET_LOCKED_TITLE = 'Lịch Hẹn Bí Mật 🔒';

export function sanitizeDateForViewer(
  date: DatePlan,
  viewerId: PartnerId,
  nowMs: number = Date.now()
): DatePlan {
  const state = resolveDateState(date, viewerId, nowMs);
  const sortedStages = getSortedStages(date.stages || []);
  const firstStageStartAt =
    sortedStages.length > 0 ? sortedStages[0].startAt : date.firstStageStartAt;

  if (state.isSecretLocked) {
    return {
      id: date.id,
      creatorId: date.creatorId,
      title: SECRET_LOCKED_TITLE,
      visibility: 'secret',
      revealAt: date.revealAt,
      vibe: null,
      status: date.status,
      createdAt: date.createdAt,
      stages: [],
      isLockedSecret: true,
      firstStageStartAt,
    };
  }

  return {
    ...date,
    stages: sortedStages,
    isLockedSecret: false,
    firstStageStartAt,
  };
}

export function canMutateDate(
  date: DatePlan,
  actorId: PartnerId,
  nowMs: number = Date.now()
): boolean {
  if (date.visibility === 'public') return true;
  if (actorId === date.creatorId) return true;
  if (date.revealAt && nowMs >= Date.parse(date.revealAt)) return true;
  return false;
}
