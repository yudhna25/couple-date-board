import { readFileSync } from 'node:fs';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import { ArtWorldProvider } from '@/components/ArtWorldProvider';
import { AuthPinGate } from '@/components/AuthPinGate';
import { FLAME_CORE, FLAME_OUTER } from '@/components/gothic/GothicNavigation';
import { NavigationShell } from '@/components/NavigationShell';
import type { ArtStyle, PartnerProfile } from '@/types/domain';

const partners: Record<'partner_a' | 'partner_b', PartnerProfile> = {
  partner_a: { id: 'partner_a', displayName: 'Jue', gender: 'male', nicknames: [], email: '', avatarUrl: '', catchphrase: '' },
  partner_b: { id: 'partner_b', displayName: 'Minthư', gender: 'female', nicknames: [], email: '', avatarUrl: '', catchphrase: '' },
};

const navProps = {
  activeTab: 'tab3' as const,
  currentPartner: partners.partner_a,
  onSelectTab() {}, onSwitchPartnerClick() {}, onCreateDateClick() {},
};
const pinProps = { partners, onAuthenticated() {} };

function render(artStyle: ArtStyle, element: React.ReactElement) {
  return renderToStaticMarkup(<ArtWorldProvider artStyle={artStyle}>{element}</ArtWorldProvider>);
}

it('draws the gothic tab bar and a single accent diamond for the current tab', () => {
  const html = render('gothic', <NavigationShell {...navProps} />);
  expect(html).toContain('gothic-tabbar');
  expect(html.match(/class="gothic-diamond"/g)).toHaveLength(1);
  expect(html).toMatch(/<button[^>]*aria-current="page"[^>]*title="Scrapbook kỷ niệm"/);
  expect(html.match(/aria-current="page"/g)).toHaveLength(1);
  expect(render('anime', <NavigationShell {...navProps} />)).not.toContain('gothic-tabbar');
});

