'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { AuthPinGate } from '@/components/AuthPinGate';
import { NavigationShell, TabKey } from '@/components/NavigationShell';
import { Preloader } from '@/components/Preloader';
import { CoupleArt } from '@/components/CoupleArt';
import { CreateDateModal } from '@/components/tab1-current/CreateDateModal';
import { HangingSignsHero } from '@/components/tab1-current/HangingSignsHero';
import { LiveTimeline } from '@/components/tab1-current/LiveTimeline';
import { RandomEventBanner } from '@/components/tab1-current/RandomEventBanner';
import { CreatedDatesQueue } from '@/components/tab2-history/CreatedDatesQueue';
import { ScrapbookView } from '@/components/tab3-memories/ScrapbookView';
import { PostDateRatingSheet } from '@/components/tab3-memories/PostDateRatingSheet';
import { UndoDeleteBar } from '@/components/UndoDeleteBar';
import { OurCornerView } from '@/components/tab4-corner/OurCornerView';
import { ThemeStudioView } from '@/components/tab5-theme/ThemeStudioView';
import { resolveThemeVariables } from '@/lib/theme';
import { SEED_THEME } from '@/lib/seed-data';
import { burstHearts } from '@/lib/hearts';
import { resolveDateState, selectHeroDates } from '@/lib/time';
import {
  CreateDateInput,
  DateEventLog,
  DatePlan,
  DateRating,
  DEFAULT_LOW_SCORE_THRESHOLD,
  PartnerId,
  PartnerProfile,
  ScrapPage,
  ThemeConfig,
  TrashedDate,
} from '@/types/domain';

