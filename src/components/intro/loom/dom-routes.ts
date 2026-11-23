import {
  attachDetails,
  centerlines,
  chainLength,
  inkMap,
  orderWalk,
  smoothChain,
  type Chain,
  type Pt,
  type Raster,
} from '../../../lib/loom/trace';

export type StrandName =
  | 'trang'
  | 'nang'
  | 'chang'
  | 'bang'
  | 'trai'
  | 'phai'
  | 'ten'
  | 'dauTrai'
  | 'dauPhai'
  | 'tabTrai'
  | 'tabPhai';

export interface StrandRoute {
  name: StrandName;
  /** Null means the strand launches down the nearest free warp thread. */
  start: Pt | null;
  main: Chain[];
  children: { at: number; chains: Chain[] }[];
}

export type TextRaster = (text: string, font: string, w: number, h: number, scale: number) => Raster;

export interface BoardParts {
  vineL: Chain[];
  vineR: Chain[];
  frameOuter: Chain;
  frameInner: Chain;
  corners: Chain[];
  rings: Chain[];
  thorns: Chain[];
  textLines: Chain[][];
  button: { box: Chain; text: Chain[] } | null;
  peek: Chain[];
}

const SVG_NS = 'http://www.w3.org/2000/svg';
const TEXT_SCALE = 3;
const EMOJI_RE = /\p{Extended_Pictographic}/u;
const SVG_GEOM_SELECTOR = 'path, circle, ellipse, rect, line, polyline, polygon';
const SVG_GEOM_TAGS = new Set(['path', 'circle', 'ellipse', 'rect', 'line', 'polyline', 'polygon']);

function dist(a: Pt, b: Pt): number {
  return Math.hypot(a[0] - b[0], a[1] - b[1]);
}

function nonEmpty(chains: Chain[]): Chain[] {
  return chains.filter((c) => c.length >= 2);
}

function orientVertical(chain: Chain, direction: 'down' | 'up'): Chain {
  if (chain.length < 2) return chain;
  const dy = chain[chain.length - 1][1] - chain[0][1];
  const needsFlip = direction === 'down' ? dy < 0 : dy > 0;
  return needsFlip ? chain.slice().reverse() : chain;
}

function orientHorizontal(chain: Chain, direction: 'right' | 'left'): Chain {
  if (chain.length < 2) return chain;
  const dx = chain[chain.length - 1][0] - chain[0][0];
  const needsFlip = direction === 'right' ? dx < 0 : dx > 0;
  return needsFlip ? chain.slice().reverse() : chain;
}

function orientFrom(chain: Chain, from: Pt): Chain {
  if (chain.length < 2) return chain;
  const d0 = dist(chain[0], from);
  const d1 = dist(chain[chain.length - 1], from);
  return d1 < d0 ? chain.slice().reverse() : chain;
}

function chainBounds(chain: Chain): { minX: number; maxX: number; minY: number; maxY: number; cx: number; cy: number } {
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const [x, y] of chain) {
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }
  return { minX, maxX, minY, maxY, cx: (minX + maxX) / 2, cy: (minY + maxY) / 2 };
}

/** Order chains by visual line (top to bottom), then left to right within each line. */
function sortReadingOrder(chains: Chain[]): Chain[] {
  const items = nonEmpty(chains).map((chain, index) => ({ chain, index, ...chainBounds(chain) }));
  if (items.length <= 1) return items.map((it) => it.chain);
  items.sort((a, b) => a.cy - b.cy || a.minX - b.minX || a.index - b.index);
  const lines: (typeof items)[] = [];
  for (const item of items) {
    const h = Math.max(8, item.maxY - item.minY);
    const line = lines.find((group) => {
      const ref = group[0];
      const refH = Math.max(8, ref.maxY - ref.minY);
      return Math.abs(item.cy - ref.cy) <= Math.max(h, refH) * 0.65;
    });
    if (line) line.push(item);
    else lines.push([item]);
  }
  lines.sort((a, b) => Math.min(...a.map((it) => it.minY)) - Math.min(...b.map((it) => it.minY)));
  const out: Chain[] = [];
  for (const line of lines) {
    line.sort((a, b) => a.minX - b.minX || a.minY - b.minY || a.index - b.index);
    for (const it of line) out.push(it.chain);
  }
  return out;
}

/** Rotate a closed polygon/loop to start at the point nearest `target`, wound clockwise in y-down screen coordinates. */
function rotateClosedChain(chain: Chain, target: Pt, clockwise = true): Chain {
  if (chain.length < 3) return chain;
  const closed = dist(chain[0], chain[chain.length - 1]) < 1e-2;
  const verts = closed ? chain.slice(0, -1) : chain.slice();
  if (verts.length < 3) return chain;

  let area2 = 0;
  for (let i = 0; i < verts.length; i++) {
    const [x1, y1] = verts[i];
    const [x2, y2] = verts[(i + 1) % verts.length];
    area2 += x1 * y2 - x2 * y1;
  }
  if (clockwise && area2 < 0) verts.reverse();
  if (!clockwise && area2 > 0) verts.reverse();

  let bestSeg = 0;
  let bestT = 0;
  let bestDist = Infinity;
  let bestPt: Pt = verts[0];
  for (let i = 0; i < verts.length; i++) {
    const a = verts[i];
    const b = verts[(i + 1) % verts.length];
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const len2 = dx * dx + dy * dy;
    const t = len2 > 0 ? Math.max(0, Math.min(1, ((target[0] - a[0]) * dx + (target[1] - a[1]) * dy) / len2)) : 0;
    const px = a[0] + dx * t;
    const py = a[1] + dy * t;
    const d = Math.hypot(px - target[0], py - target[1]);
    if (d < bestDist) {
      bestDist = d;
      bestSeg = i;
      bestT = t;
      bestPt = [px, py];
    }
  }

  const out: Chain = [];
  const n = verts.length;
  if (bestT <= 1e-4) {
    for (let k = 0; k < n; k++) out.push(verts[(bestSeg + k) % n]);
    out.push(verts[bestSeg]);
  } else if (bestT >= 1 - 1e-4) {
    const start = (bestSeg + 1) % n;
    for (let k = 0; k < n; k++) out.push(verts[(start + k) % n]);
    out.push(verts[start]);
  } else {
    out.push(bestPt);
    for (let k = 1; k <= n; k++) out.push(verts[(bestSeg + k) % n]);
    out.push(bestPt);
  }
  return out;
}

function splitChainAtMidpoint(chain: Chain): [Chain, Chain] {
  if (chain.length < 2) return [chain, chain];
  const oriented = orientHorizontal(chain, 'right');
  const total = chainLength(oriented);
  if (total <= 0) return [oriented, oriented.slice().reverse()];
  const half = total / 2;
  let acc = 0;
  const left: Chain = [oriented[0]];
  let mid: Pt = oriented[oriented.length - 1];
  let splitIdx = oriented.length - 1;
  for (let i = 1; i < oriented.length; i++) {
    const a = oriented[i - 1];
    const b = oriented[i];
    const seg = dist(a, b);
    if (acc + seg >= half) {
      const t = seg > 0 ? (half - acc) / seg : 0;
      mid = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
      if (dist(left[left.length - 1], mid) > 1e-4) left.push(mid);
      splitIdx = i;
      break;
    }
    left.push(b);
    acc += seg;
  }
  const rightForward: Chain = [mid];
  for (let i = splitIdx; i < oriented.length; i++) {
    if (dist(rightForward[rightForward.length - 1], oriented[i]) > 1e-4) rightForward.push(oriented[i]);
  }
  const right = rightForward.reverse();
  return [left, right];
}

function cumulativeOffsets(chains: Chain[]): { offsets: number[]; total: number } {
  const offsets: number[] = [];
  let total = 0;
  for (const chain of chains) {
    offsets.push(total);
    total += chainLength(chain);
  }
  return { offsets, total };
}

function rectLoopChain(left: number, top: number, width: number, height: number): Chain {
  return [
    [left, top],
    [left + width, top],
    [left + width, top + height],
    [left, top + height],
    [left, top],
  ];
}

