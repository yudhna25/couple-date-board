import React from 'react';
import { MangaStageCard } from './MangaStageCard';
import { mangaChapters, MangaChapter } from './MangaTitlePage';
import type { StageCardProps } from './StageCard';
import { getFirstStageStartMs, resolveDateState, VN_TIMEZONE } from '@/lib/time';
import { timelinePanels, timelinePanelState } from '@/lib/timeline-panels';
import type { DatePlan, DateStage } from '@/types/domain';

type MangaDayProps = Pick<StageCardProps, 'nowMs' | 'viewerId' | 'onToggleExpand' | 'onToggleTodo'> & {
  date: DatePlan;
  coupleDates?: DatePlan[];
  stages: DateStage[];
  expandedStageIds: Record<string, boolean>;
};

const vnCalendar = new Intl.DateTimeFormat('vi-VN', {
  timeZone: VN_TIMEZONE, weekday: 'long', day: '2-digit', month: '2-digit', year: 'numeric',
});

function vnCalendarDay(ms: number) {
  const { weekday, year, month, day } = Object.fromEntries(vnCalendar.formatToParts(ms).map(({ type, value }) => [type, value]));
  return { label: `${weekday} · ${day}.${month}`, midnight: Date.UTC(Number(year), Number(month) - 1, Number(day)) };
}

function NextChapter({ dateId, coupleDates, nowMs, viewerId }: {
  dateId: string; coupleDates: DatePlan[]; nowMs: number; viewerId: StageCardProps['viewerId'];
}) {
  const chapters = mangaChapters(coupleDates);
  const current = chapters.get(dateId);
  if (!current) return null;
  const byId = new Map(coupleDates.map((date) => [date.id, date]));
  for (const [id, chapter] of chapters) {
    const date = byId.get(id)!;
    const start = getFirstStageStartMs(date);
    if (chapter <= current || date.status === 'archived' || start <= nowMs) continue;
    const next = vnCalendarDay(start);
    const days = (next.midnight - vnCalendarDay(nowMs).midnight) / 86_400_000;
    const locked = date.isLockedSecret || resolveDateState(date, viewerId, nowMs).isSecretLocked;
    return (
      <div className="manga-next-chapter">
        <p>KỲ SAU ▶</p>
        <h3>
          <MangaChapter chapter={chapter} />
          <span lang="ja" aria-hidden="true">「</span>
          {locked ? 'Lịch hẹn bí mật' : date.title}
          <span lang="ja" aria-hidden="true">」</span>
        </h3>
        <p>{next.label} · còn {days} ngày</p>
      </div>
    );
  }
  return null;
}

export function MangaDay({ date, coupleDates = [], stages, expandedStageIds, ...interaction }: MangaDayProps) {
  const states = stages.map((stage) => timelinePanelState(stage, interaction.nowMs));
  const liveIds = new Set(stages.filter((_, index) => states[index] === 'live').map((stage) => stage.id));
  const sizes = timelinePanels(stages, liveIds);
  // Keep each stage on the same leaf as the clock changes, so focus stays on its controls.
  const midpoint = Math.max(1, Math.floor(stages.length / 2));
  const leaves = [stages.slice(0, midpoint), stages.slice(midpoint)];
  return (
    <section className="manga-day" aria-label="Lịch trình hôm nay">
      {leaves.map((leaf, page) => {
        const spreadSizes = timelinePanels(leaf, liveIds);
        return (
          <div key={page} className="manga-day-leaf">
            {page === 0 && (
              <h2 className="manga-day-heading">
                Lịch trình hôm nay — {stages.length} chặng
                <span aria-hidden="true" lang="ja">本日の予定</span>
              </h2>
            )}
            <div className="manga-day-panels">
              {leaf.map((stage, offset) => {
                const index = (page === 0 ? 0 : midpoint) + offset;
                return (
                  <MangaStageCard key={stage.id} stage={stage} index={index} panel={sizes[index]} spreadPanel={spreadSizes[offset]}
                    state={states[index]} dateId={date.id} expanded={Boolean(expandedStageIds[stage.id])} {...interaction} />
                );
              })}
            </div>
            {page === 1 && (
              <footer className="manga-day-footer">
                <NextChapter dateId={date.id} coupleDates={coupleDates} nowMs={interaction.nowMs} viewerId={interaction.viewerId} />
                <span className="manga-continue" lang="ja" aria-hidden="true">つづく</span>
                <span className="manga-hashira" lang="ja" aria-hidden="true">◆二人の物語、まだまだ続く…!!◆</span>
              </footer>
            )}
            <span className="manga-nombre manga-nombre-spread" aria-hidden="true">{page + 2}</span>
            {page === 1 && <span className="manga-nombre manga-nombre-single" aria-hidden="true">2</span>}
          </div>
        );
      })}
    </section>
  );
}
