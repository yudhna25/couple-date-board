'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { AuthPinGate } from '@/components/AuthPinGate';
import { NavigationShell, TabKey } from '@/components/NavigationShell';
import { Preloader } from '@/components/Preloader';
import { CreateDateModal } from '@/components/tab1-current/CreateDateModal';
import { HangingSignsHero } from '@/components/tab1-current/HangingSignsHero';
import { LiveTimeline } from '@/components/tab1-current/LiveTimeline';
import { RandomEventBanner } from '@/components/tab1-current/RandomEventBanner';
import { CreatedDatesQueue } from '@/components/tab2-history/CreatedDatesQueue';
import { MemoriesArchive } from '@/components/tab3-memories/MemoriesArchive';
import { PostDateRatingSheet } from '@/components/tab3-memories/PostDateRatingSheet';
import { OurCornerView } from '@/components/tab4-corner/OurCornerView';
import { ThemeStudioView } from '@/components/tab5-theme/ThemeStudioView';
import { resolveThemeVariables } from '@/lib/theme';
import { resolveDateState, selectHeroDates } from '@/lib/time';
import {
  CreateDateInput,
  DateEventLog,
  DatePlan,
  DateRating,
  DEFAULT_LOW_SCORE_THRESHOLD,
  PartnerId,
  PartnerProfile,
  ThemeConfig,
} from '@/types/domain';