export default function CoupleDateBoardApp() {
  const [viewerId, setViewerId] = useState<PartnerId>('partner_a');
  const [authState, setAuthState] = useState<'checking' | 'guest' | 'authed'>('checking');
  const [showAuthModal, setShowAuthModal] = useState<boolean>(false);
  const [preloaderDone, setPreloaderDone] = useState<boolean>(false);
  const [activeTab, setActiveTab] = useState<TabKey>('tab1');
  const [tabDir, setTabDir] = useState(0);
  const selectTab = useCallback(
    (next: TabKey) => {
      setTabDir(Math.sign(Number(next.slice(3)) - Number(activeTab.slice(3))));
      setActiveTab(next);
    },
    [activeTab]
  );

  const [partners, setPartners] = useState<Record<PartnerId, PartnerProfile>>({
    partner_a: {
      id: 'partner_a',
      displayName: 'Anh',
          gender: 'male',
          nicknames: [],
      email: 'anh@couple.vn',
      avatarUrl: '',
      catchphrase: 'Hôm nay muốn đi đâu nào em ơi? ✨',
    },
    partner_b: {
      id: 'partner_b',
      displayName: 'Bé',
          gender: 'female',
          nicknames: [],
      email: 'em@couple.vn',
      avatarUrl: '',
      catchphrase: 'Đang thèm ăn đồ ngon và đi chơi đây! 🌸',
    },
  });
  const [relationshipStartIso, setRelationshipStartIso] = useState<string>(
    '2024-02-14T00:00:00+07:00'
  );
  const [dates, setDates] = useState<DatePlan[]>([]);
  const [eventLogs, setEventLogs] = useState<DateEventLog[]>([]);
  const [ratings, setRatings] = useState<DateRating[]>([]);
  const [scrapbook, setScrapbook] = useState<Record<string, ScrapPage>>({});
  const [trash, setTrash] = useState<{ items: TrashedDate[]; receivedAt: number }>({ items: [], receivedAt: 0 });
  const [theme, setTheme] = useState<ThemeConfig>(SEED_THEME);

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

  /** Puts one /api/dates response on screen. Returns false when the session has expired. */
  const applyBoard = useCallback(
    (dData: Record<string, unknown>) => {
      if (dData.partners) setPartners(dData.partners as Record<PartnerId, PartnerProfile>);
      if (typeof dData.relationshipStartIso === 'string') setRelationshipStartIso(dData.relationshipStartIso);
      setDates((dData.dates as DatePlan[]) || []);
      setEventLogs((dData.eventLogs as DateEventLog[]) || []);
      setRatings((dData.ratings as DateRating[]) || []);
      setScrapbook((dData.scrapbook as Record<string, ScrapPage>) || {});
      setTrash({ items: (dData.trash as TrashedDate[]) || [], receivedAt: Date.now() });

      let next = dData.theme as ThemeConfig | undefined;
      try {
        const localThemeRaw = localStorage.getItem('cdb-local-theme');
        if (localThemeRaw) next = JSON.parse(localThemeRaw) as ThemeConfig;
      } catch {
        // ignore an invalid or unreadable local theme
      }
      if (next) {
        setTheme(next);
        applyThemeToDom(next);
      }
    },
    [applyThemeToDom]
  );

  // The whole board (profiles, dates, logs, theme) arrives in one request.
  const fetchBoardData = useCallback(
    async (_activePartner?: PartnerId) => {
      const datesRes = await fetch('/api/dates');
      if (datesRes.status === 401) {
        setAuthState('guest');
        return;
      }
      if (datesRes.ok) applyBoard(await datesRes.json());
    },
    [applyBoard]
  );

  // Signed in already? Then one request loads everything; only a guest needs the PIN gate's profiles.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch('/api/dates');
        if (cancelled) return;
        if (res.ok) {
          const data = await res.json();
          if (cancelled) return;
          const pid = data.viewerId as PartnerId;
          if (pid === 'partner_a' || pid === 'partner_b') {
            setViewerId(pid);
            applyBoard(data);
            setAuthState('authed');
            return;
          }
        }
        const gate = await fetch('/api/auth/pin').then((r) => r.json());
        if (cancelled) return;
        if (gate.partners) setPartners(gate.partners);
        if (gate.relationshipStartIso) setRelationshipStartIso(gate.relationshipStartIso);
        setAuthState('guest');
      } catch {
        if (!cancelled) setAuthState('guest');
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [applyBoard]);

  // Clock for countdowns and secret unlocks. Every tick re-renders the board, so it only runs
  // second-by-second where a seconds countdown is on screen (tab 1), every 30 s elsewhere, and not at
  // all while the app is in the background.
  useEffect(() => {
    const everyMs = activeTab === 'tab1' ? 1000 : 30_000;
    let id: ReturnType<typeof setInterval> | undefined;
    const start = () => {
      if (id !== undefined || document.hidden) return;
      setNowMs(Date.now());
      id = setInterval(() => setNowMs(Date.now()), everyMs);
    };
    const stop = () => {
      if (id !== undefined) clearInterval(id);
      id = undefined;
    };
    const onVisibility = () => (document.hidden ? stop() : start());
    start();
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      stop();
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [activeTab]);

  // Secret dates arrive redacted. Refetch right as the next one unlocks so the reveal shows real content.
  const nextRevealMs = dates
    .filter((d) => d.isLockedSecret && d.revealAt)
    .map((d) => Date.parse(d.revealAt as string))
    .filter((ms) => !Number.isNaN(ms))
    .sort((a, b) => a - b)[0];
  useEffect(() => {
    if (authState !== 'authed' || nextRevealMs === undefined) return;
    const wait = Math.max(0, nextRevealMs - Date.now()) + 250;
    if (wait > 2 ** 31 - 1) return;
    const t = setTimeout(() => fetchBoardData(viewerId), wait);
    return () => clearTimeout(t);
  }, [authState, nextRevealMs, viewerId, fetchBoardData]);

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
    showToast(editingId ? 'Đã cập nhật lịch hẹn.' : 'Đã treo lịch hẹn mới lên bảng.');
    if (!editingId) burstHearts(window.innerWidth / 2, window.innerHeight * 0.3, 18);
    setActiveTab('tab1');
  }

  async function handleDeleteDate(dateId: string) {
    const res = await fetch(`/api/dates/${dateId}`, {
      method: 'DELETE',
    });
    if (res.ok) {
      // No toast: the undo bar takes over and counts down the 5 minutes.
      await fetchBoardData(viewerId);
    } else {
      const err = await res.json();
      showToast(err.error || 'Chưa xóa được lịch hẹn. Thử lại nhé.');
    }
  }

  async function handleUndoDelete(dateId: string) {
    const title = trash.items.find((t) => t.id === dateId)?.title;
    const res = await fetch(`/api/dates/${dateId}/restore`, { method: 'POST' });
    const data = await res.json().catch(() => ({}));
    await fetchBoardData(viewerId);
    if (res.ok) {
      showToast(title ? `Đã lấy lại “${title}”.` : 'Đã lấy lại lịch hẹn.');
      burstHearts(window.innerWidth / 2, window.innerHeight - 140, 12);
    } else {
      showToast(data.error || 'Chưa lấy lại được lịch hẹn. Thử lại nhé.');
    }
  }

  async function handleToggleTodo(dateId: string, stageId: string, todoId: string) {
    // Tick it on screen right away; the server's answer then replaces just this date.
    const flip = (list: DatePlan[]) =>
      list.map((d) =>
        d.id !== dateId
          ? d
          : {
              ...d,
              stages: d.stages.map((st) =>
                st.id !== stageId
                  ? st
                  : {
                      ...st,
                      todos: st.todos.map((t) =>
                        t.id !== todoId
                          ? t
                          : viewerId === 'partner_a'
                          ? { ...t, doneByA: !t.doneByA }
                          : { ...t, doneByB: !t.doneByB }
                      ),
                    }
              ),
            }
      );
    setDates(flip);
    try {
      const res = await fetch(`/api/dates/${dateId}/stages/${stageId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ todoId }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.date) {
        setDates((list) => list.map((d) => (d.id === dateId ? data.date : d)));
      } else {
        throw new Error(data.error);
      }
    } catch {
      showToast('Chưa lưu được dấu tick. Thử lại nhé.');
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
      showToast('Đã lưu giao diện riêng cho thiết bị của bạn!');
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
    showToast('Đã đồng bộ giao diện mới cho cả hai bạn!');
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

      {(authState === 'guest' || showAuthModal) && (
        <AuthPinGate
          partners={partners}
          initialPartner={viewerId}
          onCancel={authState === 'authed' ? () => setShowAuthModal(false) : undefined}
          onAuthenticated={(pid) => {
            setViewerId(pid);
            setShowAuthModal(false);
            setAuthState('authed');
            fetchBoardData(pid);
          }}
        />
      )}

      {authState === 'authed' && (
      <>
      <NavigationShell
        activeTab={activeTab}
        onSelectTab={selectTab}
        currentPartner={partners[viewerId]}
        onSwitchPartnerClick={() => setShowAuthModal(true)}
        onCreateDateClick={() => {
          setEditingDate(null);
          setShowCreateModal(true);
        }}
      />

      {authState === 'authed' && (
        <UndoDeleteBar
          items={trash.items}
          receivedAt={trash.receivedAt}
          viewerId={viewerId}
          partners={partners}
          onUndo={handleUndoDelete}
        />
      )}

      {toastMessage && (
        <div role="status" aria-live="polite" className="app-toast">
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
        <div
          key={activeTab}
          className="tab-page"
          style={{ '--px': `${tabDir * 48}px` } as React.CSSProperties}
        >
        {activeTab === 'tab1' && (
          <div>
            <HangingSignsHero
              heroDates={heroDates}
              selectedDateId={currentHeroDate?.id || ''}
              onSelectDateId={setSelectedHeroDateId}
              viewerId={viewerId}
              ribbonText={theme.ribbonText}
              nowMs={nowMs}
              onRateDateClick={(d) => setRatingTargetDate(d)}
              onCreateDateClick={() => {
                setEditingDate(null);
                setShowCreateModal(true);
              }}
            />

          <div className="tab1-grid">
            <div>
              {currentHeroDate && (
                <LiveTimeline
                  date={currentHeroDate}
                  viewerId={viewerId}
                  nowMs={nowMs}
                  onToggleTodo={handleToggleTodo}
                />
              )}
            </div>

            <div>
              {currentHeroDate &&
                !activeHeroState?.isSecretLocked &&
                activeHeroState?.phase === 'before' && (
                  <div className="tactile-card challenge-teaser">
                    <CoupleArt art="shy" decorative />
                    <div>
                      <h3 className="display-title" style={{ fontSize: '1.4rem' }}>
                        Thẻ thử thách đang ngủ
                      </h3>
                      <p className="field-hint" style={{ marginTop: 4 }}>
                        Khi buổi hẹn bắt đầu, hai bạn rút thẻ ngẫu nhiên hợp với không khí đã chọn ngay tại đây.
                      </p>
                    </div>
                  </div>
                )}
              {currentHeroDate &&
                !activeHeroState?.isSecretLocked &&
                (activeHeroState?.phase === 'during' || activeHeroState?.phase === 'gap') && (
                <RandomEventBanner
                  date={currentHeroDate}
                  logsForDate={eventLogs.filter((l) => l.dateId === currentHeroDate.id)}
                  onEventCompleted={(newLog) => {
                    setEventLogs((prev) => [...prev, newLog]);
                    showToast('Đã lưu thử thách vào Kho kỷ niệm của buổi hẹn!');
                  }}
                />
              )}
            </div>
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
          <ScrapbookView
            dates={dates}
            ratings={ratings}
            eventLogs={eventLogs}
            partners={partners}
            viewerId={viewerId}
            threshold={theme.lowScoreThreshold}
            scrapbook={scrapbook}
            onRateDateClick={(d) => setRatingTargetDate(d)}
            onSavePage={async (dateId, page) => {
              const res = await fetch(`/api/dates/${dateId}/scrapbook`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(page),
              });
              const data = await res.json();
              if (!res.ok) throw new Error(data.error || 'Chưa lưu được trang.');
              setScrapbook((prev) => ({ ...prev, [dateId]: data.page }));
              showToast('Đã dán trang này vào scrapbook.');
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
            viewerId={viewerId}
            onChangeThreshold={async (value) => {
              const next = { ...theme, lowScoreThreshold: value };
              setTheme(next);
              await fetch('/api/theme', {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ lowScoreThreshold: value }),
              });
              showToast(`Từ giờ, dưới ${value.toFixed(1)} điểm thì viết lời nhắn cho lần sau.`);
            }}
            onResolveNote={async (dateId, ratingId) => {
              await fetch(`/api/dates/${dateId}/ratings`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ ratingId }),
              });
              await fetchBoardData(viewerId);
              showToast('Đã cất lời nhắn này vào kỷ niệm.');
            }}
            onSaveProfile={async (pid, patch) => {
              const res = await fetch('/api/profile', {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ partnerId: pid, ...patch }),
              });
              const data = await res.json();
              if (!res.ok) throw new Error(data.error || 'Chưa lưu được hồ sơ.');
              setPartners((prev) => ({ ...prev, [pid]: { ...prev[pid], ...data.profile } }));
              showToast(pid === viewerId ? 'Đã lưu hồ sơ.' : `Đã thêm biệt danh cho ${data.profile.displayName}.`);
            }}
          />
        )}

        {activeTab === 'tab5' && (
          <ThemeStudioView theme={theme} onSaveTheme={handleSaveTheme} onPreviewTheme={applyThemeToDom} />
        )}
        </div>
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
          existing={
            ratings.find((r) => r.dateId === ratingTargetDate.id && r.partnerId === viewerId) || null
          }
          onClose={() => setRatingTargetDate(null)}
          onSubmitted={async () => {
            await fetchBoardData(viewerId);
            showToast('Đã lưu điểm đánh giá buổi hẹn!');
          }}
        />
      )}
      </>
      )}
    </div>
  );
}
