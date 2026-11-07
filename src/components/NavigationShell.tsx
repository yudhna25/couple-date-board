'use client';

import React, { useRef, useState } from 'react';
import { computeSlidePillTransform } from '@/lib/physics';
import { PartnerId, PartnerProfile } from '@/types/domain';

export type TabKey = 'tab1' | 'tab2' | 'tab3' | 'tab4' | 'tab5';

export const TAB_ITEMS: Array<{ key: TabKey; label: string; shortLabel: string; icon: string }> = [
  { key: 'tab1', label: '1. Lịch hẹn hiện tại', shortLabel: 'Hiện tại', icon: '🪧' },
  { key: 'tab2', label: '2. Lịch sử cuộc hẹn', shortLabel: 'Đã tạo', icon: '🗓️' },
  { key: 'tab3', label: '3. Kho kỷ niệm', shortLabel: 'Kỷ niệm', icon: '📸' },
  { key: 'tab4', label: '4. Góc đôi mình', shortLabel: 'Đôi mình', icon: '💑' },
  { key: 'tab5', label: '5. Tùy chỉnh giao diện', shortLabel: 'Giao diện', icon: '🎨' },
];

interface NavigationShellProps {
  activeTab: TabKey;
  onSelectTab: (tab: TabKey) => void;
  currentPartner: PartnerProfile;
  onSwitchPartnerClick: () => void;
  onCreateDateClick: () => void;
}

export function NavigationShell({
  activeTab,
  onSelectTab,
  currentPartner,
  onSwitchPartnerClick,
  onCreateDateClick,
}: NavigationShellProps) {
  const [pillMorph, setPillMorph] = useState<{ scaleX: number; scaleY: number }>({
    scaleX: 1,
    scaleY: 1,
  });
  const tabRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  function handleTabChange(nextTab: TabKey) {
    if (nextTab === activeTab) return;
    const fromEl = tabRefs.current[activeTab];
    const toEl = tabRefs.current[nextTab];
    if (fromEl && toEl) {
      const mid = computeSlidePillTransform(
        fromEl.getBoundingClientRect(),
        toEl.getBoundingClientRect(),
        0.5
      );
      setPillMorph({ scaleX: mid.scaleX, scaleY: mid.scaleY });
      setTimeout(() => setPillMorph({ scaleX: 1, scaleY: 1 }), 220);
    }
    onSelectTab(nextTab);
  }

  return (
    <>
      <header
        style={{
          position: 'sticky',
          top: 0,
          zIndex: 40,
          background: 'var(--bg)',
          borderBottom: '2.5px solid var(--border)',
          padding: '12px 20px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 12,
          flexWrap: 'wrap',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <span
            style={{
              background: 'var(--hot)',
              color: '#fff',
              fontWeight: 900,
              padding: '6px 12px',
              borderRadius: 14,
              border: '2px solid #221429',
              boxShadow: 'var(--shadow-sm)',
            }}
          >
            ♥ DATE BOARD
          </span>
          <button
            type="button"
            onClick={onSwitchPartnerClick}
            className="tactile-btn ghost"
            style={{ padding: '6px 12px', fontSize: '0.84rem' }}
            title="Đổi người đang xem"
          >
            <span>{currentPartner.id === 'partner_a' ? '🦁' : '🐱'}</span>
            <span>{currentPartner.displayName}</span>
          </button>
        </div>

        {/* Desktop Pill Tabs */}
        <nav
          aria-label="Điều hướng chính"
          style={{
            display: 'flex',
            gap: 6,
            background: 'var(--card)',
            padding: 5,
            borderRadius: 999,
            border: '2.5px solid var(--border)',
            boxShadow: 'var(--shadow-sm)',
            overflowX: 'auto',
          }}
        >
          {TAB_ITEMS.map((item) => {
            const isActive = item.key === activeTab;
            return (
              <button
                key={item.key}
                ref={(el) => {
                  tabRefs.current[item.key] = el;
                }}
                type="button"
                onClick={() => handleTabChange(item.key)}
                style={{
                  border: isActive ? '2px solid #221429' : '2px solid transparent',
                  background: isActive ? 'var(--sun)' : 'transparent',
                  color: isActive ? '#221429' : 'var(--ink)',
                  padding: '7px 14px',
                  borderRadius: 999,
                  fontWeight: 800,
                  fontSize: '0.85rem',
                  cursor: 'pointer',
                  whiteSpace: 'nowrap',
                  transform: isActive
                    ? `scale(${pillMorph.scaleX.toFixed(2)}, ${pillMorph.scaleY.toFixed(2)})`
                    : 'scale(1)',
                  transition: 'transform 0.22s cubic-bezier(0.34, 1.56, 0.64, 1), background 0.2s ease',
                }}
              >
                {item.icon} {item.shortLabel}
              </button>
            );
          })}
        </nav>

        <button type="button" onClick={onCreateDateClick} className="tactile-btn hot">
          <span>＋ Tạo Lịch Hẹn Mới</span>
        </button>
      </header>

      {/* Mobile Bottom Bar */}
      <nav
        aria-label="Điều hướng di động"
        style={{
          position: 'fixed',
          bottom: 12,
          left: '50%',
          transform: 'translateX(-50%)',
          zIndex: 45,
          background: 'var(--card)',
          border: '2.5px solid var(--border)',
          borderRadius: 999,
          padding: '6px 10px',
          display: 'flex',
          gap: 6,
          boxShadow: 'var(--shadow-lg)',
          width: 'min(94vw, 460px)',
          justifyContent: 'space-around',
        }}
      >
        {TAB_ITEMS.map((item) => {
          const isActive = item.key === activeTab;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => handleTabChange(item.key)}
              style={{
                border: isActive ? '2px solid #221429' : 'none',
                background: isActive ? 'var(--sun)' : 'transparent',
                color: isActive ? '#221429' : 'var(--ink)',
                borderRadius: 999,
                padding: '6px 10px',
                fontWeight: 800,
                fontSize: '0.75rem',
                cursor: 'pointer',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: 2,
              }}
            >
              <span style={{ fontSize: '1.1rem' }}>{item.icon}</span>
              <span>{item.shortLabel}</span>
            </button>
          );
        })}
      </nav>
    </>
  );
}