/** Split a closed polyline into straight/smooth edges at sharp corners (> 60 deg turn), with cumulative arc-length starts. */
function splitLoopAtCorners(loop: Chain): { edge: Chain; startOffset: number; dir: Pt }[] {
  if (loop.length < 2) return [];
  const edges: { edge: Chain; startOffset: number; dir: Pt }[] = [];
  let cur: Chain = [loop[0]];
  let curStart = 0;
  let acc = 0;
  let prevDir: Pt | null = null;

  const unitDir = (ch: Chain): Pt => {
    const dx = ch[ch.length - 1][0] - ch[0][0];
    const dy = ch[ch.length - 1][1] - ch[0][1];
    const len = Math.hypot(dx, dy);
    return len > 1e-6 ? [dx / len, dy / len] : [1, 0];
  };

  for (let i = 1; i < loop.length; i++) {
    const a = loop[i - 1];
    const b = loop[i];
    const segLen = dist(a, b);
    if (segLen < 1e-4) continue;
    const segDir: Pt = [(b[0] - a[0]) / segLen, (b[1] - a[1]) / segLen];
    if (prevDir && prevDir[0] * segDir[0] + prevDir[1] * segDir[1] < 0.5 && cur.length >= 2) {
      edges.push({ edge: cur, startOffset: curStart, dir: unitDir(cur) });
      cur = [a, b];
      curStart = acc;
    } else {
      cur.push(b);
    }
    prevDir = segDir;
    acc += segLen;
  }
  if (cur.length >= 2) {
    edges.push({ edge: cur, startOffset: curStart, dir: unitDir(cur) });
  }
  return edges;
}

/**
 * Pure composer for the hanging date board (`bang`), in spec §9 order (Jue's pick, 22/11):
 * left vine down -> outer frame clockwise from the left vine -> right vine upward -> peek board edge.
 */
export function boardRoute(p: BoardParts): StrandRoute {
  const vineL = nonEmpty(p.vineL)
    .map((c) => orientVertical(c, 'down'))
    .sort((a, b) => a[0][1] - b[0][1]);

  const leftAnchor: Pt | null = vineL.length
    ? vineL[vineL.length - 1][vineL[vineL.length - 1].length - 1]
    : p.frameOuter.length >= 3
    ? (() => {
        const b = chainBounds(p.frameOuter);
        return [b.minX, b.minY] as Pt;
      })()
    : null;

  const frameOuter =
    p.frameOuter.length >= 3 && leftAnchor
      ? rotateClosedChain(p.frameOuter, leftAnchor, true)
      : p.frameOuter.length >= 2
      ? p.frameOuter
      : [];

  const vineR = nonEmpty(p.vineR)
    .map((c) => orientVertical(c, 'up'))
    .sort((a, b) => b[0][1] - a[0][1]);

  const peekAnchor: Pt = vineR.length
    ? vineR[vineR.length - 1][vineR[vineR.length - 1].length - 1]
    : frameOuter.length
    ? frameOuter[frameOuter.length - 1]
    : [0, 0];
  const peek = nonEmpty(p.peek).length ? orderWalk(nonEmpty(p.peek), peekAnchor) : [];

  const main: Chain[] = [];
  main.push(...vineL);
  const frameIndex = main.length;
  if (frameOuter.length >= 2) main.push(frameOuter);
  main.push(...vineR);
  main.push(...peek);

  const { offsets, total } = cumulativeOffsets(main);
  const frameBaseOffset = frameIndex < offsets.length ? offsets[frameIndex] : 0;
  const frameStartAt = total > 0 && frameOuter.length >= 2 ? frameBaseOffset / total : 0;
  const frameLen = frameOuter.length >= 2 ? chainLength(frameOuter) : 0;
  const frameEndAt = total > 0 ? (frameBaseOffset + frameLen) / total : 1;
  const frameSpan = Math.max(0.05, frameEndAt - frameStartAt);

  const children: { at: number; chains: Chain[] }[] = [];

  // Open each inner-frame edge with the outer edge it lines, following the same clockwise loop
  if (p.frameInner.length >= 3 && frameOuter.length >= 3 && leftAnchor) {
    const innerLoop = rotateClosedChain(p.frameInner, leftAnchor, true);
    const outerEdges = splitLoopAtCorners(frameOuter);
    const innerEdges = splitLoopAtCorners(innerLoop);
    if (outerEdges.length > 0 && innerEdges.length > 0) {
      if (innerEdges.length === outerEdges.length) {
        for (let i = 0; i < innerEdges.length; i++) {
          const at = total > 0 ? (frameBaseOffset + outerEdges[i].startOffset) / total : frameStartAt;
          children.push({ at, chains: [innerEdges[i].edge] });
        }
      } else {
        let outerCursor = 0;
        for (const ie of innerEdges) {
          let matched = outerCursor;
          for (let j = outerCursor; j < outerEdges.length; j++) {
            const dot = ie.dir[0] * outerEdges[j].dir[0] + ie.dir[1] * outerEdges[j].dir[1];
            if (dot > 0.7) {
              matched = j;
              outerCursor = j + 1;
              break;
            }
          }
          const ref = outerEdges[Math.min(matched, outerEdges.length - 1)];
          const at = total > 0 ? (frameBaseOffset + ref.startOffset) / total : frameStartAt;
          children.push({ at, chains: [ie.edge] });
        }
      }
    } else {
      children.push({ at: frameStartAt, chains: [innerLoop] });
    }
  } else if (p.frameInner.length >= 2) {
    children.push({ at: frameStartAt, chains: [p.frameInner] });
  }

  const spatialDetails = [...nonEmpty(p.thorns), ...nonEmpty(p.rings), ...nonEmpty(p.corners)];
  if (spatialDetails.length && main.length) {
    for (const cluster of attachDetails(main, spatialDetails, Infinity)) {
      children.push(cluster);
    }
  }

  const textGroups: Chain[][] = [];
  for (const line of p.textLines) {
    const clean = nonEmpty(line);
    if (clean.length) textGroups.push(clean);
  }
  if (p.button) {
    const btnChains: Chain[] = [];
    if (p.button.box.length >= 2) btnChains.push(p.button.box);
    btnChains.push(...nonEmpty(p.button.text));
    if (btnChains.length) textGroups.push(btnChains);
  }

  const textStart = Math.min(0.95, frameStartAt + frameSpan * 0.08);
  const textEnd = Math.min(0.98, frameStartAt + frameSpan * 0.78);
  const count = textGroups.length;
  for (let i = 0; i < count; i++) {
    const u = count === 1 ? 0.5 : i / (count - 1);
    const at = textStart + (textEnd - textStart) * u;
    children.push({ at, chains: textGroups[i] });
  }

  children.sort((a, b) => a.at - b.at);
  return { name: 'bang', start: null, main, children };
}

/**
 * Pure composer for the couple's names, divider rosette, optional countdown, and "Xem hành trình" link (`ten`).
 */
export function namesRoute(p: {
  names: Chain[];
  dividerL: Chain;
  rosette: Chain[];
  dividerR: Chain;
  countdown?: Chain[];
  link: { underline: Chain; text: Chain[] } | null;
}): StrandRoute {
  const main: Chain[] = [];
  const children: { at: number; chains: Chain[] }[] = [];

  main.push(...sortReadingOrder(p.names));

  if (p.dividerL.length >= 2) {
    main.push(orientHorizontal(p.dividerL, 'right'));
  }

  const rosetteChains = nonEmpty(p.rosette);
  if (rosetteChains.length) {
    const from: Pt = main.length ? main[main.length - 1][main[main.length - 1].length - 1] : rosetteChains[0][0];
    main.push(...orderWalk(rosetteChains, from));
  }

  const dividerRIndex = main.length;
  if (p.dividerR.length >= 2) {
    main.push(orientHorizontal(p.dividerR, 'right'));
  }

  const linkIndex = main.length;
  if (p.link && p.link.underline.length >= 2) {
    const from: Pt = main.length ? main[main.length - 1][main[main.length - 1].length - 1] : p.link.underline[0];
    main.push(orientFrom(p.link.underline, from));
  }

  const { offsets, total } = cumulativeOffsets(main);
  const countdownChains = p.countdown ? nonEmpty(p.countdown) : [];
  if (countdownChains.length) {
    const at =
      total > 0 && p.dividerR.length >= 2
        ? (offsets[dividerRIndex] + chainLength(main[dividerRIndex]) * 0.7) / total
        : 0.75;
    children.push({ at, chains: countdownChains });
  }

  if (p.link) {
    const linkText = nonEmpty(p.link.text);
    if (linkText.length) {
      const at = total > 0 && linkIndex < offsets.length ? offsets[linkIndex] / total : 0.9;
      children.push({ at, chains: linkText });
    }
  }

  children.sort((a, b) => a.at - b.at);
  return { name: 'ten', start: null, main, children };
}