export default function CoupleDateBoardApp() {
  const [viewerId, setViewerId] = useState<PartnerId>('partner_a');
  const [showAuthModal, setShowAuthModal] = useState<boolean>(false);
  const [preloaderDone, setPreloaderDone] = useState<boolean>(false);
  const [activeTab, setActiveTab] = useState<TabKey>('tab1');

  const [partners, setPartners] = useState<Record<PartnerId, PartnerProfile>>({
    partner_a: {
      id: 'partner_a',
      displayName: 'Anh Yêu',
      email: 'anh@couple.vn',
      avatarUrl: '/chars/earth.svg',
      catchphrase: 'Hôm nay muốn đi đâu nào em ơi? ✨',
    },
    partner_b: {
      id: 'partner_b',
      displayName: 'Em Yêu',
      email: 'em@couple.vn',
      avatarUrl: '/chars/fire.svg',
      catchphrase: 'Đang thèm ăn đồ ngon và đi chơi đây! 🌸',
    },
  });
  const [relationshipStartIso, setRelationshipStartIso] = useState<string>(
    '2024-02-14T00:00:00+07:00'
  );
  const [dates, setDates] = useState<DatePlan[]>([]);
  const [eventLogs, setEventLogs] = useState<DateEventLog[]>([]);
  const [ratings, setRatings] = useState<DateRating[]>([]);
  const [theme, setTheme] = useState<ThemeConfig>({
    palettePreset: 'warm_sun',
    mascotPack: 'elements',
    ribbonText: 'ANH ♥ EM  ✦  OUR DATE BOARD',
    fontPair: 'playful',
    applyScope: 'both',
    lowScoreThreshold: DEFAULT_LOW_SCORE_THRESHOLD,
  });

  const [selectedHeroDateId, setSelectedHeroDateId] = useState<string>('');
  const [showCreateModal, setShowCreateModal] = useState<boolean>(false);
  const [editingDate, setEditingDate] = useState<DatePlan | null>(null);
  const [ratingTargetDate, setRatingTargetDate] = useState<DatePlan | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  function showToast(msg: string) {
    setToastMessage(msg);
    setTimeout(() => setToastMessage((cur) => (cur === msg ? null : cur)), 4200);
  }

  const applyThemeToDom = useCallback((cfg: ThemeConfig) => {
    if (typeof document === 'undefined') return;
    const vars = resolveThemeVariables(cfg);
    for (const [k, v] of Object.entries(vars)) {
      document.documentElement.style.setProperty(k, v);
    }
  }, []);

  const fetchBoardData = useCallback(
    async (activePartner: PartnerId) => {
      const [authRes, datesRes, themeRes] = await Promise.all([
        fetch('/api/auth/pin'),
        fetch('/api/dates', {
          headers: { 'x-partner-id': activePartner },
        }),
        fetch('/api/theme'),
      ]);

      if (authRes.ok) {
        const authData = await authRes.json();
        if (authData.partners) setPartners(authData.partners);
        if (authData.relationshipStartIso) {
          setRelationshipStartIso(authData.relationshipStartIso);
        }
      }

      if (datesRes.ok) {
        const dData = await datesRes.json();
        setDates(dData.dates || []);
        setEventLogs(dData.eventLogs || []);
        setRatings(dData.ratings || []);
      }

      if (themeRes.ok) {
        const tData = await themeRes.json();
        const localThemeRaw =
          typeof window !== 'undefined' ? localStorage.getItem('cdb-local-theme') : null;
        if (localThemeRaw) {
          try {
            const parsed = JSON.parse(localThemeRaw) as ThemeConfig;
            setTheme(parsed);
            applyThemeToDom(parsed);
            return;
          } catch {
            // ignore invalid local theme
          }
        }
        if (tData.theme) {
          setTheme(tData.theme);
          applyThemeToDom(tData.theme);
        }
      }
    },
    [applyThemeToDom]
  );

  useEffect(() => {
    const savedPartner =
      (typeof window !== 'undefined' &&
        (localStorage.getItem('cdb-partner-id') as PartnerId | null)) ||
      null;
    if (savedPartner === 'partner_a' || savedPartner === 'partner_b') {
      setViewerId(savedPartner);
      fetchBoardData(savedPartner);
    } else {
      setShowAuthModal(true);
      fetchBoardData('partner_a');
    }
  }, [fetchBoardData]);

  // Live 1-second GMT+7 ticker for real-time countdown & automatic Secret unlock
  useEffect(() => {
    const id = setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => clearInterval(id);
  }, []);

  const handlePreloaderComplete = useCallback(() => {
    setPreloaderDone(true);
  }, []);

  const heroDates = selectHeroDates(dates, nowMs);
  const currentHeroDate =
    heroDates.find((d) => d.id === selectedHeroDateId) || heroDates[0] || null;

  async function handleSaveDate(payload: CreateDateInput, editingId?: string) {
    const url = editingId ? `/api/dates/${editingId}` : '/api/dates';
    const method = editingId ? 'PATCH' : 'POST';

    const res = await fetch(url, {
      method,
      headers: {
        'Content-Type': 'application/json',
        'x-partner-id': viewerId,
      },
      body: JSON.stringify({ ...payload, creatorId: viewerId }),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'Không thể lưu lịch hẹn');
    }

    await fetchBoardData(viewerId);
    if (data.date?.id) {
      setSelectedHeroDateId(data.date.id);
    }
    showToast(
      editingId
        ? '✨ Đã cập nhật lịch hẹn và thông báo cho người thương!'
        : `🎉 Đã tạo lịch hẹn mới & gửi email thông báo tới ${data.emailDispatchedTo || 'người thương'}!`
    );
  }

  async function handleDeleteDate(dateId: string) {
    const res = await fetch(`/api/dates/${dateId}`, {
      method: 'DELETE',
      headers: { 'x-partner-id': viewerId },
    });
    if (res.ok) {
      await fetchBoardData(viewerId);
      showToast('🗑️ Đã xóa lịch hẹn khỏi hàng chờ.');
    } else {
      const err = await res.json();
      showToast(`⚠️ ${err.error || 'Không thể xóa lịch hẹn'}`);
    }
  }

  async function handleToggleTodo(dateId: string, stageId: string, todoId: string) {
    const res = await fetch(`/api/dates/${dateId}/stages/${stageId}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        'x-partner-id': viewerId,
      },
      body: JSON.stringify({ todoId }),
    });
    if (res.ok) {
      await fetchBoardData(viewerId);
    }
  }

  async function handleSaveTheme(nextTheme: ThemeConfig) {
    setTheme(nextTheme);
    applyThemeToDom(nextTheme);

    if (nextTheme.applyScope === 'self') {
      if (typeof window !== 'undefined') {
        localStorage.setItem('cdb-local-theme', JSON.stringify(nextTheme));
      }
      showToast('🎨 Đã lưu giao diện riêng cho thiết bị của bạn!');
      return;
    }

    if (typeof window !== 'undefined') {
      localStorage.removeItem('cdb-local-theme');
    }
    await fetch('/api/theme', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(nextTheme),
    });
    showToast('💑 Đã đồng bộ giao diện mới cho cả hai bạn!');
  }

  const activeHeroState = currentHeroDate
    ? resolveDateState(currentHeroDate, viewerId, nowMs)
    : null;

  return (
    <div id="app" style={{ paddingBottom: 92 }}>
      {!preloaderDone && (
        <Preloader
          mascotPack={theme.mascotPack}
          ribbonText={theme.ribbonText}
          onComplete={handlePreloaderComplete}
        />
      )}

      {showAuthModal && (
        <AuthPinGate
          partners={partners}
          onAuthenticated={(pid) => {
            setViewerId(pid);
            setShowAuthModal(false);
            fetchBoardData(pid);
          }}
        />
      )}

      <NavigationShell
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        currentPartner={partners[viewerId]}
        onSwitchPartnerClick={() => setShowAuthModal(true)}
        onCreateDateClick={() => {
          setEditingDate(null);
          setShowCreateModal(true);
        }}
      />

      {toastMessage && (
        <div
          role="status"
          style={{
            position: 'fixed',
            top: 76,
            right: 20,
            zIndex: 80,
            background: 'var(--sun)',
            color: '#221429',
            border: '2.5px solid #221429',
            borderRadius: 18,
            padding: '12px 18px',
            fontWeight: 800,
            boxShadow: 'var(--shadow-md)',
          }}
        >
          {toastMessage}
        </div>
      )}

      <main
        style={{
          maxWidth: 1180,
          margin: '0 auto',
          padding: '24px 16px',
        }}
      >
        {activeTab === 'tab1' && (
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))',
              gap: 24,
              alignItems: 'start',
            }}
          >
            <div>
              <HangingSignsHero
                heroDates={heroDates}
                selectedDateId={currentHeroDate?.id || ''}
                onSelectDateId={setSelectedHeroDateId}
                viewerId={viewerId}
                ribbonText={theme.ribbonText}
                nowMs={nowMs}
                onRateDateClick={(d) => setRatingTargetDate(d)}
              />
            </div>

            <div>
              {currentHeroDate && !activeHeroState?.isSecretLocked && (
                <RandomEventBanner
                  date={currentHeroDate}
                  logsForDate={eventLogs.filter((l) => l.dateId === currentHeroDate.id)}
                  onEventCompleted={(newLog) => {
                    setEventLogs((prev) => [...prev, newLog]);
                    showToast('📸 Đã lưu thử thách vào Kho kỷ niệm của buổi hẹn!');
                  }}
                />
              )}

              {currentHeroDate && (
                <LiveTimeline
                  date={currentHeroDate}
                  viewerId={viewerId}
                  nowMs={nowMs}
                  onToggleTodo={handleToggleTodo}
                />
              )}
            </div>
          </div>
        )}

        {activeTab === 'tab2' && (
          <CreatedDatesQueue
            dates={dates}
            viewerId={viewerId}
            partners={partners}
            nowMs={nowMs}
            onEditDate={(d) => {
              setEditingDate(d);
              setShowCreateModal(true);
            }}
            onDeleteDate={handleDeleteDate}
          />
        )}

        {activeTab === 'tab3' && (
          <MemoriesArchive
            dates={dates}
            ratings={ratings}
            eventLogs={eventLogs}
            partners={partners}
            threshold={theme.lowScoreThreshold}
            onRateDateClick={(d) => setRatingTargetDate(d)}
            onAddRetroPhoto={async (dateId, dataUrl, caption) => {
              await fetch(`/api/dates/${dateId}/events`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  action: 'complete',
                  eventId: 'retro-photo',
                  type: 'selfie',
                  promptText: caption,
                  mediaUrl: dataUrl,
                  answerText: caption,
                }),
              });
              await fetchBoardData(viewerId);
              showToast('📸 Đã thêm ảnh kỷ niệm hậu kỳ vào Kho kỷ niệm!');
            }}
          />
        )}

        {activeTab === 'tab4' && (
          <OurCornerView
            partners={partners}
            dates={dates}
            ratings={ratings}
            relationshipStartIso={relationshipStartIso}
            nowMs={nowMs}
            threshold={theme.lowScoreThreshold}
            onUpdateCatchphrase={async (pid, phrase) => {
              await fetch('/api/auth/pin', {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ partnerId: pid, catchphrase: phrase }),
              });
              await fetchBoardData(viewerId);
              showToast('💬 Đã cập nhật câu nói cửa miệng!');
            }}
          />
        )}

        {activeTab === 'tab5' && (
          <ThemeStudioView theme={theme} onSaveTheme={handleSaveTheme} />
        )}
      </main>

      {showCreateModal && (
        <CreateDateModal
          initialDate={editingDate}
          onClose={() => {
            setShowCreateModal(false);
            setEditingDate(null);
          }}
          onSave={handleSaveDate}
        />
      )}

      {ratingTargetDate && (
        <PostDateRatingSheet
          date={ratingTargetDate}
          partnerId={viewerId}
          threshold={theme.lowScoreThreshold}
          onClose={() => setRatingTargetDate(null)}
          onSubmitted={async () => {
            await fetchBoardData(viewerId);
            showToast('⭐ Đã lưu điểm đánh giá buổi hẹn!');
          }}
        />
      )}
    </div>
  );
}
