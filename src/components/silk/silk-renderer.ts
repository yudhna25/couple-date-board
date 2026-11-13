// Imported only by SilkRibbon's client effect, after the capability check.
import * as THREE from 'three';
import { fillStrip, isValidRibbonPath, layoutRibbonText, ribbonTipAt, type RibbonPoint } from '@/lib/silk-ribbon';
import { getWorldPack } from '@/worlds';
import { LITE_IDLE_FRAME_MS } from '@/lib/physics';
import { shouldUseSilk } from './useSilkSupport';
import { silkFragment, silkVertex } from './silk-shaders';

export interface SilkRendererOptions {
  points: RibbonPoint[];
  ribbonText: string;
  width: number;
  twist: number;
  twistSpeed?: number;
  /** Bounded silk flex peak in radians (see StripOptions.wave). */
  wave?: number;
  /** Flat flex at the path's start (a join with another band). */
  tieStart?: boolean;
  /** Raise the sample cap (default 160, lite 120) for a page-length band. */
  maxSegments?: number;
  frame?: SilkFrame | null;
  segments: number;
  /** Omit to follow documentElement.dataset.artStyle. */
  artStyle?: string;
  lite?: boolean;
  paused?: boolean;
  /** Hero callers can suspend drawing until scrolling settles. Default false. */
  pauseWhileScrolling?: boolean;
  onReady?: () => void;
  onFallback: () => void;
}

export interface SilkFrame { phase: number; offset: number }
export type RibbonTipCallback = (x: number, y: number, tx: number, ty: number) => void;
export interface SilkRibbonHandle {
  /** Pixel coordinates: x right, y down, positive z toward the viewer. */
  setPath(points: RibbonPoint[]): void;
  /** Visible fraction along the path, clamped to [0, 1]; default 1. onTip runs on
   * each rendered frame with the centreline point at the cut and its unit
   * tangent, in canvas CSS pixels. Omitting it clears the callback. */
  setReveal(reveal: number, onTip?: RibbonTipCallback): void;
  /** Hold/paint a shared fabric frame; null resumes without a phase jump. */
  setFrame?(frame: SilkFrame | null): void;
  /** Queue one path/frame update for RAF; flush only at the ownership boundary. */
  setPathAndFrame?(points: RibbonPoint[], frame: SilkFrame, flush?: boolean): void;
  getFrame?(): SilkFrame | null;
  /** Slide the camera over a page-sized path (document px); default 0, 0. */
  setViewOffset?(x: number, y: number): void;
  /** Hide the band inside these cards except along each card's two corner straps,
   * given as arc-length fractions [TL start, TL end, BR start, BR end]. At most 16 cards. */
  setMasks?(cards: MaskRect[], fronts: number[][]): void;
}

export type MaskRect = { x: number; y: number; w: number; h: number };
export const MAX_MASKS = 16;

const kinds = ['satin', 'toon', 'neon', 'matte-stripe', 'candy', 'pixel'];