/**
 * Pure composer for the two header strands (`dauTrai`, `dauPhai`).
 * Left strand leaves `beam.left`: heart then "Date Board".
 * Right strand leaves `beam.right`: rose button, bell, then avatar circle.
 */
export function headerRoutes(
  p: { heart: Chain[]; brand: Chain[]; rose: Chain[]; bell: Chain[]; avatar: Chain[] },
  beam: { left: Pt; right: Pt },
): [StrandRoute, StrandRoute] {
  const leftMain: Chain[] = [];
  const heartChains = nonEmpty(p.heart);
  if (heartChains.length) leftMain.push(...orderWalk(heartChains, beam.left));
  leftMain.push(...sortReadingOrder(p.brand));
  const dauTrai: StrandRoute = { name: 'dauTrai', start: beam.left, main: leftMain, children: [] };

  const rightMain: Chain[] = [];
  const rightChildren: { at: number; chains: Chain[] }[] = [];

  const roseChains = nonEmpty(p.rose);
  let roseExtras: Chain[] = [];
  if (roseChains.length) {
    // Keep the outer thorn ring (longest stroke) on the main strand; delicate inner petals/label bloom as children.
    let longestIdx = 0;
    let longestLen = -1;
    for (let i = 0; i < roseChains.length; i++) {
      const len = chainLength(roseChains[i]);
      if (len > longestLen) {
        longestLen = len;
        longestIdx = i;
      }
    }
    rightMain.push(orientFrom(roseChains[longestIdx], beam.right));
    roseExtras = roseChains.filter((_, i) => i !== longestIdx);
  }

  const bellChains = nonEmpty(p.bell);
  if (bellChains.length) {
    const from = rightMain.length ? rightMain[rightMain.length - 1][rightMain[rightMain.length - 1].length - 1] : beam.right;
    rightMain.push(...orderWalk(bellChains, from));
  }

  const avatarIndex = rightMain.length;
  const avatarChains = nonEmpty(p.avatar);
  let avatarExtras: Chain[] = [];
  if (avatarChains.length) {
    const from = rightMain.length ? rightMain[rightMain.length - 1][rightMain[rightMain.length - 1].length - 1] : beam.right;
    rightMain.push(orientFrom(avatarChains[0], from));
    avatarExtras = avatarChains.slice(1);
  }

  const { offsets, total } = cumulativeOffsets(rightMain);
  if (roseExtras.length) {
    rightChildren.push({ at: 0, chains: roseExtras });
  }
  if (avatarExtras.length) {
    const at = total > 0 && avatarIndex < offsets.length ? offsets[avatarIndex] / total : 0.85;
    rightChildren.push({ at, chains: avatarExtras });
  }

  rightChildren.sort((a, b) => a.at - b.at);
  const dauPhai: StrandRoute = { name: 'dauPhai', start: beam.right, main: rightMain, children: rightChildren };
  return [dauTrai, dauPhai];
}

/**
 * Pure composer for the two tab-bar strands (`tabTrai`, `tabPhai`).
 * Left leaves `weights.left`: diamond, left half of top line to midpoint, then icons 2 -> 1 (with labels as children).
 * Right leaves `weights.right`: right half of top line to midpoint, then icons 3 -> 4 -> 5 (with labels as children).
 */
export function tabRoutes(
  p: { diamond: Chain[]; line: Chain; icons: Chain[][]; labels: Chain[][] },
  weights: { left: Pt; right: Pt },
): [StrandRoute, StrandRoute] {
  const [lineLeft, lineRight] = p.line.length >= 2 ? splitChainAtMidpoint(p.line) : [[], []];
  const split = Math.floor(p.icons.length / 2);

  const buildSide = (
    name: 'tabTrai' | 'tabPhai',
    start: Pt,
    leading: Chain[],
    halfLine: Chain,
    iconIndices: number[],
  ): StrandRoute => {
    const main: Chain[] = [];
    const iconAnchors: { mainIdx: number; label: Chain[] }[] = [];

    if (leading.length) main.push(...orderWalk(leading, start));
    if (halfLine.length >= 2) main.push(halfLine);

    for (const idx of iconIndices) {
      const iconChains = nonEmpty(p.icons[idx] ?? []);
      const mainIdx = main.length;
      if (iconChains.length) {
        const from = main.length ? main[main.length - 1][main[main.length - 1].length - 1] : start;
        main.push(...orderWalk(iconChains, from));
      }
      const label = nonEmpty(p.labels[idx] ?? []);
      if (label.length) iconAnchors.push({ mainIdx, label });
    }

    const { offsets, total } = cumulativeOffsets(main);
    const children: { at: number; chains: Chain[] }[] = [];
    for (const { mainIdx, label } of iconAnchors) {
      const at = total > 0 && mainIdx < offsets.length ? offsets[mainIdx] / total : 1;
      children.push({ at, chains: label });
    }
    children.sort((a, b) => a.at - b.at);
    return { name, start, main, children };
  };

  // Left fans back outward from the middle: icon 2 (index 1), then icon 1 (index 0).
  const leftIndices: number[] = [];
  for (let i = split - 1; i >= 0; i--) leftIndices.push(i);
  // Right fans outward from the middle: icons 3, 4, 5 (indices 2, 3, 4).
  const rightIndices: number[] = [];
  for (let i = split; i < p.icons.length; i++) rightIndices.push(i);

  const tabTrai = buildSide('tabTrai', weights.left, nonEmpty(p.diamond), lineLeft, leftIndices);
  const tabPhai = buildSide('tabPhai', weights.right, [], lineRight, rightIndices);
  return [tabTrai, tabPhai];
}

/* =========================== Browser Adapters =========================== */

function getWin(el: Element | Document): Window | typeof globalThis {
  const doc = 'ownerDocument' in el && el.ownerDocument ? el.ownerDocument : (el as Document);
  return (doc as Document).defaultView ?? globalThis;
}

function getStyle(el: Element, pseudo?: string | null): CSSStyleDeclaration | null {
  const win = getWin(el);
  if (typeof win.getComputedStyle !== 'function') return null;
  return pseudo ? win.getComputedStyle(el, pseudo) : win.getComputedStyle(el);
}

function isHiddenStyle(cs: CSSStyleDeclaration | null): boolean {
  if (!cs) return false;
  if (cs.display === 'none') return true;
  if (cs.visibility === 'hidden' || cs.visibility === 'collapse') return true;
  const opacity = parseFloat(cs.opacity);
  if (Number.isFinite(opacity) && opacity <= 0) return true;
  return false;
}

function isElementVisible(el: Element, stopAt?: Element | null): boolean {
  let cur: Element | null = el;
  while (cur) {
    const tag = cur.tagName?.toLowerCase();
    if (tag === 'defs' || tag === 'clippath' || tag === 'mask' || tag === 'symbol' || tag === 'pattern') return false;
    const cs = getStyle(cur);
    if (isHiddenStyle(cs)) return false;
    if (cur.classList?.contains('visually-hidden') || cur.classList?.contains('gothic-sr-only')) return false;
    if (cs?.clipPath && cs.clipPath.includes('inset(50%)')) return false;
    if (cur === stopAt) break;
    cur = cur.parentElement;
  }
  return true;
}

