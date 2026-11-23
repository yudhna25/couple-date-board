import { readFileSync } from 'node:fs';
import { afterEach, expect, it, vi } from 'vitest';
import { scheduleSecretReveal } from '@/lib/time';
import { observeRoseRule } from '@/components/gothic/RoseRule';
import { computeGothicDrop, GOTHIC_DROP_DURATION_SEC } from '@/components/gothic/drop';
import { computeFocusDiamondPos, resolveFocusRingTarget } from '@/components/gothic/GothicFocusDiamond';
import { computeGothicRibbonLayout, fitGothicNameSize } from '@/lib/gothic-ribbon';
import { fillRibbonSplineBuffer, ribbonPoints } from '@/lib/ribbon-math';

const css = () => readFileSync('src/worlds/gothic/skin.css', 'utf8');

afterEach(() => {
  vi.useRealTimers();
});

it('has no rounded corners or blurred shadows in the gothic skin', () => {
  const skin = css();
  expect(skin).not.toMatch(/border-radius:\s*(?!\s*0\s*[;}])/);
  expect(skin).not.toMatch(/box-shadow:[^;]*\d+px\s+\d+px\s+[1-9]\d*px/); // blurred drop shadows (glow around the live rose is a filter, not a shadow)
});

it('zeros inherited 50% border-radius on gothic chrome, signs, sheets and notifications', () => {
  const skin = css();
  for (const selector of [
    '.notification-bell',
    '.eye',
    '.sheet-close',
    '.mini-eye',
    '.stage-num',
    '.notification-unread-dot',
    '.avatar',
    '.undo-close',
  ]) {
    expect(skin, `missing border-radius: 0 reset for ${selector}`).toMatch(
      new RegExp(`[^}]*${selector.replace('.', '\\.')}[^}]*\\{[^}]*border-radius:\\s*0`),
    );
  }
});

