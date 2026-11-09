'use client';

import React, { useCallback, useEffect, useLayoutEffect, useRef } from 'react';
import { PartnerProfile } from '@/types/domain';
import { PartnerAvatar } from '@/components/PartnerAvatar';

export type TabKey = 'tab1' | 'tab2' | 'tab3' | 'tab4' | 'tab5';

export const TAB_ITEMS: Array<{ key: TabKey; label: string; shortLabel: string }> = [
  { key: 'tab1', label: 'Buổi hẹn hiện tại', shortLabel: 'Hiện tại' },
  { key: 'tab2', label: 'Lịch hẹn đã tạo', shortLabel: 'Lịch hẹn' },
  { key: 'tab3', label: 'Scrapbook kỷ niệm', shortLabel: 'Scrapbook' },
  { key: 'tab4', label: 'Góc đôi mình', shortLabel: 'Đôi mình' },
  { key: 'tab5', label: 'Giao diện', shortLabel: 'Giao diện' },
];

/** One drawn icon set: 24px grid, 2.2 stroke, round caps. */
function TabIcon({ tab }: { tab: TabKey }) {
  const common = {
    width: 22,
    height: 22,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 2.2,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    'aria-hidden': true,
  };
  switch (tab) {
    case 'tab1':
      return (
        <svg {...common}>
          <path d="M8 3v5M16 3v5" />
          <rect x="3" y="8" width="18" height="11" rx="3.5" />
          <path d="M8 13.5h8" />
        </svg>
      );
    case 'tab2':
      return (
        <svg {...common}>
          <rect x="3.5" y="5" width="17" height="15" rx="3" />
          <path d="M3.5 10h17M8 3v4M16 3v4" />
          <path d="M8 14h3" />
        </svg>
      );
    case 'tab3':
      return (
        <svg {...common}>
          <rect x="4" y="3.5" width="16" height="17" rx="2.5" transform="rotate(-4 12 12)" />
          <path d="M6.5 15.5l3.5-4 3 3 2-2 2.5 3" />
          <circle cx="15" cy="8.5" r="1.4" />
        </svg>
      );
    case 'tab4':
      return (
        <svg {...common}>
          <path d="M9 19s-6-3.6-6-8.2A3.3 3.3 0 0 1 9 9a3.3 3.3 0 0 1 6 1.8" />
          <path d="M16 20.5s-5-3-5-6.8A2.8 2.8 0 0 1 16 12a2.8 2.8 0 0 1 5 1.7c0 3.8-5 6.8-5 6.8z" />
        </svg>
      );
    case 'tab5':
      return (
        <svg {...common}>
          <path d="M12 3.5a8.5 8.5 0 1 0 0 17c1.4 0 2-1 1.6-2.1-.5-1.3.3-2.4 1.7-2.4H18a2.5 2.5 0 0 0 2.5-2.5A8.5 8.5 0 0 0 12 3.5z" />
          <circle cx="7.8" cy="11" r="1.1" />
          <circle cx="10.5" cy="7.4" r="1.1" />
          <circle cx="15" cy="7.8" r="1.1" />
        </svg>
      );
  }
}

interface NavigationShellProps {
  activeTab: TabKey;
  onSelectTab: (tab: TabKey) => void;
  currentPartner: PartnerProfile;
  onSwitchPartnerClick: () => void;
  onCreateDateClick: () => void;
  notificationSlot?: React.ReactNode;
}

