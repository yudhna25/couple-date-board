'use client';

import { useEffect, useRef, useState } from 'react';
import { SilkRibbon, type SilkRibbonHandle } from './SilkRibbon';
import { Portal } from '@/components/Portal';
import { getHeroHandoff, subscribeHeroHandoff } from '@/lib/hero-handoff';
import { catmullRomToSvgPath } from '@/lib/ribbon-math';
import type { RibbonPoint } from '@/lib/silk-ribbon';
import {
  TIP_VIEWPORT_FRACTION, joinFromHeroPath, pageRibbonFronts, pageRibbonPath, pageRibbonSegments, revealAtY, type Rect,
} from '@/lib/page-ribbon';

const MAX_MASKS = 16;

/**
 * The hero band continued down the schedule: over each stage card's top-left
 * corner, behind it, back over its bottom-right corner. Scroll as far, wrap as far.
 * One fixed canvas above the cards; the shader hides the band inside each card
 * except its two corner zones. No WebGL / reduced motion: a masked SVG.
 */
export function PageRibbon({ ribbonText }: { ribbonText: string }) {
  const silk = useRef<SilkRibbonHandle | null>(null);
  const svg = useRef<SVGSVGElement | null>(null);
  const svgBody = useRef<SVGPathElement | null>(null);
  const svgOutline = useRef<SVGPathElement | null>(null);
  const svgStraps = useRef<Array<SVGPathElement | null>>([]);
  const [path, setPath] = useState<RibbonPoint[] | null>(null);
  const [band, setBand] = useState(64);
  const [cardsState, setCardsState] = useState<Rect[]>([]);
  const [frontsState, setFrontsState] = useState<number[][]>([]);
  const [page, setPage] = useState({ w: 0, h: 0 });
  const [fallback, setFallback] = useState(false);
  const [paused, setPaused] = useState(false);
  const live = useRef({ path: null as RibbonPoint[] | null, cards: [] as Rect[], fronts: [] as number[][], column: [] as Rect[], band: 64, reduced: false });
  const kick = useRef<() => void>(() => {});

  useEffect(() => {
    let raf = 0, started = false, layoutDirty = true;
    const stops: Array<() => void> = [];
    live.current.reduced = !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    const measure = () => {
      const nodes = Array.from(document.querySelectorAll('.tl > .st')) as HTMLElement[];
      const heroPath = getHeroHandoff().ribbonPath;
      const join = heroPath ? joinFromHeroPath(heroPath, window.scrollX, window.scrollY) : null;
      if (!nodes.length || !join) { live.current.path = null; setPath(null); return; }
      const b = Math.max(64, Math.min(116, Math.round(window.innerWidth * 0.075 / 8) * 8)); // same as the hero band
      const cards = nodes.map(n => {
        const r = n.getBoundingClientRect();
        return { x: r.left + window.scrollX, y: r.top + window.scrollY, w: r.width, h: r.height };
      });
      const next = pageRibbonPath({ join, cards, band: b, pageW: window.innerWidth });
      // The desktop side column sits within a strap's reach: the band runs behind it, never in front.
      const side = (document.querySelector('.tab1-grid > :nth-child(2)') as HTMLElement | null)?.getBoundingClientRect();
      const column = side && side.width > 0 && side.height > 0 ? [{ x: side.left + window.scrollX, y: side.top + window.scrollY, w: side.width, h: side.height }] : [];
      live.current = { ...live.current, path: next, cards, fronts: pageRibbonFronts(next, cards.length), column, band: b };
      setPath(next); setBand(b); setCardsState(cards); setFrontsState(live.current.fronts);
      setPage({ w: document.documentElement.scrollWidth, h: document.documentElement.scrollHeight });
      silk.current?.setPath(next);
    };

    const update = () => {
      const { path: p, cards, fronts, column, reduced } = live.current;
      if (!p) return;
      const sx = window.scrollX, sy = window.scrollY, vh = window.innerHeight;
      const reveal = reduced ? 1 : revealAtY(p, sy + TIP_VIEWPORT_FRACTION * vh);
      const near = cards.map((c, i) => i).filter(i => cards[i].y + cards[i].h > sy - vh && cards[i].y < sy + 2 * vh).slice(0, MAX_MASKS - column.length);
      silk.current?.setReveal(reveal);
      // fronts of 2 never match an arc fraction (0..1): the column only ever hides the band
      silk.current?.setMasks?.([...near.map(i => cards[i]), ...column], [...near.map(i => fronts[i]), ...column.map(() => [2, 2, 2, 2])]);
      // last: the view offset paints this frame with reveal and masks already in place
      silk.current?.setViewOffset?.(sx, sy);
      if (svg.current) svg.current.style.transform = `translate(${-sx}px, ${-sy}px)`;
      for (const el of [svgOutline.current, svgBody.current]) if (el) el.style.strokeDashoffset = String(1 - reveal);
      // Fallback corner straps draw unmasked over their own arc-length range, cut at the reveal.
      svgStraps.current.forEach((el, j) => {
        const f = fronts[j >> 1];
        if (!el || !f) return;
        const a = f[(j & 1) * 2], end = Math.min(f[(j & 1) * 2 + 1], reveal);
        el.style.strokeDasharray = end > a ? `0 ${a} ${end - a} 2` : '0 2';
      });
    };

    // Layout reads and GPU writes happen together, once per frame.
    const frame = () => {
      raf = 0;
      if (layoutDirty) { layoutDirty = false; measure(); }
      update();
    };
    const schedule = (relayout = false) => {
      if (relayout) layoutDirty = true;
      if (!raf) raf = requestAnimationFrame(frame);
    };

    kick.current = () => { if (started) schedule(); };
    const start = () => {
      if (started) return;
      started = true;
      const onScroll = () => schedule();
      const onResize = () => schedule(true);
      window.addEventListener('scroll', onScroll, { passive: true });
      window.addEventListener('resize', onResize);
      // Cards and the tab page animate in with transforms; rects read mid-animation are off until re-measured.
      document.addEventListener('animationend', onResize);
      stops.push(() => { window.removeEventListener('scroll', onScroll); window.removeEventListener('resize', onResize); document.removeEventListener('animationend', onResize); });
      const ro = new ResizeObserver(() => schedule(true));
      const tl = document.querySelector('.tl');
      if (tl) ro.observe(tl);
      document.querySelectorAll('.tl > .st').forEach(n => ro.observe(n));
      // The hero's height moves the timeline without resizing it.
      const heroStage = document.querySelector('.hero-stage');
      if (heroStage) ro.observe(heroStage);
      stops.push(() => ro.disconnect());
      if (tl) {
        // The band's tail reaches past .tl: pause only once it is surely off screen.
        const io = new IntersectionObserver(entries => setPaused(!entries[entries.length - 1]?.isIntersecting), { rootMargin: '50% 0px' });
        io.observe(tl);
        stops.push(() => io.disconnect());
      }
      stops.push(subscribeHeroHandoff(() => schedule(true)));
      void document.fonts?.ready.then(() => schedule(true));
      schedule(true);
    };

    // The intro owns the hero ribbon while it plays; join once it has ended.
    const root = document.documentElement;
    if (root.dataset.intro !== 'on') start();
    else {
      const mo = new MutationObserver(() => { if (root.dataset.intro !== 'on') { mo.disconnect(); start(); } });
      mo.observe(root, { attributes: true, attributeFilter: ['data-intro'] });
      stops.push(() => mo.disconnect());
    }

    return () => { cancelAnimationFrame(raf); stops.forEach(stop => stop()); };
  }, []);

  // A freshly mounted canvas or SVG missed the frame that measured it: paint it now.
  useEffect(() => { kick.current(); }, [path, fallback]);

  if (!path) return null;

  if (fallback) {
    const d = catmullRomToSvgPath(path);
    return (
      <Portal>
      <div className="page-ribbon" aria-hidden="true">
        <svg ref={svg} className="page-ribbon-fallback" width={page.w} height={page.h}>
          <defs>
            <mask id="page-ribbon-mask" maskUnits="userSpaceOnUse" x={0} y={0} width={page.w} height={page.h}>
              <rect x={0} y={0} width={page.w} height={page.h} fill="white" />
              {cardsState.map((c, i) => <rect key={`c${i}`} x={c.x} y={c.y} width={c.w} height={c.h} fill="black" />)}
            </mask>
          </defs>
          <path ref={svgOutline} className="ribbon-outline" d={d} pathLength={1} mask="url(#page-ribbon-mask)" style={{ strokeWidth: band + 8, strokeDasharray: '1 1' }} />
          <path ref={svgBody} className="ribbon-body" d={d} pathLength={1} mask="url(#page-ribbon-mask)" style={{ strokeWidth: band, strokeDasharray: '1 1' }} />
          {frontsState.flatMap((_, k) => [0, 1].map(side => (
            <path key={`s${k}-${side}`} ref={el => { svgStraps.current[k * 2 + side] = el; }} className="ribbon-body" d={d} pathLength={1} style={{ strokeWidth: band, strokeDasharray: '0 2' }} />
          )))}
        </svg>
      </div>
      </Portal>
    );
  }

  // Portal: the tab page is animated (transformed), which would turn `fixed`
  // into "fixed to the page" and size the canvas to the content column.
  return (
    <Portal>
    <div className="page-ribbon" aria-hidden="true" style={paused ? { visibility: 'hidden' } : undefined}>
      <SilkRibbon ref={silk} points={path} ribbonText={ribbonText} width={band}
        twist={0} wave={1.45} tieStart twistSpeed={0.5} paused={paused}
        segments={pageRibbonSegments(path)} maxSegments={2000}
        onFallback={() => setFallback(true)} />
    </div>
    </Portal>
  );
}
