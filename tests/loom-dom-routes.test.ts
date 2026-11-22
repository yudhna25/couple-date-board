import { describe, expect, it } from 'vitest';
import {
  boardRoute,
  headerRoutes,
  namesRoute,
  tabRoutes,
  traceSvg,
  traceText,
  type BoardParts,
  type StrandRoute,
  type TextRaster,
} from '../src/components/intro/loom/dom-routes';
import type { Chain, Pt, Raster } from '../src/lib/loom/trace';

const VINE_LX = 78;
const VINE_RX = 310;

function vineX(side: 'l' | 'r'): number {
  return side === 'l' ? VINE_LX : VINE_RX;
}

function lineChain(x0: number, y0: number, x1: number, y1: number): Chain {
  return [[x0, y0], [x1, y1]];
}

function rectChain(x: number, y: number, w: number, h: number): Chain {
  return [[x, y], [x + w, y], [x + w, y + h], [x, y + h], [x, y]];
}

function tagChain(x: number, y: number, w = 20): Chain {
  return [[x, y], [x + w, y]];
}

function boardParts(): { parts: BoardParts; tags: Map<Chain, string> } {
  const tags = new Map<Chain, string>();
  const mark = (name: string, c: Chain): Chain => {
    tags.set(c, name);
    return c;
  };
  const frameInner = mark('frameInner', rectChain(58, 156, 274, 168));
  const corners = [
    mark('corners', [[52, 170], [52, 152], [70, 152]]),
    mark('corners', [[338, 170], [338, 152], [320, 152]]),
    mark('corners', [[52, 312], [52, 330], [70, 330]]),
    mark('corners', [[338, 312], [338, 330], [320, 330]]),
  ];
  const rings = [
    mark('rings', [[75, 161], [81, 161], [81, 167], [75, 167], [75, 161]]),
    mark('rings', [[307, 161], [313, 161], [313, 167], [307, 167], [307, 161]]),
  ];
  const thorns = [
    mark('thorns', [[VINE_LX, 100], [VINE_LX + 4, 98]]),
    mark('thorns', [[VINE_RX, 120], [VINE_RX - 4, 118]]),
  ];
  const textLines: Chain[][] = [
    [mark('date', tagChain(140, 172, 110))],
    [mark('status', tagChain(155, 190, 80))],
    [mark('title', tagChain(90, 214, 210))],
    [mark('note1', tagChain(95, 240, 200))],
    [mark('note2', tagChain(110, 258, 170))],
  ];
  const buttonBox = mark('button', rectChain(110, 280, 170, 34));
  const buttonText = [mark('buttonText', tagChain(135, 297, 120))];

  // Supply left vine reversed (bottom-to-top) and right vine top-to-bottom to prove boardRoute orients them.
  const parts: BoardParts = {
    vineL: [[[VINE_LX, 150], [VINE_LX, 82]]],
    vineR: [[[VINE_RX, 82], [VINE_RX, 150]]],
    frameOuter: rectChain(50, 150, 290, 180),
    frameInner,
    corners,
    rings,
    thorns,
    textLines,
    button: { box: buttonBox, text: buttonText },
    peek: [[[370, 152], [370, 194], [390, 194]]],
  };
  return { parts, tags };
}

function childTexts(route: StrandRoute, tags: Map<Chain, string>): string[] {
  const names = new Set(['date', 'status', 'title', 'note1', 'note2', 'button']);
  const out: string[] = [];
  for (const cluster of route.children) {
    for (const chain of cluster.chains) {
      const label = tags.get(chain);
      if (label && names.has(label)) out.push(label);
    }
  }
  return out;
}

function hasChildFrom(route: StrandRoute, tags: Map<Chain, string>, kind: string): boolean {
  return route.children.some((cluster) => cluster.chains.some((chain) => tags.get(chain) === kind));
}

function raster(w: number, h: number, fn: (x: number, y: number) => number): Raster {
  return { w, h, data: Float32Array.from({ length: w * h }, (_, i) => fn(i % w, Math.floor(i / w))) };
}