function parseColorAlpha(color: string | undefined): number {
  if (!color || color === 'none' || color === 'transparent') return 0;
  const rgba = color.match(/rgba?\([^,]+,[^,]+,[^,]+(?:[,/]\s*([\d.]+%?))?\)/);
  if (!rgba || !rgba[1]) return 1;
  return rgba[1].endsWith('%') ? parseFloat(rgba[1]) / 100 : parseFloat(rgba[1]);
}

function hasVisibleSvgPaint(el: Element): boolean {
  const cs = getStyle(el);
  if (!cs) return true;
  const fillAlpha = parseColorAlpha(cs.fill) * (Number.isFinite(parseFloat(cs.fillOpacity)) ? parseFloat(cs.fillOpacity) : 1);
  const strokeWidth = parseFloat(cs.strokeWidth);
  const strokeAlpha =
    parseColorAlpha(cs.stroke) *
    (Number.isFinite(parseFloat(cs.strokeOpacity)) ? parseFloat(cs.strokeOpacity) : 1) *
    (Number.isFinite(strokeWidth) && strokeWidth <= 0 ? 0 : 1);
  return fillAlpha > 0 || strokeAlpha > 0;
}

/** Split an SVG path `d` string with multiple M/m subpaths into standalone absolute-M subpath strings. */
function splitSvgSubpaths(d: string): string[] {
  const tokens = d.match(/[a-zA-Z]|[-+]?(?:\d*\.\d+|\d+\.?)(?:[eE][-+]?\d+)?/g);
  if (!tokens) return [d];
  let moveCount = 0;
  for (const t of tokens) if (t === 'M' || t === 'm') moveCount++;
  if (moveCount <= 1) return [d];

  const subpaths: string[] = [];
  let cur: string[] = [];
  let cx = 0, cy = 0, sx = 0, sy = 0;
  let i = 0;
  const num = () => Number(tokens[i++]);
  const isNum = () => i < tokens.length && !/^[a-zA-Z]$/.test(tokens[i]);

  while (i < tokens.length) {
    const cmd = tokens[i++];
    if (!/^[a-zA-Z]$/.test(cmd)) continue;
    const upper = cmd.toUpperCase();
    const rel = cmd !== upper;

    if (upper === 'M') {
      if (cur.length) subpaths.push(cur.join(' '));
      cur = [];
      let first = true;
      while (isNum()) {
        const x = num() + (rel ? cx : 0);
        const y = num() + (rel ? cy : 0);
        if (first) {
          cur.push(`M ${x} ${y}`);
          sx = x;
          sy = y;
          first = false;
        } else {
          cur.push(`L ${x} ${y}`);
        }
        cx = x;
        cy = y;
      }
    } else if (upper === 'Z') {
      cur.push('Z');
      cx = sx;
      cy = sy;
    } else if (upper === 'L' || upper === 'T') {
      while (isNum()) {
        const x = num() + (rel ? cx : 0);
        const y = num() + (rel ? cy : 0);
        cur.push(`${upper} ${x} ${y}`);
        cx = x;
        cy = y;
      }
    } else if (upper === 'H') {
      while (isNum()) {
        const x = num() + (rel ? cx : 0);
        cur.push(`H ${x}`);
        cx = x;
      }
    } else if (upper === 'V') {
      while (isNum()) {
        const y = num() + (rel ? cy : 0);
        cur.push(`V ${y}`);
        cy = y;
      }
    } else if (upper === 'C') {
      while (isNum()) {
        const x1 = num() + (rel ? cx : 0), y1 = num() + (rel ? cy : 0);
        const x2 = num() + (rel ? cx : 0), y2 = num() + (rel ? cy : 0);
        const x = num() + (rel ? cx : 0), y = num() + (rel ? cy : 0);
        cur.push(`C ${x1} ${y1} ${x2} ${y2} ${x} ${y}`);
        cx = x;
        cy = y;
      }
    } else if (upper === 'S' || upper === 'Q') {
      while (isNum()) {
        const x1 = num() + (rel ? cx : 0), y1 = num() + (rel ? cy : 0);
        const x = num() + (rel ? cx : 0), y = num() + (rel ? cy : 0);
        cur.push(`${upper} ${x1} ${y1} ${x} ${y}`);
        cx = x;
        cy = y;
      }
    } else if (upper === 'A') {
      while (isNum()) {
        const rx = num(), ry = num(), rot = num(), large = num(), sweep = num();
        const x = num() + (rel ? cx : 0), y = num() + (rel ? cy : 0);
        cur.push(`A ${rx} ${ry} ${rot} ${large} ${sweep} ${x} ${y}`);
        cx = x;
        cy = y;
      }
    }
  }
  if (cur.length) subpaths.push(cur.join(' '));
  return subpaths.length ? subpaths : [d];
}

function applyCtm(ctm: DOMMatrixReadOnly, x: number, y: number): Pt {
  return [ctm.a * x + ctm.c * y + ctm.e, ctm.b * x + ctm.d * y + ctm.f];
}

function sampleGeometryElement(geom: SVGGeometryElement, ctm: DOMMatrixReadOnly, step: number): Chain[] {
  if (typeof geom.getTotalLength !== 'function' || typeof geom.getPointAtLength !== 'function') return [];
  const totalLen = geom.getTotalLength();
  if (!Number.isFinite(totalLen) || totalLen <= 0) return [];

  const sx = Math.hypot(ctm.a, ctm.b);
  const sy = Math.hypot(ctm.c, ctm.d);
  const maxScale = Math.max(sx, sy, 1e-3);
  const localStep = Math.max(1e-3, step / maxScale);

  const stops: number[] = [];
  const tag = geom.tagName?.toLowerCase();
  if (tag === 'rect') {
    const w = parseFloat(geom.getAttribute?.('width') ?? '');
    const h = parseFloat(geom.getAttribute?.('height') ?? '');
    const rx = parseFloat(geom.getAttribute?.('rx') ?? '0') || 0;
    const ry = parseFloat(geom.getAttribute?.('ry') ?? '0') || 0;
    if (w > 0 && h > 0 && rx === 0 && ry === 0) {
      const corners = [0, w, w + h, 2 * w + h, totalLen];
      for (let e = 0; e < 4; e++) {
        const a = corners[e], b = corners[e + 1];
        const segScale = e % 2 === 0 ? sx : sy;
        const n = Math.max(1, Math.ceil(((b - a) * Math.max(segScale, 1e-3)) / step));
        for (let i = 0; i < n; i++) stops.push(a + ((b - a) * i) / n);
      }
      stops.push(totalLen);
    }
  }

  if (!stops.length) {
    const n = Math.max(1, Math.ceil(totalLen / localStep));
    for (let i = 0; i <= n; i++) stops.push((totalLen * i) / n);
  }

  const chains: Chain[] = [];
  let current: Chain = [];
  const jumpThreshold = Math.max(step * 3, 4);

  for (const s of stops) {
    const raw = geom.getPointAtLength(s);
    const pt = applyCtm(ctm, raw.x, raw.y);
    if (current.length) {
      const prev = current[current.length - 1];
      const d = dist(prev, pt);
      if (d > jumpThreshold) {
        if (current.length >= 2) chains.push(current);
        current = [pt];
        continue;
      }
      if (d < 1e-4 && s < totalLen) continue;
    }
    current.push(pt);
  }
  if (current.length >= 2) chains.push(current);
  return chains;
}

