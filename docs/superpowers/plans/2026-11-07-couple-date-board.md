# Couple Date & Memory Board Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a tactile, physics-driven web application for a couple (Partner A & Partner B) to create Public/Secret dates, track live multi-stage timelines with up to 3 hanging signs and 3D WebGL ribbons, trigger intimacy-matched in-date random challenges, enforce post-date ratings with mandatory public low-score feedback, and customize themes/mascots/typography.

**Architecture:** Next.js 15 App Router (TypeScript) backed by Supabase (PostgreSQL, Realtime, Storage) and Resend (Email notifications) + Web Push (Service Worker). Server Route Handlers enforce strict server-side redaction for Secret dates (`now < reveal_at` for non-creator) so secret locations/stages never reach the recipient's browser early. The frontend ports Designathon 2026's tactile spring physics (`sgStep`), Catmull-Rom 3D WebGL2 ribbons (`THREE.ShaderMaterial`), FLIP transitions, and adaptive low-end `lite` mode (`30 FPS` idle, `raf = 0` offscreen).

**Tech Stack:** Next.js 15 (App Router, React 19, TypeScript), Supabase (`@supabase/supabase-js`), Three.js (`v0.170.0`), Resend (`resend`), Web Push (`web-push`), Vitest + React Testing Library.

**Spec:** `c:/Users/Admin/Documents/duytva/WebDateSchedule/Web/couple_date_board_spec.md`

## Global Constraints

- **Target Users:** Fixed 2-partner couple (`partner_a`, `partner_b`) authenticated via 4-digit PIN stored in an HTTP-only signed cookie (`cdb_session`) + `localStorage` profile cache; no public multi-tenant sign-up.
- **Secret Date Anti-Leak Guarantee:** When `visibility === 'secret'` and `viewerId !== creatorId` and `now < reveal_at`, the server and UI must never expose `title`, `vibe`, `stages`, `location`, `dresscode`, or `todos`.
- **Timezone:** All timestamps, countdowns, and stage transitions evaluate in `Asia/Ho_Chi_Minh` (`GMT+7`).
- **Low-End Device Guarantee (`lite` mode):** Auto-enabled on `(max-width: 899px)` or `(pointer: coarse)` — disables WebGL MSAA (`antialias: false`), reduces ribbon segments from `200` to `120`, caps `devicePixelRatio <= 1.5`, throttles idle loop to `30 FPS` (`>= 30ms` frame delta) while unlocking `60+ FPS` on pointer drag (`busy = true`), halts loop completely (`raf = 0`) when Hero is offscreen (`IntersectionObserver`) or tab is hidden (`visibilitychange`), and renders a single static frame under `prefers-reduced-motion: reduce`.
- **Up to 3 Hanging Signs on Tab 1:** Display at most the 3 nearest unfinished dates as physical hanging signs with dual SVG strings and 3D WebGL ribbon synchronization.
- **Mandatory Low-Score Reason:** Post-date ratings are `1.0` to `10.0` (step `0.5`); if `score < lowScoreThreshold` (default `6.0`), `lowScoreReason` (non-empty trimmed string) is required before submission and displayed publicly to both partners in Tab 3 (Memories Archive) and Tab 4 (Our Corner).

## Review Focus

1. **Secret Date Server Redaction & Mutation Guard (`now < reveal_at`):** A recipient (`viewerId !== creatorId`) querying `GET /api/dates` or `GET /api/dates/[id]` before `reveal_at` must receive redacted fields (`title: "Lịch Hẹn Bí Mật 🔒"`, `vibe: null`, `stages: []`, `isLockedSecret: true`) and receive `403` on `PATCH`/`DELETE`. (Pinned in Task 3)
2. **Invalid Secret Reveal Time & Stage Chronology (`reveal_at > firstStage.startAt` or `endAt <= startAt`):** Creating or updating a Secret date whose `revealAt` is after the first stage's `startAt`, or any stage where `endAt <= startAt`, must be rejected by `validateDatePayload()`. (Pinned in Task 2)
3. **Whitespace Bypass on Mandatory Low-Score Reason (`score < threshold`):** Submitting `score: 5.5` with `lowScoreReason: "   "` must fail `validateRatingInput()` even if string length > 0, and average score `avgScore` is computed only after both `partner_a` and `partner_b` submit. (Pinned in Task 7)
4. **Runaway WebGL Loop on Mobile / Offscreen / Reduced Motion:** `evaluateLoopState()` and `computePerfProfile()` must return `shouldAnimate: false` (`raf = 0`) when `!isHeroVisible || isDocumentHidden || (reducedMotion && !busy)`, and throttle frames when `lite && !busy && deltaMs < 30`. (Pinned in Task 4)
5. **Duplicate Random Event Draw Within Same Date:** Drawing random events via `pickRandomEvent()` for a date's `IntimacyLevel` must exclude event IDs already logged in `date_event_logs` for that date until the level's pool is exhausted. (Pinned in Task 6)

---

## File Structure

