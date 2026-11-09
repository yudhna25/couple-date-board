'use client';

import React, { useCallback, useEffect, useLayoutEffect, useRef } from 'react';
import { PartnerProfile } from '@/types/domain';
import { PartnerAvatar } from '@/components/PartnerAvatar';
import { Icon } from '@/components/Icon';
import type { IconName } from '@/worlds/ui';

export type TabKey = 'tab1' | 'tab2' | 'tab3' | 'tab4' | 'tab5';

export const TAB_ITEMS: Array<{ key: TabKey; label: string; shortLabel: string }> = [
  { key: 'tab1', label: 'Buổi hẹn hiện tại', shortLabel: 'Hiện tại' },
  { key: 'tab2', label: 'Lịch hẹn đã tạo', shortLabel: 'Lịch hẹn' },
  { key: 'tab3', label: 'Scrapbook kỷ niệm', shortLabel: 'Scrapbook' },
  { key: 'tab4', label: 'Góc đôi mình', shortLabel: 'Đôi mình' },
  { key: 'tab5', label: 'Giao diện', shortLabel: 'Giao diện' },
];

const TAB_ICONS: Record<TabKey, IconName> = {
  tab1: 'tab-now',
  tab2: 'tab-calendar',
  tab3: 'tab-scrapbook',
  tab4: 'tab-couple',
  tab5: 'tab-theme',
};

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
        <Icon name="heart" size={18} />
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
                <Icon name={TAB_ICONS[item.key]} size={22} />
                <span className="tabbar-label">{item.shortLabel}</span>
              </button>
            );
          })}
        </div>
      </nav>

      <button type="button" onClick={onCreateDateClick} className="tactile-btn hot create-btn">
        <Icon name="plus" size={18} />
        <span className="create-label">Tạo lịch hẹn</span>
      </button>
    </header>
  );
}