/** Sample every visible SVG geometry element through `getScreenCTM()` at `step` CSS px (default 1.5 px). */
export function traceSvg(el: SVGGraphicsElement, step = 1.5): Chain[] {
  if (!el || !isElementVisible(el)) return [];
  const tag = el.tagName?.toLowerCase() ?? '';
  const elements: SVGGeometryElement[] = SVG_GEOM_TAGS.has(tag)
    ? [el as unknown as SVGGeometryElement]
    : Array.from(el.querySelectorAll?.(SVG_GEOM_SELECTOR) ?? []) as SVGGeometryElement[];

  const doc = el.ownerDocument;
  const out: Chain[] = [];
  for (const geom of elements) {
    if (!isElementVisible(geom, el) || !hasVisibleSvgPaint(geom)) continue;
    const ctm = geom.getScreenCTM?.();
    if (!ctm) continue;

    if (geom.tagName?.toLowerCase() === 'path') {
      const d = geom.getAttribute?.('d') ?? '';
      const subpaths = d ? splitSvgSubpaths(d) : [];
      if (subpaths.length > 1 && typeof doc?.createElementNS === 'function') {
        const scratch = doc.createElementNS(SVG_NS, 'path');
        for (const sub of subpaths) {
          scratch.setAttribute('d', sub);
          out.push(...sampleGeometryElement(scratch, ctm, step));
        }
        continue;
      }
    }
    out.push(...sampleGeometryElement(geom, ctm, step));
  }
  return out;
}

/**
 * Split a thorn-vine `<path>` (generated by `thornPath`: M/L polyline with `p -> tip -> p` spikes)
 * into its smooth stem and individual thorn spikes `[base, tip]`, transformed through `getScreenCTM()`.
 */
function splitVineThorns(pathEl: SVGPathElement, step = 1.5): { stem: Chain[]; thorns: Chain[] } {
  if (!isElementVisible(pathEl)) return { stem: [], thorns: [] };
  const ctm = pathEl.getScreenCTM?.();
  const d = pathEl.getAttribute?.('d') ?? '';
  if (!ctm || !d || /[^MLml0-9.,\s+-]/.test(d)) {
    return { stem: traceSvg(pathEl, step), thorns: [] };
  }
  const tokens = d.match(/[MLml]|[-+]?(?:\d*\.\d+|\d+\.?)/g);
  if (!tokens) return { stem: traceSvg(pathEl, step), thorns: [] };

  const verts: Pt[] = [];
  let cmd = 'M';
  let cx = 0, cy = 0;
  for (let i = 0; i < tokens.length; ) {
    const t = tokens[i];
    if (/^[MLml]$/.test(t)) {
      cmd = t;
      i++;
      continue;
    }
    const x = Number(tokens[i++]);
    const y = Number(tokens[i++]);
    if (!Number.isFinite(x) || !Number.isFinite(y)) break;
    if (cmd === 'm' || cmd === 'l') {
      cx += x;
      cy += y;
    } else {
      cx = x;
      cy = y;
    }
    verts.push([cx, cy]);
    if (cmd === 'M') cmd = 'L';
    if (cmd === 'm') cmd = 'l';
  }
  if (verts.length < 2) return { stem: traceSvg(pathEl, step), thorns: [] };

  const stemRaw: Pt[] = [];
  const thorns: Chain[] = [];
  for (let i = 0; i < verts.length; i++) {
    if (
      i > 0 &&
      i < verts.length - 1 &&
      dist(verts[i - 1], verts[i + 1]) < 0.25 &&
      dist(verts[i - 1], verts[i]) > 0.5
    ) {
      const base = applyCtm(ctm, verts[i - 1][0], verts[i - 1][1]);
      const tip = applyCtm(ctm, verts[i][0], verts[i][1]);
      thorns.push([base, tip]);
      i++; // skip the return vertex verts[i + 1]
      continue;
    }
    stemRaw.push(applyCtm(ctm, verts[i][0], verts[i][1]));
  }

  const stem = resamplePolyline(stemRaw, step);
  return { stem: stem.length >= 2 ? [stem] : [], thorns };
}

function resamplePolyline(pts: Pt[], step: number): Chain {
  if (pts.length < 2) return pts;
  const out: Chain = [pts[0]];
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1];
    const b = pts[i];
    const d = dist(a, b);
    const n = Math.max(1, Math.ceil(d / step));
    for (let k = 1; k <= n; k++) {
      out.push([a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]);
    }
  }
  return out;
}

/** Convert a CSS circle or rounded box (e.g. `.eye`, `.avatar`) to a closed loop chain from its rect and border-radius. */
function cssRingChain(el: Element, step = 1.5): Chain | null {
  if (!isElementVisible(el)) return null;
  const r = el.getBoundingClientRect();
  if (r.width <= 0 || r.height <= 0) return null;
  const cs = getStyle(el);
  const rawRadius = cs?.borderRadius ?? '';
  const radius = rawRadius.includes('%')
    ? (parseFloat(rawRadius) / 100) * Math.min(r.width, r.height)
    : parseFloat(rawRadius) || 0;
  const rx = Math.min(r.width / 2, radius);
  const ry = Math.min(r.height / 2, radius);

  if (rx >= r.width / 2 - 0.5 && ry >= r.height / 2 - 0.5) {
    const cx = r.left + r.width / 2;
    const cy = r.top + r.height / 2;
    const a = r.width / 2;
    const b = r.height / 2;
    const circumference = Math.PI * (3 * (a + b) - Math.sqrt((3 * a + b) * (a + 3 * b)));
    const segments = Math.max(16, Math.ceil(circumference / step));
    const chain: Chain = [];
    for (let i = 0; i <= segments; i++) {
      const theta = -Math.PI / 2 + (i / segments) * Math.PI * 2;
      chain.push([cx + a * Math.cos(theta), cy + b * Math.sin(theta)]);
    }
    return chain;
  }

  return rectLoopChain(r.left, r.top, r.width, r.height);
}

/** Clip a chain to an axis-aligned rectangle `[minX, minY, maxX, maxY]` using Liang–Barsky. */
function clipChainToRect(chain: Chain, box: { left: number; top: number; right: number; bottom: number }): Chain[] {
  const out: Chain[] = [];
  let current: Chain = [];
  for (let i = 1; i < chain.length; i++) {
    const [x0, y0] = chain[i - 1];
    const [x1, y1] = chain[i];
    const dx = x1 - x0;
    const dy = y1 - y0;
    let t0 = 0;
    let t1 = 1;
    const checks: [number, number][] = [
      [-dx, x0 - box.left],
      [dx, box.right - x0],
      [-dy, y0 - box.top],
      [dy, box.bottom - y0],
    ];
    let inside = true;
    for (const [p, q] of checks) {
      if (Math.abs(p) < 1e-9) {
        if (q < 0) {
          inside = false;
          break;
        }
      } else {
        const r = q / p;
        if (p < 0) {
          if (r > t1) { inside = false; break; }
          if (r > t0) t0 = r;
        } else {
          if (r < t0) { inside = false; break; }
          if (r < t1) t1 = r;
        }
      }
    }
    if (!inside) {
      if (current.length >= 2) out.push(current);
      current = [];
      continue;
    }
    const a: Pt = [x0 + dx * t0, y0 + dy * t0];
    const b: Pt = [x0 + dx * t1, y0 + dy * t1];
    if (!current.length || dist(current[current.length - 1], a) > 0.5) {
      if (current.length >= 2) out.push(current);
      current = [a, b];
    } else {
      current.push(b);
    }
    if (t1 < 1) {
      if (current.length >= 2) out.push(current);
      current = [];
    }
  }
  if (current.length >= 2) out.push(current);
  return out;
}

/* =========================== Text Tracing =========================== */

const graphemeSegmenter =
  typeof Intl !== 'undefined' && typeof Intl.Segmenter === 'function'
    ? new Intl.Segmenter('vi', { granularity: 'grapheme' })
    : null;

function segmentGraphemes(text: string): { text: string; start: number; end: number }[] {
  if (graphemeSegmenter) {
    const out: { text: string; start: number; end: number }[] = [];
    for (const seg of graphemeSegmenter.segment(text)) {
      out.push({ text: seg.segment, start: seg.index, end: seg.index + seg.segment.length });
    }
    return out;
  }
  const out: { text: string; start: number; end: number }[] = [];
  let idx = 0;
  for (const ch of text) {
    out.push({ text: ch, start: idx, end: idx + ch.length });
    idx += ch.length;
  }
  return out;
}

function applyTextTransform(ch: string, transform: string, isWordStart: boolean): string {
  switch (transform) {
    case 'uppercase':
      return ch.toLocaleUpperCase('vi-VN');
    case 'lowercase':
      return ch.toLocaleLowerCase('vi-VN');
    case 'capitalize':
      return isWordStart ? ch.toLocaleUpperCase('vi-VN') : ch;
    default:
      return ch;
  }
}