```text
Web/
├── package.json
├── tsconfig.json
├── vitest.config.ts
├── supabase/
│   ├── migrations/
│   │   └── 20261107000000_init_couple_board.sql   # Schema: partners, dates, date_stages, random_events_bank, date_event_logs, date_ratings, theme_settings
│   └── seed.sql                                   # 2 partners + 60 random events across 6 intimacy levels + default theme
├── public/
│   ├── sw.js                                      # Web Push notification Service Worker
│   └── chars/                                     # Mascot WebP assets (elements, pets, tarot)
├── src/
│   ├── types/
│   │   └── domain.ts                              # Core TypeScript interfaces & enums
│   ├── lib/
│   │   ├── time.ts                                # GMT+7 clock helpers, countdown odometer math, timeline phase resolver (before/during/gap/after)
│   │   ├── validation.ts                          # Payload validators for Date creation, Secret reveal_at rules, and Low-Score Rating rules
│   │   ├── secret-guard.ts                        # Server-side redaction & authorization guard for Secret dates
│   │   ├── auth.ts                                # 4-digit PIN verification & HTTP-only session cookie signer/reader
│   │   ├── physics.ts                             # Damped spring solver (sgStep), rubberband drag resistance, wind push, PerfProfile & loop throttle
│   │   ├── ribbon-math.ts                         # Zero-allocation Catmull-Rom spline builder & GLSL uniform updater
│   │   ├── random-events.ts                       # Intimacy-filtered non-repeating random challenge selector & mid-stage scheduler
│   │   ├── ratings.ts                             # Dual-partner rating aggregator, low-score reason enforcement, Our Corner stats calculator
│   │   ├── notifications.ts                       # Resend email builder (Public vs Secret templates) + Web Push dispatcher
│   │   └── supabase.ts                            # Supabase server & browser clients
│   ├── app/
│   │   ├── layout.tsx                             # Root layout with CSS custom properties, SVG sprite defs, font variables
│   │   ├── globals.css                            # Tactile design tokens, Warm Sun & Paper / Dark Velvet palettes, FLIP & bounce keyframes
│   │   ├── page.tsx                               # Main 5-tab SPA shell (Header, Desktop Pill Tabs, Mobile Bottom Nav, Storytelling Preloader)
│   │   └── api/
│   │       ├── auth/pin/route.ts                  # POST 4-digit PIN login -> sets HTTP-only cookie
│   │       ├── dates/route.ts                     # GET (redacted list, sorted for Tab 1 & Tab 2), POST (create + send Resend email)
│   │       ├── dates/[id]/route.ts                # GET, PATCH, DELETE (enforces Secret creator guard + notifies partner)
│   │       ├── dates/[id]/stages/[stageId]/route.ts # PATCH checklist todo toggle
│   │       ├── dates/[id]/events/route.ts         # POST draw random event or submit selfie/answer/challenge completion
│   │       ├── dates/[id]/ratings/route.ts        # POST partner rating (enforces low-score reason < threshold, computes average)
│   │       └── theme/route.ts                     # GET/PATCH personal or shared couple theme settings
│   └── components/
│       ├── AuthPinGate.tsx                        # "Hôm nay ai đang mở bảng hẹn hò thế?" 2-partner avatar card + 4-digit PIN pad
│       ├── Preloader.tsx                          # 4-second storytelling intro (4 mascots toss hanging sign + Bezier logo flight + odometer)
│       ├── NavigationShell.tsx                    # 5-tab navigation with Squash & Stretch slidePill (M=1.3, scaleY=0.84)
│       ├── tab1-current/
│       │   ├── HangingSignsHero.tsx               # Up to 3 hanging signs carousel/stack + dual SVG strings + Three.js WebGL2 ribbon canvas
│       │   ├── LiveTimeline.tsx                   # Vertical timeline (.tl, .st) or Secret Lock Card (.brief) with auto-unlock at reveal_at
│       │   ├── CreateDateModal.tsx                # dialog.sheet form for Public/Secret date, Intimacy vibe, and multi-stage builder
│       │   └── RandomEventBanner.tsx              # Active challenge prompt (Selfie upload, Couple Question, Mini Challenge) + "🎲 Rút thẻ" button
│       ├── tab2-history/
│       │   └── CreatedDatesQueue.tsx              # Upcoming dates ordered by created_at with Edit/Delete & Secret blur guard
│       ├── tab3-memories/
│       │   ├── MemoriesArchive.tsx                # Completed dates Polaroid grid, average score badge, low-score dashed feedback box (.lbnote)
│       │   └── PostDateRatingSheet.tsx            # 1-10 rating slider (0.5 step) + mandatory low-score reason input (< 6.0)
│       ├── tab4-corner/
│       │   └── OurCornerView.tsx                  # 2 interactive Buddy cards (.bcard, bdBoing, speech bubble .bbub) + Love Statistics & feedback log
│       └── tab5-theme/
│           └── ThemeStudioView.tsx                # Palette presets + custom CSS vars, Mascot pack selector, Ribbon text, Font pair, Self vs Both toggle
└── tests/
    ├── time-and-validation.test.ts
    ├── secret-guard.test.ts
    ├── physics-and-ribbon.test.ts
    ├── random-events.test.ts
    ├── ratings-and-stats.test.ts
    └── theme-and-auth.test.ts
```

---

### Task 1: Project Scaffolding, Database Schema & Seed Data

**Files:**
- Create: `package.json`
- Create: `tsconfig.json`
- Create: `vitest.config.ts`
- Create: `supabase/migrations/20261107000000_init_couple_board.sql`
- Create: `supabase/seed.sql`
- Create: `src/types/domain.ts`

**Interfaces:**
- Consumes: none (foundational task)
- Produces:
  - `PartnerId = 'partner_a' | 'partner_b'`
  - `DateVisibility = 'public' | 'secret'`
  - `IntimacyLevel = 'serious' | 'relax' | 'chill' | 'cocktail' | 'travel' | 'spicy_30'`
  - `StageVibe = 'food' | 'move' | 'main' | 'chill' | 'surprise'`
  - `TimelinePhase = 'before' | 'during' | 'gap' | 'after'`
  - `RandomEventType = 'selfie' | 'question' | 'challenge'`
  - `TodoItem { id: string; text: string; doneByA: boolean; doneByB: boolean }`
  - `DateStage { id: string; dateId: string; sortOrder: number; startAt: string; endAt: string; title: string; vibe: StageVibe; locationName: string; mapUrl?: string; dresscode?: string; description?: string; todos: TodoItem[] }`
  - `DatePlan { id: string; creatorId: PartnerId; title: string; visibility: DateVisibility; revealAt: string | null; vibe: IntimacyLevel | null; status: 'scheduled' | 'active' | 'pending_rating' | 'archived'; createdAt: string; stages: DateStage[]; isLockedSecret?: boolean }`
  - `DateRating { id: string; dateId: string; partnerId: PartnerId; score: number; comment: string; lowScoreReason: string | null; createdAt: string }`
  - `ThemeConfig { palettePreset: 'warm_sun' | 'romantic_rose' | 'midnight_cocktail' | 'ocean_breeze' | 'custom'; customVars?: Record<'--bg' | '--card' | '--sun' | '--hot' | '--violet', string>; mascotPack: 'elements' | 'pets' | 'tarot'; ribbonText: string; fontPair: 'playful' | 'editorial' | 'rounded'; applyScope: 'self' | 'both'; lowScoreThreshold: number }`

- [ ] **Step 1: Initialize `package.json`, `tsconfig.json`, and `vitest.config.ts` in `Web/`**

Configure Next.js 15, React 19, TypeScript, Three.js `0.170.0`, `@supabase/supabase-js`, `resend`, and `vitest` with `@/*` path alias pointing to `./src/*`.

- [ ] **Step 2: Create `src/types/domain.ts` with all exported types and exact spec constants**

Include `INTIMACY_LABELS: Record<IntimacyLevel, string>` mapping:
- `'serious': 'Date nghiêm túc'`
- `'relax': 'Relax day'`
- `'chill': 'Chill day'`
- `'cocktail': 'Cocktail day'`
- `'travel': 'Du lịch'`
- `'spicy_30': '30 sắc thái'`
and `DEFAULT_LOW_SCORE_THRESHOLD = 6.0`.

- [ ] **Step 3: Create `supabase/migrations/20261107000000_init_couple_board.sql` and `supabase/seed.sql`**