const syntheticRaster: TextRaster = (text, _font, w, h, scale) => {
  const rw = Math.max(8, Math.round(w * scale));
  const rh = Math.max(8, Math.round(h * scale));
  // Dark ink (0) on white ground (1).
  if (text === '🎉' || text === '∅') return raster(rw, rh, () => 1);
  return raster(rw, rh, (x, y) => {
    const cx = rw / 2;
    const cy = rh / 2;
    // Vertical stem + short horizontal bar for every normal glyph.
    const stem = Math.abs(x - cx) <= 1.2 && y >= cy - 4 * scale && y <= cy + 5 * scale;
    const bar = Math.abs(y - cy) <= 1.2 && x >= cx - 3 * scale && x <= cx + 3 * scale;
    // Diacritic above the base letter for accented Vietnamese letters such as 'ễ'.
    const hasAbove = /[ễềếểệăắằẳẵặâấầẩẫậêôốồổỗộơớờởỡợưứừửữựíìỉĩịúùủũụóòỏõọáàảãạýỳỷỹỵđ]/i.test(text);
    const mark = hasAbove && Math.abs(y - (cy - 7 * scale)) <= 1.1 && x >= cx - 2.8 * scale && x <= cx + 2.8 * scale;
    return stem || bar || mark ? 0 : 1;
  });
};

function fakeLines(lines: string[], opts: { textTransform?: string; fontSize?: number } = {}): Element {
  const fontSize = opts.fontSize ?? 16;
  const lineH = Math.round(fontSize * 1.4);
  const charW = Math.round(fontSize * 0.6);
  const textTransform = opts.textTransform ?? 'none';

  const makeStyle = () => ({
    display: 'block',
    visibility: 'visible',
    opacity: '1',
    fontStyle: 'normal',
    fontWeight: '600',
    fontSize: `${fontSize}px`,
    fontFamily: '"Spectral", serif',
    font: `600 ${fontSize}px "Spectral", serif`,
    textTransform,
    clipPath: 'none',
  });

  const nodes: Array<{
    nodeType: number;
    textContent: string;
    parentElement: unknown;
    lineIndex: number;
  }> = [];

  const doc = {
    defaultView: {
      getComputedStyle: () => makeStyle(),
    },
    createRange() {
      let targetNode: (typeof nodes)[number] | null = null;
      let start = 0;
      let end = 0;
      return {
        setStart(node: (typeof nodes)[number], offset: number) {
          targetNode = node;
          start = offset;
        },
        setEnd(_node: (typeof nodes)[number], offset: number) {
          end = offset;
        },
        getClientRects() {
          if (!targetNode || end <= start) return [];
          const seg = targetNode.textContent.slice(start, end);
          if (!seg.trim()) return [];
          const left = 20 + start * charW;
          const top = 40 + targetNode.lineIndex * (lineH + 6);
          const width = Math.max(charW, seg.length * charW * 0.8);
          return [{ left, top, right: left + width, bottom: top + lineH, width, height: lineH }];
        },
      };
    },
  };

  const container: Record<string, unknown> = {
    nodeType: 1,
    ownerDocument: doc,
    childNodes: [] as unknown[],
    getBoundingClientRect: () => ({ left: 20, top: 40, width: 320, height: lines.length * (lineH + 6), right: 340, bottom: 40 + lines.length * (lineH + 6) }),
  };

  const childNodes = lines.map((line, lineIndex) => {
    const lineEl: Record<string, unknown> = {
      nodeType: 1,
      ownerDocument: doc,
      parentElement: container,
      childNodes: [] as unknown[],
      getBoundingClientRect: () => ({ left: 20, top: 40 + lineIndex * (lineH + 6), width: line.length * charW, height: lineH, right: 20 + line.length * charW, bottom: 40 + lineIndex * (lineH + 6) + lineH }),
    };
    const textNode = { nodeType: 3, textContent: line, parentElement: lineEl, lineIndex };
    nodes.push(textNode);
    lineEl.childNodes = [textNode];
    return lineEl;
  });
  container.childNodes = childNodes;
  return container as unknown as Element;
}

function hasMarkAbove(lineChains: Chain[], lineText: string, char: string): boolean {
  const idx = lineText.indexOf(char);
  const charLeft = 20 + idx * Math.round(16 * 0.6);
  const charRight = charLeft + Math.round(16 * 0.6) + 2;
  const midY = 40 + Math.round(16 * 1.4) / 2;
  const matching = lineChains.filter((c) => {
    const cx = c.reduce((s, p) => s + p[0], 0) / c.length;
    return cx >= charLeft - 4 && cx <= charRight + 4;
  });
  return matching.some((c) => c.every((p) => p[1] < midY - 4));
}

function centerX(chains: Chain[]): number {
  const xs = chains.flat().map((p) => p[0]);
  return (Math.min(...xs) + Math.max(...xs)) / 2;
}