function computedCanvasFont(cs: CSSStyleDeclaration | null): { font: string; size: number } {
  if (!cs) return { font: '16px serif', size: 16 };
  const size = parseFloat(cs.fontSize) || 16;
  const style = cs.fontStyle && cs.fontStyle !== 'normal' ? `${cs.fontStyle} ` : '';
  const weight = cs.fontWeight && cs.fontWeight !== 'normal' && cs.fontWeight !== '400' ? `${cs.fontWeight} ` : '';
  const family = cs.fontFamily || 'serif';
  if (cs.fontSize && cs.fontFamily) {
    return { font: `${style}${weight}${size}px ${family}`, size };
  }
  return { font: cs.font || `${size}px serif`, size };
}

function orientStrokeNatural(chain: Chain): Chain {
  if (chain.length < 2) return chain;
  const first = chain[0];
  const last = chain[chain.length - 1];
  if (last[1] < first[1] - 1 || (Math.abs(last[1] - first[1]) <= 1 && last[0] < first[0])) {
    return chain.slice().reverse();
  }
  return chain;
}

/** Join clipped chains whose endpoints meet at a closed loop's seam. */
function joinTouchingChains(chains: Chain[], tol = 1): Chain[] {
  const pool = chains.map((c) => c.slice());
  let merged = true;
  while (merged && pool.length > 1) {
    merged = false;
    outer: for (let i = 0; i < pool.length; i++) {
      for (let j = i + 1; j < pool.length; j++) {
        const a = pool[i];
        const b = pool[j];
        if (dist(a[a.length - 1], b[0]) <= tol) {
          pool[i] = [...a, ...b.slice(1)];
          pool.splice(j, 1);
          merged = true;
          break outer;
        }
        if (dist(b[b.length - 1], a[0]) <= tol) {
          pool[i] = [...b, ...a.slice(1)];
          pool.splice(j, 1);
          merged = true;
          break outer;
        }
      }
    }
  }
  return pool;
}

const glyphCache = new WeakMap<TextRaster, Map<string, Chain[]>>();