it('marks the current tab with a flickering white flame instead of the pink rhombus (Jue, 23/11)', () => {
  const html = render('gothic', <NavigationShell {...navProps} />);
  expect(html).toMatch(/class="gothic-diamond"[^>]*>\s*<svg[^>]*class="gothic-tab-flame"/);
  expect(html.match(/class="gothic-tab-flame-(outer|core)"/g)).toHaveLength(2);
  const css = readFileSync('src/worlds/gothic/skin.css', 'utf8');
  expect(css).not.toMatch(/\.gothic-diamond::before\s*\{[^}]*--gothic-accent/);
  expect(css).toMatch(/\.gothic-tab-flame\s*\{[^}]*fill:\s*#fff/);
  expect(css).toMatch(/:not\(\.rm\)[^{]*\.gothic-tab-flame[^{]*\{[^}]*animation:[^}]*gothic-candle-sway/);
  expect(css).toMatch(/@keyframes gothic-candle-sway/);
  expect(css).toMatch(/@keyframes gothic-candle-flicker/);
});

it('marks primary buttons such as "Chấm điểm buổi hẹn" with the same white flame (Jue, 23/11)', () => {
  const css = readFileSync('src/worlds/gothic/skin.css', 'utf8');
  const marker = css.match(/\.tactile-btn:is\(\.hot, \.ink, \[type='submit'\]\)::before\s*\{([^}]*)\}/)?.[1] ?? '';
  expect(marker).not.toContain('--gothic-accent');
  expect(marker).toContain('var(--gothic-flame)');
  expect(css.match(/--gothic-flame:\s*([^;]+);/)?.[1]).toContain(FLAME_OUTER);
  expect(css).toMatch(/:not\(\.rm\) \.tactile-btn:is\(\.hot, \.ink, \[type='submit'\]\)::before[^{]*\{[^}]*gothic-candle-sway/);
});

it('turns every remaining pink rhombus into the white flame (Jue, 23/11: "2")', () => {
  const css = readFileSync('src/worlds/gothic/skin.css', 'utf8');
  const flameVar = css.match(/--gothic-flame:\s*([^;]+);/)?.[1] ?? '';
  expect(flameVar).toContain(FLAME_OUTER);
  expect(flameVar).toContain(FLAME_CORE);
  const rule = (selector: string) => {
    const at = css.indexOf(`${selector} {`);
    return at < 0 ? '' : css.slice(at, css.indexOf('}', at));
  };
  for (const selector of [
    ":root[data-art-style='gothic'] .gothic-stop-here::before",
    ":root[data-art-style='gothic'] .gothic-focus-diamond",
    ":root[data-art-style='gothic'] :is(.sheet-modal .choice-title, .sheet-modal .chip, .gothic-pin-partners label)::before",
    ":root[data-art-style='gothic'] .tactile-btn:is(.hot, .ink, [type='submit'])::before",
  ]) {
    const body = rule(selector);
    expect(body, selector).toContain('var(--gothic-flame)');
    expect(body, selector).not.toMatch(/--gothic-accent|var\(--hot\)|rotate/);
  }
  // No pink rhombus is left anywhere, and no flame spins on hover or press.
  expect(css).not.toMatch(/background:\s*var\(--(gothic-accent|hot)\);[^}]*rotate/);
  expect(css).not.toMatch(/::before\s*\{\s*transform:\s*rotate\(135deg\)/);
});

it('keeps the thorn-ringed create button, partner switch, and notification slot', () => {
  const html = render('gothic', <NavigationShell {...navProps} notificationSlot={<button>Thông báo</button>} />);
  expect(html).toMatch(/<button[^>]*class="[^"]*gothic-create[^"]*"[^>]*aria-label="Tạo lịch hẹn"[^>]*>[\s\S]*?class="gothic-create-ring"/);
  expect(html).toContain('Đang dùng: Jue. Đổi người');
  expect(html).toContain('>Thông báo</button>');
});

it('shows four rose buds, both partner choices and a named keypad for the PIN', () => {
  const html = render('gothic', <AuthPinGate {...pinProps} initialPartner="partner_b" />);
  expect(html).toContain('gothic-pin');
  expect(html.match(/class="rose[^"]*"[^>]*data-state="bud"/g)).toHaveLength(4);
  expect(html).toContain('role="dialog"');
  expect(html).toMatch(/<input[^>]*checked[^>]*value="partner_b"/);
  expect(html).toContain('>Jue</span>');
  expect(html).toContain('>Minthư</span>');
  expect(html.match(/<button[^>]*>[0-9]<\/button>/g)).toHaveLength(10);
  expect(html).toContain('aria-label="Xoá một số"');
});

it('orders the gothic PIN title as partner_a & partner_b, matching the home names', () => {
  const html = render('gothic', <AuthPinGate {...pinProps} initialPartner="partner_b" />);
  expect(html).toContain('Jue &amp; Minthư');
  expect(html).not.toContain('Minthư &amp; Jue');
});

it('keeps 44 px targets and a visible white focus ring', () => {
  const css = readFileSync('src/worlds/gothic/skin.css', 'utf8');
  expect(css).toMatch(/min-height:\s*44px/);
  expect(css).toMatch(/:focus-visible[^}]*outline:\s*2px solid #fff/);
});

it.each(['.sheet-modal .choice-card', '.sheet-modal .chip', '.gothic-pin-partners label'])(
  'removes the visible box border from %s', (selector) => {
    const css = readFileSync('src/worlds/gothic/skin.css', 'utf8');
    const scopedSelector = `:root[data-art-style='gothic'] ${selector}`;
    const rules = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)];
    const rule = rules.find(([, selectors]) => selectors.split(',').some((entry) => entry.trim() === scopedSelector));
    expect(rule?.[2]).toMatch(/(?:^|;)\s*(?:border:\s*0|border-style:\s*none)\s*(?:;|$)/);
  },
);