it('removes closed box border on relationship-preview and keeps notification-actor readable', () => {
  const skin = css();
  expect(skin).toMatch(/\.relationship-preview[\s\S]*?border:\s*0/);
  expect(skin).toMatch(/:root\[data-art-style='gothic'\]\s+\.notification-actor\s*\{[^}]*color:\s*#f2f2f2/i);
});

it('keeps text-input bottom hairline at >= 3:1 contrast on black', () => {
  const skin = css();
  expect(skin).not.toMatch(/border-bottom:\s*1px solid #fff5;/i);
});

it('disables spatial hover scale and shiver on calendar chapters under reduced motion', () => {
  const skin = css();
  expect(skin).toMatch(/@media\s*\(prefers-reduced-motion:\s*reduce\)[\s\S]*--chapter-rose:\s*1/);
  expect(skin).toMatch(/@media\s*\(prefers-reduced-motion:\s*reduce\)[\s\S]*--chapter-coil:\s*1/);
});

it('keeps gothic tab labels at clamp(10px, 2.8vw, 12px) with no narrow 9.5px override', () => {
  const skin = css();
  expect(skin).toMatch(/\.gothic-tabbar\s+button\s*\{[^}]*clamp\(10px,\s*2\.8vw,\s*12px\)/);
  expect(skin).not.toMatch(/font-size:\s*9\.5px/);
});

it('refreshes the clock when a secret date unlocks', () => {
  vi.useFakeTimers();
  let fakeNow = 1_700_000_000_000;
  const refreshClock = vi.fn();
  const refetch = vi.fn();

  const cancel = scheduleSecretReveal(
    fakeNow + 3000,
    () => {
      refreshClock(fakeNow);
      refetch();
    },
    () => fakeNow,
  );
  expect(cancel).toBeTypeOf('function');

  fakeNow += 3249;
  vi.advanceTimersByTime(3249);
  expect(refreshClock).not.toHaveBeenCalled();
  expect(refetch).not.toHaveBeenCalled();

  fakeNow += 1;
  vi.advanceTimersByTime(1);
  expect(refreshClock).toHaveBeenCalledTimes(1);
  expect(refreshClock).toHaveBeenCalledWith(1_700_000_003_250);
  expect(refetch).toHaveBeenCalledTimes(1);

  const page = readFileSync('src/app/page.tsx', 'utf8');
  expect(page).toMatch(/scheduleSecretReveal\([\s\S]*setNowMs\(Date\.now\(\)\)[\s\S]*fetchBoardData/);
});

it('draws rose dividers outward from the rose once on first scroll into view', () => {
  let ioCallback: ((entries: Array<{ isIntersecting: boolean }>) => void) | undefined;
  const observe = vi.fn();
  const disconnect = vi.fn();
  class FakeIO {
    constructor(cb: (entries: Array<{ isIntersecting: boolean }>) => void) { ioCallback = cb; }
    observe = observe;
    disconnect = disconnect;
  }

  const drawnStates: boolean[] = [];
  const cleanup = observeRoseRule(
    {} as Element,
    (drawn) => drawnStates.push(drawn),
    { reduced: false, IntersectionObserverCtor: FakeIO as unknown as typeof IntersectionObserver },
  );
  expect(observe).toHaveBeenCalledTimes(1);
  expect(drawnStates).toEqual([]);

  ioCallback?.([{ isIntersecting: false }]);
  expect(drawnStates).toEqual([]);
  expect(disconnect).not.toHaveBeenCalled();

  ioCallback?.([{ isIntersecting: true }]);
  expect(drawnStates).toEqual([true]);
  expect(disconnect).toHaveBeenCalledTimes(1);
  cleanup();

  // Reduced motion draws immediately without observing.
  const rmStates: boolean[] = [];
  const observeRm = vi.fn();
  class FakeIORm { observe = observeRm; disconnect = vi.fn(); }
  observeRoseRule(
    {} as Element,
    (drawn) => rmStates.push(drawn),
    { reduced: true, IntersectionObserverCtor: FakeIORm as unknown as typeof IntersectionObserver },
  );
  expect(rmStates).toEqual([true]);
  expect(observeRm).not.toHaveBeenCalled();

  const skin = css();
  expect(skin).toMatch(/\.gothic-sheet-rule[\s\S]*transform-origin:\s*right center/);
  expect(skin).toMatch(/\.gothic-letter-rule[\s\S]*transform-origin:\s*right center/);
  expect(skin).toMatch(/data-rule-drawn='true'[\s\S]*gothic-rule-in\s+600ms\s+var\(--gothic-in\)/);
  expect(readFileSync('src/components/gothic/GothicHero.tsx', 'utf8')).toContain('RoseRule');
  expect(readFileSync('src/components/tab4-corner/OurCornerView.tsx', 'utf8')).toContain('RoseRule');
});

it('drops a newly created gothic board on two thorn vines without bounce and skips edit/reduced motion', () => {
  expect(GOTHIC_DROP_DURATION_SEC).toBeGreaterThanOrEqual(0.6);
  expect(GOTHIC_DROP_DURATION_SEC).toBeLessThanOrEqual(1.4);

  const normal = computeGothicDrop({ boardHeight: 220, reduced: false });
  expect(normal.animate).toBe(true);
  expect(normal.startY).toBeLessThan(-80);
  expect(normal.shedPetals).toBe(true);

  const reduced = computeGothicDrop({ boardHeight: 220, reduced: true });
  expect(reduced.animate).toBe(false);
  expect(reduced.startY).toBe(0);
  expect(reduced.shedPetals).toBe(false);

  const page = readFileSync('src/app/page.tsx', 'utf8');
  expect(page).toMatch(/if\s*\(!editingId\)\s*\{[\s\S]*setGothicDroppedId/);
});

it('positions a single gothic focus diamond and preserves unclipped 2px white rings in sheets', () => {
  const plain = { tagName: 'BUTTON', classList: { contains: () => false }, closest: () => null, nextElementSibling: null, getBoundingClientRect: () => ({ left: 40, top: 60, width: 100, height: 44 }) };
  expect(resolveFocusRingTarget(plain as unknown as Element)).toBe(plain);

  const label = { tagName: 'LABEL', getBoundingClientRect: () => ({ left: 20, top: 30, width: 80, height: 44 }) };
  const hiddenRadio = {
    tagName: 'INPUT',
    classList: { contains: (c: string) => c === 'visually-hidden' },
    closest: (sel: string) => (sel === 'label' ? label : null),
    nextElementSibling: null,
    getBoundingClientRect: () => ({ left: 20, top: 30, width: 1, height: 1 }),
  };
  expect(resolveFocusRingTarget(hiddenRadio as unknown as Element)).toBe(label);

  const pos = computeFocusDiamondPos(
    { left: 40, top: 60, right: 140, bottom: 104, width: 100, height: 44 },
    { outlineWidth: 2, outlineOffset: 2 },
    { vw: 1280, vh: 850 },
  );
  expect(pos).toEqual({ visible: true, x: 37, y: 57 });

  const skin = css();
  // Jue (23/11, phone): a single board has no carousel to swipe, so a sideways drag must swing the sign
  // (touch-action pan-y leaves only vertical page scroll to the browser); a carousel keeps pan-x.
  expect(skin).toMatch(/\.gothic-home-stage \.sign-rail\.count-1 \.signwrap\s*\{[^}]*touch-action:\s*pan-y/);
  // Final review (23/11): the ribbon room must move the names even when the stage content, not its
  // min-height, sets the stage height (small iPhones, landscape, a tall sign): the foot carries the room.
  expect(skin).toMatch(/\.gothic-hero-foot\s*\{[^}]*padding-top:\s*calc\(12px \+ var\(--gothic-ribbon-room, 0px\)\)/);
  // Jue (23/11): the focus marker is the white flame, no longer a 7 px pink rhombus.
  expect(skin).toMatch(/\.gothic-focus-diamond\s*\{[^}]*position:\s*fixed[^}]*width:\s*6px[^}]*height:\s*10px[^}]*var\(--gothic-flame\)/);
  expect(skin).not.toMatch(/\.sheet-modal\s+\.choice-card,\s*\.sheet-modal\s+\.chip,\s*\.gothic-pin-partners\s+label\):has\(input:focus-visible\)\s*\{\s*outline:\s*none/);
  expect(skin).toMatch(/\.sheet-modal\s*\{[^}]*scroll-padding-block:/);
});

it('keeps gothic couple names clear of the velvet ribbon at 320, 375 and 1440 px', () => {
  // Runtime fit shrinks long names down to a 60% floor and leaves short names at design size.
  expect(fitGothicNameSize(41, 180, 343)).toBe(41);
  expect(fitGothicNameSize(41, 540, 343)).toBeCloseTo(26.04, 1);
  expect(fitGothicNameSize(36, 900, 288)).toBeCloseTo(21.6, 1); // 60% floor

  // Ribbon curve stays strictly above namesTopBase + room across the full span of names at 320, 375, and 1440.
  for (const tc of [
    { name: '320-rf2', w: 320, h: 686, rw: 36, hemY: 460, names: { left: 16, right: 304, top: 495 } },
    { name: '375-rf2', w: 375, h: 686, rw: 36, hemY: 490, names: { left: 16, right: 359, top: 520 } },
    { name: '375-short', w: 375, h: 686, rw: 36, hemY: 490, names: { left: 110, right: 265, top: 545 } },
    { name: '1440-rf2', w: 1440, h: 800, rw: 52, hemY: 526, names: { left: 420, right: 1020, top: 580 } },
  ]) {
    const layout = computeGothicRibbonLayout({
      heroW: tc.w,
      heroH: tc.h,
      ribbonWidth: tc.rw,
      hemY: tc.hemY,
      namesTopBase: tc.names.top,
      namesSpan: { left: tc.names.left, right: tc.names.right },
    });
    const pts = ribbonPoints(tc.w, tc.h, {
      centerY: layout.centerY,
      rise: layout.rise,
      startAt: layout.startAt,
      wave: (k) => layout.bend[k] ?? 0,
    }).map(([x, y]) => [x, y, 0] as [number, number, number]);
    const buf = new Float32Array(121 * 3);
    fillRibbonSplineBuffer(pts, buf, 120);
    const halfBand = tc.rw * 0.5 + 10; // half stroke + silver halo
    for (let i = 0; i <= 120; i++) {
      const x = buf[i * 3];
      const y = buf[i * 3 + 1];
      if (x >= tc.names.left - 8 && x <= tc.names.right + 8) {
        expect(y + halfBand, `${tc.name} collided at x=${x.toFixed(1)}`).toBeLessThan(tc.names.top + layout.room);
      }
    }
  }
});

it('keeps gothic primary buttons on one line without wrapping', () => {
  const skin = css();
  const m = skin.match(/\.tactile-btn:is\(\.hot,\s*\.ink,\s*\[type='submit'\]\)\s*\{([^}]*)\}/);
  expect(m?.[1]).toMatch(/white-space:\s*nowrap/);
  expect(m?.[1]).not.toMatch(/white-space:\s*normal/);
});