describe('loom DOM routes', () => {
  it('board: handles the empty board cleanly with no peek', () => {
    const { parts } = boardParts();
    const r = boardRoute({ ...parts, peek: [], textLines: parts.textLines.slice(2, 4) });
    expect(r.main[0][0][1]).toBeLessThan(r.main[0].at(-1)![1]);
    // With no peek, the right vine climbing back up is the last chain
    expect(r.main.at(-1)![0][0]).toBeCloseTo(VINE_RX, 1);
    expect(r.main.at(-1)![0][1]).toBeGreaterThan(r.main.at(-1)!.at(-1)![1]);
  });

  it('weaves the board in spec §9 order: left vine down, frame loop, right vine up, then the peek', () => {
    const { parts, tags } = boardParts();
    const r = boardRoute(parts);
    expect(r.name).toBe('bang');
    expect(r.start).toBeNull();
    expect(r.main).toHaveLength(4);

    // 1. Left vine downward
    const vineL = r.main[0];
    expect(vineL[0][0]).toBeCloseTo(VINE_LX, 1);
    expect(vineL[0][1]).toBeLessThan(vineL.at(-1)![1]);

    // 2. Outer frame as one clockwise loop starting and closing where the left vine meets the top rail
    const frameLoop = r.main[1];
    expect(frameLoop[0][0]).toBeCloseTo(VINE_LX, 1);
    expect(frameLoop[0][1]).toBeCloseTo(150, 1);
    expect(frameLoop.at(-1)![0]).toBeCloseTo(frameLoop[0][0], 1);
    expect(frameLoop.at(-1)![1]).toBeCloseTo(frameLoop[0][1], 1);
    // Clockwise vertex sequence: top-right (340,150) -> bottom-right (340,330) -> bottom-left (50,330) -> top-left (50,150)
    const idxOf = (x: number, y: number) => frameLoop.findIndex((p) => Math.hypot(p[0] - x, p[1] - y) < 1);
    const iTR = idxOf(340, 150);
    const iBR = idxOf(340, 330);
    const iBL = idxOf(50, 330);
    const iTL = idxOf(50, 150);
    expect(iTR).toBeGreaterThan(0);
    expect(iBR).toBeGreaterThan(iTR);
    expect(iBL).toBeGreaterThan(iBR);
    expect(iTL).toBeGreaterThan(iBL);

    // 3. Right vine upward: first point is lower on screen than its last
    const vineR = r.main[2];
    expect(vineR[0][0]).toBeCloseTo(VINE_RX, 1);
    expect(vineR[0][1]).toBeGreaterThan(vineR.at(-1)![1]);

    // 4. Peek edge last
    expect(r.main[3][0][0]).toBeGreaterThanOrEqual(370);

    // Spatial details (corners, rings, thorns) attached
    for (const k of ['corners', 'rings', 'thorns']) {
      expect(hasChildFrom(r, tags, k), k).toBe(true);
    }

    // Inner frame edges open with the outer edges they line (top -> right -> bottom -> left)
    const findInnerAt = (pred: (ch: Chain) => boolean) =>
      r.children.find((cl) => cl.chains.some((ch) => ch.length >= 2 && pred(ch)))?.at;
    const innerTopAt = findInnerAt((ch) => ch.every((p) => Math.abs(p[1] - 156) < 1) && ch[0][0] < ch.at(-1)![0] && ch.at(-1)![0] > 300);
    const innerRightAt = findInnerAt((ch) => ch.every((p) => Math.abs(p[0] - 332) < 1) && ch[0][1] < ch.at(-1)![1]);
    const innerBottomAt = findInnerAt((ch) => ch.every((p) => Math.abs(p[1] - 324) < 1) && ch[0][0] > ch.at(-1)![0]);
    const innerLeftAt = findInnerAt((ch) => ch.every((p) => Math.abs(p[0] - 58) < 1) && ch[0][1] > ch.at(-1)![1]);
    expect(innerTopAt).toBeDefined();
    expect(innerRightAt).toBeGreaterThan(innerTopAt!);
    expect(innerBottomAt).toBeGreaterThan(innerRightAt!);
    expect(innerLeftAt).toBeGreaterThan(innerBottomAt!);

    // Text lines + button follow in reading order across the frame-loop window
    expect(childTexts(r, tags)).toEqual(['date', 'status', 'title', 'note1', 'note2', 'button']);
    for (let i = 1; i < r.children.length; i++) {
      expect(r.children[i].at).toBeGreaterThanOrEqual(r.children[i - 1].at);
    }
  });

  it('writes every line, diacritics included, and falls back to box outline for emoji or blank glyphs', () => {
    const line0 = 'Nguyễn Thị Minh Thư';
    const line1 = 'Chủ Nhật tui iu #1 🎉';
    const lines = traceText(fakeLines([line0, line1]), syntheticRaster);
    expect(lines).toHaveLength(2);
    expect(hasMarkAbove(lines[0], line0, 'ễ')).toBe(true);
    expect(lines[1].length).toBeGreaterThan(0);

    // Emoji at the end of line1 falls back to a closed 5-point box outline.
    const emojiChain = lines[1].at(-1)!;
    expect(emojiChain).toHaveLength(5);
    expect(emojiChain[0]).toEqual(emojiChain[4]);

    // A glyph that traces to nothing also falls back to a box outline.
    const blank = traceText(fakeLines(['∅']), syntheticRaster);
    expect(blank).toHaveLength(1);
    expect(blank[0][0]).toHaveLength(5);
    expect(blank[0][0][0]).toEqual(blank[0][0][4]);

    // Text-transform: uppercase is applied before rasterizing.
    const seen: string[] = [];
    traceText(fakeLines(['ab'], { textTransform: 'uppercase' }), (t, f, w, h, s) => {
      seen.push(t);
      return syntheticRaster(t, f, w, h, s);
    });
    expect(seen).toEqual(['A', 'B']);
  });

  it('names: letters left to right, divider, rosette, divider, the link last', () => {
    const letter1 = tagChain(140, 660, 12);
    const letter2 = tagChain(170, 660, 12);
    const letter3 = tagChain(210, 660, 12);
    const dividerL = lineChain(180, 700, 80, 700); // deliberately reversed
    const rosette = [rectChain(188, 692, 14, 14)];
    const dividerR = lineChain(310, 700, 210, 700); // deliberately reversed
    const linkUnderline = lineChain(140, 755, 250, 755);
    const linkText = [tagChain(150, 740, 80)];

    const r = namesRoute({
      names: [letter3, letter1, letter2],
      dividerL,
      rosette,
      dividerR,
      link: { underline: linkUnderline, text: linkText },
    });

    expect(r.name).toBe('ten');
    expect(r.start).toBeNull();
    // First three chains are letters left-to-right.
    expect(r.main[0][0][0]).toBeLessThan(r.main[1][0][0]);
    expect(r.main[1][0][0]).toBeLessThan(r.main[2][0][0]);
    // Then dividerL (left-to-right), rosette, dividerR (left-to-right), link underline last.
    expect(r.main[3][0][0]).toBeLessThan(r.main[3].at(-1)![0]);
    expect(r.main[3][0][1]).toBe(700);
    expect(r.main[4][0][0]).toBeGreaterThanOrEqual(188);
    expect(r.main[5][0][0]).toBeLessThan(r.main[5].at(-1)![0]);
    expect(r.main[5][0][0]).toBe(210);
    expect(r.main.at(-1)![0][1]).toBe(755);
    expect(r.children.some((c) => c.chains.includes(linkText[0]))).toBe(true);
  });

  it('header: left strand heart then brand; right strand rose, bell, avatar', () => {
    const beam: { left: Pt; right: Pt } = { left: [29, 63], right: [361, 63] };
    const heart = [rectChain(12, 20, 18, 18)];
    const brand = [tagChain(40, 28, 10), tagChain(56, 28, 10), tagChain(72, 28, 10)];
    const rose = [rectChain(332, 6, 46, 46), rectChain(345, 19, 20, 20)];
    const bell = [rectChain(291, 18, 22, 22)];
    const avatar = [rectChain(234, 12, 34, 34)];

    const [left, right] = headerRoutes({ heart, brand, rose, bell, avatar }, beam);
    expect(left.name).toBe('dauTrai');
    expect(left.start).toEqual(beam.left);
    expect(centerX([left.main[0]])).toBeLessThan(centerX([left.main[1]]));
    expect(left.main[1][0][0]).toBeLessThan(left.main[2][0][0]);
    expect(left.main[2][0][0]).toBeLessThan(left.main[3][0][0]);

    expect(right.name).toBe('dauPhai');
    expect(right.start).toEqual(beam.right);
    // Main runs right-to-left: rose (~355) -> bell (~302) -> avatar (~251).
    expect(centerX([right.main[0]])).toBeGreaterThan(330);
    expect(centerX([right.main[1]])).toBeGreaterThan(285);
    expect(centerX([right.main[1]])).toBeLessThan(320);
    expect(centerX([right.main.at(-1)!])).toBeLessThan(270);
    // Rose inner petals are included (as children or main).
    const allRight = [...right.main, ...right.children.flatMap((c) => c.chains)];
    expect(allRight.length).toBeGreaterThanOrEqual(4);
  });

  it('tab bar: the two strands meet in the middle of the line, then draw icons 2,1 and 3,4,5', () => {
    const weights: { left: Pt; right: Pt } = { left: [50, 785], right: [340, 785] };
    const diamond = [rectChain(35, 776, 8, 8)];
    const line = lineChain(30, 780, 360, 780);
    const icons = [0, 1, 2, 3, 4].map((i) => [rectChain(28 + i * 78, 790, 22, 22)]);
    const labels = [0, 1, 2, 3, 4].map((i) => [tagChain(18 + i * 78, 820, 42)]);

    const [left, right] = tabRoutes({ diamond, line, icons, labels }, weights);
    expect(left.name).toBe('tabTrai');
    expect(left.start).toEqual(weights.left);
    expect(right.name).toBe('tabPhai');
    expect(right.start).toEqual(weights.right);

    // Diamond first on left, then left half of line ending at midX = 195.
    expect(centerX([left.main[0]])).toBeCloseTo(39, 0);
    const leftLineEnd = left.main[1].at(-1)!;
    const rightLineEnd = right.main[0].at(-1)!;
    expect(leftLineEnd[0]).toBeCloseTo(195, 1);
    expect(rightLineEnd[0]).toBeCloseTo(195, 1);
    expect(leftLineEnd[1]).toBeCloseTo(780, 1);
    expect(rightLineEnd[1]).toBeCloseTo(780, 1);

    // Left strand icons: 2 (x~117) then 1 (x~39).
    expect(centerX([left.main[2]])).toBeCloseTo(117, 0);
    expect(centerX([left.main[3]])).toBeCloseTo(39, 0);

    // Right strand icons: 3 (x~195), 4 (x~273), 5 (x~351).
    expect(centerX([right.main[1]])).toBeCloseTo(195, 0);
    expect(centerX([right.main[2]])).toBeCloseTo(273, 0);
    expect(centerX([right.main[3]])).toBeCloseTo(351, 0);

    // Labels follow the same icon order as children.
    expect(left.children.map((c) => Math.round(centerX(c.chains)))).toEqual([117, 39]);
    expect(right.children.map((c) => Math.round(centerX(c.chains)))).toEqual([195, 273, 351]);
  });

  it('traceSvg: samples geometry through getScreenCTM, handles non-uniform scale, and skips hidden/transparent nodes', () => {
    const ctm = { a: 3, b: 0, c: 0, d: 2, e: 10, f: 20 }; // non-uniform scale like preserveAspectRatio="none"
    const makeNode = (opts: { tag: string; len: number; pt: (s: number) => { x: number; y: number }; style?: Record<string, string> }) => ({
      tagName: opts.tag,
      parentElement: null as unknown,
      getTotalLength: () => opts.len,
      getPointAtLength: opts.pt,
      getScreenCTM: () => ctm,
      getAttribute: () => null,
      ownerDocument: {
        defaultView: {
          getComputedStyle: (el: { __style?: Record<string, string> }) => ({
            display: 'block',
            visibility: 'visible',
            opacity: '1',
            fill: 'none',
            fillOpacity: '1',
            stroke: '#e6e6e6',
            strokeOpacity: '1',
            strokeWidth: '1px',
            ...el.__style,
          }),
        },
      },
      __style: opts.style ?? {},
    });

    const visibleLine = makeNode({ tag: 'line', len: 10, pt: (s) => ({ x: s, y: 0 }) });
    const hiddenLine = makeNode({ tag: 'line', len: 10, pt: (s) => ({ x: s, y: 5 }), style: { display: 'none' } });
    const transparentLine = makeNode({ tag: 'line', len: 10, pt: (s) => ({ x: s, y: 8 }), style: { opacity: '0' } });

    const svg = {
      tagName: 'svg',
      parentElement: null,
      ownerDocument: visibleLine.ownerDocument,
      __style: {},
      querySelectorAll: () => [visibleLine, hiddenLine, transparentLine],
    };
    visibleLine.parentElement = svg;
    hiddenLine.parentElement = svg;
    transparentLine.parentElement = svg;

    const chains = traceSvg(svg as unknown as SVGGraphicsElement, 1.5);
    expect(chains).toHaveLength(1);
    expect(chains[0][0]).toEqual([10, 20]);
    expect(chains[0].at(-1)).toEqual([40, 20]);
    // Screen length is 30 px; at 1.5 px step we expect ~21 samples.
    expect(chains[0].length).toBeGreaterThanOrEqual(20);
  });
});