Define tables `partners`, `dates`, `date_stages`, `random_events_bank`, `date_event_logs`, `date_ratings`, and `theme_settings`. Seed 2 partners (`partner_a`, `partner_b` with hashed 4-digit PINs, emails, avatars, and Buddy catchphrases) and 60 random events (10 per `IntimacyLevel` across `selfie`, `question`, `challenge`).

- [ ] **Step 4: Install dependencies and verify TypeScript compilation**

Run: `npm install && npx tsc --noEmit`
Expected: PASS with 0 errors.

- [ ] **Step 5: Commit**

```bash
git add package.json tsconfig.json vitest.config.ts src/types/domain.ts supabase/
git commit -m "feat: scaffold project, domain types, and supabase schema with seed data"
```

---

### Task 2: Timezone (`GMT+7`), Timeline Phase Resolver & Date Payload Validation

**Files:**
- Create: `src/lib/time.ts`
- Create: `src/lib/validation.ts`
- Test: `tests/time-and-validation.test.ts`

**Interfaces:**
- Consumes: `DatePlan`, `DateStage`, `TimelinePhase`, `DateVisibility`, `IntimacyLevel` from `src/types/domain.ts`
- Produces:
  - `resolveDateState(date: DatePlan, viewerId: PartnerId, nowMs: number): { isSecretLocked: boolean; phase: TimelinePhase; countdownTargetMs: number; activeStage: DateStage | null; nextStage: DateStage | null; stageProgressPct: number }`
  - `formatStageDuration(startIso: string, endIso: string): string` (e.g. `"18:30–20:30 · 2 giờ"`)
  - `selectHeroDates(dates: DatePlan[], nowMs: number): DatePlan[]` (returns up to 3 nearest non-archived dates sorted by first stage `startAt` ascending)
  - `validateDatePayload(input: CreateDateInput): { valid: boolean; errors: string[] }`

- [ ] **Step 1: Write the failing tests in `tests/time-and-validation.test.ts`**

```typescript
import { describe, it, expect } from 'vitest';
import { resolveDateState, formatStageDuration, selectHeroDates } from '@/lib/time';
import { validateDatePayload } from '@/lib/validation';

describe('Timeline Phase & Secret Countdown Resolution', () => {
  const sampleDate = {
    id: 'd1',
    creatorId: 'partner_a' as const,
    title: 'Date kỷ niệm tháng 11',
    visibility: 'secret' as const,
    revealAt: '2026-11-14T12:00:00+07:00',
    vibe: 'serious' as const,
    status: 'scheduled' as const,
    createdAt: '2026-11-07T10:00:00+07:00',
    stages: [
      {
        id: 's1', dateId: 'd1', sortOrder: 0,
        startAt: '2026-11-14T18:30:00+07:00',
        endAt: '2026-11-14T20:30:00+07:00',
        title: 'Ăn tối lãng mạn', vibe: 'food' as const,
        locationName: 'Quán X', todos: []
      },
      {
        id: 's2', dateId: 'd1', sortOrder: 1,
        startAt: '2026-11-14T21:00:00+07:00',
        endAt: '2026-11-14T22:30:00+07:00',
        title: 'Cocktail đêm', vibe: 'chill' as const,
        locationName: 'Bar Y', todos: []
      }
    ]
  };

  it('locks secret date for recipient before revealAt and targets revealAt for countdown', () => {
    const now = Date.parse('2026-11-14T10:00:00+07:00');
    const state = resolveDateState(sampleDate, 'partner_b', now);
    expect(state.isSecretLocked).toBe(true);
    expect(state.countdownTargetMs).toBe(Date.parse('2026-11-14T12:00:00+07:00'));
  });

  it('automatically unlocks at exact second now === revealAt and switches countdown to first stage startAt', () => {
    const now = Date.parse('2026-11-14T12:00:00+07:00');
    const state = resolveDateState(sampleDate, 'partner_b', now);
    expect(state.isSecretLocked).toBe(false);
    expect(state.phase).toBe('before');
    expect(state.countdownTargetMs).toBe(Date.parse('2026-11-14T18:30:00+07:00'));
  });

  it('computes during, gap, and after phases accurately', () => {
    const midStage1 = Date.parse('2026-11-14T19:30:00+07:00');
    const duringState = resolveDateState(sampleDate, 'partner_a', midStage1);
    expect(duringState.phase).toBe('during');
    expect(duringState.stageProgressPct).toBe(50);
    expect(duringState.activeStage?.id).toBe('s1');
    expect(duringState.nextStage?.id).toBe('s2');

    const inGap = Date.parse('2026-11-14T20:45:00+07:00');
    expect(resolveDateState(sampleDate, 'partner_a', inGap).phase).toBe('gap');

    const afterAll = Date.parse('2026-11-14T22:31:00+07:00');
    expect(resolveDateState(sampleDate, 'partner_a', afterAll).phase).toBe('after');
  });

  it('formats GMT+7 stage time range and duration in Vietnamese', () => {
    expect(formatStageDuration('2026-11-14T18:30:00+07:00', '2026-11-14T20:30:00+07:00'))
      .toBe('18:30–20:30 · 2 giờ');
  });

  it('rejects secret date when revealAt is after first stage startAt or stage endAt <= startAt', () => {
    const invalidReveal = validateDatePayload({
      title: 'Bí mật lỗi',
      visibility: 'secret',
      revealAt: '2026-11-14T19:00:00+07:00',
      vibe: 'serious',
      stages: [{
        title: 'Chặng 1', vibe: 'food', locationName: 'A',
        startAt: '2026-11-14T18:30:00+07:00', endAt: '2026-11-14T20:00:00+07:00'
      }]
    });
    expect(invalidReveal.valid).toBe(false);
    expect(invalidReveal.errors).toContain('Thời điểm mở khóa phải trước hoặc bằng giờ bắt đầu chặng đầu tiên');
  });

  it('selects at most 3 nearest unfinished dates for Hero hanging signs', () => {
    const many = [1, 2, 3, 4].map((n) => ({
      ...sampleDate,
      id: `d${n}`,
      stages: [{ ...sampleDate.stages[0], startAt: `2026-11-1${n}T18:30:00+07:00`, endAt: `2026-11-1${n}T20:30:00+07:00` }]
    }));
    const hero = selectHeroDates(many, Date.parse('2026-11-10T00:00:00+07:00'));
    expect(hero.map((d) => d.id)).toEqual(['d1', 'd2', 'd3']);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/time-and-validation.test.ts`
Expected: FAIL with module not found `@/lib/time`.

- [ ] **Step 3: Implement `src/lib/time.ts` and `src/lib/validation.ts`**