it('does not render Grenze Gotisch below 20 px on theme-preview-ribbon or mini-digits', () => {
  const skin = css();
  expect(skin).toMatch(/\.gothic-theme\s+\.theme-preview-ribbon\s*\{[^}]*var\(--gothic-label\)/);
  expect(skin).toMatch(/\.mini-digits\s*\{[^}]*var\(--gothic-label\)/);
});

it('holds the big-moment banner until the intro has finished, so it is never used up under the cover', () => {
  // Spec §6: a moment still shows when the app is reopened during the date; the shell mounts mid-intro.
  const page = readFileSync('src/app/page.tsx', 'utf8');
  expect(page).toMatch(/hideGothicMoment=\{[^}]*!introDone[^}]*\}/);
});

it('tells the sound engine whether the gothic world is showing, so the waltz never plays in another world', () => {
  const page = readFileSync('src/app/page.tsx', 'utf8');
  expect(page).toMatch(/useEffect\(\(\) => \{\s*gothicSound\.setWorldActive\(gothic\);\s*\}, \[gothic\]\)/);
});

it('replays the gothic loom over the home it weaves: back to tab 1, at the top, before the intro remounts', () => {
  const page = readFileSync('src/app/page.tsx', 'utf8');
  const replay = page.match(/onReplayIntro=\{\(\) => \{([\s\S]*?)\}\}/)?.[1] ?? '';
  expect(replay).toMatch(/if \(gothic\) \{[^}]*setActiveTab\('tab1'\)[^}]*scrollTo\(0, 0\)[^}]*\}[\s\S]*setIntroKey/);
});