function traceGlyphRelative(
  ch: string,
  font: string,
  fontSize: number,
  w: number,
  h: number,
  raster: TextRaster,
): Chain[] {
  let cache = glyphCache.get(raster);
  if (!cache) {
    cache = new Map();
    glyphCache.set(raster, cache);
  }
  const key = `${ch}\0${font}\0${Math.round(w * 2)}\0${Math.round(h * 2)}`;
  const hit = cache.get(key);
  if (hit) return hit;

  const padX = Math.max(3, Math.ceil(fontSize * 0.22));
  const padY = Math.max(3, Math.ceil(fontSize * 0.22));
  const boxW = Math.max(4, Math.ceil(w + 2 * padX));
  const boxH = Math.max(4, Math.ceil(h + 2 * padY));

  const img = raster(ch, font, boxW, boxH, TEXT_SCALE);
  let minX = img.w, minY = img.h, maxX = -1, maxY = -1;
  for (let y = 0; y < img.h; y++) {
    const row = y * img.w;
    for (let x = 0; x < img.w; x++) {
      if (img.data[row + x] < 0.88) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (maxX < minX) {
    cache.set(key, []);
    return [];
  }

  const margin = 4;
  const x0 = Math.max(0, minX - margin);
  const y0 = Math.max(0, minY - margin);
  const x1 = Math.min(img.w - 1, maxX + margin);
  const y1 = Math.min(img.h - 1, maxY + margin);
  const cw = x1 - x0 + 1;
  const chH = y1 - y0 + 1;
  const cropped = new Float32Array(cw * chH);
  for (let y = 0; y < chH; y++) {
    const src = (y0 + y) * img.w + x0;
    const dst = y * cw;
    for (let x = 0; x < cw; x++) cropped[dst + x] = img.data[src + x];
  }

  // Combine dark-ridge inkMap (sharpens thin anti-aliased hairlines) with solid ink mask
  // so thick bold stems (e.g. Grenze Gotisch 700/800) thin to a single centreline instead of dropping out.
  const dog = inkMap({ w: cw, h: chH, data: cropped }, { sigma: 1, mode: 'dark', edges: 0 });
  for (let i = 0; i < dog.data.length; i++) {
    const solid = 1 - cropped[i];
    if (solid > dog.data[i]) dog.data[i] = solid;
  }
  const raw = centerlines(dog, { hi: 0.45, lo: 0.2, minLen: 2 });

  let relChains = raw
    .map((chain) => {
      const mapped: Chain = chain.map(([px, py]) => [
        (x0 + px - img.w / 2) / TEXT_SCALE,
        (y0 + py - img.h / 2) / TEXT_SCALE,
      ]);
      return orientStrokeNatural(smoothChain(mapped, { iterations: 0, tolerance: 0.2 }));
    })
    .filter((c) => c.length >= 2)
    .sort((a, b) => (a[0][0] * 0.65 + a[0][1]) - (b[0][0] * 0.65 + b[0][1]));

  // Tiny punctuation dots ('.', '·') thin to a single pixel with 0 skeleton edges: trace a tight dot at the ink centroid.
  if (!relChains.length) {
    const dcx = ((minX + maxX) / 2 - img.w / 2) / TEXT_SCALE;
    const dcy = ((minY + maxY) / 2 - img.h / 2) / TEXT_SCALE;
    const r = Math.max(0.65, Math.min(maxX - minX + 1, maxY - minY + 1) / (2 * TEXT_SCALE));
    relChains = [[
      [dcx, dcy - r],
      [dcx + r, dcy],
      [dcx, dcy + r],
      [dcx - r, dcy],
      [dcx, dcy - r],
    ]];
  }

  cache.set(key, relChains);
  return relChains;
}

function collectTextNodes(root: Element, exclude?: Set<Element>): Text[] {
  const out: Text[] = [];
  const walk = (node: Node) => {
    if (node.nodeType === 3) {
      if ((node.textContent ?? '').trim()) out.push(node as Text);
      return;
    }
    if (node.nodeType !== 1) return;
    const el = node as Element;
    if (exclude?.has(el)) return;
    if (el !== root && !isElementVisible(el, root)) return;
    const kids = el.childNodes;
    if (!kids) return;
    for (let i = 0; i < kids.length; i++) walk(kids[i]);
  };
  walk(root);
  return out;
}

function traceTextInternal(el: Element, raster: TextRaster, exclude?: Set<Element>): Chain[][] {
  if (!el || !isElementVisible(el)) return [];
  const doc = el.ownerDocument;
  if (!doc || typeof doc.createRange !== 'function') return [];

  const textNodes = collectTextNodes(el, exclude);
  if (!textNodes.length) return [];

  interface GlyphHit {
    ch: string;
    left: number;
    top: number;
    width: number;
    height: number;
    font: string;
    fontSize: number;
  }

  const glyphs: GlyphHit[] = [];
  const range = doc.createRange();

  for (const textNode of textNodes) {
    const rawText = textNode.textContent ?? '';
    const parent = textNode.parentElement ?? el;
    const cs = getStyle(parent);
    const { font, size } = computedCanvasFont(cs);
    const transform = cs?.textTransform ?? 'none';

    const segments = segmentGraphemes(rawText);
    let prevWasSpace = true;
    for (const seg of segments) {
      if (!seg.text.trim()) {
        prevWasSpace = true;
        continue;
      }
      const ch = applyTextTransform(seg.text, transform, prevWasSpace);
      prevWasSpace = false;

      range.setStart(textNode, seg.start);
      range.setEnd(textNode, seg.end);
      const rects = Array.from(range.getClientRects?.() ?? []).filter((r) => r.width > 0 && r.height > 0);
      if (!rects.length) continue;
      const r = rects[0];
      glyphs.push({
        ch,
        left: r.left,
        top: r.top,
        width: r.width,
        height: r.height,
        font,
        fontSize: size,
      });
    }
  }

  if (!glyphs.length) return [];

  // Group characters into visual lines by vertical center overlap, then sort top-to-bottom and left-to-right.
  const lines: GlyphHit[][] = [];
  for (const g of glyphs) {
    const cy = g.top + g.height / 2;
    const target = lines.find((line) => {
      const ref = line[0];
      const refCy = ref.top + ref.height / 2;
      return Math.abs(cy - refCy) <= Math.max(g.height, ref.height) * 0.55;
    });
    if (target) target.push(g);
    else lines.push([g]);
  }
  lines.sort((a, b) => Math.min(...a.map((g) => g.top)) - Math.min(...b.map((g) => g.top)));

  const result: Chain[][] = [];
  for (const line of lines) {
    line.sort((a, b) => a.left - b.left || a.top - b.top);
    const lineChains: Chain[] = [];
    for (const g of line) {
      if (EMOJI_RE.test(g.ch)) {
        lineChains.push(rectLoopChain(g.left, g.top, g.width, g.height));
        continue;
      }
      const rel = traceGlyphRelative(g.ch, g.font, g.fontSize, g.width, g.height, raster);
      if (!rel.length) {
        lineChains.push(rectLoopChain(g.left, g.top, g.width, g.height));
        continue;
      }
      const cx = g.left + g.width / 2;
      const cy = g.top + g.height / 2;
      for (const c of rel) {
        lineChains.push(c.map(([dx, dy]) => [cx + dx, cy + dy]));
      }
    }
    if (lineChains.length) result.push(lineChains);
  }
  return result;
}

/** Trace every rendered character inside `el` via Range rects at 3× scale, returning one chain array per visual line. */
export function traceText(el: Element, raster: TextRaster): Chain[][] {
  return traceTextInternal(el, raster);
}

let sharedCanvas: HTMLCanvasElement | null = null;

/** Default browser TextRaster: dark ink on white ground, aligned to the DOM glyph box baseline. */
export const canvasTextRaster: TextRaster = (text, font, w, h, scale) => {
  const rw = Math.max(4, Math.ceil(w * scale));
  const rh = Math.max(4, Math.ceil(h * scale));
  if (typeof document === 'undefined') {
    return { w: rw, h: rh, data: new Float32Array(rw * rh).fill(1) };
  }
  if (!sharedCanvas) sharedCanvas = document.createElement('canvas');
  sharedCanvas.width = rw;
  sharedCanvas.height = rh;
  const ctx = sharedCanvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return { w: rw, h: rh, data: new Float32Array(rw * rh).fill(1) };

  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#000000';
  ctx.font = font;
  ctx.textAlign = 'center';

  const metrics = ctx.measureText(text);
  if (
    Number.isFinite(metrics.fontBoundingBoxAscent) &&
    Number.isFinite(metrics.fontBoundingBoxDescent) &&
    metrics.fontBoundingBoxAscent + metrics.fontBoundingBoxDescent > 0
  ) {
    ctx.textBaseline = 'alphabetic';
    const baselineY = h / 2 + (metrics.fontBoundingBoxAscent - metrics.fontBoundingBoxDescent) / 2;
    ctx.fillText(text, w / 2, baselineY);
  } else {
    ctx.textBaseline = 'middle';
    ctx.fillText(text, w / 2, h / 2);
  }

  const rgba = ctx.getImageData(0, 0, rw, rh).data;
  const data = new Float32Array(rw * rh);
  for (let i = 0, p = 0; i < data.length; i++, p += 4) {
    data[i] = (0.299 * rgba[p] + 0.587 * rgba[p + 1] + 0.114 * rgba[p + 2]) / 255;
  }
  return { w: rw, h: rh, data };
};

/* =========================== Live DOM Measurement =========================== */

function measureBoard(doc: Document, raster: TextRaster): BoardParts | null {
  const slot = doc.querySelector('.hang-slot.is-selected');
  const sign = slot?.querySelector('.sign');
  if (!slot || !sign || !isElementVisible(sign)) return null;

  // Vines: live boards use `.slot-strings #vine-l/#vine-r`; empty board uses `.gothic-static-vine.{l,r} path`.
  const vineLEl = slot.querySelector<SVGPathElement>(
    '.slot-strings #vine-l, .gothic-static-vine.l path, .slot-strings path:first-of-type',
  );
  const vineREl = slot.querySelector<SVGPathElement>(
    '.slot-strings #vine-r, .gothic-static-vine.r path, .slot-strings path:nth-of-type(2)',
  );
  const splitL = vineLEl ? splitVineThorns(vineLEl) : { stem: [], thorns: [] };
  const splitR = vineREl ? splitVineThorns(vineREl) : { stem: [], thorns: [] };

  // Sign frame: outer & inner rects inside `.gothic-sign-frame .sign-frame`, plus four `.corner` SVGs.
  const frameSvg = sign.querySelector<SVGGraphicsElement>('.gothic-sign-frame .sign-frame');
  const outerRectEl = frameSvg?.querySelector<SVGGraphicsElement>('rect:not(.thin)');
  const innerRectEl = frameSvg?.querySelector<SVGGraphicsElement>('rect.thin');
  const signRect = sign.getBoundingClientRect();
  const frameOuter =
    (outerRectEl && traceSvg(outerRectEl)[0]) ||
    rectLoopChain(signRect.left + 4, signRect.top + 4, Math.max(0, signRect.width - 8), Math.max(0, signRect.height - 8));
  const frameInner =
    (innerRectEl && traceSvg(innerRectEl)[0]) ||
    rectLoopChain(signRect.left + 8, signRect.top + 8, Math.max(0, signRect.width - 16), Math.max(0, signRect.height - 16));

  const corners: Chain[] = [];
  for (const corner of Array.from(sign.querySelectorAll<SVGGraphicsElement>('.gothic-sign-frame .corner'))) {
    corners.push(...traceSvg(corner));
  }

  const rings: Chain[] = [];
  for (const eye of Array.from(sign.querySelectorAll('.eye'))) {
    const ring = cssRingChain(eye);
    if (ring) rings.push(ring);
  }

  const visibleButtons = Array.from(sign.querySelectorAll('button')).filter((btn) => {
    if (!isElementVisible(btn, sign)) return false;
    const r = btn.getBoundingClientRect();
    return r.width > 0 && r.height > 0;
  });
  const btnEl = visibleButtons[0] ?? null;
  let button: { box: Chain; text: Chain[] } | null = null;
  if (btnEl) {
    const r = btnEl.getBoundingClientRect();
    button = {
      box: rectLoopChain(r.left, r.top, r.width, r.height),
      text: traceText(btnEl, raster).flat(),
    };
  }

  const exclude = new Set<Element>(visibleButtons);
  const textLines = traceTextInternal(sign, raster, exclude);

  // Peek: the next board's outer frame clipped to the visible `.sign-rail` & viewport intersection.
  const peek: Chain[] = [];
  const win = getWin(doc);
  const vw = 'innerWidth' in win ? win.innerWidth : 390;
  const vh = 'innerHeight' in win ? win.innerHeight : 844;
  const rail = doc.querySelector('.sign-rail');
  const railRect = rail?.getBoundingClientRect();
  const clipBox = {
    left: Math.max(0, railRect ? railRect.left : 0),
    top: Math.max(0, railRect ? railRect.top : 0),
    right: Math.min(vw, railRect ? railRect.right : vw),
    bottom: Math.min(vh, railRect ? railRect.bottom : vh),
  };

  for (const other of Array.from(doc.querySelectorAll('.hang-slot:not(.is-selected)'))) {
    const otherSign = other.querySelector('.sign');
    if (!otherSign || !isElementVisible(otherSign)) continue;
    const sr = otherSign.getBoundingClientRect();
    if (sr.right <= clipBox.left || sr.left >= clipBox.right || sr.bottom <= clipBox.top || sr.top >= clipBox.bottom) {
      continue;
    }
    const otherOuter = otherSign.querySelector<SVGGraphicsElement>('.gothic-sign-frame .sign-frame rect:not(.thin)');
    const rawOuter = (otherOuter && traceSvg(otherOuter)[0]) || rectLoopChain(sr.left, sr.top, sr.width, sr.height);
    const clipped = joinTouchingChains(clipChainToRect(rawOuter, clipBox));
    if (clipped.length) {
      peek.push(...clipped);
      break;
    }
  }

  return {
    vineL: splitL.stem,
    vineR: splitR.stem,
    frameOuter,
    frameInner,
    corners,
    rings,
    thorns: [...splitL.thorns, ...splitR.thorns],
    textLines,
    button,
    peek,
  };
}

function measureNames(doc: Document, raster: TextRaster): Parameters<typeof namesRoute>[0] | null {
  const namesEl = doc.querySelector('.gothic-hero-names');
  if (!namesEl || !isElementVisible(namesEl)) return null;

  const names = traceText(namesEl, raster).flat();
  const ruleEl = doc.querySelector('.gothic-hero-foot .gothic-sheet-rule');
  let dividerL: Chain = [];
  let dividerR: Chain = [];
  let rosette: Chain[] = [];

  if (ruleEl && isElementVisible(ruleEl)) {
    const rr = ruleEl.getBoundingClientRect();
    const y = rr.top + rr.height / 2;
    const roseSvg = ruleEl.querySelector<SVGGraphicsElement>('svg');
    const cs = getStyle(ruleEl);
    const gap = parseFloat(cs?.columnGap || cs?.gap || '10') || 10;
    if (roseSvg && isElementVisible(roseSvg)) {
      rosette = traceSvg(roseSvg);
      const rosRect = roseSvg.getBoundingClientRect();
      dividerL = [[rr.left, y], [Math.max(rr.left, rosRect.left - gap), y]];
      dividerR = [[Math.min(rr.right, rosRect.right + gap), y], [rr.right, y]];
    } else {
      const mid = rr.left + rr.width / 2;
      dividerL = [[rr.left, y], [mid, y]];
      dividerR = [[mid, y], [rr.right, y]];
    }
  }

  const cdEl = doc.querySelector('.gothic-hero-foot .gothic-hero-countdown');
  const countdown = cdEl && isElementVisible(cdEl) ? traceText(cdEl, raster).flat() : undefined;

  const linkEl = doc.querySelector('.gothic-home-link');
  let link: { underline: Chain; text: Chain[] } | null = null;
  if (linkEl && isElementVisible(linkEl)) {
    const lr = linkEl.getBoundingClientRect();
    if (lr.width > 0 && lr.height > 0) {
      const y = lr.top + lr.height * 0.85;
      link = {
        underline: [[lr.left, y], [lr.right, y]],
        text: traceText(linkEl, raster).flat(),
      };
    }
  }

  return { names, dividerL, rosette, dividerR, ...(countdown?.length ? { countdown } : {}), link };
}

function measureHeader(doc: Document, raster: TextRaster): Parameters<typeof headerRoutes>[0] | null {
  const header = doc.querySelector('.gothic-header');
  const brandEl = (header ?? doc).querySelector('.gothic-brand');
  if (!header && !brandEl) return null;

  const heartSvg = brandEl?.querySelector<SVGGraphicsElement>('svg') ?? null;
  const heart = heartSvg ? traceSvg(heartSvg) : [];
  const brandTextEl = brandEl?.querySelector('span') ?? brandEl;
  const brand = brandTextEl ? traceText(brandTextEl, raster).flat() : [];

  const roseBtn = (header ?? doc).querySelector('.gothic-create');
  const roseSvg = roseBtn?.querySelector<SVGGraphicsElement>('svg') ?? null;
  const rose: Chain[] = roseSvg ? traceSvg(roseSvg) : [];
  const roseLabel = roseBtn?.querySelector('span');
  if (roseLabel && isElementVisible(roseLabel)) {
    const r = roseLabel.getBoundingClientRect();
    if (r.width > 0 && r.height > 0) rose.push(...traceText(roseLabel, raster).flat());
  }

  const bellSvg = (header ?? doc).querySelector<SVGGraphicsElement>('.notification-bell svg');
  const bell = bellSvg ? traceSvg(bellSvg) : [];

  const avatarEl = (header ?? doc).querySelector('.partner-switch .avatar');
  const avatarRing = avatarEl ? cssRingChain(avatarEl) : null;
  const avatar: Chain[] = avatarRing ? [avatarRing] : [];
  const partnerName = (header ?? doc).querySelector('.partner-switch .partner-switch-name');
  if (partnerName && isElementVisible(partnerName)) {
    const r = partnerName.getBoundingClientRect();
    if (r.width > 0 && r.height > 0) avatar.push(...traceText(partnerName, raster).flat());
  }

  if (!heart.length && !brand.length && !rose.length && !bell.length && !avatar.length) return null;
  return { heart, brand, rose, bell, avatar };
}

function measureTabs(doc: Document, raster: TextRaster): Parameters<typeof tabRoutes>[0] | null {
  const tabbar = doc.querySelector('.gothic-tabbar');
  if (!tabbar || !isElementVisible(tabbar)) return null;

  const tr = tabbar.getBoundingClientRect();
  if (tr.width <= 0 || tr.height <= 0) return null;

  const beforeCs = getStyle(tabbar, '::before');
  const lineTop = parseFloat(beforeCs?.top ?? '');
  const lineLeft = parseFloat(beforeCs?.left ?? '');
  const lineWidth = parseFloat(beforeCs?.width ?? '');
  const y = tr.top + (Number.isFinite(lineTop) ? lineTop : 10);
  const x0 = tr.left + (Number.isFinite(lineLeft) ? lineLeft : tr.width * 0.08);
  const x1 = Number.isFinite(lineWidth) && lineWidth > 0 ? x0 + lineWidth : tr.right - tr.width * 0.08;
  const line: Chain = [[x0, y], [x1, y]];

  const diamond: Chain[] = [];
  const diamondEl = tabbar.querySelector('.gothic-diamond');
  // The current-tab marker is a flame SVG now (Jue, 23/11): weave its own outline; a bare marker keeps the rhombus.
  const flame = diamondEl?.querySelector<SVGGraphicsElement>('svg') ?? null;
  if (diamondEl && flame && isElementVisible(diamondEl)) {
    diamond.push(...traceSvg(flame));
  } else if (diamondEl && isElementVisible(diamondEl)) {
    const dr = diamondEl.getBoundingClientRect();
    const dBefore = getStyle(diamondEl, '::before');
    const bw = parseFloat(dBefore?.width ?? '') || 9;
    const bh = parseFloat(dBefore?.height ?? '') || 9;
    const cx = dr.left + dr.width / 2;
    const cy = dr.top + dr.height / 2;
    const rx = (bw * Math.SQRT2) / 2;
    const ry = (bh * Math.SQRT2) / 2;
    diamond.push([
      [cx, cy - ry],
      [cx + rx, cy],
      [cx, cy + ry],
      [cx - rx, cy],
      [cx, cy - ry],
    ]);
  }

  const icons: Chain[][] = [];
  const labels: Chain[][] = [];
  for (const btn of Array.from(tabbar.querySelectorAll('button'))) {
    if (!isElementVisible(btn, tabbar)) continue;
    const svg = btn.querySelector<SVGGraphicsElement>('svg');
    const span = btn.querySelector('span');
    icons.push(svg ? traceSvg(svg) : []);
    labels.push(span ? traceText(span, raster).flat() : []);
  }

  return { diamond, line, icons, labels };
}

/** Measure all four DOM route groups (board, names, header, tab bar) on the live gothic home in viewport CSS px. */
export function measureHome(
  doc: Document,
  raster: TextRaster,
): {
  board: BoardParts | null;
  names: Parameters<typeof namesRoute>[0] | null;
  header: Parameters<typeof headerRoutes>[0] | null;
  tabs: Parameters<typeof tabRoutes>[0] | null;
} {
  return {
    board: measureBoard(doc, raster),
    names: measureNames(doc, raster),
    header: measureHeader(doc, raster),
    tabs: measureTabs(doc, raster),
  };
}
