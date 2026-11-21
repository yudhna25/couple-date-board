'use client';

import React, { useRef, type CSSProperties } from 'react';
import { Icon } from '@/components/Icon';
import type { TabKey } from '@/components/NavigationShell';
import type { IconName } from '@/worlds/ui';
import { roseInner } from './Rose';
import { gothicSound } from './sound';
import { circ, thornPath } from './thorns';

const CREATE_RING = thornPath(circ(0, 0, 19), { steps: 48, every: 4, len: 3.4, start: 2 });

interface GothicNavigationProps {
  activeTab: TabKey;
  onSelectTab(tab: TabKey): void;
  tabs: readonly { key: TabKey; label: string; shortLabel: string }[];
  icons: Record<TabKey, IconName>;
  onCreateDateClick(): void;
  children: React.ReactNode;
}

export function GothicNavigation({ activeTab, onSelectTab, tabs, icons, onCreateDateClick, children }: GothicNavigationProps) {
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);
  const current = tabs.findIndex((tab) => tab.key === activeTab);

  function select(index: number) {
    if (index === current) return;
    gothicSound.unlock();
    gothicSound.play('tab', index);
    onSelectTab(tabs[index].key);
  }

  function onKeyDown(event: React.KeyboardEvent<HTMLElement>) {
    const from = buttons.current.findIndex((button) => button === event.target);
    if (from < 0) return;
    let to: number;
    switch (event.key) {
      case 'ArrowLeft': to = (from + tabs.length - 1) % tabs.length; break;
      case 'ArrowRight': to = (from + 1) % tabs.length; break;
      case 'Home': to = 0; break;
      case 'End': to = tabs.length - 1; break;
      default: return;
    }
    event.preventDefault();
    buttons.current[to]?.focus();
    select(to);
  }

  return (
    <header className="app-header gothic-header">
      <div className="gothic-brand" aria-label="Couple Date Board"><Icon name="heart" /> <span>Date Board</span></div>
      {children}
      <nav className="gothic-tabbar" aria-label="Điều hướng chính" onKeyDown={onKeyDown}>
        <span className="gothic-diamond" style={{ '--gothic-tab-index': current } as CSSProperties} aria-hidden="true" />
        {tabs.map(({ key, label, shortLabel }, i) => (
          <button key={key} ref={(el) => { buttons.current[i] = el; }} type="button"
            aria-current={i === current ? 'page' : undefined} tabIndex={i === current ? 0 : -1}
            title={label} onClick={() => select(i)}>
            <Icon name={icons[key]} size={22} />
            <span>{shortLabel}</span>
          </button>
        ))}
      </nav>
      <button type="button" className="gothic-create" aria-label="Tạo lịch hẹn" onClick={() => {
        gothicSound.unlock();
        onCreateDateClick();
      }}>
        <svg viewBox="-24 -24 48 48" focusable="false" aria-hidden="true">
          <g className="gothic-create-ring"><g className="gothic-create-spin">
            <path d={CREATE_RING} fill="none" stroke="currentColor" strokeWidth="1" strokeLinecap="round" />
          </g></g>
          <g className="gothic-create-rose">
            <g className="rose" data-state="open" transform="scale(.82) translate(0 4)"
              dangerouslySetInnerHTML={{ __html: roseInner(false) }} />
          </g>
        </svg>
        <span aria-hidden="true">Tạo lịch hẹn</span>
      </button>
    </header>
  );
}