it('leaves the other worlds\' hanging signs as they were (spec §13)', () => {
  const hero = readFileSync('src/components/tab1-current/HangingSignsHero.tsx', 'utf8');
  // Only gothic drops the transform at rest; anime keeps its identity transform (stacking context, containing block).
  expect(hero).toMatch(/el\.style\.transform = still && gothic \? 'none' :/);
  // A new date arriving at the selected index is not a new selection: no extra swing or rail scroll.
  expect(hero).toMatch(/const selectionKey = `\$\{selectedIndex\}\|\$\{anime\}\|\$\{gothic\}`;\s*if \(selectionKeyRef\.current === selectionKey\) return;/);
});

it('sets the compact letter sender in the gothic label face, never Grenze Gotisch under 20 px', () => {
  // globals.css gives .letter.compact .letter-from var(--font-display) at 1.05rem (16.8 px).
  expect(css()).toMatch(/\.letter\.compact\s+\.letter-from\s*\{[^}]*var\(--gothic-label\)/);
});

it('animates candle-sway only on selected chip, choice-title and PIN flames, never invisible ones', () => {
  const skin = css();
  // Must not animate unselected choice-title, chip, or PIN label flames.
  expect(skin).not.toMatch(/:is\(\.sheet-modal \.choice-title,\s*\.sheet-modal \.chip,\s*\.gothic-pin-partners label\)::before\s*\{[^}]*gothic-candle-sway/);
  // Must animate the selected states plus primary buttons, current-stop marker and focus marker.
  const block = skin.match(/([^{}]*gothic-stop-here::before[^{}]*)\{[^}]*animation:\s*gothic-candle-sway/)?.[1] ?? '';
  expect(block).toContain(".tactile-btn:is(.hot, .ink, [type='submit'])::before");
  expect(block).toContain('.gothic-stop-here::before');
  expect(block).toContain('.gothic-focus-diamond');
  expect(block).toContain('.sheet-modal .choice-card.is-on .choice-title::before');
  expect(block).toContain(':is(.sheet-modal .chip, .gothic-pin-partners label):is(.is-on, :has(:checked))::before');
});

