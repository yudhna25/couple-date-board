// Imported only by SilkRibbon's client effect, after the capability check.
import * as THREE from 'three';
import { buildStrip, layoutRibbonText, type RibbonPoint } from '@/lib/silk-ribbon';
import { getWorldPack } from '@/worlds';
import { LITE_IDLE_FRAME_MS } from '@/lib/physics';
import { shouldUseSilk } from './useSilkSupport';
import { silkFragment, silkVertex } from './silk-shaders';

export interface SilkRendererOptions {
  points: RibbonPoint[];
  ribbonText: string;
  width: number;
  twist: number;
  segments: number;
  /** Omit to follow documentElement.dataset.artStyle. */
  artStyle?: string;
  lite?: boolean;
  paused?: boolean;
  onFallback: () => void;
}

export interface SilkRibbonHandle {
  /** Pixel coordinates: x right, y down, positive z toward the viewer. */
  setPath(points: RibbonPoint[]): void;
  /** Visible fraction along the path, clamped to [0, 1]. */
  setProgress(progress: number): void;
}

const kinds = ['satin', 'toon', 'neon', 'matte-stripe', 'candy', 'pixel'];

export function createSilkRenderer(canvas: HTMLCanvasElement, options: SilkRendererOptions) {
  const lite = options.lite ?? (innerWidth < 900 || matchMedia('(pointer: coarse)').matches);
  const segments = Math.max(1, Math.min(lite ? 120 : 160, Math.floor(options.segments)));
  // Validate geometry before allocating GPU resources.
  const strip = buildStrip(options.points, { ...options, segments });
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: !lite, powerPreference: 'low-power' });
  let disposed = false, failed = false, visible = true, paused = options.paused ?? false;
  let raf = 0, last: number | null = null, activeMs = 0, samples = 0, measured = false, offset = 0;
  let scrollTimer: ReturnType<typeof setTimeout> | undefined;
  let scrolling = false, revision = 0;
  let dirty = true, sinceDraw = 0;
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(0, 1, 0, -1, -10000, 10000);
  camera.position.z = 1000;
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(strip.positions, 3).setUsage(THREE.DynamicDrawUsage));
  geometry.setAttribute('normal', new THREE.BufferAttribute(strip.normals, 3).setUsage(THREE.DynamicDrawUsage));
  geometry.setAttribute('uv', new THREE.BufferAttribute(strip.uvs, 2).setUsage(THREE.DynamicDrawUsage));
  geometry.setIndex(new THREE.BufferAttribute(strip.indices, 1));
  const uniforms = {
    uBase: { value: new THREE.Color() }, uEdge: { value: new THREE.Color() }, uStripe: { value: new THREE.Color() },
    uKind: { value: 0 }, uSheen: { value: 0 }, uSteps: { value: 4 },
    uProgress: { value: 1 }, uOffset: { value: 0 }, uRepeat: { value: 1 },
    uEdgePass: { value: 0 }, uText: { value: null as THREE.CanvasTexture | null },
  };
  const material = new THREE.ShaderMaterial({ uniforms, vertexShader: silkVertex, fragmentShader: silkFragment, side: THREE.DoubleSide, transparent: true, depthWrite: false });
  const mesh = new THREE.Mesh(geometry, material);
  // The second pass adds only neon edge light, without washing out the print.
  const edgeMaterial = new THREE.ShaderMaterial({ uniforms: { ...uniforms, uEdgePass: { value: 1 } }, vertexShader: silkVertex, fragmentShader: silkFragment, side: THREE.DoubleSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  const neonEdges = new THREE.Mesh(geometry, edgeMaterial);
  // Keep the camera right-handed for front/back lighting; the model reflection
  // maps y-down hero pixels and lets three correct the front-face winding.
  mesh.scale.y = neonEdges.scale.y = -1;
  mesh.frustumCulled = neonEdges.frustumCulled = false;
  scene.add(mesh, neonEdges);

  const stop = () => { cancelAnimationFrame(raf); raf = 0; last = null; dirty = true; };
  const fallback = () => {
    if (disposed || failed) return;
    failed = true; stop(); options.onFallback();
  };
  const canDraw = () => !disposed && !failed && !document.hidden && visible && !paused && !scrolling && !!uniforms.uText.value;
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
    offset = (offset + delta * 0.000035) % 1;
    uniforms.uOffset.value = offset;
    sinceDraw += delta;
    if (!lite || dirty || sinceDraw >= LITE_IDLE_FRAME_MS) {
      try { renderer.render(scene, camera); } catch { fallback(); return; }
      dirty = false; sinceDraw = 0;
    }
    sync();
  }
  function resize() {
    dirty = true;
    const { width, height } = canvas.getBoundingClientRect();
    renderer.setPixelRatio(Math.min(1.5, devicePixelRatio || 1));
    renderer.setSize(Math.max(1, width), Math.max(1, height), false);
    camera.right = Math.max(1, width); camera.bottom = -Math.max(1, height);
    camera.updateProjectionMatrix();
  }
  function updateRepeat(tileWidth: number, tileHeight: number) {
    const positions = geometry.getAttribute('position');
    let length = 0;
    for (let i = 2; i < positions.count; i += 2) {
      // Midpoints remove changes in length caused by twisting strip edges.
      const center = (index: number, axis: 'getX' | 'getY' | 'getZ') => (positions[axis](index) + positions[axis](index + 1)) / 2;
      length += Math.hypot(...(['getX', 'getY', 'getZ'] as const).map((axis) => center(i, axis) - center(i - 2, axis)));
    }
    uniforms.uRepeat.value = Math.max(0.01, length / (options.width * tileWidth / tileHeight));
  }
  let tileWidth = 1024, tileHeight = 128;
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
      uniforms.uStripe.value.set(colors[fabric.stripe ?? fabric.base]);
      uniforms.uKind.value = kinds.indexOf(fabric.kind);
      uniforms.uSheen.value = fabric.sheen; uniforms.uSteps.value = Math.max(2, fabric.steps ?? 4);
      neonEdges.visible = fabric.kind === 'neon';
      material.transparent = fabric.kind === 'neon';
      material.depthWrite = fabric.kind !== 'neon';
      dirty = true;
      updateRepeat(tileWidth, tileHeight); sync();
    } catch { fallback(); }
  }
  const onScroll = () => {
    scrolling = true; sync(); clearTimeout(scrollTimer);
    scrollTimer = setTimeout(() => { scrolling = false; sync(); }, 180);
  };
  const onContextLost = (event: Event) => { event.preventDefault(); fallback(); };
  const intersection = typeof IntersectionObserver === 'undefined' ? undefined : new IntersectionObserver((entries) => {
    visible = entries[0]?.isIntersecting ?? false; sync();
  });
  const mutations = new MutationObserver(() => { void refreshFabric(); });
  const resizeObserver = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(resize);
  function dispose() {
    if (disposed) return;
    disposed = true; revision++; stop(); clearTimeout(scrollTimer);
    intersection?.disconnect(); mutations.disconnect(); resizeObserver?.disconnect();
    document.removeEventListener('visibilitychange', sync);
    window.removeEventListener('scroll', onScroll); window.removeEventListener('resize', resize);
    canvas.removeEventListener('webglcontextlost', onContextLost);
    uniforms.uText.value?.dispose(); geometry.dispose(); material.dispose(); edgeMaterial.dispose();
    renderer.dispose(); renderer.forceContextLoss();
  }
  try {
    resize();
    intersection?.observe(canvas); resizeObserver?.observe(canvas);
    mutations.observe(document.documentElement, { attributes: true, attributeFilter: ['data-art-style', 'style', 'class'] });
    document.addEventListener('visibilitychange', sync);
    window.addEventListener('scroll', onScroll, { passive: true }); window.addEventListener('resize', resize);
    canvas.addEventListener('webglcontextlost', onContextLost);
    void refreshFabric();
  } catch (error) { dispose(); throw error; }
  return {
    setPath(next: RibbonPoint[]) {
      if (disposed || failed) return;
      const updated = buildStrip(next, { ...options, segments });
      dirty = true;
      for (const [name, data] of [['position', updated.positions], ['normal', updated.normals], ['uv', updated.uvs]] as const) {
        const attribute = geometry.getAttribute(name) as THREE.BufferAttribute;
        attribute.array.set(data); attribute.needsUpdate = true;
      }
      updateRepeat(tileWidth, tileHeight);
    },
    setProgress(progress: number) {
      if (Number.isFinite(progress)) { uniforms.uProgress.value = THREE.MathUtils.clamp(progress, 0, 1); dirty = true; }
    },
    setPaused(value: boolean) { paused = value; sync(); },
    dispose,
  };
}
