// Imported only by SilkRibbon's client effect, after the capability check.
import * as THREE from 'three';
import { fillRibbonSplineBuffer } from '@/lib/ribbon-math';
import { fillStrip, isValidRibbonPath, layoutRibbonText, ribbonTipAt, type RibbonPoint } from '@/lib/silk-ribbon';
import { getWorldPack } from '@/worlds';
import { LITE_IDLE_FRAME_MS } from '@/lib/physics';
import { shouldUseSilk } from './useSilkSupport';
import { silkFragment, silkVertex } from './silk-shaders';
import { velvetFragment, velvetMoteFragment, velvetMoteVertex, velvetVertex } from './velvet-shaders';
import { buildVelvetTile } from './velvet-tile';

export type SilkFallbackReason = 'context-lost' | 'error' | 'slow';

export interface SilkRendererOptions {
  points: RibbonPoint[];
  ribbonText: string;
  width: number;
  twist: number;
  twistSpeed?: number;
  /** Bounded silk flex peak in radians (see StripOptions.wave). */
  wave?: number;
  frame?: SilkFrame | null;
  segments: number;
  /** Omit to follow documentElement.dataset.artStyle. */
  artStyle?: string;
  lite?: boolean;
  paused?: boolean;
  /** Hero callers can suspend drawing until scrolling settles. Default false. */
  pauseWhileScrolling?: boolean;
  onReady?: () => void;
  onFallback: (reason: SilkFallbackReason) => void;
}

export interface SilkFrame { phase: number; offset: number }
/** Shuttle fronts and the velvet front in CSS pixels along the path. Amp is 0..1. */
export interface SilkWeave { lanes: readonly [number, number, number, number, number]; form: number; amp: number }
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
  setWeave?(weave: SilkWeave | null): void;
  /** Queue one path/frame update for RAF; flush only at the ownership boundary. */
  setPathAndFrame?(points: RibbonPoint[], frame: SilkFrame, flush?: boolean): void;
  getFrame?(): SilkFrame | null;
}

const kinds = ['satin', 'toon', 'neon', 'matte-stripe', 'candy', 'pixel'];

const FINISHED_WEAVE: SilkWeave = { lanes: [1e5, -1e5, 1e5, -1e5, 1e5], form: 1e5, amp: 1 };

interface ParkedGothicSilk {
  key: string;
  canvas: HTMLCanvasElement;
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.OrthographicCamera;
  velvet: ReturnType<typeof makeVelvet>;
  texture: THREE.CanvasTexture;
  fabricKey: string;
  ribbonText: string;
  velvetTime: number;
  onParkedContextLost: (event: Event) => void;
  destroy: () => void;
}

let parkedGothicSilk: ParkedGothicSilk | null = null;
let pagehideInstalled = false;

export function disposeParkedGothicSilk(): void {
  const parked = parkedGothicSilk;
  if (!parked) return;
  parkedGothicSilk = null;
  parked.canvas.removeEventListener('webglcontextlost', parked.onParkedContextLost);
  parked.destroy();
}

