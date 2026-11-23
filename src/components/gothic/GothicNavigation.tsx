'use client';

import React, { useRef, type CSSProperties } from 'react';
import { Icon } from '@/components/Icon';
import type { TabKey } from '@/components/NavigationShell';
import type { IconName } from '@/worlds/ui';
import { roseInner } from './Rose';
import { gothicSound } from './sound';
import { circ, thornPath } from './thorns';

const CREATE_RING = thornPath(circ(0, 0, 19), { steps: 48, every: 4, len: 3.4, start: 2 });
// A candle flame standing on the tab line (base at y = 3): a slim envelope whose tip curls into a thin
// wisp, fading toward the tip, around a bright core low in the flame. skin.css repeats both paths in
// the primary-button flame (a data URI), and tests/gothic-frame.test.tsx keeps the two in step.
export const FLAME_OUTER = 'M.6 -15.6C1.9 -12.8 .5 -11 2.3 -8.3C3.7 -6.1 4.3 -3.8 4.3 -1.5C4.3 1.4 2.4 3 0 3C-2.4 3 -4.3 1.4 -4.3 -1.5C-4.3 -4.5 -2.6 -6.7 -1.2 -9.1C-.1 -11 -.6 -13.2 .6 -15.6Z';
export const FLAME_CORE = 'M0 -7.4C1 -5.4 2.1 -3.6 2.1 -1.4C2.1 .7 1.2 1.9 0 1.9C-1.2 1.9 -2.1 .7 -2.1 -1.4C-2.1 -3.5 -.9 -5.2 0 -7.4Z';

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
        {/* The current-tab marker: a flickering white flame (Jue, 23/11; was a pink rhombus). */}
        <span className="gothic-diamond" style={{ '--gothic-tab-index': current } as CSSProperties} aria-hidden="true">
          <svg className="gothic-tab-flame" viewBox="-5.5 -16 11 19" focusable="false" aria-hidden="true">
            <defs>
              <linearGradient id="gothic-tab-flame-fade" x1="0" y1="1" x2="0" y2="0">
                <stop offset="0" stopColor="#fff" stopOpacity=".9" />
                <stop offset="1" stopColor="#fff" stopOpacity=".28" />
              </linearGradient>
            </defs>
            <path className="gothic-tab-flame-outer" d={FLAME_OUTER} fill="url(#gothic-tab-flame-fade)" />
            <path className="gothic-tab-flame-core" d={FLAME_CORE} />
          </svg>
        </span>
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
