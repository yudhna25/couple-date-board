import { DatePlan, DateStage, PartnerId, TimelinePhase } from '@/types/domain';

export const VN_TIMEZONE = 'Asia/Ho_Chi_Minh';

export interface ResolvedDateState {
  isSecretLocked: boolean;
  phase: TimelinePhase;
  countdownTargetMs: number;
  activeStage: DateStage | null;
  nextStage: DateStage | null;
  stageProgressPct: number;
}

export function getSortedStages(stages: DateStage[]): DateStage[] {
  return [...stages].sort((a, b) => {
    const startDiff = Date.parse(a.startAt) - Date.parse(b.startAt);
    if (startDiff !== 0) return startDiff;
    return a.sortOrder - b.sortOrder;
  });
}

export function getFirstStageStartMs(date: DatePlan): number {
  if (date.stages && date.stages.length > 0) {
    const sorted = getSortedStages(date.stages);
    return Date.parse(sorted[0].startAt);
  }
  if (date.firstStageStartAt) {
    return Date.parse(date.firstStageStartAt);
  }
  if (date.revealAt) {
    return Date.parse(date.revealAt);
  }
  return Date.parse(date.createdAt);
}

export function resolveDateState(
  date: DatePlan,
  viewerId: PartnerId,
  nowMs: number = Date.now()
): ResolvedDateState {
  const revealMs = date.revealAt ? Date.parse(date.revealAt) : null;
  const isSecretLocked =
    date.visibility === 'secret' &&
    viewerId !== date.creatorId &&
    revealMs !== null &&
    nowMs < revealMs;

  if (isSecretLocked && revealMs !== null) {
    return {
      isSecretLocked: true,
      phase: 'before',
      countdownTargetMs: revealMs,
      activeStage: null,
      nextStage: null,
      stageProgressPct: 0,
    };
  }

  const stages = getSortedStages(date.stages || []);
  if (stages.length === 0) {
    const fallbackTarget = date.firstStageStartAt
      ? Date.parse(date.firstStageStartAt)
      : revealMs ?? Date.parse(date.createdAt);
    return {
      isSecretLocked: false,
      phase: nowMs < fallbackTarget ? 'before' : 'after',
      countdownTargetMs: fallbackTarget,
      activeStage: null,
      nextStage: null,
      stageProgressPct: 0,
    };
  }

  const firstStart = Date.parse(stages[0].startAt);
  const lastEnd = Date.parse(stages[stages.length - 1].endAt);

  if (nowMs < firstStart) {
    return {
      isSecretLocked: false,
      phase: 'before',
      countdownTargetMs: firstStart,
      activeStage: null,
      nextStage: stages[0],
      stageProgressPct: 0,
    };
  }

  if (nowMs >= lastEnd) {
    return {
      isSecretLocked: false,
      phase: 'after',
      countdownTargetMs: lastEnd,
      activeStage: null,
      nextStage: null,
      stageProgressPct: 100,
    };
  }

  for (let i = 0; i < stages.length; i++) {
    const st = stages[i];
    const startMs = Date.parse(st.startAt);
    const endMs = Date.parse(st.endAt);

    if (nowMs >= startMs && nowMs < endMs) {
      const duration = Math.max(1, endMs - startMs);
      const pct = Math.min(100, Math.max(0, Math.round(((nowMs - startMs) / duration) * 100)));
      return {
        isSecretLocked: false,
        phase: 'during',
        countdownTargetMs: endMs,
        activeStage: st,
        nextStage: stages[i + 1] ?? null,
        stageProgressPct: pct,
      };
    }

    if (i < stages.length - 1) {
      const nextSt = stages[i + 1];
      const nextStartMs = Date.parse(nextSt.startAt);
      if (nowMs >= endMs && nowMs < nextStartMs) {
        return {
          isSecretLocked: false,
          phase: 'gap',
          countdownTargetMs: nextStartMs,
          activeStage: null,
          nextStage: nextSt,
          stageProgressPct: 0,
        };
      }
    }
  }

  return {
    isSecretLocked: false,
    phase: 'after',
    countdownTargetMs: lastEnd,
    activeStage: null,
    nextStage: null,
    stageProgressPct: 100,
  };
}

const vnTimeFormatter = new Intl.DateTimeFormat('vi-VN', {
  timeZone: VN_TIMEZONE,
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
});

const vnDateTimeFormatter = new Intl.DateTimeFormat('vi-VN', {
  timeZone: VN_TIMEZONE,
  hour: '2-digit',
  minute: '2-digit',
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour12: false,
});

export function formatVnTime(iso: string): string {
  return vnTimeFormatter.format(new Date(iso));
}

export function formatVnDateTime(iso: string): string {
  return vnDateTimeFormatter.format(new Date(iso));
}

export function formatStageDuration(startIso: string, endIso: string): string {
  const startMs = Date.parse(startIso);
  const endMs = Date.parse(endIso);
  const startLabel = formatVnTime(startIso);
  const endLabel = formatVnTime(endIso);

  const diffMin = Math.max(0, Math.round((endMs - startMs) / 60000));
  const hours = Math.floor(diffMin / 60);
  const mins = diffMin % 60;

  let durationText = '';
  if (hours > 0 && mins > 0) {
    durationText = `${hours} giờ ${mins} phút`;
  } else if (hours > 0) {
    durationText = `${hours} giờ`;
  } else {
    durationText = `${mins} phút`;
  }

  return `${startLabel}–${endLabel} · ${durationText}`;
}

export function formatCountdownParts(targetMs: number, nowMs: number = Date.now()): {
  days: string;
  hours: string;
  minutes: string;
  seconds: string;
  totalSec: number;
} {
  const totalSec = Math.max(0, Math.floor((targetMs - nowMs) / 1000));
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const minutes = Math.floor((totalSec % 3600) / 60);
  const seconds = totalSec % 60;

  return {
    days: String(days).padStart(2, '0'),
    hours: String(hours).padStart(2, '0'),
    minutes: String(minutes).padStart(2, '0'),
    seconds: String(seconds).padStart(2, '0'),
    totalSec,
  };
}

export function selectHeroDates(dates: DatePlan[], _nowMs: number = Date.now()): DatePlan[] {
  return dates
    .filter((d) => d.status !== 'archived')
    .sort((a, b) => getFirstStageStartMs(a) - getFirstStageStartMs(b))
    .slice(0, 3);
}

/** Schedules a one-shot callback 250 ms after the next secret reveal timestamp. */
export function scheduleSecretReveal(
  nextRevealMs: number | undefined,
  onReveal: () => void,
  now: () => number = Date.now,
): (() => void) | undefined {
  if (nextRevealMs === undefined) return undefined;
  const wait = Math.max(0, nextRevealMs - now()) + 250;
  if (wait > 2 ** 31 - 1) return undefined;
  const timer = setTimeout(onReveal, wait);
  return () => clearTimeout(timer);
}
