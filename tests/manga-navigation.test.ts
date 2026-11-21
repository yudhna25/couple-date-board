import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { ArtWorldProvider } from '@/components/ArtWorldProvider';
import { NavigationShell } from '@/components/NavigationShell';
import { NotificationCenter } from '@/components/notifications/NotificationCenter';
import { ART_STYLES } from '@/lib/art-worlds';
import type { PartnerProfile } from '@/types/domain';

const partners: Record<'partner_a' | 'partner_b', PartnerProfile> = {
  partner_a: { id: 'partner_a', displayName: 'Jue', gender: 'male', nicknames: [], email: '', avatarUrl: '', catchphrase: '' },
  partner_b: { id: 'partner_b', displayName: 'Minthư', gender: 'female', nicknames: [], email: '', avatarUrl: '', catchphrase: '' },
};

function navigation(artStyle: string, viewerId: keyof typeof partners) {
  return renderToStaticMarkup(React.createElement(ArtWorldProvider, {
    artStyle,
    children: React.createElement(NavigationShell, {
      activeTab: viewerId === 'partner_a' ? 'tab1' : 'tab3',
      currentPartner: partners[viewerId], onSelectTab() {}, onSwitchPartnerClick() {}, onCreateDateClick() {},
      notificationSlot: React.createElement(NotificationCenter, { viewerId, partners, onBoardChange() {}, onNavigate() {} }),
    }),
  }));
}

const digest = (value: string) => createHash('sha256').update(value.replaceAll('\r\n', '\n')).digest('hex');

describe('existing navigation chrome outside Anime', () => {
  // gothic branches on its own; see tests/gothic-*.test.*
  it.each(ART_STYLES.filter((style) => style !== 'anime' && style !== 'gothic'))('keeps %s header markup and styles byte for byte', (style) => {
    const markup = navigation(style, 'partner_a') + navigation(style, 'partner_b');
    const css = readFileSync(`src/worlds/${style}/skin.css`, 'utf8');
    expect({ markup: digest(markup), css: digest(css) }).toMatchSnapshot();
  });

  it('keeps the shared notification and world stylesheet loading unchanged', () => {
    for (const file of ['src/styles/notifications.css', 'src/worlds/skins.css']) {
      expect(digest(readFileSync(file, 'utf8')), file).toMatchSnapshot();
    }
  });
});

it('prints the Anime masthead and keeps the portrait and notification controls named', () => {
  const html = navigation('anime', 'partner_b');
  expect(html).toMatch(/Date<span[^>]*>♥<\/span>Board/);
  expect(html).toMatch(/<[^>]*aria-hidden="true"[^>]*>デート・ボード</);
  expect(html).not.toContain('class="brand"');
  expect(html).toContain('aria-label="Đang dùng: Minthư. Đổi người"');
  expect(html).not.toContain('partner-switch-name');
  expect(html).toContain('aria-expanded="false" aria-label="Thông báo"');
  expect(html.indexOf('aria-label="Thông báo"')).toBeLessThan(html.indexOf('aria-label="Đang dùng: Minthư. Đổi người"'));
});

it('marks only the selected Anime panel as current and omits the sliding pill', () => {
  const html = navigation('anime', 'partner_b');
  expect(html).not.toContain('tabbar-pill');
  expect(html.match(/aria-current="page"/g)).toHaveLength(1);
  expect(html).toContain('aria-current="page" tabindex="0" title="Scrapbook kỷ niệm"');
  expect(html.match(/tabindex="-1"/g)).toHaveLength(4);
});

it('prints one decorative brush rule and puts the only ensō on the current Anime tab', () => {
  for (const viewer of ['partner_a', 'partner_b'] as const) {
    const nav = navigation('anime', viewer).match(/<nav\b[^>]*>[\s\S]*?<\/nav>/)?.[0] ?? '';
    const buttons = [...nav.matchAll(/<button\b[^>]*>[\s\S]*?<\/button>/g)].map(([button]) => button);

    expect(nav.match(/class="manga-tabbar-enso"/g) ?? []).toHaveLength(1);
    expect(buttons.find((button) => button.includes('aria-current="page"'))).toMatch(/<svg class="manga-tabbar-enso"[^>]*aria-hidden="true"[^>]*focusable="false"/);
    expect(nav.match(/class="manga-tabbar-brush"/g) ?? []).toHaveLength(1);
    expect(nav).toMatch(/<svg class="manga-tabbar-brush"[^>]*preserveAspectRatio="none"[^>]*aria-hidden="true"[^>]*focusable="false"/);
    expect(nav).not.toContain('tabbar-pill');
    expect(buttons).toHaveLength(5);
    for (const button of buttons) {
      expect(button.match(/<(?:div|span)\b[^>]*>/g)).toEqual([
        '<span class="manga-tabbar-icon">', '<span class="tabbar-label">',
      ]);
    }
  }
});

it('keeps one named Anime create control with a decorative serrated plus', () => {
  const buttons = [...navigation('anime', 'partner_a').matchAll(/<button\b[^>]*>[\s\S]*?<\/button>/g)];
  const create = buttons.filter(([html]) => html.includes('Tạo lịch hẹn'));
  expect(create).toHaveLength(1);
  expect(create[0][0]).toMatch(/aria-hidden="true"[^>]*><svg[^>]*>[\s\S]*?<path d="M[^"]+L[^"]+Z"[\s\S]*?>＋</);
  expect(create[0][0]).toContain('>Tạo lịch hẹn</span>');
});