export function NavigationShell({
  activeTab,
  onSelectTab,
  currentPartner,
  onSwitchPartnerClick,
  onCreateDateClick,
  notificationSlot,
}: NavigationShellProps) {
  const navRef = useRef<HTMLDivElement | null>(null);
  const pillRef = useRef<HTMLSpanElement | null>(null);
  const tabRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const lastRect = useRef<{ x: number; w: number } | null>(null);

  const placePill = useCallback((animate: boolean) => {
    const pill = pillRef.current;
    const btn = tabRefs.current[activeTab];
    if (!pill || !btn) return;
    const to = { x: btn.offsetLeft, w: btn.offsetWidth, y: btn.offsetTop, h: btn.offsetHeight };
    const from = lastRect.current;
    pill.style.width = `${to.w}px`;
    pill.style.height = `${to.h}px`;
    pill.style.top = `${to.y}px`;
    pill.style.transform = `translateX(${to.x}px)`;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (animate && from && !reduced && typeof pill.animate === 'function') {
      const midX = (from.x + to.x) / 2;
      const midW = (from.w + to.w) / 2;
      // Stretch while travelling, settle with a small overshoot: the pill feels like gel, not a box.
      pill.animate(
        [
          { transform: `translateX(${from.x}px)`, width: `${from.w}px` },
          { transform: `translateX(${midX}px) scale(1.25, 0.86)`, width: `${midW}px`, offset: 0.45 },
          { transform: `translateX(${to.x}px) scale(0.97, 1.03)`, width: `${to.w}px`, offset: 0.8 },
          { transform: `translateX(${to.x}px)`, width: `${to.w}px` },
        ],
        { duration: 420, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }
      );
    }
    lastRect.current = { x: to.x, w: to.w };
  }, [activeTab]);

  useLayoutEffect(() => {
    placePill(true);
  }, [placePill]);

  useEffect(() => {
    const nav = navRef.current;
    if (!nav) return;
    const ro = new ResizeObserver(() => placePill(false));
    ro.observe(nav);
    return () => ro.disconnect();
  }, [placePill]);

  function handleKeyDown(e: React.KeyboardEvent<HTMLDivElement>) {
    const idx = TAB_ITEMS.findIndex((t) => t.key === activeTab);
    let next = -1;
    if (e.key === 'ArrowRight') next = (idx + 1) % TAB_ITEMS.length;
    if (e.key === 'ArrowLeft') next = (idx - 1 + TAB_ITEMS.length) % TAB_ITEMS.length;
    if (next < 0) return;
    e.preventDefault();
    const key = TAB_ITEMS[next].key;
    onSelectTab(key);
    tabRefs.current[key]?.focus();
  }

  return (
    <header className="app-header">
      <div className="brand" aria-label="Couple Date Board">
        <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
          <path
            d="M12 20.5S3.5 15.6 3.5 9.6A4.6 4.6 0 0 1 12 7a4.6 4.6 0 0 1 8.5 2.6c0 6-8.5 10.9-8.5 10.9z"
            fill="currentColor"
          />
        </svg>
        <span>Date Board</span>
      </div>

      <button
        type="button"
        onClick={onSwitchPartnerClick}
        className={`partner-switch ${currentPartner.id === 'partner_b' ? 'is-b' : ''}`}
        aria-label={`Đang dùng: ${currentPartner.displayName}. Đổi người`}
      >
        <PartnerAvatar partner={currentPartner} size={34} />
        <span className="partner-switch-name">{currentPartner.displayName}</span>
      </button>

      {notificationSlot}

      <nav className="tabbar" aria-label="Điều hướng chính">
        <div ref={navRef} className="tabbar-track" onKeyDown={handleKeyDown}>
          <span ref={pillRef} className="tabbar-pill" aria-hidden="true" />
          {TAB_ITEMS.map((item) => {
            const isActive = item.key === activeTab;
            return (
              <button
                key={item.key}
                ref={(el) => {
                  tabRefs.current[item.key] = el;
                }}
                type="button"
                className={`tabbar-btn ${isActive ? 'is-active' : ''}`}
                aria-current={isActive ? 'page' : undefined}
                tabIndex={isActive ? 0 : -1}
                onClick={() => onSelectTab(item.key)}
                title={item.label}
              >
                <TabIcon tab={item.key} />
                <span className="tabbar-label">{item.shortLabel}</span>
              </button>
            );
          })}
        </div>
      </nav>

      <button type="button" onClick={onCreateDateClick} className="tactile-btn hot create-btn">
        <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
          <path d="M12 5v14M5 12h14" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
        </svg>
        <span className="create-label">Tạo lịch hẹn</span>
      </button>
    </header>
  );
}