export function createSilkRenderer(canvas: HTMLCanvasElement, options: SilkRendererOptions) {
  const lite = options.lite ?? (innerWidth < 900 || matchMedia('(pointer: coarse)').matches);
  // A page-length band raises the cap explicitly; everything else keeps the phone mesh budget.
  const maxSegments = options.maxSegments ?? (lite ? 120 : 160);
  const segments = Math.max(1, Math.min(maxSegments, Math.floor(options.segments)));
  const stripOptions = { width: options.width, twist: options.twist, segments, phase: 0, wave: options.wave ?? 0, tieStart: options.tieStart ?? false, maxSegments };
  let currentPoints = options.points;
  const twistSpeed = Number.isFinite(options.twistSpeed) ? options.twistSpeed! : 0;
  let hasPath = isValidRibbonPath(options.points), needsClear = false, hasDrawn = false;
  // An absent physics path is pending input, not a failed GPU initialization.
  const strip = fillStrip(hasPath ? options.points : [[0, 0, 0], [0, 0, 0]], stripOptions);
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, premultipliedAlpha: true, antialias: !lite, powerPreference: 'low-power' });
  let disposed = false, failed = false, visible = true, paused = options.paused ?? false;
  let geometry: THREE.BufferGeometry | undefined;
  let material: THREE.ShaderMaterial | undefined;
  let edgeMaterial: THREE.ShaderMaterial | undefined;
  try {
    let raf = 0, last: number | null = null, activeMs = 0, samples = 0, measured = false, offset = 0;
    let scrollTimer: ReturnType<typeof setTimeout> | undefined;
    let scrolling = false, revision = 0, refreshRaf = 0;
    let dirty = true, stripDirty = false, sinceDraw = 0, ready = false;
    let externalFrame = options.frame ?? null;
    if (externalFrame) { stripOptions.phase = externalFrame.phase; offset = externalFrame.offset; stripDirty = true; }
    const scene = new THREE.Scene();
    const camera = new THREE.OrthographicCamera(0, 1, 0, -1, -10000, 10000);
    camera.position.z = 1000;
    geometry = new THREE.BufferGeometry();
    const positionAttribute = new THREE.BufferAttribute(strip.positions, 3).setUsage(THREE.DynamicDrawUsage);
    const normalAttribute = new THREE.BufferAttribute(strip.normals, 3).setUsage(THREE.DynamicDrawUsage);
    const uvAttribute = new THREE.BufferAttribute(strip.uvs, 2).setUsage(THREE.DynamicDrawUsage);
    const directionAttribute = new THREE.BufferAttribute(strip.screenDirections, 1).setUsage(THREE.DynamicDrawUsage);
    const sideDirectionAttribute = new THREE.BufferAttribute(strip.screenSideDirections, 1).setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute('position', positionAttribute);
    geometry.setAttribute('normal', normalAttribute);
    geometry.setAttribute('uv', uvAttribute);
    geometry.setAttribute('screenDirection', directionAttribute);
    geometry.setAttribute('screenSideDirection', sideDirectionAttribute);
    geometry.setIndex(new THREE.BufferAttribute(strip.indices, 1));
    geometry.setDrawRange(0, hasPath ? strip.indices.length : 0);
    const uniforms = {
      uBase: { value: new THREE.Color() }, uEdge: { value: new THREE.Color() }, uStripe: { value: new THREE.Color() },
      uHighlight: { value: new THREE.Color() },
      uKind: { value: 0 }, uSheen: { value: 0 }, uSteps: { value: 4 },
      uProgress: { value: 1 }, uOffset: { value: 0 }, uRepeat: { value: 1 },
      uEdgePass: { value: 0 }, uText: { value: null as THREE.CanvasTexture | null },
      uMask: { value: Array.from({ length: MAX_MASKS }, () => new THREE.Vector4()) },
      uFront: { value: Array.from({ length: MAX_MASKS }, () => new THREE.Vector4()) },
      uMaskCount: { value: 0 },
    };
    let viewX = 0, viewY = 0, viewW = 1, viewH = 1;
    const placeCamera = () => {
      camera.left = viewX; camera.right = viewX + viewW;
      camera.top = -viewY; camera.bottom = -(viewY + viewH);
      camera.updateProjectionMatrix();
    };
    material = new THREE.ShaderMaterial({ uniforms, vertexShader: silkVertex, fragmentShader: silkFragment, side: THREE.DoubleSide, transparent: true, premultipliedAlpha: true, depthWrite: false });
    const mesh = new THREE.Mesh(geometry, material);
    // The second pass adds only neon edge light, without washing out the print.
    edgeMaterial = new THREE.ShaderMaterial({ uniforms: { ...uniforms, uEdgePass: { value: 1 } }, vertexShader: silkVertex, fragmentShader: silkFragment, side: THREE.DoubleSide, transparent: true, premultipliedAlpha: true, depthWrite: false, blending: THREE.AdditiveBlending });
    const neonEdges = new THREE.Mesh(geometry, edgeMaterial);
    // Keep the camera right-handed for front/back lighting; the model reflection
    // maps y-down hero pixels and lets three correct the front-face winding.
    mesh.scale.y = neonEdges.scale.y = -1;
    mesh.frustumCulled = neonEdges.frustumCulled = false;
    scene.add(mesh, neonEdges);

    const stop = () => { cancelAnimationFrame(raf); raf = 0; last = null; dirty = true; };
    const fallback = () => {
      if (disposed || failed) return;
      failed = true; onTip = undefined; stop(); options.onFallback();
    };
    const canDraw = () => !disposed && !failed && !document.hidden && visible && !paused && !scrolling && (hasPath || needsClear) && !!uniforms.uText.value;
    let onTip: RibbonTipCallback | undefined;
    const tip = new Float32Array(4);
    /** One GPU draw; reports the reveal tip of a painted path. False after fallback. */
    const draw = () => {
      try { renderer.render(scene, camera); } catch { fallback(); return false; }
      if (onTip && hasPath) {
        ribbonTipAt(currentPoints, uniforms.uProgress.value, tip);
        onTip(tip[0], tip[1], tip[2], tip[3]);
      }
      return true;
    };
    const sync = () => {
      if (!canDraw()) stop();
      else if (!raf) raf = requestAnimationFrame(frame);
    };
    function frame(time: number) {
      raf = 0;
      if (!canDraw()) { last = null; return; }
      const delta = last === null ? 0 : time - last;
      last = time;
      if (delta > 0 && !measured) {
        activeMs += delta; samples++;
        if (activeMs >= 1000) {
          measured = true;
          if (!shouldUseSilk({ webgl: true, reducedMotion: false, averageFrameMs: activeMs / samples })) { fallback(); return; }
        }
      }
      if (!externalFrame) {
        offset = (offset + delta * 0.000035) % 1;
        stripOptions.phase = (stripOptions.phase + delta * 0.001 * twistSpeed) % (2 * Math.PI);
      }
      uniforms.uOffset.value = offset;
      sinceDraw += delta;
      if (externalFrame ? dirty : (!lite || dirty || sinceDraw >= LITE_IDLE_FRAME_MS)) {
        // Reuse the path, scratch buffers and GPU attributes. Paused time never
        // advances the roll, and lite mode only refills on an actual draw.
        if (hasPath && (stripDirty || (!externalFrame && twistSpeed !== 0))) updateStrip();
        if (!draw()) return;
        if (hasPath && !ready) { ready = true; options.onReady?.(); }
        hasDrawn = hasPath; needsClear = false;
        dirty = false; sinceDraw = 0;
      }
      sync();
    }
    function resize() {
      dirty = true;
      const { width, height } = canvas.getBoundingClientRect();
      renderer.setPixelRatio(Math.min(1.5, devicePixelRatio || 1));
      renderer.setSize(Math.max(1, width), Math.max(1, height), false);
      viewW = Math.max(1, width); viewH = Math.max(1, height);
      placeCamera();
    }
    function updateRepeat(tileWidth: number, tileHeight: number) {
      // Arc length was accumulated while filling the centerline, independent of twist.
      uniforms.uRepeat.value = Math.max(0.01, strip.totalLength / (options.width * tileWidth / tileHeight));
    }
    let tileWidth = 1024, tileHeight = 128;
    function updateStrip() {
      fillStrip(currentPoints, stripOptions, strip);
      stripDirty = false;
      positionAttribute.needsUpdate = true;
      normalAttribute.needsUpdate = true;
      uvAttribute.needsUpdate = true;
      directionAttribute.needsUpdate = true;
      sideDirectionAttribute.needsUpdate = true;
      updateRepeat(tileWidth, tileHeight);
    }
    let fabricKey = '';
    async function refreshFabric() {
      const ticket = ++revision;
      try {
        await document.fonts.ready;
        if (disposed || failed || ticket !== revision) return;
        const root = document.documentElement;
        const world = getWorldPack(options.artStyle ?? root.dataset.artStyle);
        const fabric = world.silk;
        const computed = getComputedStyle(root);
        const colors: Record<string, string> = {};
        // Resolve each token in its element context (including var()/colour names)
        // through three's CSS parser, then use normalized sRGB for WCAG/Canvas2D.
        for (const key of Object.keys(world.colors)) {
          const value = computed.getPropertyValue(key).trim();
          if (!value) throw new Error(`Missing silk token ${key}`);
          colors[key] = `#${new THREE.Color(value).getHexString()}`;
        }
        const font = computed.getPropertyValue('--font-display').trim() || computed.getPropertyValue('--font-sans').trim();
        const key = JSON.stringify([world.id, colors, font]);
        if (key === fabricKey) return;
        if (!font) throw new Error('Silk display font unavailable');
        // fonts.ready alone does not initiate a preload:false display face.
        await document.fonts.load(`64px ${font}`, options.ribbonText);
        if (disposed || failed || ticket !== revision) return;
        const tile = document.createElement('canvas');
        const ctx = tile.getContext('2d');
        if (!ctx || !font) throw new Error('Silk text canvas unavailable');
        ctx.font = `64px ${font}`;
        const layout = layoutRibbonText(options.ribbonText, (text) => ctx.measureText(text).width, colors, fabric);
        tile.width = tileWidth = layout.width; tile.height = tileHeight = layout.height;
        ctx.font = `${layout.fontSize}px ${font}`;
        ctx.textBaseline = 'middle';
        ctx.strokeStyle = layout.surface; ctx.lineWidth = 10;
        ctx.strokeText(options.ribbonText, layout.padding, tile.height / 2);
        ctx.fillStyle = layout.ink;
        ctx.fillText(options.ribbonText, layout.padding, tile.height / 2);
        const texture = new THREE.CanvasTexture(tile);
        // uv.y=0 is the top edge in the caller's y-down pixel coordinates.
        texture.flipY = false;
        texture.colorSpace = THREE.SRGBColorSpace;
        texture.wrapS = THREE.RepeatWrapping;
        texture.generateMipmaps = false;
        texture.minFilter = texture.magFilter = fabric.kind === 'pixel' ? THREE.NearestFilter : THREE.LinearFilter;
        uniforms.uText.value?.dispose();
        uniforms.uText.value = texture;
        uniforms.uBase.value.set(colors[fabric.base]); uniforms.uEdge.value.set(colors[fabric.edge]);
        uniforms.uHighlight.value.set(colors['--card'] ?? colors['--bg']);
        uniforms.uStripe.value.set(colors[fabric.stripe ?? fabric.base]);
        uniforms.uKind.value = kinds.indexOf(fabric.kind);
        uniforms.uSheen.value = fabric.sheen; uniforms.uSteps.value = Math.max(2, fabric.steps ?? 4);
        neonEdges.visible = fabric.kind === 'neon';
        mesh.material.transparent = fabric.kind === 'neon';
        mesh.material.depthWrite = fabric.kind !== 'neon';
        fabricKey = key;
        dirty = true;
        updateRepeat(tileWidth, tileHeight); sync();
      } catch { if (ticket === revision) fallback(); }
    }
    const onScroll = () => {
      if (!options.pauseWhileScrolling) return;
      scrolling = true; sync(); clearTimeout(scrollTimer);
      scrollTimer = setTimeout(() => { scrolling = false; sync(); }, 180);
    };
    const onContextLost = (event: Event) => { event.preventDefault(); fallback(); };
    const intersection = typeof IntersectionObserver === 'undefined' ? undefined : new IntersectionObserver((entries) => {
      visible = entries[0]?.isIntersecting ?? false; sync();
    });
    const mutations = new MutationObserver(() => {
      if (disposed || failed) return;
      revision++; // Invalidate pending font work immediately, before the next RAF.
      if (!refreshRaf) refreshRaf = requestAnimationFrame(() => { refreshRaf = 0; void refreshFabric(); });
    });
    const resizeObserver = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(resize);
    function dispose() {
      if (disposed) return;
      disposed = true; revision++; stop(); clearTimeout(scrollTimer); cancelAnimationFrame(refreshRaf);
      intersection?.disconnect(); mutations.disconnect(); resizeObserver?.disconnect();
      document.removeEventListener('visibilitychange', sync);
      window.removeEventListener('scroll', onScroll); window.removeEventListener('resize', resize);
      canvas.removeEventListener('webglcontextlost', onContextLost);
      uniforms.uText.value?.dispose(); geometry?.dispose(); material?.dispose(); edgeMaterial?.dispose();
      renderer.dispose(); renderer.forceContextLoss();
    }
    try {
      resize();
      intersection?.observe(canvas); resizeObserver?.observe(canvas);
      mutations.observe(document.documentElement, { attributes: true, attributeFilter: ['data-art-style', 'style', 'class'] });
      document.addEventListener('visibilitychange', sync);
      if (options.pauseWhileScrolling) window.addEventListener('scroll', onScroll, { passive: true });
      window.addEventListener('resize', resize);
      canvas.addEventListener('webglcontextlost', onContextLost);
      void refreshFabric();
    } catch (error) { dispose(); throw error; }
    return {
      getFrame() { return { phase: stripOptions.phase, offset }; },
      setPathAndFrame(next: RibbonPoint[], nextFrame: SilkFrame, flush = false) {
        if (disposed || failed) return;
        currentPoints = next;
        hasPath = isValidRibbonPath(next);
        needsClear = !hasPath && hasDrawn;
        geometry!.setDrawRange(0, hasPath ? strip.indices.length : 0);
        externalFrame = nextFrame;
        stripOptions.phase = nextFrame.phase; offset = nextFrame.offset;
        uniforms.uOffset.value = offset;
        dirty = stripDirty = true;
        if (flush && canDraw()) {
          if (hasPath) updateStrip();
          if (!draw()) return;
          if (hasPath && !ready) { ready = true; options.onReady?.(); }
          hasDrawn = hasPath; needsClear = false; dirty = false; sinceDraw = 0;
        }
        sync();
      },
      setFrame(next: SilkFrame | null) {
        if (disposed || failed) return;
        externalFrame = next;
        if (next) { stripOptions.phase = next.phase; offset = next.offset; }
        uniforms.uOffset.value = offset;
        dirty = true;
        // Choreography updates every tick. Keep RAF timing intact so its first
        // active second can still detect a slow GPU. Only resuming resets time.
        if (!next) last = null;
        if (hasPath) updateStrip();
        // The ownership swap happens in one JS turn, before the browser paints.
        // A ready hero must contain this exact frame before its layer is shown.
        if (canDraw()) {
          if (!draw()) return;
        }
        sync();
      },
      setPath(next: RibbonPoint[]) {
        if (disposed || failed) return;
        currentPoints = next;
        hasPath = isValidRibbonPath(next);
        needsClear = !hasPath && hasDrawn;
        geometry!.setDrawRange(0, hasPath ? strip.indices.length : 0);
        dirty = true;
        if (hasPath) {
          updateStrip();
        }
        sync();
      },
      setReveal(reveal: number, nextTip?: RibbonTipCallback) {
        if (disposed || failed) return;
        onTip = nextTip;
        if (Number.isFinite(reveal)) uniforms.uProgress.value = THREE.MathUtils.clamp(reveal, 0, 1);
        dirty = true; sync();
      },
      setPaused(value: boolean) { paused = value; sync(); },
      setViewOffset(x: number, y: number) {
        if (disposed || failed || !Number.isFinite(x) || !Number.isFinite(y)) return;
        if (x === viewX && y === viewY) return;
        viewX = x; viewY = y; placeCamera();
        // Paint in the caller's frame: a queued draw would trail the scrolled page by one frame.
        if (canDraw() && draw()) dirty = false; else dirty = true;
        sync();
      },
      setMasks(cards: MaskRect[], fronts: number[][]) {
        if (disposed || failed) return;
        const n = Math.min(MAX_MASKS, cards.length);
        for (let i = 0; i < n; i++) {
          const c = cards[i], f = fronts[i];
          uniforms.uMask.value[i].set(c.x, c.y, c.w, c.h);
          if (f) uniforms.uFront.value[i].set(f[0], f[1], f[2], f[3]);
          else uniforms.uFront.value[i].set(0, 0, 0, 0);
        }
        uniforms.uMaskCount.value = n;
        dirty = true; sync();
      },
      dispose,
    };
  } catch (error) {
    // Covers construction too: a geometry/material/mesh throw must release the
    // renderer and every resource successfully created before the failure.
    if (!disposed) {
      geometry?.dispose(); material?.dispose(); edgeMaterial?.dispose();
      renderer.dispose(); renderer.forceContextLoss();
    }
    throw error;
  }
}