function createPooledGothicVelvet(anchor: HTMLElement, options: SilkRendererOptions) {
  const lite = options.lite ?? (innerWidth < 900 || matchMedia('(pointer: coarse)').matches);
  const segments = Math.max(1, Math.min(lite ? 120 : 160, Math.floor(options.segments)));
  const poolKey = `${segments}|${options.width}|${lite ? 1 : 0}`;
  let currentPoints = options.points;
  let hasPath = isValidRibbonPath(options.points), needsClear = false, hasDrawn = false;

  let reused: ParkedGothicSilk | null = null;
  if (parkedGothicSilk) {
    if (parkedGothicSilk.key === poolKey) {
      reused = parkedGothicSilk;
      parkedGothicSilk = null;
      reused.canvas.removeEventListener('webglcontextlost', reused.onParkedContextLost);
    } else {
      disposeParkedGothicSilk();
    }
  }

  const canvas = reused ? reused.canvas : document.createElement('canvas');
  canvas.className = anchor.className || '';
  canvas.style.width = '100%';
  canvas.style.height = '100%';
  canvas.style.pointerEvents = 'none';
  canvas.setAttribute('aria-hidden', 'true');
  anchor.parentElement!.insertBefore(canvas, anchor);

  const renderer = reused
    ? reused.renderer
    : new THREE.WebGLRenderer({ canvas, alpha: true, premultipliedAlpha: true, antialias: !lite, powerPreference: 'low-power' });
  const scene = reused ? reused.scene : new THREE.Scene();
  const camera = reused ? reused.camera : new THREE.OrthographicCamera(0, 1, 0, -1, -10000, 10000);
  if (!reused) camera.position.z = 1000;
  let velvet: ReturnType<typeof makeVelvet> | undefined = reused?.velvet;
  let texture: THREE.CanvasTexture | null = reused?.texture ?? null;
  let fabricKey = reused && reused.ribbonText === options.ribbonText ? reused.fabricKey : '';
  let velvetTime = reused?.velvetTime ?? 0;

  let disposed = false, failed = false, visible = true, paused = options.paused ?? false;
  let raf = 0, last: number | null = null, activeMs = 0, samples = 0, measured = false;
  let scrollTimer: ReturnType<typeof setTimeout> | undefined;
  let scrolling = false, revision = 0, refreshRaf = 0;
  let dirty = true, sinceDraw = 0, ready = false;
  let still = false, reducedStill = false, slowVelvet = false;
  let revealProgress = 1;
  let weave: SilkWeave | null = null;
  let externalFrame = options.frame ?? null;
  let motionQuery: MediaQueryList | undefined;
  let onTip: RibbonTipCallback | undefined;
  const tip = new Float32Array(4);

  const destroyGpu = () => {
    velvet?.dispose();
    texture?.dispose();
    renderer.dispose();
    renderer.forceContextLoss();
  };

  try {
    motionQuery = matchMedia('(prefers-reduced-motion: reduce)');
    reducedStill = motionQuery.matches;
    still = reducedStill;

    const stop = () => { cancelAnimationFrame(raf); raf = 0; last = null; dirty = true; };
    const fallback = (reason: SilkFallbackReason) => {
      if (disposed || failed) return;
      failed = true; onTip = undefined; stop(); options.onFallback(reason);
    };
    const canDraw = () => !disposed && !failed && !document.hidden && visible && !paused && !scrolling &&
      (hasPath || needsClear) && !!texture && !!velvet && (!still || dirty);
    const draw = () => {
      if (!velvet) return false;
      velvet.group.visible = hasPath;
      if (hasPath) velvet.update(currentPoints, velvetTime, weave, still, revealProgress);
      try { renderer.render(scene, camera); } catch { fallback('error'); return false; }
      if (onTip && hasPath) {
        ribbonTipAt(currentPoints, revealProgress, tip);
        onTip(tip[0], tip[1], tip[2], tip[3]);
      }
      return true;
    };
    const sync = () => {
      if (!canDraw()) stop();
      else if (!raf) raf = requestAnimationFrame(frame);
    };
    const onMotionChange = () => {
      reducedStill = motionQuery?.matches ?? false;
      still = reducedStill;
      last = null; dirty = true; sync();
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
          if (!shouldUseSilk({ webgl: true, reducedMotion: false, averageFrameMs: activeMs / samples })) {
            slowVelvet = true;
          }
        }
      }
      if (!still) velvetTime += delta / 1000;
      sinceDraw += delta;
      const throttled = lite || slowVelvet;
      const weaving = weave !== null;
      if (weaving || (externalFrame ? dirty : (!throttled || dirty || sinceDraw >= LITE_IDLE_FRAME_MS))) {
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
      const dpr = Math.min(1.5, devicePixelRatio || 1);
      if (velvet) velvet.uniforms.uDpr.value = dpr;
      renderer.setPixelRatio(dpr);
      renderer.setSize(Math.max(1, width), Math.max(1, height), false);
      camera.right = Math.max(1, width); camera.bottom = -Math.max(1, height);
      camera.updateProjectionMatrix();
      sync();
    }
    async function refreshFabric() {
      const ticket = ++revision;
      try {
        const root = document.documentElement;
        const world = getWorldPack(options.artStyle ?? root.dataset.artStyle);
        const fabric = world.silk;
        const computed = getComputedStyle(root);
        const font = computed.getPropertyValue('--gothic-label').trim() || '"Spectral SC", "Palatino Linotype", Georgia, serif';
        const key = JSON.stringify([world.id, font]);
        if (key === fabricKey && velvet && texture) {
          onMotionChange();
          return;
        }
        await document.fonts.ready;
        if (disposed || failed || ticket !== revision) return;
        try { await document.fonts.load(`600 112px ${font}`, options.ribbonText || 'OUR DATE BOARD'); } catch { /* Draw with fallback face. */ }
        if (disposed || failed || ticket !== revision) return;
        const tile = buildVelvetTile(options.ribbonText, font, options.width, renderer.getPixelRatio());
        if (!velvet) {
          velvet = makeVelvet(segments, options.width);
          scene.add(velvet.group);
          velvet.uniforms.uDpr.value = renderer.getPixelRatio();
        }
        const nextTexture = new THREE.CanvasTexture(tile);
        nextTexture.flipY = false;
        nextTexture.wrapS = THREE.RepeatWrapping;
        nextTexture.minFilter = THREE.LinearMipmapLinearFilter;
        nextTexture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
        texture?.dispose();
        texture = velvet.uniforms.uTile.value = nextTexture;
        velvet.uniforms.uTileLen.value = tile.width / tile.height * options.width * 0.86;
        velvet.uniforms.uSheen.value = fabric.sheen;
        fabricKey = key;
        onMotionChange();
      } catch { if (ticket === revision) fallback('error'); }
    }
    const onScroll = () => {
      if (!options.pauseWhileScrolling) return;
      scrolling = true; sync(); clearTimeout(scrollTimer);
      scrollTimer = setTimeout(() => { scrolling = false; sync(); }, 180);
    };
    const onContextLost = (event: Event) => { event.preventDefault(); fallback('context-lost'); };
    const intersection = typeof IntersectionObserver === 'undefined' ? undefined : new IntersectionObserver((entries) => {
      visible = entries[0]?.isIntersecting ?? false; sync();
    });
    const mutations = new MutationObserver(() => {
      if (disposed || failed) return;
      revision++;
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
      motionQuery?.removeEventListener('change', onMotionChange);
      canvas.remove();

      const ctxLost = typeof renderer.getContext === 'function' ? renderer.getContext()?.isContextLost?.() : false;
      if (!failed && !ctxLost && velvet && texture && fabricKey) {
        const onParkedContextLost = (event: Event) => {
          event.preventDefault();
          disposeParkedGothicSilk();
        };
        canvas.addEventListener('webglcontextlost', onParkedContextLost);
        parkedGothicSilk = {
          key: poolKey,
          canvas,
          renderer,
          scene,
          camera,
          velvet,
          texture,
          fabricKey,
          ribbonText: options.ribbonText,
          velvetTime,
          onParkedContextLost,
          destroy: destroyGpu,
        };
        if (!pagehideInstalled && typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
          pagehideInstalled = true;
          window.addEventListener('pagehide', disposeParkedGothicSilk);
        }
      } else {
        destroyGpu();
      }
    }

    try {
      resize();
      intersection?.observe(canvas); resizeObserver?.observe(canvas);
      mutations.observe(document.documentElement, { attributes: true, attributeFilter: ['data-art-style', 'style', 'class'] });
      document.addEventListener('visibilitychange', sync);
      if (options.pauseWhileScrolling) window.addEventListener('scroll', onScroll, { passive: true });
      window.addEventListener('resize', resize);
      canvas.addEventListener('webglcontextlost', onContextLost);
      motionQuery.addEventListener('change', onMotionChange);
      void refreshFabric();
    } catch (error) { dispose(); throw error; }

    return {
      getFrame() { return { phase: 0, offset: 0 }; },
      setPathAndFrame(next: RibbonPoint[], nextFrame: SilkFrame, flush = false) {
        if (disposed || failed) return;
        currentPoints = next;
        hasPath = isValidRibbonPath(next);
        needsClear = !hasPath && hasDrawn;
        externalFrame = nextFrame;
        dirty = true;
        if (flush && canDraw()) {
          if (!draw()) return;
          if (hasPath && !ready) { ready = true; options.onReady?.(); }
          hasDrawn = hasPath; needsClear = false; dirty = false; sinceDraw = 0;
        }
        sync();
      },
      setFrame(next: SilkFrame | null) {
        if (disposed || failed) return;
        externalFrame = next;
        dirty = true;
        if (!next) last = null;
        if (canDraw()) {
          if (!draw()) return;
        }
        sync();
      },
      setWeave(next: SilkWeave | null) {
        if (disposed || failed) return;
        weave = next;
        still = reducedStill;
        dirty = true;
        // Paint the new weave state in this turn: the loom shows the layer right after, and a stale
        // finished frame left on the canvas flashed for one frame on iPhone (Jue, 23/11).
        if (canDraw()) { if (!draw()) return; dirty = false; }
        sync();
      },
      setPath(next: RibbonPoint[]) {
        if (disposed || failed) return;
        currentPoints = next;
        hasPath = isValidRibbonPath(next);
        needsClear = !hasPath && hasDrawn;
        dirty = true;
        sync();
      },
      setReveal(reveal: number, nextTip?: RibbonTipCallback) {
        if (disposed || failed) return;
        onTip = nextTip;
        if (Number.isFinite(reveal)) revealProgress = THREE.MathUtils.clamp(reveal, 0, 1);
        dirty = true; sync();
      },
      setPaused(value: boolean) { paused = value; sync(); },
      dispose,
    };
  } catch (error) {
    if (!disposed) {
      canvas.remove();
      destroyGpu();
    }
    throw error;
  }
}

