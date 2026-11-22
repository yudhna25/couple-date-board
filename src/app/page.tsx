'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { AuthPinGate } from '@/components/AuthPinGate';
import { NavigationShell, TabKey } from '@/components/NavigationShell';
import { Intro } from '@/components/intro/Intro';
import { GothicBanner } from '@/components/gothic/GothicBanner';
import { GothicFocusDiamond } from '@/components/gothic/GothicFocusDiamond';
import { GothicLoader } from '@/components/gothic/GothicLoader';
import { reducedMotion } from '@/components/gothic/motion';
import { gothicSound } from '@/components/gothic/sound';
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
import { ArtWorldProvider } from '@/components/ArtWorldProvider';
import { NotificationCenter } from '@/components/notifications/NotificationCenter';
import { requestMutation, readMutationData, setMutationViewer } from '@/lib/request';
import { themeEditPatch } from '@/lib/theme-edit';
import { resolveThemeVariables } from '@/lib/theme';
import { resolveArtStyle } from '@/lib/art-worlds';
import { parseIntroMemory, serializeIntroMemory } from '@/lib/intro-memory';
import { SEED_THEME } from '@/lib/seed-data';
import { burstHearts } from '@/lib/hearts';
import type { GothicMoment } from '@/lib/gothic-moments';
import { defaultScrapPage } from '@/lib/scrapbook';
import { resolveDateState, scheduleSecretReveal, selectHeroDates } from '@/lib/time';
import {
  CreateDateInput,
  ArtStyle,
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
  const [introRevealed, setIntroRevealed] = useState<boolean>(false);
  const [introDone, setIntroDone] = useState<boolean>(false);
  const [introKey, setIntroKey] = useState(0);
  const [previewStyle, setPreviewStyle] = useState<ArtStyle | undefined>(undefined);
  const gothic = previewStyle === 'gothic';
  const [gothicBloomKey, setGothicBloomKey] = useState<string | null>(null);
  const [gothicRated, setGothicRated] = useState<GothicMoment | null>(null);
  const [gothicDroppedId, setGothicDroppedId] = useState<string | null>(null);
  const [gothicBoard, setGothicBoard] = useState<'ready' | 'loading' | 'failed'>('ready');
  const boardLoaded = useRef(false);
  const [activeTab, setActiveTab] = useState<TabKey>('tab1');
  const [tabDir, setTabDir] = useState(0);
  const selectTab = useCallback(
    (next: TabKey) => {
      if (gothic && next !== activeTab && document.startViewTransition
        && CSS.supports('selector(:active-view-transition)') && !reducedMotion()) {
        document.startViewTransition(() => flushSync(() => setActiveTab(next)));
        return;
      }
      setTabDir(Math.sign(Number(next.slice(3)) - Number(activeTab.slice(3))));
      setActiveTab(next);
    },
    [activeTab, gothic]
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
  const startIsoRef = useRef(relationshipStartIso);
  const [dates, setDates] = useState<DatePlan[]>([]);
  const [eventLogs, setEventLogs] = useState<DateEventLog[]>([]);
  const [ratings, setRatings] = useState<DateRating[]>([]);
  const [scrapbook, setScrapbook] = useState<Record<string, ScrapPage>>({});
  const [trash, setTrash] = useState<{ items: TrashedDate[]; receivedAt: number }>({ items: [], receivedAt: 0 });
  const [theme, setTheme] = useState<ThemeConfig>(SEED_THEME);
  const [sharedTheme, setSharedTheme] = useState<ThemeConfig>(SEED_THEME);
  useEffect(() => { setMutationViewer(`${authState}:${viewerId}`); }, [authState, viewerId]);

  const [selectedHeroDateId, setSelectedHeroDateId] = useState<string>('');
  const [showCreateModal, setShowCreateModal] = useState<boolean>(false);
  const [editingDate, setEditingDate] = useState<DatePlan | null>(null);
  const [ratingTargetDate, setRatingTargetDate] = useState<DatePlan | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [toastError, setToastError] = useState(false);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  useEffect(() => {
    try {
      const memory = parseIntroMemory(localStorage.getItem('cdb-intro'));
      if (!boardLoaded.current && memory) setPreviewStyle(memory.artStyle);
      if (localStorage.getItem('cdb-readable-body') === '1') document.documentElement.setAttribute('data-readable-body', '1');
    } catch { /* storage unavailable */ }
  }, []);

  useEffect(() => {
    const tab = new URLSearchParams(window.location.search).get('tab');
    if (['tab1','tab2','tab3','tab4','tab5'].includes(tab || '')) setActiveTab(tab as TabKey);
  }, []);

  function showToast(msg: string, error = false) {
    if (gothic && error) gothicSound.play('error');
    setToastError(error);
    setToastMessage(msg);
    setTimeout(() => setToastMessage((cur) => (cur === msg ? null : cur)), 4200);
  }

  const applyThemeToDom = useCallback((cfg: ThemeConfig) => {
    if (typeof document === 'undefined') return;
    const vars = resolveThemeVariables(cfg);
    for (const [k, v] of Object.entries(vars)) {
      document.documentElement.style.setProperty(k, v);
    }
    setPreviewStyle(resolveArtStyle(cfg.artStyle));
  }, []);

  /** Puts one /api/dates response on screen. Returns false when the session has expired. */
  const applyBoard = useCallback(
    (dData: Record<string, unknown>) => {
      boardLoaded.current = true;
      if (dData.partners) setPartners(dData.partners as Record<PartnerId, PartnerProfile>);
      let startIso = typeof dData.relationshipStartIso === 'string' ? dData.relationshipStartIso : startIsoRef.current;
      if (typeof dData.relationshipStartIso !== 'string') {
        try { startIso = parseIntroMemory(localStorage.getItem('cdb-intro'))?.startIso ?? startIso; } catch { /* storage unavailable */ }
      }
      startIsoRef.current = startIso;
      setRelationshipStartIso(startIso);
      setDates((dData.dates as DatePlan[]) || []);
      setEventLogs((dData.eventLogs as DateEventLog[]) || []);
      setRatings((dData.ratings as DateRating[]) || []);
      setScrapbook((dData.scrapbook as Record<string, ScrapPage>) || {});
      setTrash({ items: (dData.trash as TrashedDate[]) || [], receivedAt: Date.now() });

      let next = dData.theme as ThemeConfig | undefined;
      if (next) setSharedTheme(next);
      try {
        const localThemeRaw = localStorage.getItem('cdb-local-theme');
        if (localThemeRaw) next = { ...JSON.parse(localThemeRaw) as ThemeConfig, lowScoreThreshold: next?.lowScoreThreshold ?? DEFAULT_LOW_SCORE_THRESHOLD };
      } catch {
        // ignore an invalid or unreadable local theme
      }
      if (next) {
        setTheme(next);
        applyThemeToDom(next);
        try { localStorage.setItem('cdb-intro', serializeIntroMemory(next, startIso)); } catch { /* storage unavailable */ }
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
        return true;
      }
      if (datesRes.ok) applyBoard(await datesRes.json());
      return datesRes.ok;
    },
    [applyBoard]
  );

  async function openGothicBoard(partnerId: PartnerId) {
    setGothicBoard('loading');
    const loaded = await fetchBoardData(partnerId).catch(() => false);
    setGothicBoard(loaded ? 'ready' : 'failed');
    if (!loaded) gothicSound.play('error');
  }

  useEffect(() => {
    gothicSound.setWorldActive(gothic);
  }, [gothic]);

  useEffect(() => {
    if (!gothic || authState !== 'authed') return;
    const unlock = () => {
      gothicSound.unlock();
      remove();
    };
    function remove() {
      document.removeEventListener('pointerdown', unlock, true);
      document.removeEventListener('keydown', unlock, true);
    }
    document.addEventListener('pointerdown', unlock, true);
    document.addEventListener('keydown', unlock, true);
    return remove;
  }, [gothic, authState]);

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
        if (gate.relationshipStartIso) {
          startIsoRef.current = gate.relationshipStartIso;
          setRelationshipStartIso(gate.relationshipStartIso);
        }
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
    if (authState !== 'authed') return;
    return scheduleSecretReveal(nextRevealMs, () => {
      setNowMs(Date.now());
      void fetchBoardData(viewerId).then(() => setNowMs(Date.now()));
    });
  }, [authState, nextRevealMs, viewerId, fetchBoardData]);

  const handleIntroReveal = useCallback(() => {
    setIntroRevealed(true);
  }, []);

  const handleIntroComplete = useCallback(() => {
    setIntroDone(true);
  }, []);

  const heroDates = selectHeroDates(dates, nowMs);
  const currentHeroDate =
    heroDates.find((d) => d.id === selectedHeroDateId) || heroDates[0] || null;

  async function handleSaveDate(payload: CreateDateInput, editingId?: string) {
    const url = editingId ? `/api/dates/${editingId}` : '/api/dates';
    const method = editingId ? 'PATCH' : 'POST';

    const res = await requestMutation(url, {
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
    if (!editingId) {
      if (gothic) {
        gothicSound.play('create');
        if (data.date?.id) setGothicDroppedId(data.date.id);
      } else burstHearts(window.innerWidth / 2, window.innerHeight * 0.3, 18);
    }
    setActiveTab('tab1');
  }

  async function handleDeleteDate(dateId: string) {
    const res = await requestMutation(`/api/dates/${dateId}`, {
      method: 'DELETE',
    });
    if (res.ok) {
      // No toast: the undo bar takes over and counts down the 5 minutes.
      await fetchBoardData(viewerId);
    } else {
      const err = await res.json();
      showToast(err.error || 'Chưa xóa được lịch hẹn. Thử lại nhé.', true);
      throw new Error(err.error || 'Chưa xóa được lịch hẹn.');
    }
  }

  async function handleUndoDelete(dateId: string) {
    const title = trash.items.find((t) => t.id === dateId)?.title;
    const res = await requestMutation(`/api/dates/${dateId}/restore`, { method: 'POST' });
    try { await readMutationData(res, 'Chưa lấy lại được lịch hẹn. Thử lại nhé.'); }
    catch (error) { await fetchBoardData(viewerId); throw error; }
    await fetchBoardData(viewerId);
    showToast(title ? `Đã lấy lại “${title}”.` : 'Đã lấy lại lịch hẹn.');
    if (!gothic) burstHearts(window.innerWidth / 2, window.innerHeight - 140, 12);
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
      const res = await requestMutation(`/api/dates/${dateId}/stages/${stageId}`, {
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
      showToast('Chưa lưu được dấu tick. Thử lại nhé.', true);
      await fetchBoardData(viewerId);
    }
  }

  async function handleSaveTheme(nextTheme: ThemeConfig, baseline: ThemeConfig = theme) {
    if (nextTheme.applyScope === 'self') {
      if (typeof window !== 'undefined') {
        localStorage.setItem('cdb-local-theme', JSON.stringify(nextTheme));
      }
      setTheme(nextTheme);
      applyThemeToDom(nextTheme);
      try { localStorage.setItem('cdb-intro', serializeIntroMemory(nextTheme, startIsoRef.current)); } catch { /* storage unavailable */ }
      showToast('Đã lưu giao diện riêng cho thiết bị của bạn!');
      return;
    }

    const change = baseline.applyScope === 'self'
      ? themeEditPatch(sharedTheme, { ...nextTheme, lowScoreThreshold: sharedTheme.lowScoreThreshold })
      : themeEditPatch(baseline, nextTheme);
    const res = await requestMutation('/api/theme', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...change.patch, expected: change.expected }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || 'Chưa lưu được giao diện chung.');
    localStorage.removeItem('cdb-local-theme');
    setTheme(data.theme || nextTheme);
    setSharedTheme(data.theme || nextTheme);
    applyThemeToDom(data.theme || nextTheme);
    try { localStorage.setItem('cdb-intro', serializeIntroMemory(data.theme || nextTheme, startIsoRef.current)); } catch { /* storage unavailable */ }
    showToast('Đã đồng bộ giao diện mới cho cả hai bạn!');
  }

  const activeHeroState = currentHeroDate
    ? resolveDateState(currentHeroDate, viewerId, nowMs)
    : null;

  return (
    <ArtWorldProvider artStyle={previewStyle}>
    <div id="app" data-intro-revealed={introRevealed ? 'true' : 'false'} style={{ paddingBottom: 92 }}>
      {!introDone && (
        <Intro
          key={introKey}
          replay={introKey > 0}
          ribbonText={theme.ribbonText}
          onReveal={handleIntroReveal}
          onComplete={handleIntroComplete}
        />
      )}

      {gothic && introRevealed && (authState === 'checking' || gothicBoard === 'loading') && <GothicLoader />}
      {gothic && gothicBoard === 'failed' && (
        <div className="gothic-loader">
          <p className="field-error" role="alert">Chưa mở được bảng hẹn hò.</p>
          <button type="button" className="tactile-btn hot" onClick={() => void openGothicBoard(viewerId)}>Thử lại</button>
        </div>
      )}

      {introRevealed && (authState === 'guest' || showAuthModal) && (
        <AuthPinGate
          partners={partners}
          initialPartner={viewerId}
          onCancel={authState === 'authed' ? () => setShowAuthModal(false) : undefined}
          onAuthenticated={(pid) => {
            setViewerId(pid);
            setShowAuthModal(false);
            setAuthState('authed');
            if (gothic) void openGothicBoard(pid);
            else fetchBoardData(pid);
          }}
        />
      )}

      {authState === 'authed' && (!gothic || gothicBoard === 'ready') && (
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
        notificationSlot={<NotificationCenter
          key={viewerId}
          viewerId={viewerId}
          partners={partners}
          onBoardChange={fetchBoardData}
          onNavigate={(tab, dateId) => { selectTab(tab); if (dateId) setSelectedHeroDateId(dateId); }}
        />}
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

      {gothic && gothicRated && <GothicBanner moment={gothicRated} onDone={() => setGothicRated(null)} />}

      {toastMessage && (
        <div role="status" aria-live="polite" className="app-toast" data-error={gothic && toastError ? '' : undefined}>
          {gothic && toastError ? <span className="gothic-toast-error">{toastMessage}</span> : toastMessage}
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
              coupleDates={dates}
              partners={partners}
              selectedDateId={currentHeroDate?.id || ''}
              onSelectDateId={setSelectedHeroDateId}
              viewerId={viewerId}
              ribbonText={theme.ribbonText}
              nowMs={nowMs}
              onRateDateClick={(d) => setRatingTargetDate(d)}
              onGothicBloomKey={setGothicBloomKey}
              hideGothicMoment={!!gothicRated || !introDone}
              gothicDropDateId={gothic ? gothicDroppedId : null}
              onGothicDropDone={() => setGothicDroppedId(null)}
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
                  coupleDates={dates}
                  eventLogs={eventLogs}
                  viewerId={viewerId}
                  nowMs={nowMs}
                  gothicBloomKey={gothicBloomKey}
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
            trash={gothic ? trash.items : undefined}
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
            nowMs={nowMs}
            onDeleteDate={handleDeleteDate}
            onRateDateClick={(d) => setRatingTargetDate(d)}
            onCreateDateClick={() => {
              setEditingDate(null);
              setShowCreateModal(true);
            }}
            onSavePage={async (dateId, page) => {
              const res = await requestMutation(`/api/dates/${dateId}/scrapbook`, {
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
            onSaveRelationship={async (startDate) => {
              const res = await requestMutation('/api/relationship', {
                method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ startDate }),
              });
              const data = await res.json().catch(() => ({}));
              if (!res.ok) throw new Error(data.error || 'Chưa lưu được ngày bắt đầu.');
              startIsoRef.current = data.relationshipStartIso;
              setRelationshipStartIso(data.relationshipStartIso);
              showToast('Đã lưu ngày bắt đầu của đôi mình.');
            }}
            onInteraction={async (kind, targetId) => {
              const res = await requestMutation('/api/interactions', {
                method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ kind, targetId }),
              });
              const data = await res.json().catch(() => ({}));
              if (!res.ok) throw new Error(data.error || 'Chưa gửi được tương tác.');
            }}
            onChangeThreshold={async (value) => {
              const next = { ...theme, lowScoreThreshold: value };
              const res = await requestMutation('/api/theme', {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ lowScoreThreshold: value }),
              });
              const data = await res.json().catch(() => ({}));
              if (!res.ok) { showToast(data.error || 'Chưa lưu được ngưỡng điểm.', true); return; }
              setTheme(next);
              if (data.theme) setSharedTheme(data.theme);
              showToast(`Từ giờ, dưới ${value.toFixed(1)} điểm thì viết lời nhắn cho lần sau.`);
            }}
            onResolveNote={async (dateId, ratingId) => {
              const res = await requestMutation(`/api/dates/${dateId}/ratings`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ ratingId }),
              });
              if (!res.ok) { const data = await res.json().catch(() => ({})); showToast(data.error || 'Chưa cất được lời nhắn.', true); return; }
              await fetchBoardData(viewerId);
              showToast('Đã cất lời nhắn này vào kỷ niệm.');
            }}
            onSaveProfile={async (pid, patch) => {
              const res = await requestMutation('/api/profile', {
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
          <ThemeStudioView theme={theme} onSaveTheme={handleSaveTheme} onPreviewTheme={applyThemeToDom}
            onReplayIntro={() => {
              // The loom weaves the home it finds, so replay from the top of tab 1, not over the Theme tab.
              if (gothic) { setActiveTab('tab1'); window.scrollTo(0, 0); }
              setIntroKey((n) => n + 1); setIntroRevealed(false); setIntroDone(false);
            }} />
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
          pressPage={gothic ? scrapbook[ratingTargetDate.id] ?? defaultScrapPage(
            ratingTargetDate, eventLogs, ratings, theme.lowScoreThreshold,
          ) : undefined}
          onGothicRated={gothic ? setGothicRated : undefined}
          onSubmitted={async (showConfirmation = true) => {
            await fetchBoardData(viewerId);
            if (showConfirmation) showToast('Đã lưu điểm đánh giá buổi hẹn!');
          }}
        />
      )}
      </>
      )}
      {gothic && <GothicFocusDiamond />}
    </div>
    </ArtWorldProvider>
  );
}