Use `Intl.DateTimeFormat('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', hour: '2-digit', minute: '2-digit', hour12: false })` in `formatStageDuration`, compute `isSecretLocked = date.visibility === 'secret' && viewerId !== date.creatorId && date.revealAt !== null && nowMs < Date.parse(date.revealAt)`, and enforce chronological stage validation in `validateDatePayload`.

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run tests/time-and-validation.test.ts`
Expected: PASS (6 passed).

- [ ] **Step 5: Commit**

```bash
git add src/lib/time.ts src/lib/validation.ts tests/time-and-validation.test.ts
git commit -m "feat: add GMT+7 timeline phase resolver and date payload validation"
```

---

### Task 3: Secret Date Server Redaction Guard & Date CRUD API Routes

**Files:**
- Create: `src/lib/secret-guard.ts`
- Create: `src/lib/auth.ts`
- Create: `src/lib/supabase.ts`
- Create: `src/app/api/auth/pin/route.ts`
- Create: `src/app/api/dates/route.ts`
- Create: `src/app/api/dates/[id]/route.ts`
- Create: `src/app/api/dates/[id]/stages/[stageId]/route.ts`
- Test: `tests/secret-guard.test.ts`

**Interfaces:**
- Consumes: `DatePlan`, `PartnerId` from `src/types/domain.ts`, `resolveDateState`, `validateDatePayload` from Task 2
- Produces:
  - `sanitizeDateForViewer(date: DatePlan, viewerId: PartnerId, nowMs: number): DatePlan`
  - `canMutateDate(date: DatePlan, actorId: PartnerId, nowMs: number): boolean`
  - `verifyPartnerPin(partnerId: PartnerId, pin: string, storedHash: string): boolean`
  - `createSessionToken(partnerId: PartnerId, secret: string): string`
  - `verifySessionToken(token: string, secret: string): PartnerId | null`

- [ ] **Step 1: Write the failing tests in `tests/secret-guard.test.ts`**

```typescript
import { describe, it, expect } from 'vitest';
import { sanitizeDateForViewer, canMutateDate } from '@/lib/secret-guard';
import { createSessionToken, verifySessionToken } from '@/lib/auth';