it('holds the big-moment banner for 3 s (spec §6) and animates the thorn branch with clip-path instead of height (spec §7.7)', () => {
  const banner = readFileSync('src/components/gothic/GothicBanner.tsx', 'utf8');
  expect(banner).not.toContain('4400');
  expect(banner).toMatch(/setPhase\('leaving'\),\s*3000\)/);

  const skin = css();
  expect(skin).not.toMatch(/transition:[^;]*\bheight\b/);
  expect(skin).toMatch(/\.gothic-branch-lit\s*\{[^}]*transition:\s*clip-path\s+300ms/);
  const keyframes = [...skin.matchAll(/@keyframes\s+[\w-]+\s*\{[\s\S]*?\n\}/g)].map((m) => m[0]).join('\n');
  expect(keyframes).not.toMatch(/\bheight\s*:/);

  const journey = readFileSync('src/components/gothic/GothicJourney.tsx', 'utf8');
  expect(journey).toMatch(/className="gothic-branch-lit"[^>]*clipPath:/);
});

it('defers offscreen gothic sections with content-visibility, removes idle will-change and scopes submit-spinner to aria-busy', () => {
  const skin = css();
  expect(skin).toMatch(/#gothic-journey\s*\{[^}]*content-visibility:\s*auto[^}]*contain-intrinsic-size:/);
  expect(skin).toMatch(/\.gothic-stop\s*\{[^}]*content-visibility:\s*auto[^}]*contain-intrinsic-size:/);
  expect(skin).toMatch(/\.gothic-chapter\s*\{[^}]*content-visibility:\s*auto[^}]*contain-intrinsic-size:/);
  expect(skin).toMatch(/\.gothic-scrapbook\s+\.scrap-card\s*\{[^}]*content-visibility:\s*auto[^}]*contain-intrinsic-size:/);
  expect(skin).toMatch(/\.gothic-letter-notes\s*\{[^}]*content-visibility:\s*auto[^}]*contain-intrinsic-size:/);
  expect(skin).toMatch(/\.gothic-theme\s+\.theme-form\s*>\s*:is\(\.tactile-card,\s*\.theme-live-preview,\s*\.gothic-sound-options,\s*\.theme-actions\):nth-child\(n\+2\)\s*\{[^}]*content-visibility:\s*auto[^}]*contain-intrinsic-size:/);
  expect(skin).not.toMatch(/#app::after\s*\{[^}]*animation:\s*gothic-grain/);
  expect(skin).toMatch(/\.gothic-home-stage\s+\.signwrap\s*\{[^}]*will-change:\s*auto/);
  expect(skin).toMatch(/\.gothic-hero-art\s+img\s*\{[^}]*will-change:\s*auto/);
  expect(skin).toMatch(/\[aria-busy='true'\]\s+\.tactile-btn\[type='submit'\]:disabled::before\s*\{[^}]*animation:/);
  expect(skin).not.toMatch(/:not\(\.rm\)\s+\.tactile-btn\[type='submit'\]:disabled::before\s*\{[^}]*animation:/);
  expect(skin).not.toContain('.tab1-grid:has(#gothic-journey)');
  expect(skin).not.toContain('.hero-block:has(.gothic-home-stage)');
  // Jue (23/11, iPhone): tab switches still stuttered. A view transition froze the screen to snapshot the
  // whole page, then blurred that full-screen snapshot every frame; the new page now just fades in.
  expect(skin).not.toMatch(/view-transition/);
  expect(skin).toMatch(/:not\(\.rm\)\s+\.tab-page\s*\{\s*animation:\s*gothic-tab-in\s/);
  expect(skin.match(/@keyframes gothic-tab-in\s*\{[^}]*\}/)?.[0]).not.toMatch(/filter|blur|transform/);
  expect(readFileSync('src/app/page.tsx', 'utf8')).not.toContain('startViewTransition');
});
