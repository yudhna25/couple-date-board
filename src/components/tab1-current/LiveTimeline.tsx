'use client';

import { CoupleArt } from '@/components/CoupleArt';
import { useArtStyle } from '@/components/ArtWorldProvider';
import { MangaDay } from './MangaDay';
import { StageCard } from './StageCard';
import { poseForVibe, timelinePanels } from '@/lib/timeline-panels';

import React, { useState } from 'react';
import {
  formatVnDateTime,
  getSortedStages,
  resolveDateState,
} from '@/lib/time';
import {
  DateEventLog,
  DatePlan,
  PartnerId,
} from '@/types/domain';

interface LiveTimelineProps {
  date: DatePlan;
  coupleDates?: DatePlan[];
  eventLogs?: readonly DateEventLog[];
  viewerId: PartnerId;
  nowMs: number;
  onToggleTodo: (dateId: string, stageId: string, todoId: string) => void;
}

export function LiveTimeline({
  date,
  coupleDates,
  eventLogs,
  viewerId,
  nowMs,
  onToggleTodo,
}: LiveTimelineProps) {
  const [expandedStageIds, setExpandedStageIds] = useState<Record<string, boolean>>({});
  const anime = useArtStyle() === 'anime';
  const state = resolveDateState(date, viewerId, nowMs);

  function toggleExpand(stageId: string) {
    setExpandedStageIds((prev) => ({ ...prev, [stageId]: !prev[stageId] }));
  }

  if (state.isSecretLocked) {
    return (
      <div className="brief" data-testid="secret-lock-brief">
        <CoupleArt art="shy" decorative style={{ width: 120, height: 'auto', margin: '0 auto 8px', display: 'block' }} />
        <h3 className="display-title" style={{ fontSize: '1.65rem', marginBottom: 6 }}>
          Kế hoạch đang được giữ kín
        </h3>
        <p style={{ fontWeight: 700, color: 'var(--muted)' }}>
          Mở khóa tự động lúc <strong>{formatVnDateTime(date.revealAt!)}</strong> (GMT+7)
        </p>
        <p style={{ fontSize: '0.86rem', marginTop: 8, opacity: 0.85 }}>
          Đúng giây mở khóa, ổ khóa sẽ tự động bung ra và lộ diện toàn bộ hành trình các chặng!
        </p>
      </div>
    );
  }

  const stages = getSortedStages(date.stages || []);
  if (anime) {
    return (
      <MangaDay date={date} coupleDates={coupleDates} eventLogs={eventLogs} stages={stages} nowMs={nowMs} viewerId={viewerId}
        expandedStageIds={expandedStageIds} onToggleExpand={toggleExpand} onToggleTodo={onToggleTodo} />
    );
  }

  const panels = timelinePanels(stages, state.activeStage?.id ?? null);

  return (
    <div className="tl" aria-label="Timeline hành trình buổi hẹn">
      {stages.map((st, idx) => (
        <div key={st.id} className="tl-panel" data-panel={panels[idx]}>
          <StageCard
            stage={st}
            index={idx}
            nowMs={nowMs}
            viewerId={viewerId}
            dateId={date.id}
            expanded={Boolean(expandedStageIds[st.id])}
            onToggleExpand={toggleExpand}
            onToggleTodo={onToggleTodo}
          />
          <CoupleArt art={poseForVibe(st.vibe)} decorative loading="lazy" className="tl-pose" />
        </div>
      ))}
    </div>
  );
}