describe('Secret Date Server Redaction & Mutation Guard', () => {
  const secretDate = {
    id: 'sec-1',
    creatorId: 'partner_a' as const,
    title: 'Bất ngờ cầu hôn kỷ niệm',
    visibility: 'secret' as const,
    revealAt: '2026-11-20T18:00:00+07:00',
    vibe: 'spicy_30' as const,
    status: 'scheduled' as const,
    createdAt: '2026-11-07T12:00:00+07:00',
    stages: [{
      id: 'st-1', dateId: 'sec-1', sortOrder: 0,
      startAt: '2026-11-20T19:00:00+07:00', endAt: '2026-11-20T22:00:00+07:00',
      title: 'Rooftop Bí Mật', vibe: 'surprise' as const,
      locationName: 'Skybar 45F', dresscode: 'Đầm đen', description: 'Bí mật',
      todos: [{ id: 't1', text: 'Mang hoa', doneByA: false, doneByB: false }]
    }]
  };

  it('strips title, vibe, and stages when recipient views secret date before revealAt', () => {
    const beforeReveal = Date.parse('2026-11-20T17:59:59+07:00');
    const redacted = sanitizeDateForViewer(secretDate, 'partner_b', beforeReveal);
    expect(redacted.isLockedSecret).toBe(true);
    expect(redacted.title).toBe('Lịch Hẹn Bí Mật 🔒');
    expect(redacted.vibe).toBeNull();
    expect(redacted.stages).toEqual([]);
  });

  it('preserves full details for creator before revealAt and for recipient at/after revealAt', () => {
    const beforeReveal = Date.parse('2026-11-20T17:00:00+07:00');
    expect(sanitizeDateForViewer(secretDate, 'partner_a', beforeReveal).stages).toHaveLength(1);

    const atReveal = Date.parse('2026-11-20T18:00:00+07:00');
    const unlocked = sanitizeDateForViewer(secretDate, 'partner_b', atReveal);
    expect(unlocked.isLockedSecret).toBe(false);
    expect(unlocked.title).toBe('Bất ngờ cầu hôn kỷ niệm');
    expect(unlocked.stages[0].locationName).toBe('Skybar 45F');
  });

  it('forbids recipient from editing or deleting unrevealed secret date', () => {
    const beforeReveal = Date.parse('2026-11-20T17:00:00+07:00');
    expect(canMutateDate(secretDate, 'partner_b', beforeReveal)).toBe(false);
    expect(canMutateDate(secretDate, 'partner_a', beforeReveal)).toBe(true);
  });

  it('signs and verifies partner session token', () => {
    const token = createSessionToken('partner_a', 'test-secret-key');
    expect(verifySessionToken(token, 'test-secret-key')).toBe('partner_a');
    expect(verifySessionToken(token + 'tamper', 'test-secret-key')).toBeNull();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/secret-guard.test.ts`
Expected: FAIL with module not found `@/lib/secret-guard`.

- [ ] **Step 3: Implement `src/lib/secret-guard.ts`, `src/lib/auth.ts`, `src/lib/supabase.ts`, and API routes**

- `sanitizeDateForViewer` masks `title` to `'Lịch Hẹn Bí Mật 🔒'`, `vibe` to `null`, and `stages` to `[]` whenever `resolveDateState` reports `isSecretLocked === true` (keeping only `id`, `creatorId`, `visibility`, `revealAt`, `createdAt`, `status`, and first stage's `startAt` metadata if needed for sorting without leaking location/title).
- `canMutateDate` returns `true` if `date.visibility === 'public' || actorId === date.creatorId || (date.revealAt !== null && nowMs >= Date.parse(date.revealAt))`.
- Implement Next.js Route Handlers in `src/app/api/auth/pin/route.ts` and `src/app/api/dates/**` using `sanitizeDateForViewer` and `canMutateDate`.

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run tests/secret-guard.test.ts`
Expected: PASS (4 passed).

- [ ] **Step 5: Commit**

```bash
git add src/lib/secret-guard.ts src/lib/auth.ts src/lib/supabase.ts src/app/api/auth/ src/app/api/dates/ tests/secret-guard.test.ts
git commit -m "feat: enforce server-side secret date redaction, PIN auth, and date CRUD APIs"
```

---

### Task 4: Tactile Physics Engine (`sgStep`), Low-End `lite` Mode & 3D WebGL Ribbon Math

**Files:**
- Create: `src/lib/physics.ts`
- Create: `src/lib/ribbon-math.ts`
- Test: `tests/physics-and-ribbon.test.ts`

**Interfaces:**
- Consumes: none
- Produces:
  - `SpringSignState { x: number; y: number; vx: number; vy: number; r: number; vr: number; dragging: boolean }`
  - `rubber(delta: number, radius?: number): number`
  - `stepSignPhysics(state: SpringSignState, dtSec: number): SpringSignState` (uses exact Designathon constants: `vx += (-170 * x - 9 * vx) * dt`, `vy += (-190 * y - 10 * vy) * dt`)
  - `applyWindPush(state: SpringSignState, pointerVx: number, pointerVy: number): SpringSignState`
  - `PerfProfile { lite: boolean; antialias: boolean; ribbonSegments: 120 | 200; maxDpr: number; minFrameIntervalMs: number }`
  - `computePerfProfile(opts: { viewportWidth: number; coarsePointer: boolean; devicePixelRatio: number }): PerfProfile`
  - `evaluateLoopState(opts: { isHeroVisible: boolean; isDocumentHidden: boolean; reducedMotion: boolean; lite: boolean; busy: boolean; deltaMs: number }): { shouldKeepRaf: boolean; shouldDrawFrame: boolean }`
  - `fillRibbonSplineBuffer(controlPoints: Array<[number, number, number]>, targetBuffer: Float32Array, segments: number): void` (zero-allocation in-place writer)

- [ ] **Step 1: Write the failing tests in `tests/physics-and-ribbon.test.ts`**

```typescript
import { describe, it, expect } from 'vitest';
import {
  rubber,
  stepSignPhysics,
  computePerfProfile,
  evaluateLoopState
} from '@/lib/physics';
import { fillRibbonSplineBuffer } from '@/lib/ribbon-math';

describe('Tactile Sign Physics & Low-End Device Guarantee', () => {
  it('applies rubberband diminishing resistance as drag distance increases', () => {
    const near = rubber(20, 120);
    const far = rubber(240, 120);
    expect(near).toBeGreaterThan(15);
    expect(far).toBeLessThan(120);
  });

  it('converges displaced hanging sign back toward (0,0) with spring oscillation', () => {
    let s = { x: 45, y: 30, vx: 0, vy: 0, r: 8, vr: 0, dragging: false };
    for (let i = 0; i < 120; i++) {
      s = stepSignPhysics(s, 1 / 60);
    }
    expect(Math.abs(s.x)).toBeLessThan(0.5);
    expect(Math.abs(s.y)).toBeLessThan(0.5);
  });

  it('enables lite mode on mobile (<900px or coarse pointer) with 120 segments and DPR <= 1.5', () => {
    const mobile = computePerfProfile({ viewportWidth: 390, coarsePointer: true, devicePixelRatio: 3 });
    expect(mobile.lite).toBe(true);
    expect(mobile.antialias).toBe(false);
    expect(mobile.ribbonSegments).toBe(120);
    expect(mobile.maxDpr).toBe(1.5);

    const desktop = computePerfProfile({ viewportWidth: 1440, coarsePointer: false, devicePixelRatio: 2 });
    expect(desktop.lite).toBe(false);
    expect(desktop.antialias).toBe(true);
    expect(desktop.ribbonSegments).toBe(200);
  });

  it('halts RAF completely when Hero is offscreen, tab hidden, or reduced-motion idle, and throttles lite idle to 30fps', () => {
    expect(evaluateLoopState({
      isHeroVisible: false, isDocumentHidden: false, reducedMotion: false, lite: true, busy: false, deltaMs: 50
    }).shouldKeepRaf).toBe(false);

    expect(evaluateLoopState({
      isHeroVisible: true, isDocumentHidden: false, reducedMotion: true, lite: true, busy: false, deltaMs: 50
    }).shouldKeepRaf).toBe(false);

    // Lite idle at 16ms (< 30ms) keeps RAF alive but skips drawing frame
    const throttled = evaluateLoopState({
      isHeroVisible: true, isDocumentHidden: false, reducedMotion: false, lite: true, busy: false, deltaMs: 16
    });
    expect(throttled.shouldKeepRaf).toBe(true);
    expect(throttled.shouldDrawFrame).toBe(false);

    // Lite while dragging (busy = true) unlocks 60+ FPS immediately
    const dragging = evaluateLoopState({
      isHeroVisible: true, isDocumentHidden: false, reducedMotion: false, lite: true, busy: true, deltaMs: 16
    });
    expect(dragging.shouldDrawFrame).toBe(true);
  });

  it('writes Catmull-Rom spline vertices in-place into preallocated Float32Array without reallocation', () => {
    const buf = new Float32Array((120 + 1) * 3);
    fillRibbonSplineBuffer([[0, 0, 0], [50, 20, 0], [100, -10, 0], [150, 0, 0]], buf, 120);
    expect(buf[0]).toBeCloseTo(0);
    expect(buf[buf.length - 3]).toBeCloseTo(150);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/physics-and-ribbon.test.ts`
Expected: FAIL with module not found `@/lib/physics`.

- [ ] **Step 3: Implement `src/lib/physics.ts` and `src/lib/ribbon-math.ts`**

Implement `rubber(v, R = 120) = Math.sign(v) * R * (1 - Math.exp(-Math.abs(v) / R))`, `stepSignPhysics` using `vx += (-170 * x - 9 * vx) * dt` and `vy += (-190 * y - 10 * vy) * dt` plus angular torque `vr += (-180 * r - 8 * vr + vx * 0.35) * dt`, `computePerfProfile`, `evaluateLoopState`, and zero-allocation Catmull-Rom interpolation in `fillRibbonSplineBuffer` plus GLSL vertex/fragment shader strings (`RIBBON_VERTEX_SHADER`, `RIBBON_FRAGMENT_SHADER` supporting `uCut`, `uColor`, and dark-mode uniform updates).

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run tests/physics-and-ribbon.test.ts`
Expected: PASS (5 passed).

- [ ] **Step 5: Commit**

```bash
git add src/lib/physics.ts src/lib/ribbon-math.ts tests/physics-and-ribbon.test.ts
git commit -m "feat: implement spring physics solver, adaptive lite mode, and zero-alloc ribbon spline math"
```

---

### Task 5: Global Tactile Styling, Preloader, PIN Gate, 5-Tab Shell & Tab 1–2 Views

**Files:**
- Create: `src/app/globals.css`
- Create: `src/app/layout.tsx`
- Create: `src/components/AuthPinGate.tsx`
- Create: `src/components/Preloader.tsx`
- Create: `src/components/NavigationShell.tsx`
- Create: `src/components/tab1-current/HangingSignsHero.tsx`
- Create: `src/components/tab1-current/LiveTimeline.tsx`
- Create: `src/components/tab1-current/CreateDateModal.tsx`
- Create: `src/components/tab2-history/CreatedDatesQueue.tsx`

**Interfaces:**
- Consumes: `stepSignPhysics`, `computePerfProfile`, `evaluateLoopState`, `fillRibbonSplineBuffer` from Task 4; `resolveDateState`, `formatStageDuration`, `selectHeroDates`, `validateDatePayload` from Task 2
- Produces:
  - `computeSlidePillTransform(fromRect: DOMRect, toRect: DOMRect, progress: number): { x: number; width: number; scaleX: number; scaleY: number }` (Squash & Stretch `M = 1.3`, `scaleY = 0.84` at `progress = 0.5`)
  - Interactive UI components for PIN Auth, Storytelling Preloader, 5-Tab Navigation Shell, Tab 1 (Hanging Signs + Live Timeline + Secret Lock `.brief` + Create Date Modal), and Tab 2 (Created Dates Queue sorted by `createdAt`).

- [ ] **Step 1: Add Squash & Stretch pill unit test in `tests/physics-and-ribbon.test.ts`**

```typescript
import { computeSlidePillTransform } from '@/lib/physics';

it('stretches tab pill horizontally (1.3x) and squashes vertically (0.84x) at mid-flight', () => {
  const from = { left: 0, width: 100 } as DOMRect;
  const to = { left: 200, width: 100 } as DOMRect;
  const mid = computeSlidePillTransform(from, to, 0.5);
  expect(mid.scaleX).toBeCloseTo(1.3, 1);
  expect(mid.scaleY).toBeCloseTo(0.84, 2);
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/physics-and-ribbon.test.ts`
Expected: FAIL with `computeSlidePillTransform is not exported`.

- [ ] **Step 3: Export `computeSlidePillTransform` in `src/lib/physics.ts` and implement the CSS tokens and Tab 1–2 components**

- `src/app/globals.css`: Define `--bg: #F6F1E4`, `--card: #FFFCF3`, `--ink: #221429`, `--sun: #FFD366`, `--hot: #FC322A`, `--violet: #7F5BFD`, dark mode overrides (`#1A1220`), `tabular-nums`, `.signwrap`, `.sign`, `.eye.l`, `.eye.r`, `.tl`, `.st`, `.pin`, `.brief`, and `dialog.sheet`.
- `HangingSignsHero.tsx`: Renders up to 3 hanging signs (`[Hẹn #1] [Hẹn #2] [Hẹn #3]` selector + mobile `scroll-snap`), binds pointer drag + wind hover to `stepSignPhysics`, updates dual `<svg class="strings">` lines from eyelet bounding rects, and mounts the Three.js `OrthographicCamera` WebGL2 ribbon canvas governed by `IntersectionObserver` + `visibilitychange` + `evaluateLoopState`.
- `LiveTimeline.tsx`: When `isSecretLocked` is true, renders the locked `.brief` card (*"Kế hoạch đang được giữ kín — Mở khóa lúc HH:MM, Ngày DD/MM"*) and runs a 1-second timer that automatically triggers the unlock animation at `now >= revealAt`. When unlocked, renders vertical stages with `past`/`now` (`.pin` + *"Hai đứa đang ở đây"* tilted `-2deg`)/`next` badges, Google Maps button, Dresscode pill, and expandable *"Xem việc cần làm"* (`.more` -> `bounceOpen` checkboxes).
- `CreatedDatesQueue.tsx` (Tab 2): Lists all non-archived upcoming dates ordered by `createdAt` descending. Public dates allow both partners to Edit/Delete; Secret dates before `revealAt` allow full Edit/Delete for `creatorId` while masking details and disabling Edit for the recipient.

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run tests/physics-and-ribbon.test.ts`
Expected: PASS (6 passed).

- [ ] **Step 5: Commit**

```bash
git add src/lib/physics.ts src/app/globals.css src/app/layout.tsx src/components/ tests/physics-and-ribbon.test.ts
git commit -m "feat: build tactile CSS system, preloader, 3 hanging signs hero, live timeline, and tab 2 queue"
```

---

### Task 6: In-Date Random Events Engine, Email (Resend) & Web Push Notifications

**Files:**
- Create: `src/lib/random-events.ts`
- Create: `src/lib/notifications.ts`
- Create: `public/sw.js`
- Create: `src/app/api/dates/[id]/events/route.ts`
- Create: `src/components/tab1-current/RandomEventBanner.tsx`
- Test: `tests/random-events.test.ts`

**Interfaces:**
- Consumes: `IntimacyLevel`, `RandomEventType`, `DatePlan`, `PartnerId` from `src/types/domain.ts`
- Produces:
  - `RandomEventCard { id: string; level: IntimacyLevel; type: RandomEventType; promptText: string }`
  - `DateEventLog { id: string; dateId: string; eventId: string; type: RandomEventType; promptText: string; mediaUrl?: string; answerText?: string; completedAt: string }`
  - `pickRandomEvent(bank: RandomEventCard[], level: IntimacyLevel, alreadyDrawnIds: string[], rng?: () => number): RandomEventCard`
  - `computeStageMidpointTriggerMs(stageStartIso: string, stageEndIso: string): number`
  - `buildNewDateEmailPayload(date: DatePlan, recipientEmail: string, appUrl: string): { to: string; subject: string; html: string }`

- [ ] **Step 1: Write the failing tests in `tests/random-events.test.ts`**

```typescript
import { describe, it, expect } from 'vitest';
import { pickRandomEvent, computeStageMidpointTriggerMs } from '@/lib/random-events';
import { buildNewDateEmailPayload } from '@/lib/notifications';

describe('In-Date Random Events & Notification Payloads', () => {
  const bank = [
    { id: 'e1', level: 'serious' as const, type: 'question' as const, promptText: 'Câu hỏi sâu sắc 1' },
    { id: 'e2', level: 'serious' as const, type: 'selfie' as const, promptText: 'Chụp selfie cụng ly' },
    { id: 'e3', level: 'spicy_30' as const, type: 'challenge' as const, promptText: 'Nhìn mắt nhau 30s' }
  ];

  it('filters by date intimacy level and excludes already drawn event IDs until pool exhausted', () => {
    const picked = pickRandomEvent(bank, 'serious', ['e1'], () => 0);
    expect(picked.id).toBe('e2');

    // When all 'serious' events were already drawn, resets exclusion for that level
    const recycled = pickRandomEvent(bank, 'serious', ['e1', 'e2'], () => 0);
    expect(['e1', 'e2']).toContain(recycled.id);
  });

  it('computes midpoint trigger timestamp for each main stage', () => {
    const mid = computeStageMidpointTriggerMs('2026-11-14T18:00:00+07:00', '2026-11-14T20:00:00+07:00');
    expect(mid).toBe(Date.parse('2026-11-14T19:00:00+07:00'));
  });

  it('redacts details in email notification when date is Secret vs Public', () => {
    const secretDate = {
      id: 'd-sec', creatorId: 'partner_a' as const, title: 'Đi Đà Lạt bí mật',
      visibility: 'secret' as const, revealAt: '2026-11-14T08:00:00+07:00',
      vibe: 'travel' as const, status: 'scheduled' as const, createdAt: '2026-11-07T00:00:00+07:00',
      stages: [{ id: 's1', dateId: 'd-sec', sortOrder: 0, startAt: '2026-11-14T10:00:00+07:00', endAt: '2026-11-14T12:00:00+07:00', title: 'Sân bay', vibe: 'move' as const, locationName: 'Tân Sơn Nhất', todos: [] }]
    };

    const secretMail = buildNewDateEmailPayload(secretDate, 'b@couple.vn', 'https://couple.app');
    expect(secretMail.html).not.toContain('Đi Đà Lạt bí mật');
    expect(secretMail.html).not.toContain('Tân Sơn Nhất');
    expect(secretMail.html).toContain('08:00');

    const publicMail = buildNewDateEmailPayload({ ...secretDate, visibility: 'public' }, 'b@couple.vn', 'https://couple.app');
    expect(publicMail.html).toContain('Đi Đà Lạt bí mật');
    expect(publicMail.html).toContain('Du lịch');
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/random-events.test.ts`
Expected: FAIL with module not found `@/lib/random-events`.

- [ ] **Step 3: Implement `src/lib/random-events.ts`, `src/lib/notifications.ts`, `public/sw.js`, API route, and `RandomEventBanner.tsx`**

- `pickRandomEvent`: Filters `bank` by `level`, removes IDs in `alreadyDrawnIds`, and falls back to full `level` list if all have been drawn.
- `buildNewDateEmailPayload`: Generates warm HTML email for Resend; for `'secret'` dates, hides title, vibe, and stages, showing only the `revealAt` time in `Asia/Ho_Chi_Minh` and countdown CTA link.
- `RandomEventBanner.tsx`: Renders during `phase === 'during'`, supports `"🎲 Rút thẻ tương tác ngẫu nhiên"` button, handles selfie file upload to Supabase Storage (`type === 'selfie'`), text/note submission (`type === 'question'`), and one-tap completion (`type === 'challenge'`).

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run tests/random-events.test.ts`
Expected: PASS (3 passed).

- [ ] **Step 5: Commit**

```bash
git add src/lib/random-events.ts src/lib/notifications.ts public/sw.js src/app/api/dates/[id]/events/ src/components/tab1-current/RandomEventBanner.tsx tests/random-events.test.ts
git commit -m "feat: add intimacy-matched random events engine, Resend email builder, and web push SW"
```

---

### Task 7: Post-Date Ratings, Mandatory Low-Score Reason (`< 6.0`), Tab 3 (Memories) & Tab 4 (Our Corner)

**Files:**
- Create: `src/lib/ratings.ts`
- Create: `src/app/api/dates/[id]/ratings/route.ts`
- Create: `src/components/tab3-memories/PostDateRatingSheet.tsx`
- Create: `src/components/tab3-memories/MemoriesArchive.tsx`
- Create: `src/components/tab4-corner/OurCornerView.tsx`
- Test: `tests/ratings-and-stats.test.ts`

**Interfaces:**
- Consumes: `DateRating`, `DatePlan`, `PartnerId`, `IntimacyLevel`, `DEFAULT_LOW_SCORE_THRESHOLD` from `src/types/domain.ts`
- Produces:
  - `validateRatingInput(input: { score: number; comment: string; lowScoreReason?: string | null }, threshold?: number): { valid: boolean; error?: string }`
  - `summarizeDateRatings(ratings: DateRating[], threshold?: number): { partnerAScore: number | null; partnerBScore: number | null; averageScore: number | null; isComplete: boolean; publicLowScoreReasons: Array<{ partnerId: PartnerId; score: number; reason: string }> }`
  - `computeCoupleStats(archivedDates: DatePlan[], allRatings: DateRating[], relationshipStartIso: string, nowMs: number, threshold?: number): { daysTogether: number; completedDatesCount: number; overallHappinessAvg: number | null; favoriteVibe: IntimacyLevel | null; recentLowScoreNotes: Array<{ dateTitle: string; partnerId: PartnerId; score: number; reason: string }> }`

- [ ] **Step 1: Write the failing tests in `tests/ratings-and-stats.test.ts`**

```typescript
import { describe, it, expect } from 'vitest';
import { validateRatingInput, summarizeDateRatings, computeCoupleStats } from '@/lib/ratings';

describe('Post-Date Ratings & Mandatory Low-Score Feedback Rule', () => {
  it('blocks rating submission when score < 6.0 and lowScoreReason is missing or whitespace', () => {
    expect(validateRatingInput({ score: 5.5, comment: 'Hơi buồn', lowScoreReason: '   ' }, 6.0)).toEqual({
      valid: false,
      error: 'Bắt buộc nhập lý do chưa hài lòng khi chấm dưới 6.0 điểm'
    });

    expect(validateRatingInput({ score: 5.5, comment: 'Ồn', lowScoreReason: 'Quán quá ồn, phục vụ chậm' }, 6.0)).toEqual({
      valid: true
    });

    expect(validateRatingInput({ score: 6.0, comment: 'Ổn áp', lowScoreReason: null }, 6.0)).toEqual({
      valid: true
    });
  });

  it('computes exact mean score (A + B) / 2 only when both partners have rated and surfaces public low-score reasons', () => {
    const single = summarizeDateRatings([
      { id: 'r1', dateId: 'd1', partnerId: 'partner_a', score: 8.5, comment: 'Vui', lowScoreReason: null, createdAt: '' }
    ]);
    expect(single.isComplete).toBe(false);
    expect(single.averageScore).toBeNull();

    const both = summarizeDateRatings([
      { id: 'r1', dateId: 'd1', partnerId: 'partner_a', score: 8.5, comment: 'Vui', lowScoreReason: null, createdAt: '' },
      { id: 'r2', dateId: 'd1', partnerId: 'partner_b', score: 5.5, comment: 'Mệt', lowScoreReason: 'Di chuyển xa dưới trời mưa', createdAt: '' }
    ]);
    expect(both.isComplete).toBe(true);
    expect(both.averageScore).toBe(7.0);
    expect(both.publicLowScoreReasons).toEqual([
      { partnerId: 'partner_b', score: 5.5, reason: 'Di chuyển xa dưới trời mưa' }
    ]);
  });

  it('aggregates Our Corner love statistics and favorite intimacy vibe', () => {
    const dates = [
      { id: 'd1', creatorId: 'partner_a' as const, title: 'Date 1', visibility: 'public' as const, revealAt: null, vibe: 'chill' as const, status: 'archived' as const, createdAt: '', stages: [] },
      { id: 'd2', creatorId: 'partner_b' as const, title: 'Date 2', visibility: 'public' as const, revealAt: null, vibe: 'chill' as const, status: 'archived' as const, createdAt: '', stages: [] }
    ];
    const ratings = [
      { id: '1', dateId: 'd1', partnerId: 'partner_a' as const, score: 9, comment: '', lowScoreReason: null, createdAt: '' },
      { id: '2', dateId: 'd1', partnerId: 'partner_b' as const, score: 8, comment: '', lowScoreReason: null, createdAt: '' },
      { id: '3', dateId: 'd2', partnerId: 'partner_a' as const, score: 5, comment: '', lowScoreReason: 'Quên đặt bàn trước', createdAt: '' },
      { id: '4', dateId: 'd2', partnerId: 'partner_b' as const, score: 7, comment: '', lowScoreReason: null, createdAt: '' }
    ];
    const stats = computeCoupleStats(dates, ratings, '2026-01-01T00:00:00+07:00', Date.parse('2026-11-07T00:00:00+07:00'));
    expect(stats.completedDatesCount).toBe(2);
    expect(stats.overallHappinessAvg).toBe(7.25);
    expect(stats.favoriteVibe).toBe('chill');
    expect(stats.recentLowScoreNotes[0].reason).toBe('Quên đặt bàn trước');
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/ratings-and-stats.test.ts`
Expected: FAIL with module not found `@/lib/ratings`.

- [ ] **Step 3: Implement `src/lib/ratings.ts`, API route, `PostDateRatingSheet.tsx`, `MemoriesArchive.tsx`, and `OurCornerView.tsx`**

- `validateRatingInput`: Validates `score >= 1.0 && score <= 10.0 && (score * 2) % 1 === 0`, and if `score < threshold`, requires `Boolean(lowScoreReason && lowScoreReason.trim().length > 0)`.
- `MemoriesArchive.tsx` (Tab 3): Polaroid selfie frame tilted slightly, Display-font `averageScore` + individual partner scores, dashed `.lbnote` box for any `publicLowScoreReasons`, and detail sheet showing full timeline + random event photos/answers + post-date photo upload.
- `OurCornerView.tsx` (Tab 4): 2 interactive Buddy cards (`.bcard`) with `bdBoing` bounce, decorative frame overlay, and editable speech bubble (`.bbub`), plus the Love Statistics dashboard and recent low-score improvement notes.

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run tests/ratings-and-stats.test.ts`
Expected: PASS (3 passed).

- [ ] **Step 5: Commit**

```bash
git add src/lib/ratings.ts src/app/api/dates/[id]/ratings/ src/components/tab3-memories/ src/components/tab4-corner/ tests/ratings-and-stats.test.ts
git commit -m "feat: implement post-date ratings, mandatory low-score reason, memories archive, and our corner"
```

---

### Task 8: Tab 5 Theme & Style Studio, Main App Shell Integration & End-to-End Verification

**Files:**
- Create: `src/lib/theme.ts`
- Create: `src/app/api/theme/route.ts`
- Create: `src/components/tab5-theme/ThemeStudioView.tsx`
- Modify: `src/app/page.tsx`
- Test: `tests/theme-and-auth.test.ts`

**Interfaces:**
- Consumes: `ThemeConfig`, `PartnerId` from `src/types/domain.ts`, all Tab 1–4 components
- Produces:
  - `resolveThemeVariables(config: ThemeConfig): Record<string, string>` (maps palette presets `warm_sun`, `romantic_rose`, `midnight_cocktail`, `ocean_breeze`, or `custom` + font pairs `playful`, `editorial`, `rounded` to CSS variables and WebGL shader uniform hex colors)
  - `ThemeStudioView` component and integrated 5-tab `src/app/page.tsx` with Supabase Realtime subscription (`dates`, `date_stages`, `date_event_logs`, `date_ratings`, `theme_settings`).

- [ ] **Step 1: Write the failing test in `tests/theme-and-auth.test.ts`**

```typescript
import { describe, it, expect } from 'vitest';
import { resolveThemeVariables } from '@/lib/theme';

describe('Theme & Style Studio Resolver', () => {
  it('maps Warm Sun & Paper default preset and Playful font pair to exact Designathon CSS tokens', () => {
    const vars = resolveThemeVariables({
      palettePreset: 'warm_sun',
      mascotPack: 'elements',
      ribbonText: 'ANH ♥ EM  ✦  OUR DATE BOARD',
      fontPair: 'playful',
      applyScope: 'both',
      lowScoreThreshold: 6.0
    });
    expect(vars['--bg']).toBe('#F6F1E4');
    expect(vars['--sun']).toBe('#FFD366');
    expect(vars['--hot']).toBe('#FC322A');
    expect(vars['--violet']).toBe('#7F5BFD');
    expect(vars['--font-display']).toContain('Patrick Hand');
  });

  it('overrides preset colors when palettePreset is custom', () => {
    const vars = resolveThemeVariables({
      palettePreset: 'custom',
      customVars: { '--bg': '#FFF0F5', '--card': '#FFFFFF', '--sun': '#FFB6C1', '--hot': '#FF1493', '--violet': '#8A2BE2' },
      mascotPack: 'pets',
      ribbonText: 'CUSTOM RIBBON',
      fontPair: 'editorial',
      applyScope: 'self',
      lowScoreThreshold: 6.5
    });
    expect(vars['--bg']).toBe('#FFF0F5');
    expect(vars['--font-display']).toContain('Fraunces');
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/theme-and-auth.test.ts`
Expected: FAIL with module not found `@/lib/theme`.

- [ ] **Step 3: Implement `src/lib/theme.ts`, `src/app/api/theme/route.ts`, `ThemeStudioView.tsx`, and wire `src/app/page.tsx`**

- `src/lib/theme.ts`: Resolves the 4 palette presets (`warm_sun`, `romantic_rose`, `midnight_cocktail`, `ocean_breeze`) + custom overrides, the 3 mascot packs (`elements`, `pets`, `tarot`), the 3 font pairs (`playful`, `editorial`, `rounded`), 3D ribbon text, low-score threshold setting, and `'self'` (`localStorage` only) vs `'both'` (persisted to Supabase `theme_settings` + broadcast via Realtime).
- `src/app/page.tsx`: Connects `AuthPinGate`, `Preloader`, `NavigationShell`, and all 5 tabs (`HangingSignsHero` + `LiveTimeline`, `CreatedDatesQueue`, `MemoriesArchive`, `OurCornerView`, `ThemeStudioView`).

- [ ] **Step 4: Run full test suite and production build check**

Run: `npx vitest run && npm run build`
Expected: All 5 test suites PASS and Next.js production build succeeds cleanly.

- [ ] **Step 5: Commit**

```bash
git add src/lib/theme.ts src/app/api/theme/ src/components/tab5-theme/ src/app/page.tsx tests/theme-and-auth.test.ts
git commit -m "feat: add theme studio, realtime sync, and complete 5-tab couple date board"
```