function makeVelvet(segments: number, width: number) {
  const count = segments + 1;
  const k = width / 32;
  const band = 32 * k, halo = 26 * k, hw = band / 2;
  const centers = new Float32Array(count * 3);
  const distances = new Float32Array(count);
  const offsets = new Float32Array(4), depths = new Float32Array(4);
  const dynamic = (length: number, size: number) =>
    new THREE.BufferAttribute(new Float32Array(length * size), size).setUsage(THREE.DynamicDrawUsage);
  const attrs = {
    position: dynamic(count * 4, 3), aNormal: dynamic(count * 4, 3),
    aS: dynamic(count * 4, 1), aPx: dynamic(count * 4, 1), aHalf: dynamic(count * 4, 1),
  };
  const geometry = new THREE.BufferGeometry();
  for (const [name, attr] of Object.entries(attrs)) geometry.setAttribute(name, attr);
  const indices = [];
  for (let i = 0; i < segments; i++) {
    for (let row = 0; row < 3; row++) {
      const a = i * 4 + row, b = a + 1, c = a + 4, d = a + 5;
      indices.push(a, c, b, b, c, d);
    }
  }
  geometry.setIndex(indices);

  const uniforms = {
    uTile: { value: null as THREE.CanvasTexture | null }, uTime: { value: 0 }, uSweep: { value: -1e5 },
    uReveal: { value: 1e5 }, uLane: { value: FINISHED_WEAVE.lanes }, uCut: { value: 1e5 },
    uBreathe: { value: 0.5 }, uTileLen: { value: 100 }, uOffset: { value: 0 },
    uSparkle: { value: 1 }, uPxScale: { value: k }, uDpr: { value: 1 }, uSheen: { value: 0.6 },
    uMoon: { value: new THREE.Vector3(0.86, 0.9, 0.96) },
  };
  const blend = {
    transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor,
  };
  const material = new THREE.ShaderMaterial({
    uniforms, vertexShader: velvetVertex, fragmentShader: velvetFragment,
    ...blend, blendDst: THREE.OneMinusSrcAlphaFactor,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  const moteCount = 90;
  const moteGeometry = new THREE.BufferGeometry();
  const moteBase = dynamic(moteCount, 2), moteS = dynamic(moteCount, 1);
  const moteRand = new THREE.BufferAttribute(new Float32Array(moteCount * 4), 4);
  moteGeometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(moteCount * 3), 3));
  moteGeometry.setAttribute('aBase', moteBase);
  moteGeometry.setAttribute('aMS', moteS);
  moteGeometry.setAttribute('aRand', moteRand);
  const moteMaterial = new THREE.ShaderMaterial({
    uniforms, vertexShader: velvetMoteVertex, fragmentShader: velvetMoteFragment,
    ...blend, blendDst: THREE.OneFactor,
  });
  const motes = new THREE.Points(moteGeometry, moteMaterial);
  motes.frustumCulled = false;
  motes.renderOrder = 1;
  const group = new THREE.Group();
  group.add(mesh, motes);

  let seed = 7;
  const random = () => {
    seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const origins = Array.from({ length: moteCount }, (_, m) => {
    const i = Math.floor(random() * count), side = random() < 0.72 ? -1 : 1;
    const offset = side * (hw + (5 + random() * 28) * k);
    moteRand.setXYZW(m, random(), random(), random(), random());
    return { i, offset };
  });
  const sides = new Float32Array(count * 2);
  return {
    group, uniforms,
    dispose() { geometry.dispose(); material.dispose(); moteGeometry.dispose(); moteMaterial.dispose(); },
    update(points: RibbonPoint[], activeTime: number, weave: SilkWeave | null, still: boolean, reveal: number) {
      fillRibbonSplineBuffer(points, centers, segments);
      for (let i = 1; i < count; i++) {
        const p = i * 3;
        distances[i] = distances[i - 1] + Math.hypot(centers[p] - centers[p - 3], centers[p + 1] - centers[p - 2]);
      }
      const length = distances[segments];
      const state = still ? FINISHED_WEAVE : weave ?? FINISHED_WEAVE;
      const t = still ? 6 : activeTime;
      const twist = still ? 2.4 : t;
      for (let i = 0; i < count; i++) {
        const p = i * 3, prev = Math.max(0, p - 3), next = Math.min(segments * 3, p + 3);
        const dx = centers[next] - centers[prev], dy = centers[next + 1] - centers[prev + 1];
        const d = Math.hypot(dx, dy);
        const tx = d > 0 ? dx / d : 1, ty = d > 0 ? dy / d : 0;
        const sx = -ty, sy = tx, s = distances[i] / k;
        const wave = state.amp * 2.2 * k * Math.sin(s * 0.02 - twist * 0.9);
        const a = state.amp * (0.5 * Math.sin(s * 0.0105 - twist * 0.55) + 0.2 * Math.sin(s * 0.027 + twist * 0.8 + 1.3));
        const ca = Math.cos(a), sa = Math.sin(a), hb = hw * ca;
        const x = centers[p] + sx * wave, y = centers[p + 1] + sy * wave;
        offsets[0] = -(hb + halo); offsets[1] = -hb; offsets[2] = hb; offsets[3] = hb + halo;
        depths[1] = -hw * sa; depths[2] = hw * sa;
        sides[i * 2] = sx; sides[i * 2 + 1] = sy;
        for (let row = 0; row < 4; row++) {
          const v = i * 4 + row, o = offsets[row];
          attrs.position.setXYZ(v, x + sx * o, -(y + sy * o), depths[row]);
          attrs.aNormal.setXYZ(v, ty * sa, -tx * sa, ca);
          attrs.aS.setX(v, distances[i]);
          attrs.aPx.setX(v, o);
          attrs.aHalf.setX(v, hb);
        }
      }
      for (const attr of Object.values(attrs)) attr.needsUpdate = true;

      const sweepPhase = t >= 9 ? (t - 9) % 7 / 2.6 : 1;
      const forming = weave && state.form > -90 * k && state.form < length + 250 * k;
      uniforms.uSweep.value = still ? -1e5 : forming ? state.form - 45 * k
        : sweepPhase < 1 ? -150 * k + (length + 300 * k) * (0.5 - 0.5 * Math.cos(Math.PI * sweepPhase)) : -1e5;
      uniforms.uTime.value = t;
      uniforms.uBreathe.value = still ? 0.5 : 0.5 + 0.5 * Math.sin(t * Math.PI * 2 / 5.2);
      uniforms.uOffset.value = still ? 0 : t * 16 * k;
      uniforms.uSparkle.value = still ? 0 : state.amp;
      uniforms.uReveal.value = state.form;
      uniforms.uLane.value = state.lanes;
      uniforms.uCut.value = reveal === 1 ? 1e5 : length * reveal;
      motes.visible = !still;
      if (motes.visible) {
        for (let m = 0; m < moteCount; m++) {
          const { i, offset } = origins[m];
          moteBase.setXY(m, centers[i * 3] + sides[i * 2] * offset, centers[i * 3 + 1] + sides[i * 2 + 1] * offset);
          moteS.setX(m, distances[i]);
        }
        moteBase.needsUpdate = moteS.needsUpdate = true;
      }
    },
  };
}

export function createSilkRenderer(canvas: HTMLCanvasElement, options: SilkRendererOptions) {
  if (options.artStyle === 'gothic' && canvas.tagName !== 'CANVAS' && canvas.parentElement) {
    return createPooledGothicVelvet(canvas, options);
  }
  if (options.artStyle && options.artStyle !== 'gothic') {
    disposeParkedGothicSilk();
  }
  const lite = options.lite ?? (innerWidth < 900 || matchMedia('(pointer: coarse)').matches);
  const segments = Math.max(1, Math.min(lite ? 120 : 160, Math.floor(options.segments)));
  const stripOptions = { width: options.width, twist: options.twist, segments, phase: 0, wave: options.wave ?? 0 };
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
  let velvet: ReturnType<typeof makeVelvet> | undefined;
  try {
    let raf = 0, last: number | null = null, activeMs = 0, samples = 0, measured = false, offset = 0;
    let scrollTimer: ReturnType<typeof setTimeout> | undefined;
    let scrolling = false, revision = 0, refreshRaf = 0;
    let dirty = true, stripDirty = false, sinceDraw = 0, ready = false;
    let usingVelvet = false, still = false, velvetTime = 0, reducedStill = false, slowVelvet = false;
    let weave: SilkWeave | null = null;
    let motionQuery: MediaQueryList | undefined;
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
    const fallback = (reason: SilkFallbackReason) => {
      if (disposed || failed) return;
      failed = true; onTip = undefined; stop(); options.onFallback(reason);
    };
    const canDraw = () => !disposed && !failed && !document.hidden && visible && !paused && !scrolling &&
      (hasPath || needsClear) && !!uniforms.uText.value && (!usingVelvet || !still || dirty);
    let onTip: RibbonTipCallback | undefined;
    const tip = new Float32Array(4);
    /** One GPU draw; reports the reveal tip of a painted path. False after fallback. */
    const draw = () => {
      if (usingVelvet && velvet) {
        velvet.group.visible = hasPath;
        if (hasPath) velvet.update(currentPoints, velvetTime, weave, still, uniforms.uProgress.value);
      }
      try { renderer.render(scene, camera); } catch { fallback('error'); return false; }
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
    // Velvet stands still only under reduced motion.
    const syncStill = () => { still = reducedStill; };
    const onMotionChange = () => {
      reducedStill = motionQuery?.matches ?? false;
      syncStill();
      last = null; dirty = true; sync();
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
          if (!shouldUseSilk({ webgl: true, reducedMotion: false, averageFrameMs: activeMs / samples })) {
            // Velvet never stills on a slow GPU; it keeps advancing at the lite draw cadence.
            // Other materials keep the SVG fallback.
            if (!usingVelvet) { fallback('slow'); return; }
            slowVelvet = true;
          }
        }
      }
      if (!externalFrame) {
        offset = (offset + delta * 0.000035) % 1;
        stripOptions.phase = (stripOptions.phase + delta * 0.001 * twistSpeed) % (2 * Math.PI);
      }
      if (usingVelvet && !still) velvetTime += delta / 1000;
      uniforms.uOffset.value = offset;
      sinceDraw += delta;
      const throttled = lite || (usingVelvet && slowVelvet);
      const weaving = usingVelvet && weave !== null;
      // While the loom weaves the velvet it draws every frame, external frame or not (the hero's hold can
      // pass a null frame while this renderer is still loading, which used to leave phones at the lite cadence).
      if (weaving || (externalFrame ? dirty : (!throttled || dirty || sinceDraw >= LITE_IDLE_FRAME_MS))) {
        // Reuse the path, scratch buffers and GPU attributes. Paused time never
        // advances the roll, and lite mode only refills on an actual draw.
        if (!usingVelvet && hasPath && (stripDirty || (!externalFrame && twistSpeed !== 0))) updateStrip();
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
      const dpr = Math.min(1.5, devicePixelRatio || 1);
      if (velvet) velvet.uniforms.uDpr.value = dpr;
      renderer.setPixelRatio(dpr);
      renderer.setSize(Math.max(1, width), Math.max(1, height), false);
      camera.right = Math.max(1, width); camera.bottom = -Math.max(1, height);
      camera.updateProjectionMatrix();
      if (usingVelvet) sync();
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
        if (fabric.kind === 'velvet') {
          const font = computed.getPropertyValue('--gothic-label').trim() || '"Spectral SC", "Palatino Linotype", Georgia, serif';
          const key = JSON.stringify([world.id, font]);
          if (key === fabricKey) return;
          try { await document.fonts.load(`600 112px ${font}`, options.ribbonText || 'OUR DATE BOARD'); } catch { /* Draw with the fallback face. */ }
          if (disposed || failed || ticket !== revision) return;
          const tile = buildVelvetTile(options.ribbonText, font, options.width, renderer.getPixelRatio());
          if (!velvet) {
            velvet = makeVelvet(segments, options.width);
            scene.add(velvet.group);
            velvet.uniforms.uDpr.value = renderer.getPixelRatio();
            motionQuery = matchMedia('(prefers-reduced-motion: reduce)');
            motionQuery.addEventListener('change', onMotionChange);
          }
          const texture = new THREE.CanvasTexture(tile);
          texture.flipY = false;
          texture.wrapS = THREE.RepeatWrapping;
          texture.minFilter = THREE.LinearMipmapLinearFilter;
          texture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
          uniforms.uText.value?.dispose();
          uniforms.uText.value = velvet.uniforms.uTile.value = texture;
          velvet.uniforms.uTileLen.value = tile.width / tile.height * options.width * 0.86;
          velvet.uniforms.uSheen.value = fabric.sheen;
          usingVelvet = true;
          mesh.visible = neonEdges.visible = false;
          fabricKey = key;
          onMotionChange();
          return;
        }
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
        if (velvet) velvet.group.visible = false;
        if (usingVelvet) stripDirty = true;
        usingVelvet = false;
        mesh.visible = true;
        neonEdges.visible = fabric.kind === 'neon';
        mesh.material.transparent = fabric.kind === 'neon';
        mesh.material.depthWrite = fabric.kind !== 'neon';
        fabricKey = key;
        dirty = true;
        updateRepeat(tileWidth, tileHeight); sync();
      } catch { if (ticket === revision) fallback('error'); }
    }
    const onScroll = () => {
      if (!options.pauseWhileScrolling) return;
      scrolling = true; sync(); clearTimeout(scrollTimer);
      scrollTimer = setTimeout(() => { scrolling = false; sync(); }, 180);
    };
    const onContextLost = (event: Event) => { event.preventDefault(); fallback('context-lost'); };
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
      motionQuery?.removeEventListener('change', onMotionChange);
      velvet?.dispose();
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
          if (hasPath && !usingVelvet) updateStrip();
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
        if (hasPath && !usingVelvet) updateStrip();
        // The ownership swap happens in one JS turn, before the browser paints.
        // A ready hero must contain this exact frame before its layer is shown.
        if (canDraw()) {
          if (!draw()) return;
        }
        sync();
      },
      setWeave(next: SilkWeave | null) {
        if (disposed || failed) return;
        weave = next;
        syncStill();
        if (usingVelvet) {
          dirty = true;
          // Paint the new weave state in this turn, before the loom shows the layer (iPhone flash, 23/11).
          if (canDraw()) { if (!draw()) return; dirty = false; }
          sync();
        }
      },
      setPath(next: RibbonPoint[]) {
        if (disposed || failed) return;
        currentPoints = next;
        hasPath = isValidRibbonPath(next);
        needsClear = !hasPath && hasDrawn;
        geometry!.setDrawRange(0, hasPath ? strip.indices.length : 0);
        dirty = true;
        if (hasPath && !usingVelvet) {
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
      dispose,
    };
  } catch (error) {
    // Covers construction too: a geometry/material/mesh throw must release the
    // renderer and every resource successfully created before the failure.
    if (!disposed) {
      geometry?.dispose(); material?.dispose(); edgeMaterial?.dispose();
      velvet?.dispose();
      renderer.dispose(); renderer.forceContextLoss();
    }
    throw error;
  }
}
