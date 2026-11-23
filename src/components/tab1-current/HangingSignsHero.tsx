'use client';

import React, { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import gsap from 'gsap';
import {
  applyWindPush,
  computePerfProfile,
  evaluateLoopState,
  rubber,
  SpringSignState,
  stepSignPhysics,
} from '@/lib/physics';
import { catmullRomToSvgPath, ribbonPoints } from '@/lib/ribbon-math';
import { registerHeroHandoff } from '@/lib/hero-handoff';
import type { RibbonPoint } from '@/lib/silk-ribbon';
import { SilkRibbon, type SilkRibbonHandle } from '@/components/silk/SilkRibbon';
import type { RibbonTipCallback, SilkWeave } from '@/components/silk/silk-renderer';
import { velvetTokens } from '@/components/silk/velvet-tile';
import {
  formatCountdownParts,
  formatVnDateTime,
  getFirstStageStartMs,
  ResolvedDateState,
  resolveDateState,
} from '@/lib/time';
import { DatePlan, INTIMACY_LABELS, PartnerId } from '@/types/domain';
import { WorldFrame } from '@/components/WorldFrame';
import { CoupleArt, CoupleArtKey } from '@/components/CoupleArt';
import { useArtStyle } from '@/components/ArtWorldProvider';
import { Kakimoji } from '@/components/manga/Kakimoji';
import { MangaInk } from '@/components/manga/MangaInk';
import { BOARD_GROMMET_X, boardGrommets } from '@/lib/manga-ink';
import { burstHearts } from '@/lib/hearts';
import { MangaBoardFace, MangaChapter, MangaSplashArt, MangaSplashPaper, mangaChapters, type CoverPartners } from './MangaTitlePage';
import { GothicHero, GothicHeroArt } from '@/components/gothic/GothicHero';
import { computeGothicDrop } from '@/components/gothic/drop';
import { cachedThornWave, sampleSvgThorns, thornPath, wave as thornWave } from '@/components/gothic/thorns';
import { gothicSound } from '@/components/gothic/sound';
import { gothicEase, petalBurst, reducedMotion as gothicReducedMotion } from '@/components/gothic/motion';
import type { ShedPetals } from '@/components/gothic/Petals';
import { gothicDateParts } from '@/lib/gothic-lore';
import { computeGothicRibbonLayout, GOTHIC_HOME_HEM } from '@/lib/gothic-ribbon';
import { gothicWorld } from '@/worlds/gothic/world';

interface HangingSignsHeroProps {
  heroDates: DatePlan[];
  selectedDateId: string;
  onSelectDateId: (id: string) => void;
  viewerId: PartnerId;
  ribbonText: string;
  nowMs: number;
  onRateDateClick?: (date: DatePlan) => void;
  onCreateDateClick?: () => void;
  coupleDates?: DatePlan[];
  partners?: CoverPartners;
  onGothicBloomKey?: (key: string | null) => void;
  hideGothicMoment?: boolean;
  gothicDropDateId?: string | null;
  onGothicDropDone?: () => void;
}

const MAX_SIGNS = 3;
const EYE_INSET_X = 36;
const EYE_Y = 18;
const NAIL_INSET = BOARD_GROMMET_X + 5;
const RIBBON_REPEATS = 8;
const gothicRibbon = {
  '--gothic-silk-base': `var(${gothicWorld.silk.base})`,
  '--gothic-silk-edge': `var(${gothicWorld.silk.edge})`,
} as React.CSSProperties;
const emptyVine = thornPath(thornWave([10, 0], [10, 70], 2.5, 1.2), { steps: 24, every: 4, len: 3.6 });

interface SignBox {
  w: number;
  h: number;
  top: number;
  grommets?: ReturnType<typeof boardGrommets>;
}

const restState = (): SpringSignState => ({ x: 0, y: 0, vx: 0, vy: 0, r: 0, vr: 0, dragging: false });

function measureGothicRibbon(heroEl: HTMLDivElement, ribbonLayer: HTMLDivElement | null, gothicRoom: number) {
  const heroW = heroEl.clientWidth;
  const heroH = heroEl.clientHeight;
  const ribbonW = ribbonLayer?.clientWidth || heroW;
  const ribbonWidth = ribbonW < 600 ? 36 : 52;
  const hr = typeof heroEl.getBoundingClientRect === 'function' ? heroEl.getBoundingClientRect() : null;
  const ribbonRect = typeof ribbonLayer?.getBoundingClientRect === 'function'
    ? ribbonLayer.getBoundingClientRect()
    : null;
  const imgEl = typeof heroEl.querySelector === 'function'
    ? heroEl.querySelector<HTMLImageElement>('.gothic-hero-art img')
    : null;
  // Measure the hem from layout (offsetTop/offsetHeight inside the art box), never from the painting's
  // on-screen rect: its scroll-driven parallax `translate` would push the hem, and the room, down by
  // up to a third of the painting whenever a re-measure happens while the page is scrolled.
  const artEl = imgEl?.offsetParent as HTMLElement | null | undefined;
  const ar = artEl && typeof artEl.getBoundingClientRect === 'function' ? artEl.getBoundingClientRect() : null;
  const baseHeroH = Math.max(0, heroH - gothicRoom);
  const hemY = hr && ar && imgEl && imgEl.offsetHeight > 0
    ? (ar.top - hr.top) + imgEl.offsetTop + GOTHIC_HOME_HEM * imgEl.offsetHeight
    : baseHeroH * 0.72;

  const namesEl = typeof heroEl.querySelector === 'function'
    ? heroEl.querySelector<HTMLElement>('.gothic-hero-names')
    : null;
  let namesTopBase = NaN;
  let namesSpan: { left: number; right: number } | null = null;
  if (namesEl && hr && hr.width > 0) {
    const nr = namesEl.getBoundingClientRect();
    if (nr.width > 0) {
      namesTopBase = (nr.top - hr.top) - gothicRoom;
      let spanLeft = nr.left;
      let spanRight = nr.right;
      if (typeof document !== 'undefined' && typeof document.createRange === 'function') {
        try {
          const range = document.createRange();
          range.selectNodeContents(namesEl);
          const rr = range.getBoundingClientRect?.();
          if (rr && rr.width > 0) {
            spanLeft = rr.left;
            spanRight = rr.right;
          }
        } catch {
          // Fall back to element rect when Range measurement is unavailable.
        }
      }
      const originX = ribbonRect && ribbonRect.width > 0 ? ribbonRect.left : hr.left;
      namesSpan = { left: spanLeft - originX, right: spanRight - originX };
    }
  }

  const gLayout = computeGothicRibbonLayout({
    heroW: ribbonW,
    heroH: baseHeroH,
    ribbonWidth,
    hemY,
    namesTopBase,
    namesSpan,
  });
  return { ribbonW, ribbonWidth, gLayout };
}

export function HangingSignsHero({
  heroDates,
  selectedDateId,
  onSelectDateId,
  viewerId,
  ribbonText,
  nowMs,
  onRateDateClick,
  onCreateDateClick,
  coupleDates,
  partners,
  onGothicBloomKey,
  hideGothicMoment,
  gothicDropDateId,
  onGothicDropDone,
}: HangingSignsHeroProps) {
  const artStyle = useArtStyle();
  const anime = artStyle === 'anime';
  const gothic = artStyle === 'gothic';
  const chapters = useMemo(() => anime ? mangaChapters(coupleDates) : undefined, [anime, coupleDates]);
  const ribbonId = useId().replace(/:/g, '');
  const heroRef = useRef<HTMLDivElement | null>(null);
  const railRef = useRef<HTMLDivElement | null>(null);
  const signRefs = useRef<Array<HTMLDivElement | null>>([]);
  const stringRefs = useRef<Array<[SVGPathElement | null, SVGPathElement | null]>>(
    Array.from({ length: MAX_SIGNS }, () => [null, null])
  );
  const ribbonOutlineRef = useRef<SVGPathElement | null>(null);
  const ribbonLayerRef = useRef<HTMLDivElement | null>(null);
  const silkRef = useRef<SilkRibbonHandle | null>(null);
  const ribbonPathRef = useRef<RibbonPoint[]>(Array.from({ length: 5 }, () => [0, 0, 0]));
  const [silkWidth, setSilkWidth] = useState(() =>
    gothic ? (typeof window !== 'undefined' && window.innerWidth < 600 ? 36 : 52) : 64
  );
  const restoreRibbonRef = useRef<() => void>(() => {});
  const ribbonBodyRef = useRef<SVGPathElement | null>(null);
  const velvetThornsRef = useRef<SVGPathElement | null>(null);
  const ribbonTextRef = useRef<SVGTextPathElement | null>(null);
  const artRefs = useRef<Array<HTMLImageElement | null>>([null, null]);
  const shedPetals = useRef<ShedPetals>(null);

  const springs = useRef<SpringSignState[]>(Array.from({ length: MAX_SIGNS }, restState));
  const boxes = useRef<SignBox[]>(Array.from({ length: MAX_SIGNS }, () => ({ w: 0, h: 0, top: 0 })));
  const drag = useRef({
    index: -1,
    originX: 0,
    originY: 0,
    lastX: 0,
    lastY: 0,
    lastT: 0,
    velX: 0,
    velY: 0,
    travel: 0,
  });
  const ensureLoopRef = useRef<() => void>(() => {});
  const drawSignRef = useRef<(i: number, dt?: number) => void>(() => {});
  const droppingIndexRef = useRef<number>(-1);
  const lastTap = useRef({ i: -1, t: 0 });
  const reducedMotionRef = useRef(false);
  const heldRef = useRef(false);

  const selectedIndex = Math.max(
    0,
    heroDates.findIndex((d) => d.id === selectedDateId)
  );
  const selectedIndexRef = useRef(selectedIndex);
  selectedIndexRef.current = selectedIndex;

  // Watch secret dates flip from locked to open while the board is on screen.
  const lockedRef = useRef<Record<string, boolean>>({});
  const [justUnlocked, setJustUnlocked] = useState<string | null>(null);
  const lockSignature = heroDates
    .map((d) => `${d.id}:${resolveDateState(d, viewerId, nowMs).isSecretLocked ? 1 : 0}`)
    .join('|');
  useEffect(() => {
    let opened: string | null = null;
    for (const d of heroDates) {
      const locked = resolveDateState(d, viewerId, nowMs).isSecretLocked;
      if (lockedRef.current[d.id] === true && !locked) opened = d.id;
      lockedRef.current[d.id] = locked;
    }
    if (!opened) return;
    setJustUnlocked(opened);
    const i = heroDates.findIndex((d) => d.id === opened);
    if (i >= 0 && !reducedMotionRef.current) {
      springs.current[i] = { ...springs.current[i], vy: -420, vr: 90 };
      ensureLoopRef.current();
    }
    const t = setTimeout(() => setJustUnlocked(null), 1200);
    return () => clearTimeout(t);
    // lockSignature captures every lock change; heroDates/nowMs are read fresh inside.
  }, [lockSignature]);

  // Set `--gothic-ribbon-room` before the first paint so reloads without the intro do not jump.
  useLayoutEffect(() => {
    const heroEl = heroRef.current;
    if (!heroEl) return;
    if (!gothic) {
      if (heroEl.style.getPropertyValue?.('--gothic-ribbon-room')) {
        heroEl.style.removeProperty?.('--gothic-ribbon-room');
      }
      return;
    }
    const currentRoom = parseFloat(heroEl.style.getPropertyValue?.('--gothic-ribbon-room') || '') || 0;
    const { gLayout } = measureGothicRibbon(heroEl, ribbonLayerRef.current, currentRoom);
    if (Math.abs(gLayout.room - currentRoom) >= 1) {
      heroEl.style.setProperty('--gothic-ribbon-room', `${gLayout.room}px`);
    }
  }, [heroDates.length, gothic]);

  // One rAF loop drives every sign, its strings, and the ribbon.
  useEffect(() => {
    const heroEl = heroRef.current;
    if (!heroEl) return;

    const perf = computePerfProfile({
      viewportWidth: window.innerWidth,
      coarsePointer: window.matchMedia('(pointer: coarse)').matches,
      devicePixelRatio: window.devicePixelRatio || 1,
    });
    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    let reducedMotion = gothic ? gothicReducedMotion() : motionQuery.matches;
    reducedMotionRef.current = reducedMotion;

    let heroW = heroEl.clientWidth;
    let heroH = heroEl.clientHeight;
    // SVG and canvas share one full-bleed CSS-pixel coordinate space.
    let ribbonW = heroW;
    let ribbonWidth = 64;
    let ribbonUnit = 0;
    let isVisible = true;
    const lastAngles = Array.from({ length: MAX_SIGNS }, () => 0);
    let gothicBend: [number, number, number, number, number] = [0, 0, 0, 0, 0];
    let gothicRoom = gothic
      ? parseFloat(heroEl.style.getPropertyValue?.('--gothic-ribbon-room') || '') || 0
      : 0;

    const measure = () => {
      heroW = heroEl.clientWidth;
      heroH = heroEl.clientHeight;
      ribbonW = ribbonLayerRef.current?.clientWidth || heroW;
      // Rounded to 8px: the silk canvas is rebuilt on width change, so a window drag must not do it every pixel.
      ribbonWidth = gothic ? (ribbonW < 600 ? 36 : 52)
        : Math.max(64, Math.min(116, Math.round(window.innerWidth * 0.075 / 8) * 8));
      setSilkWidth(ribbonWidth);
      signRefs.current.forEach((el, i) => {
        if (!el) return;
        const w = el.offsetWidth, h = el.offsetHeight;
        boxes.current[i] = { w, h, top: el.offsetTop, grommets: anime ? boardGrommets(w, h) : undefined };
      });
      // The shared ribbon joins the page at its pinned endpoint. Velvet
      // carries its rim and halo offscreen under the dancers' hem while pushing
      // the foot down by `--gothic-ribbon-room` whenever the gap is too tight.
      if (gothic) {
        const { gLayout } = measureGothicRibbon(heroEl, ribbonLayerRef.current, gothicRoom);
        ribbonOptions.centerY = gLayout.centerY;
        ribbonOptions.rise = gLayout.rise;
        ribbonOptions.startAt = gLayout.startAt;
        gothicBend = gLayout.bend;
        if (Math.abs(gLayout.room - gothicRoom) >= 1) {
          gothicRoom = gLayout.room;
          heroEl.style.setProperty('--gothic-ribbon-room', `${gLayout.room}px`);
        }
      } else {
        if (gothicRoom !== 0 || heroEl.style.getPropertyValue?.('--gothic-ribbon-room')) {
          gothicRoom = 0;
          heroEl.style.removeProperty?.('--gothic-ribbon-room');
        }
        gothicBend = [0, 0, 0, 0, 0];
        ribbonOptions.centerY = undefined;
        ribbonOptions.rise = ribbonW < 600 ? Math.min(heroH * 0.6, ribbonW * 0.55) : undefined;
        ribbonOptions.startAt = { x: ribbonWidth * 0.5, y: heroH - ribbonWidth * 0.5 };
      }
      if (!gothic) {
        const textEl = ribbonTextRef.current?.parentElement as SVGTextElement | null;
        if (textEl && typeof textEl.getComputedTextLength === 'function') {
          ribbonUnit = textEl.getComputedTextLength() / RIBBON_REPEATS;
        }
      }
    };

    const lastSignTransforms = Array.from({ length: MAX_SIGNS }, () => '');
    const lastStringPaths = Array.from({ length: MAX_SIGNS }, (): [string, string] => ['', '']);

    const drawSign = (i: number, dt = 0) => {
      const el = signRefs.current[i];
      if (!el) return;
      const s = springs.current[i];
      const still = (anime || gothic) && reducedMotion;
      const { x, y, r } = still ? { x: 0, y: 0, r: 0 } : s;
      const rotY = Math.max(-16, Math.min(16, x * 0.12));
      const rotX = Math.max(-10, Math.min(10, -y * 0.1));
      const nextTransform = still && gothic ? 'none' : `perspective(1000px) translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) rotateZ(${r.toFixed(
        2
      )}deg) rotateY(${rotY.toFixed(1)}deg) rotateX(${rotX.toFixed(1)}deg)`;
      if (lastSignTransforms[i] !== nextTransform || el.style.transform !== nextTransform) {
        lastSignTransforms[i] = nextTransform;
        el.style.transform = still && gothic ? 'none' : nextTransform;
      }
      if (anime) {
        // While held, the pointer sets the angle directly rather than stepping spring velocity.
        const speed = s.dragging && dt ? (r - lastAngles[i]) / dt : s.vr;
        const opacity = still ? 0 : Math.min(1, Math.max(0, (Math.abs(speed) - 1) / 42));
        lastAngles[i] = r;
        el.style.setProperty('--manga-swing-opacity', String(opacity));
      }

      const left = stringRefs.current[i]?.[0], right = stringRefs.current[i]?.[1];
      const box = boxes.current[i];
      if (!left || !right || !box.w) return;
      const cx = box.w / 2;
      const cy = box.top + box.h / 2;
      const rad = (r * Math.PI) / 180;
      const cos = Math.cos(rad);
      const sin = Math.sin(rad);
      const rotXRad = rotX * Math.PI / 180, rotYRad = rotY * Math.PI / 180;
      for (let side = 0; side < 2; side++) {
        const path = side === 0 ? left : right;
        const [ex, ey] = box.grommets?.[side] ?? [side === 0 ? EYE_INSET_X : box.w - EYE_INSET_X, EYE_Y];
        const nail = anime ? (side === 0 ? NAIL_INSET : box.w - NAIL_INSET) : ex;
        let dx = ex - cx, dy = box.top + ey - cy;
        let scale = 1;
        if (anime || gothic) {
          // Project the attachment through the same X/Y tilt and perspective as the board.
          const z = dy * Math.sin(rotXRad);
          scale = 1000 / (1000 - z * Math.cos(rotYRad) + dx * Math.sin(rotYRad));
          dx = dx * Math.cos(rotYRad) + z * Math.sin(rotYRad);
          dy *= Math.cos(rotXRad);
        }
        const x2 = cx + (dx * cos - dy * sin + x) * scale;
        const y2 = cy + (dx * sin + dy * cos + y) * scale;
        // A slack string: the control point hangs below the midpoint when the sign is lifted.
        const sag = Math.max(0, box.top - (y2 - 0)) * 0.35;
        const qx = Math.round(x2 * 2) / 2;
        const qy = Math.round(y2 * 2) / 2;
        const d = gothic
          ? cachedThornWave([nail, 0], [qx, qy], 2.5, 1.2, side * 2, { steps: 24, every: 4, len: 3.6 })
          : `M${nail},0 Q${((nail + x2) / 2).toFixed(1)},${((y2) / 2 + sag).toFixed(1)} ${x2.toFixed(1)},${y2.toFixed(1)}`;
        if (lastStringPaths[i][side] !== d) {
          lastStringPaths[i][side] = d;
          path.setAttribute('d', d);
        }
      }
    };

    let ribbonTime = 0;
    let held = false;
    let heldAtRest = false;
    let heldAt = 0, heldMs = 0;
    const wave = (k: number) => (gothic ? (gothicBend[k] ?? 0) : reducedMotion ? 0 : Math.sin(ribbonTime * 1.3 + k * 1.7) * 9);
    const stillLead = { x: 0, y: 0 };
    const ribbonOptions: { lead: { x: number; y: number }; wave: (k: number) => number; centerY?: number; rise?: number; startAt?: { x: number; y: number } } = { lead: springs.current[0], wave };
    const updateRibbonPath = (now: number) => {
      if (held) return ribbonPathRef.current;
      ribbonTime = reducedMotion ? 0 : (now-heldMs) * 0.001;
      ribbonOptions.lead = gothic ? stillLead : springs.current[selectedIndexRef.current] || springs.current[0];
      const points = ribbonPoints(ribbonW, heroH, ribbonOptions, ribbonPathRef.current);
      const depth = ribbonWidth * 0.4;
      for (let i = 0; i < points.length; i++) {
        // The join (point 0) stays at z = 0 so the page ribbon meets it in plane.
        points[i][2] = gothic || i === 0 ? 0 : Math.sin(i * 1.7 - ribbonTime * 0.45) * depth;
      }
      return points;
    };
    const readHandoff = () => {
      // Consumers may read while RAF is idle/offscreen or before ResizeObserver
      // delivers a layout change. Refresh from current dimensions and physics.
      measure();
      return {
        sign: signRefs.current[selectedIndexRef.current],
        ribbon: ribbonLayerRef.current!,
        points: updateRibbonPath(performance.now()),
        frame: silkRef.current?.getFrame?.() ?? null,
        strings: signRefs.current[selectedIndexRef.current]?.parentElement?.querySelector<SVGSVGElement>('.slot-strings'),
        hold: (opts?: { rest?: boolean }) => {
          held = true;
          heldRef.current = true;
          heldAtRest = !!opts?.rest;
          heldAt = performance.now();
          if (heldAtRest) {
            for (let i = 0; i < MAX_SIGNS; i++) {
              springs.current[i] = restState();
              drawSign(i);
              const el = signRefs.current[i];
              if (el) el.style.transform = 'none';
            }
            const rail = railRef.current;
            const slot = signRefs.current[selectedIndexRef.current]?.parentElement;
            if (rail && slot) {
              const left = slot.offsetLeft + (slot.offsetWidth - rail.clientWidth) / 2;
              if (Math.abs(rail.scrollLeft - left) > 1) {
                rail.scrollLeft = left;
              }
            }
          }
          const fabric = silkRef.current?.getFrame?.() ?? null;
          silkRef.current?.setFrame?.(fabric);
          return () => {
            heldMs += performance.now() - heldAt;
            held = false;
            heldAtRest = false;
            heldRef.current = false;
            silkRef.current?.setFrame?.(null);
          };
        },
        reveal: setRibbonReveal,
        weave: gothic ? (weave: SilkWeave | null) => {
          const layer = ribbonLayerRef.current;
          if (layer) {
            if (weave && !reducedMotion) {
              if (!('velvetWeaving' in layer.dataset)) layer.dataset.velvetWeaving = '';
            } else if ('velvetWeaving' in layer.dataset) {
              delete layer.dataset.velvetWeaving;
            }
          }
          silkRef.current?.setWeave?.(weave);
        } : undefined,
        land: ({ vx, vy, vr }: { vx: number; vy: number; vr: number }) => {
          const i = selectedIndexRef.current;
          const s = springs.current[i];
          if (!s) return;
          springs.current[i] = { ...s, dragging: false, vx: s.vx + vx, vy: s.vy + vy, vr: s.vr + vr };
          ensureLoopRef.current();
        },
      };
    };
    // The ribbon stays fully revealed unless an intro lease drives it.
    let ribbonReveal = 1;
    let tipTarget: RibbonTipCallback | undefined;
    let tipLeft = 0, tipTop = 0;
    const viewportTip: RibbonTipCallback = (x, y, tx, ty) => tipTarget?.(x + tipLeft, y + tipTop, tx, ty);
    const roundPx = (value: number) => String(Math.round(value * 10) / 10);
    /** The SVG fallback's outline, body and text share one dash offset. */
    const applySvgReveal = (onTip?: RibbonTipCallback) => {
      const body = ribbonBodyRef.current;
      if (!body) return;
      const strokes = [ribbonOutlineRef.current, body, ribbonTextRef.current];
      const length = typeof body.getTotalLength === 'function' ? body.getTotalLength() : 0;
      const cut = ribbonReveal < 1 && length > 0;
      for (const el of strokes) {
        if (!el) continue;
        el.style.strokeDasharray = cut ? `${roundPx(length)} ${roundPx(length)}` : '';
        el.style.strokeDashoffset = cut ? roundPx(length - length * ribbonReveal) : '';
      }
      if (!onTip || length <= 0) return;
      const at = length * ribbonReveal;
      const point = body.getPointAtLength(at);
      const before = body.getPointAtLength(Math.max(0, at - 1));
      const after = body.getPointAtLength(Math.min(length, at + 1));
      const dx = after.x - before.x, dy = after.y - before.y, d = Math.hypot(dx, dy);
      onTip(point.x + tipLeft, point.y + tipTop, d > 1e-7 ? dx / d : 1, d > 1e-7 ? dy / d : 0);
    };
    function setRibbonReveal(reveal: number, onTip?: RibbonTipCallback) {
      ribbonReveal = Number.isFinite(reveal) ? Math.max(0, Math.min(1, reveal)) : 1;
      tipTarget = onTip;
      if (onTip) {
        const viewport = ribbonLayerRef.current?.getBoundingClientRect();
        tipLeft = viewport?.left ?? 0; tipTop = viewport?.top ?? 0;
      }
      const silkReady = ribbonLayerRef.current?.dataset.silkReady === 'true';
      silkRef.current?.setReveal(ribbonReveal, onTip && silkReady ? viewportTip : undefined);
      applySvgReveal(silkReady ? undefined : onTip);
    }
    let unregisterHandoff: (() => void) | undefined;
    let lastSvgRibbonD = '';
    let lastVelvetPath = '';
    let velvetKey = '';
    const drawRibbon = (now: number) => {
      const outline = ribbonOutlineRef.current;
      const body = ribbonBodyRef.current;
      if (!outline || !body || !heroW || !heroH) return;
      const lead = springs.current[selectedIndexRef.current] || springs.current[0];
      const t = reducedMotion ? 0 : now * 0.001;
      const points = updateRibbonPath(now);
      const nextVelvetKey = `${ribbonW}|${heroH}|${Math.round(ribbonOptions.centerY ?? 0)}|${Math.round(ribbonOptions.rise ?? 0)}|${Math.round(ribbonOptions.startAt?.y ?? 0)}|${Math.round(gothicBend[1])}|${Math.round(gothicBend[3])}`;
      if (!gothic || nextVelvetKey !== velvetKey) {
        silkRef.current?.setPath(points);
        velvetKey = nextVelvetKey;
      }
      const useSvg = ribbonLayerRef.current?.dataset.silkReady !== 'true';
      if (useSvg) {
        const d = catmullRomToSvgPath(points);
        if (d !== lastSvgRibbonD) {
          lastSvgRibbonD = d;
          outline.setAttribute('d', d);
          body.setAttribute('d', d);
        }
        const thorns = velvetThornsRef.current;
        if (thorns && d !== lastVelvetPath) {
          lastVelvetPath = d;
          thorns.setAttribute('d', sampleSvgThorns(body, d, ribbonWidth));
        }
        if (ribbonReveal < 1) applySvgReveal();
      }
      // Characters drift against the lead sign for parallax and bob gently on their own.
      for (let k = 0; k < artRefs.current.length; k++) {
        const img = artRefs.current[k];
        if (!img) continue;
        const bob = reducedMotion ? 0 : Math.sin(t * 1.1 + k * 2.1) * 6;
        const dir = k === 0 ? -1 : 1;
        img.style.transform = `translate3d(${(lead.x * 0.07 * dir).toFixed(1)}px, ${(bob - lead.y * 0.05).toFixed(
          1
        )}px, 0) rotate(${(lead.r * 0.25 * dir).toFixed(2)}deg)`;
      }
      if (useSvg && ribbonTextRef.current && ribbonUnit > 0) {
        const offset = gothic || reducedMotion ? 0 : -((now * 0.045) % ribbonUnit);
        ribbonTextRef.current.setAttribute('startOffset', offset.toFixed(1));
      }
      if (!unregisterHandoff) unregisterHandoff = registerHeroHandoff(readHandoff);
    };
    restoreRibbonRef.current = () => {
      if (ribbonLayerRef.current) ribbonLayerRef.current.dataset.silkReady = 'false';
      lastSvgRibbonD = '';
      measure();
      drawRibbon(performance.now());
    };

    let rafId = 0;
    let lastTime = performance.now();
    let lastScrollAt = -Infinity;
    const onScroll = () => {
      lastScrollAt = performance.now();
    };
    window.addEventListener('scroll', onScroll, { passive: true });

    const isBusy = () => {
      for (let i = 0; i < springs.current.length; i++) {
        const s = springs.current[i];
        if (s.dragging ||
          Math.abs(s.x) > 0.05 ||
          Math.abs(s.y) > 0.05 ||
          Math.abs(s.vx) > 0.1 ||
          Math.abs(s.vy) > 0.1 ||
          Math.abs(s.vr) > 0.1) return true;
      }
      return false;
    };

    const loopOptions = { isHeroVisible: true, isDocumentHidden: false, reducedMotion,
      lite: perf.lite, busy: false, deltaMs: 0, scrolling: false };
    const decision = { shouldKeepRaf: false, shouldDrawFrame: false };

    const frame = (now: number) => {
      const deltaMs = now - lastTime;
      loopOptions.isHeroVisible = isVisible;
      loopOptions.isDocumentHidden = document.hidden;
      loopOptions.reducedMotion = reducedMotion;
      loopOptions.busy = isBusy();
      loopOptions.deltaMs = deltaMs;
      loopOptions.scrolling = now - lastScrollAt < 180;
      evaluateLoopState(loopOptions, decision);
      if (!decision.shouldKeepRaf) {
        rafId = 0;
        return;
      }
      if (decision.shouldDrawFrame) {
        const dt = Math.min(0.04, Math.max(0.008, deltaMs / 1000));
        lastTime = now;
        for (let i = 0; i < MAX_SIGNS; i++) {
          if (!signRefs.current[i]) continue;
          if (!held) {
            stepSignPhysics(springs.current[i], dt, springs.current[i]);
            drawSign(i, dt);
          }
        }
        drawRibbon(now);
      }
      // In gothic, once every sign is at rest and WebGL velvet is painting itself,
      // this hero loop has nothing left to animate until a drag, kick or resize wakes it.
      if (gothic && !loopOptions.busy && !isBusy() && ribbonLayerRef.current?.dataset.silkReady === 'true') {
        rafId = 0;
        return;
      }
      rafId = requestAnimationFrame(frame);
    };

    const ensureLoopRunning = () => {
      if (rafId === 0) {
        lastTime = performance.now();
        rafId = requestAnimationFrame(frame);
      }
    };
    ensureLoopRef.current = ensureLoopRunning;
    drawSignRef.current = drawSign;

    const refreshLayout = () => {
      measure();
      if (heldAtRest) {
        for (let i = 0; i < MAX_SIGNS; i++) {
          springs.current[i] = restState();
          drawSign(i);
          const el = signRefs.current[i];
          if (el) el.style.transform = 'none';
        }
      } else if (!held) {
        for (let i = 0; i < MAX_SIGNS; i++) drawSign(i);
      }
      drawRibbon(performance.now());
    };
    const ro = new ResizeObserver(refreshLayout);
    ro.observe(heroEl);
    if (ribbonLayerRef.current) ro.observe(ribbonLayerRef.current);
    signRefs.current.forEach((el) => el && ro.observe(el));
    const namesElForObserve = gothic && typeof heroEl.querySelector === 'function'
      ? heroEl.querySelector('.gothic-hero-names')
      : null;
    if (namesElForObserve) ro.observe(namesElForObserve);
    const imgElForObserve = gothic && typeof heroEl.querySelector === 'function'
      ? heroEl.querySelector('.gothic-hero-art img')
      : null;
    if (imgElForObserve) ro.observe(imgElForObserve);
    const onNamesFit = () => refreshLayout();
    if (gothic && typeof heroEl.addEventListener === 'function') {
      heroEl.addEventListener('gothic-names-fit', onNamesFit);
    }

    const io = new IntersectionObserver(
      (entries) => {
        isVisible = entries[0]?.isIntersecting ?? true;
        if (isVisible) ensureLoopRunning();
      },
      { threshold: 0.05 }
    );
    io.observe(heroEl);

    const onVisibility = () => {
      if (!document.hidden && isVisible) ensureLoopRunning();
    };
    document.addEventListener('visibilitychange', onVisibility);
    const onMotionChange = () => {
      reducedMotion = gothic ? gothicReducedMotion() : motionQuery.matches;
      reducedMotionRef.current = reducedMotion;
      if (reducedMotion) {
        const layer = ribbonLayerRef.current;
        if (layer) {
          if (gothic) delete layer.dataset.velvetWeaving;
          else layer.dataset.silkReady = 'false';
        }
        for (let i = 0; i < MAX_SIGNS; i++) {
          springs.current[i] = restState();
          drawSign(i);
        }
        drawRibbon(performance.now());
      }
      ensureLoopRunning();
    };
    motionQuery.addEventListener('change', onMotionChange);

    measure();
    for (let i = 0; i < MAX_SIGNS; i++) drawSign(i);
    drawRibbon(performance.now());
    ensureLoopRunning();

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      ro.disconnect();
      io.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('scroll', onScroll);
      motionQuery.removeEventListener('change', onMotionChange);
      if (gothic && typeof heroEl.removeEventListener === 'function') {
        heroEl.removeEventListener('gothic-names-fit', onNamesFit);
      }
      heldRef.current = false;
      drawSignRef.current = () => {};
      unregisterHandoff?.();
      restoreRibbonRef.current = () => {};
    };
    // Re-bind when the set of signs or the ribbon copy changes; selection is read through a ref.
  }, [heroDates.length, ribbonText, anime, gothic]);

  // Spec §7.4: when a new gothic date is created, lower its board into place on the two thorn vines
  // with petals falling from the vines (no bounce). Under reduced motion, show in place with at most an opacity fade.
  const onDropDoneRef = useRef(onGothicDropDone);
  onDropDoneRef.current = onGothicDropDone;
  const gothicDropIndex = gothic && gothicDropDateId
    ? heroDates.findIndex((d) => d.id === gothicDropDateId)
    : -1;
  useEffect(() => {
    if (!gothic || !gothicDropDateId) return;
    const i = gothicDropIndex;
    if (i < 0) {
      onDropDoneRef.current?.();
      return;
    }
    const el = signRefs.current[i];
    if (!el) return;

    const plan = computeGothicDrop({
      boardHeight: boxes.current[i]?.h || el.offsetHeight,
      reduced: gothicReducedMotion(),
    });

    if (!plan.animate) {
      springs.current[i] = restState();
      drawSignRef.current(i);
      onDropDoneRef.current?.();
      return;
    }

    droppingIndexRef.current = i;
    springs.current[i] = { ...restState(), y: plan.startY, dragging: true };
    el.dataset.gothicDropping = 'true';
    drawSignRef.current(i);

    const dropState = { y: plan.startY };
    const shedFromVines = (countPerVine: number) => {
      if (gothicReducedMotion()) return;
      for (const side of [0, 1] as const) {
        const vine = stringRefs.current[i]?.[side];
        if (!vine || typeof vine.getTotalLength !== 'function') continue;
        const len = vine.getTotalLength();
        if (len <= 0) continue;
        const pt = vine.getPointAtLength(len * 0.65);
        const matrix = vine.getScreenCTM();
        if (matrix) {
          const { x, y } = pt.matrixTransform(matrix);
          shedPetals.current?.(x, y, countPerVine);
        }
      }
    };

    const petalTimers: ReturnType<typeof setTimeout>[] = [];
    const tween = gsap.to(dropState, {
      y: 0,
      duration: plan.durationSec,
      delay: 0.22,
      ease: gothicEase(),
      onStart: () => {
        if (plan.shedPetals) {
          petalTimers.push(setTimeout(() => shedFromVines(3), 180));
          petalTimers.push(setTimeout(() => shedFromVines(2), 540));
        }
      },
      onUpdate: () => {
        springs.current[i] = { ...restState(), y: dropState.y, dragging: true };
        drawSignRef.current(i);
      },
      onComplete: () => {
        droppingIndexRef.current = -1;
        delete el.dataset.gothicDropping;
        springs.current[i] = restState();
        drawSignRef.current(i);
        onDropDoneRef.current?.();
      },
    });

    return () => {
      tween.kill();
      for (const t of petalTimers) clearTimeout(t);
      if (droppingIndexRef.current === i) droppingIndexRef.current = -1;
      delete el.dataset.gothicDropping;
      springs.current[i] = restState();
      drawSignRef.current(i);
    };
  }, [gothic, gothicDropDateId, gothicDropIndex]);

  // A newly chosen sign gets a little swing so selection feels physical.
  // Read gothicDropDateId via a ref so clearing it after the drop finishes never kicks a post-drop bounce.
  const gothicDropDateIdRef = useRef(gothicDropDateId);
  gothicDropDateIdRef.current = gothicDropDateId;
  const selectedHeroId = heroDates[selectedIndex]?.id;
  const selectionKeyRef = useRef('');
  useEffect(() => {
    const selectionKey = `${selectedIndex}|${anime}|${gothic}`;
    if (selectionKeyRef.current === selectionKey) return;
    selectionKeyRef.current = selectionKey;
    if ((anime && window.innerWidth >= 900) || gothic) {
      const rail = railRef.current;
      const slot = signRefs.current[selectedIndex]?.parentElement;
      if (rail && slot) {
        const left = slot.offsetLeft + (slot.offsetWidth - rail.clientWidth) / 2;
        if (Math.abs(rail.scrollLeft - left) > 1) {
          if (heldRef.current) rail.scrollLeft = left;
          else rail.scrollTo({ left, behavior: reducedMotionRef.current ? 'auto' : 'smooth' });
        }
      }
    }
    if (reducedMotionRef.current || heldRef.current) return;
    if (gothic && (droppingIndexRef.current === selectedIndex || gothicDropDateIdRef.current === selectedHeroId)) return;
    const s = springs.current[selectedIndex];
    if (!s || s.dragging) return;
    springs.current[selectedIndex] = { ...s, vy: s.vy - 220, vr: s.vr + 40 };
    ensureLoopRef.current();
  }, [selectedIndex, anime, gothic, selectedHeroId]);

  function kick(i: number, vx: number, vy: number) {
    if (gothic && gothicReducedMotion()) return;
    springs.current[i] = applyWindPush(springs.current[i], vx, vy);
    ensureLoopRef.current();
  }

  function handlePointerDown(i: number, e: React.PointerEvent<HTMLDivElement>) {
    if (e.button !== 0) return;
    // On touch, horizontal swipes still scroll the carousel (touch-action: pan-x hands them to the
    // browser, which then cancels this pointer); vertical pulls stay with the sign.
    if ((e.target as HTMLElement).closest('button, a, input')) return;
    e.preventDefault();
    e.currentTarget.focus({ preventScroll: true });
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Pointer already released; dragging still works through bubbling moves.
    }
    const s = springs.current[i];
    drag.current = {
      index: i,
      originX: e.clientX - s.x,
      originY: e.clientY - s.y,
      lastX: e.clientX,
      lastY: e.clientY,
      lastT: performance.now(),
      velX: 0,
      velY: 0,
      travel: 0,
    };
    springs.current[i] = { ...s, dragging: true };
    ensureLoopRef.current();
  }

  function handlePointerMove(i: number, e: React.PointerEvent<HTMLDivElement>) {
    const d = drag.current;
    if (d.index !== i) {
      if (e.pointerType === 'mouse' && !reducedMotionRef.current) {
        kick(i, e.movementX * 6, e.movementY * 6);
      }
      return;
    }
    const now = performance.now();
    const dt = Math.max(1, now - d.lastT) / 1000;
    // Exponential moving average of pointer velocity, seeded into the spring on release.
    d.velX = d.velX * 0.6 + ((e.clientX - d.lastX) / dt) * 0.4;
    d.velY = d.velY * 0.6 + ((e.clientY - d.lastY) / dt) * 0.4;
    d.travel += Math.abs(e.clientX - d.lastX) + Math.abs(e.clientY - d.lastY);
    d.lastX = e.clientX;
    d.lastY = e.clientY;
    d.lastT = now;

    const x = rubber(e.clientX - d.originX, 150);
    const y = rubber(e.clientY - d.originY, 110);
    springs.current[i] = { ...springs.current[i], x, y, r: x * 0.1, dragging: true };
  }

  function handlePointerUp(i: number, e?: React.PointerEvent<HTMLDivElement>) {
    const d = drag.current;
    if (d.index !== i) return;
    // Double-tap a sign: a little fountain of hearts.
    if (e && d.travel < 6) {
      const now = performance.now();
      if (lastTap.current.i === i && now - lastTap.current.t < 320) {
        if (gothic) {
          gothicSound.play('dbl');
          void petalBurst(e.clientX, e.clientY);
        } else if (!anime || !reducedMotionRef.current) {
          burstHearts(e.clientX, e.clientY, 14);
        }
        if (!gothic || !gothicReducedMotion()) {
          springs.current[i] = { ...springs.current[i], vy: springs.current[i].vy - 260 };
        }
        lastTap.current = { i: -1, t: 0 };
      } else {
        lastTap.current = { i, t: now };
      }
    }
    const s = springs.current[i];
    if (gothic && e && d.travel >= 28 && Math.max(Math.hypot(s.x, s.y), Math.hypot(d.velX, d.velY) / 16) >= 36) {
      gothicSound.play('creak');
      if (!gothicReducedMotion()) {
        const vine = stringRefs.current[i][s.x < 0 ? 0 : 1];
        if (vine) {
          const point = vine.getPointAtLength(vine.getTotalLength() * .72);
          const matrix = vine.getScreenCTM();
          if (matrix) {
            const { x, y } = point.matrixTransform(matrix);
            shedPetals.current?.(x, y, Math.min(3, Math.ceil(d.travel / 45)));
            gothicSound.play('leaves');
          }
        }
      }
    }
    const clamp = (v: number, m: number) => Math.max(-m, Math.min(m, v));
    springs.current[i] = {
      ...s,
      dragging: false,
      vx: clamp(d.velX * 0.55, 1400),
      vy: clamp(d.velY * 0.45, 1000),
      vr: s.vr + clamp(d.velX * 0.05, 120),
    };
    drag.current.index = -1;
    if (d.travel < 6 && heroDates[i] && i !== selectedIndexRef.current) {
      onSelectDateId(heroDates[i].id);
    }
    ensureLoopRef.current();
  }

  function handleSignClick(i: number, e: React.MouseEvent<HTMLDivElement>) {
    // Mouse clicks are resolved in pointerup; this path serves touch taps and keyboard-synthesised clicks.
    if ((e.nativeEvent as PointerEvent).pointerType === 'mouse') return;
    if ((e.target as HTMLElement).closest('button, a, input')) return;
    if (heroDates[i] && i !== selectedIndexRef.current) onSelectDateId(heroDates[i].id);
    else kick(i, 300, -200);
  }

  function handleKeyDown(i: number, e: React.KeyboardEvent<HTMLDivElement>) {
    if (e.target !== e.currentTarget) return;
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      if (i !== selectedIndexRef.current) onSelectDateId(heroDates[i].id);
      else kick(i, 400, -260);
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault();
      const dir = e.key === 'ArrowLeft' ? -1 : 1;
      const next = i + dir;
      if (next >= 0 && next < heroDates.length) {
        onSelectDateId(heroDates[next].id);
        const el = signRefs.current[next];
        el?.focus();
        el?.scrollIntoView({ behavior: reducedMotionRef.current ? 'auto' : 'smooth', inline: 'center', block: 'nearest' });
      } else {
        kick(i, dir * 500, -120);
      }
    }
  }

  // Mobile carousel: swipe velocity swings every sign, and the centred sign becomes the selection.
  const scrollState = useRef({ lastLeft: 0, lastT: 0, settle: 0 as unknown as ReturnType<typeof setTimeout> });
  function handleRailScroll() {
    const rail = railRef.current;
    if (!rail) return;
    const now = performance.now();
    const st = scrollState.current;
    const dt = Math.max(1, now - st.lastT) / 1000;
    const v = (rail.scrollLeft - st.lastLeft) / dt;
    st.lastLeft = rail.scrollLeft;
    st.lastT = now;
    if (!reducedMotionRef.current && Math.abs(v) < 6000) {
      for (let i = 0; i < heroDates.length; i++) {
        springs.current[i] = applyWindPush(springs.current[i], -v * 0.25, 0);
      }
      ensureLoopRef.current();
    }
    clearTimeout(st.settle);
    st.settle = setTimeout(() => {
      const center = rail.scrollLeft + rail.clientWidth / 2;
      let best = 0;
      let bestDist = Infinity;
      signRefs.current.forEach((el, i) => {
        const slot = el?.parentElement;
        if (!slot) return;
        const dist = Math.abs(slot.offsetLeft + slot.offsetWidth / 2 - center);
        if (dist < bestDist) {
          bestDist = dist;
          best = i;
        }
      });
      if (heroDates[best] && best !== selectedIndexRef.current) onSelectDateId(heroDates[best].id);
    }, 120);
  }

  const selectedDate = heroDates[selectedIndex];
  const selected = selectedDate ? resolveDateState(selectedDate, viewerId, nowMs) : undefined;
  const art = selectedDate && selected && !gothic ? pickHeroArt(selectedDate, selected) : null;
  const adjacentDate = heroDates[selectedIndex + 1] ?? heroDates[selectedIndex - 1];
  const adjacentChapter = adjacentDate && chapters?.get(adjacentDate.id);

  const ribbonCopy = gothic ? velvetTokens(ribbonText).map(({ value }) => value).join(' ') || 'OUR DATE BOARD' : ribbonText.trim();
  const ribbonLine = Array.from({ length: RIBBON_REPEATS }, () => ribbonCopy).join(gothic ? ' ❦ ' : '   ✦   ');

  if (heroDates.length === 0) {
    const empty = (
      <div className={gothic ? 'hero-stage hero-empty gothic-home-stage' : 'hero-stage hero-empty'}>
        {gothic ? <GothicHeroArt /> : <span className="hero-art right">
          <CoupleArt art="adventure" decorative />
        </span>}
        <div className="hang-slot is-selected" style={{ paddingTop: 52 }}>
          {gothic ? (['l', 'r'] as const).map(side => (
            <svg key={side} className={`gothic-static-vine ${side}`} viewBox="0 0 20 70" aria-hidden="true">
              <path id={`vine-${side}`} d={emptyVine} />
            </svg>
          )) : <>
            <span className="static-string l" aria-hidden="true" />
            <span className="static-string r" aria-hidden="true" />
          </>}
          <div className="sign">
            <WorldFrame part="sign" />
            <div className="eye l" />
            <div className="eye r" />
            <h2 className="display-title sign-title">Bảng hẹn đang trống</h2>
            <p className="sign-note">Treo tấm bảng đầu tiên cho buổi hẹn sắp tới của hai đứa.</p>
            {onCreateDateClick && (
              <div style={{ textAlign: 'center', marginTop: 14 }}>
                <button type="button" className="tactile-btn" onClick={onCreateDateClick}>
                  Tạo lịch hẹn
                </button>
              </div>
            )}
          </div>
        </div>
        {gothic && <GothicHero heroDates={heroDates} viewerId={viewerId} nowMs={nowMs} partners={partners} hideMoment={hideGothicMoment} />}
      </div>
    );
    return gothic ? <section className="hero-block" aria-label="Các buổi hẹn sắp tới">{empty}</section> : empty;
  }

  return (
    <section className={anime ? 'hero-block manga-cover' : 'hero-block'} aria-label="Các buổi hẹn sắp tới">
      <div ref={heroRef} className={anime ? 'hero-stage manga-splash' : gothic ? 'hero-stage gothic-home-stage' : 'hero-stage'}>
        {anime && <MangaSplashPaper />}
        {gothic && <GothicHeroArt shed={shedPetals} />}
        <div ref={ribbonLayerRef} className="ribbon" aria-hidden="true" style={gothic ? gothicRibbon : undefined}>
          <svg className="ribbon-fallback" aria-hidden="true">
            <path ref={ribbonOutlineRef} className={gothic ? 'ribbon-outline gothic-velvet-rim' : 'ribbon-outline'} />
            <path ref={ribbonBodyRef} id={`ribbon-${ribbonId}`} className={gothic ? 'ribbon-body gothic-velvet-band' : 'ribbon-body'} />
            {gothic && <>
              <mask id={`velvet-${ribbonId}`} maskUnits="userSpaceOnUse" x="0" y="0" width="100%" height="100%" style={{ maskType: 'alpha' }}>
                <use href={`#ribbon-${ribbonId}`} />
              </mask>
              <path ref={velvetThornsRef} className="gothic-velvet-thorns" mask={`url(#velvet-${ribbonId})`} />
            </>}
            <text className={gothic ? 'ribbon-text gothic-velvet-text' : 'ribbon-text'} dy={gothic ? '.32em' : '7'}>
              <textPath ref={ribbonTextRef} href={`#ribbon-${ribbonId}`}>
                {ribbonLine}
              </textPath>
            </text>
          </svg>
          <SilkRibbon ref={silkRef} points={ribbonPathRef.current} ribbonText={ribbonText}
            width={silkWidth} twist={0} wave={1.45} twistSpeed={0.5} pauseWhileScrolling artStyle={gothic ? artStyle : undefined}
            onReady={() => {
              if (ribbonLayerRef.current && (gothic || !reducedMotionRef.current)) ribbonLayerRef.current.dataset.silkReady = 'true';
            }}
            onNotReady={() => restoreRibbonRef.current()}
            onFallback={() => restoreRibbonRef.current()} />
        </div>

        {!anime && art && (
          <>
            <span key={`l-${art[0]}`} className="hero-art left">
              <CoupleArt art={art[0]} decorative ref={(el) => { artRefs.current[0] = el; }} />
            </span>
            <span key={`r-${art[1]}`} className="hero-art right">
              <CoupleArt art={art[1]} decorative ref={(el) => { artRefs.current[1] = el; }} />
            </span>
          </>
        )}

        <div
          ref={railRef}
          className={`sign-rail count-${heroDates.length}`}
          onScroll={handleRailScroll}
        >
          {heroDates.slice(0, MAX_SIGNS).map((date, i) => {
            const isSelected = i === selectedIndex;
            const resolved = resolveDateState(date, viewerId, nowMs);
            const day = gothic && !resolved.isSecretLocked ? gothicDateParts(getFirstStageStartMs(date)) : null;
            return (
              <div key={date.id} className={`hang-slot ${isSelected ? 'is-selected' : ''}`}>
                <svg className="slot-strings" aria-hidden="true">
                  <path id={gothic && isSelected ? 'vine-l' : undefined} ref={(el) => { stringRefs.current[i][0] = el; }} />
                  <path id={gothic && isSelected ? 'vine-r' : undefined} ref={(el) => { stringRefs.current[i][1] = el; }} />
                  {anime && (
                    <>
                      <circle className="manga-nail" cx={NAIL_INSET} r="3.5" />
                      <circle className="manga-nail" cx="100%" r="3.5" transform={`translate(-${NAIL_INSET} 0)`} />
                    </>
                  )}
                </svg>
                <div
                  ref={(el) => { signRefs.current[i] = el; }}
                  className="signwrap"
                  tabIndex={0}
                  role="group"
                  aria-roledescription="bảng hẹn"
                  aria-current={isSelected ? 'true' : undefined}
                  aria-label={`Bảng hẹn ${i + 1} trên ${heroDates.length}: ${
                    resolved.isSecretLocked ? 'Lịch bí mật' : date.title
                  }`}
                  onPointerDown={(e) => handlePointerDown(i, e)}
                  onPointerMove={(e) => handlePointerMove(i, e)}
                  onPointerUp={(e) => handlePointerUp(i, e)}
                  onPointerCancel={() => handlePointerUp(i)}
                  onClick={(e) => handleSignClick(i, e)}
                  onKeyDown={(e) => handleKeyDown(i, e)}
                >
                  {anime && (
                    <>
                      <MangaInk kind="swing" className="manga-swing-lines" />
                      <Kakimoji name="yura" rotate={9} className="manga-yura" />
                    </>
                  )}
                  <div
                    className={`sign ${resolved.isSecretLocked ? 'secret-locked' : ''} ${
                      justUnlocked === date.id ? 'just-unlocked' : ''
                    }${anime ? ' manga-board' : ''}`}
                  >
                    {anime ? (
                      <MangaBoardFace date={date} resolved={resolved} chapter={chapters?.get(date.id)} partners={partners}>
                        <FaceDetails date={date} resolved={resolved} nowMs={nowMs} onRateDateClick={onRateDateClick} manga />
                      </MangaBoardFace>
                    ) : (
                      <>
                        <WorldFrame part="sign" />
                        <div className="eye l" />
                        <div className="eye r" />
                        {day && <p className="gothic-sign-date">{day.weekday} · {day.day} · {day.month}</p>}
                        <div className="face-compact">
                          <CompactFace date={date} resolved={resolved} nowMs={nowMs} />
                        </div>
                        <div className="face-full">
                          <FullFace date={date} resolved={resolved} nowMs={nowMs} onRateDateClick={onRateDateClick} />
                        </div>
                      </>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
        {anime && art && <MangaSplashArt art={art[1]} partners={partners} />}
        {gothic && <GothicHero heroDates={heroDates} viewerId={viewerId} nowMs={nowMs} selected={selected}
          partners={partners} onBloomKey={onGothicBloomKey} hideMoment={hideGothicMoment} />}
      </div>
      {!gothic && <p className="hero-hint">
        {anime ? (
          <>
            ↑ kéo thử đi, bảng đung đưa đó~
            {adjacentDate && (
              <> · vuốt ngang xem {adjacentChapter ? <MangaChapter chapter={adjacentChapter} /> : 'bảng hẹn'} →</>
            )}
          </>
        ) : (
          <>
            {heroDates.length > 1 ? 'Chọn một tấm bảng để xem lịch trình · ' : ''}
            Kéo thử, bảng sẽ đung đưa
          </>
        )}
      </p>}
    </section>
  );
}

/** The couple's mood follows the date on the front sign: [left, right]. */
function pickHeroArt(date: DatePlan, resolved: ResolvedDateState): [CoupleArtKey, CoupleArtKey] {
  if (resolved.isSecretLocked) return ['shy', 'love'];
  if (resolved.phase === 'during' || resolved.phase === 'gap') return ['cheers', 'selfie'];
  if (resolved.phase === 'after') return ['selfie', 'love'];
  if (date.vibe === 'travel') return ['adventure', 'hug'];
  return ['hug', 'love'];
}

function statusLabel(date: DatePlan, resolved: ResolvedDateState, nowMs: number): string {
  if (resolved.isSecretLocked) return 'Bí mật';
  if (resolved.phase === 'during' || resolved.phase === 'gap') return 'Đang diễn ra';
  if (resolved.phase === 'after') return 'Đã xong';
  if (date.visibility === 'secret') {
    const revealMs = date.revealAt ? Date.parse(date.revealAt) : NaN;
    // The planner sees the details early; say plainly that the partner does not yet.
    return !Number.isNaN(revealMs) && nowMs < revealMs ? 'Bí mật · người ấy chưa thấy' : 'Bí mật · đã mở';
  }
  return 'Sắp tới';
}

function CompactFace({
  date,
  resolved,
  nowMs,
}: {
  date: DatePlan;
  resolved: ResolvedDateState;
  nowMs: number;
}) {
  const cd = formatCountdownParts(resolved.countdownTargetMs, nowMs);
  const days = Number(cd.days);
  const when =
    resolved.phase === 'after'
      ? 'Chờ chấm điểm'
      : resolved.phase === 'during' || resolved.phase === 'gap'
      ? 'Hai đứa đang đi chơi'
      : days > 0
      ? `${resolved.isSecretLocked ? 'Mở khóa' : 'Còn'} ${days} ngày`
      : `${resolved.isSecretLocked ? 'Mở khóa' : 'Còn'} ${cd.hours}:${cd.minutes}`;
  return (
    <>
      <span className={`sign-pill ${resolved.isSecretLocked ? 'is-secret' : ''} ${resolved.phase === 'during' || resolved.phase === 'gap' ? 'is-live' : ''}`}>
        {statusLabel(date, resolved, nowMs)}
      </span>
      <h3 className="display-title sign-title compact">
        {resolved.isSecretLocked ? 'Lịch hẹn bí mật' : date.title}
      </h3>
      <div className="sign-when tabular-nums">{when}</div>
    </>
  );
}

function FullFace({
  date,
  resolved,
  nowMs,
  onRateDateClick,
}: FaceDetailsProps) {
  return (
    <>
      <div className="sign-head">
        <span className={`sign-pill ${resolved.isSecretLocked ? 'is-secret' : ''} ${resolved.phase === 'during' || resolved.phase === 'gap' ? 'is-live' : ''}`}>
          {statusLabel(date, resolved, nowMs)}
        </span>
        {!resolved.isSecretLocked && date.vibe && (
          <span className="sign-pill is-outline">{INTIMACY_LABELS[date.vibe]}</span>
        )}
      </div>

      <h2 className="display-title sign-title">
        {resolved.isSecretLocked ? 'Lịch hẹn bí mật' : date.title}
      </h2>
      <FaceDetails date={date} resolved={resolved} nowMs={nowMs} onRateDateClick={onRateDateClick} />
    </>
  );
}

interface FaceDetailsProps {
  date: DatePlan;
  resolved: ResolvedDateState;
  nowMs: number;
  onRateDateClick?: (date: DatePlan) => void;
}

function FaceDetails({ date, resolved, nowMs, onRateDateClick, manga }: FaceDetailsProps & { manga?: boolean }) {
  const cd = formatCountdownParts(resolved.countdownTargetMs, nowMs);
  return (
    <>
      {resolved.isSecretLocked ? (
        <>
          <div className="sign-caption">Kế hoạch tự mở khóa sau</div>
          <Countdown cd={cd} />
          <div className="sign-note">Mở lúc {formatVnDateTime(date.revealAt!)}</div>
        </>
      ) : resolved.phase === 'before' ? (
        <>
          <div className="sign-caption">Buổi hẹn bắt đầu sau</div>
          <Countdown cd={cd} />
        </>
      ) : resolved.phase === 'during' && resolved.activeStage ? (
        <div className={manga ? 'manga-live' : undefined}>
          <div className="sign-progress-head">
            {manga ? (
              <span><span className="manga-live-label">Đang ở <span aria-hidden="true">▸</span> </span><b>{resolved.activeStage.title}</b></span>
            ) : (
              <span>Đang ở: {resolved.activeStage.title}</span>
            )}
            <span className="tabular-nums">{resolved.stageProgressPct}%</span>
          </div>
          <div
            className={manga ? 'manga-ruler' : 'sign-progress'}
            role="progressbar"
            aria-label="Tiến độ chặng hiện tại"
            aria-valuenow={resolved.stageProgressPct}
            aria-valuemin={0}
            aria-valuemax={100}
          >
            <div style={{ width: `${resolved.stageProgressPct}%` }} />
          </div>
          <div className={manga ? 'visually-hidden' : 'sign-note tabular-nums'}>
            Chặng này còn {cd.hours}:{cd.minutes}:{cd.seconds}
            {resolved.nextStage && ` · Tiếp theo: ${resolved.nextStage.title}`}
          </div>
        </div>
      ) : resolved.phase === 'gap' ? (
        <>
          <div className="sign-caption">Nghỉ một chút, sắp tới: {resolved.nextStage?.title}</div>
          <Countdown cd={cd} hideDays />
        </>
      ) : (
        <div style={{ textAlign: 'center' }}>
          <div className="sign-caption">Buổi hẹn đã khép lại. Cùng chấm điểm để cất vào kho kỷ niệm nhé.</div>
          {onRateDateClick && (
            <button type="button" onClick={() => onRateDateClick(date)} className="tactile-btn ink">
              Chấm điểm buổi hẹn
            </button>
          )}
        </div>
      )}
    </>
  );
}

function Countdown({
  cd,
  hideDays,
}: {
  cd: ReturnType<typeof formatCountdownParts>;
  hideDays?: boolean;
}) {
  const parts = [
    ...(hideDays ? [] : [{ v: cd.days, l: 'ngày' }]),
    { v: cd.hours, l: 'giờ' },
    { v: cd.minutes, l: 'phút' },
    { v: cd.seconds, l: 'giây' },
  ];
  return (
    <div
      className="countdown"
      role="timer"
      aria-label={`${hideDays ? '' : `${cd.days} ngày `}${cd.hours} giờ ${cd.minutes} phút`}
    >
      {parts.map((p, i) => (
        <React.Fragment key={p.l}>
          {i > 0 && <span className="cd-sep" aria-hidden="true">:</span>}
          <span className="cd-unit" aria-hidden="true">
            <span className="cd-num tabular-nums">{p.v}</span>
            <span className="cd-label">{p.l}</span>
          </span>
        </React.Fragment>
      ))}
    </div>
  );
}
