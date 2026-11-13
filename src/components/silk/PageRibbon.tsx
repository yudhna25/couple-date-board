'use client';

import { useEffect, useRef, useState } from 'react';
import { SilkRibbon, type SilkRibbonHandle } from './SilkRibbon';
import { getHeroHandoff, subscribeHeroHandoff } from '@/lib/hero-handoff';
import { catmullRomToSvgPath } from '@/lib/ribbon-math';
import type { RibbonPoint } from '@/lib/silk-ribbon';
import {
  TIP_VIEWPORT_FRACTION, cornerZones, joinFromHeroPath, pageRibbonPath, revealAtY, type Rect,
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
  const [path, setPath] = useState<RibbonPoint[] | null>(null);
  const [band, setBand] = useState(64);
  const [cardsState, setCardsState] = useState<Rect[]>([]);
  const [page, setPage] = useState({ w: 0, h: 0 });
  const [fallback, setFallback] = useState(false);
  const [paused, setPaused] = useState(false);
  const live = useRef({ path: null as RibbonPoint[] | null, cards: [] as Rect[], band: 64, reduced: false });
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
      const b = Math.max(64, Math.min(116, window.innerWidth * 0.075));
      const cards = nodes.map(n => {
        const r = n.getBoundingClientRect();
        return { x: r.left + window.scrollX, y: r.top + window.scrollY, w: r.width, h: r.height };
      });
      const next = pageRibbonPath({ join, cards, band: b, pageW: window.innerWidth });
      live.current = { ...live.current, path: next, cards, band: b };
      setPath(next); setBand(b); setCardsState(cards);
      setPage({ w: document.documentElement.scrollWidth, h: document.documentElement.scrollHeight });
      silk.current?.setPath(next);
    };

    const update = () => {
      const { path: p, cards, band: b, reduced } = live.current;
      if (!p) return;
      const sx = window.scrollX, sy = window.scrollY, vh = window.innerHeight;
      const reveal = reduced ? 1 : revealAtY(p, sy + TIP_VIEWPORT_FRACTION * vh);
      const near = cards.filter(c => c.y + c.h > sy - vh && c.y < sy + 2 * vh).slice(0, MAX_MASKS);
      silk.current?.setViewOffset?.(sx, sy);
      silk.current?.setReveal(reveal);
      silk.current?.setMasks?.(near, near.flatMap(c => cornerZones(c, b)));
      if (svg.current) svg.current.style.transform = `translate(${-sx}px, ${-sy}px)`;
      for (const el of [svgOutline.current, svgBody.current]) if (el) el.style.strokeDashoffset = String(1 - reveal);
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
      stops.push(() => { window.removeEventListener('scroll', onScroll); window.removeEventListener('resize', onResize); });
      const ro = new ResizeObserver(() => schedule(true));
      const tl = document.querySelector('.tl');
      if (tl) ro.observe(tl);
      document.querySelectorAll('.tl > .st').forEach(n => ro.observe(n));
      stops.push(() => ro.disconnect());
      if (tl) {
        const io = new IntersectionObserver(entries => setPaused(!entries[entries.length - 1]?.isIntersecting));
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
      <div className="page-ribbon" aria-hidden="true">
        <svg ref={svg} className="page-ribbon-fallback" width={page.w} height={page.h}>
          <defs>
            <mask id="page-ribbon-mask" maskUnits="userSpaceOnUse" x={0} y={0} width={page.w} height={page.h}>
              <rect x={0} y={0} width={page.w} height={page.h} fill="white" />
              {cardsState.map((c, i) => <rect key={`c${i}`} x={c.x} y={c.y} width={c.w} height={c.h} fill="black" />)}
              {cardsState.flatMap(c => cornerZones(c, band)).map((z, i) => <rect key={`z${i}`} x={z.x} y={z.y} width={z.w} height={z.h} fill="white" />)}
            </mask>
          </defs>
          <path ref={svgOutline} className="ribbon-outline" d={d} pathLength={1} mask="url(#page-ribbon-mask)" style={{ strokeWidth: band + 8, strokeDasharray: '1 1' }} />
          <path ref={svgBody} className="ribbon-body" d={d} pathLength={1} mask="url(#page-ribbon-mask)" style={{ strokeWidth: band, strokeDasharray: '1 1' }} />
        </svg>
      </div>
    );
  }

  return (
    <div className="page-ribbon" aria-hidden="true">
      <SilkRibbon ref={silk} points={path} ribbonText={ribbonText} width={band}
        twist={0} wave={1.45} tieStart twistSpeed={0.5} paused={paused}
        onFallback={() => setFallback(true)} />
    </div>
  );
}
