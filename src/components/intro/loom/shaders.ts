/**
 * GLSL shaders for the gothic loom intro overlay (WebGL1 & WebGL2 compatible).
 * Coordinate system: orthographic screen pixels with x right (0..W) and y down (0..H via gl y = -y_css).
 */
import { STRAND_LOOK } from './strand-look';

const f = (n: number): string => (Number.isInteger(n) ? `${n}.0` : String(n));
const P = STRAND_LOOK.plies;
const D = STRAND_LOOK.dust;
const S = STRAND_LOOK.sparks;
const T = STRAND_LOOK.trail;

export const coverVertex = /* glsl */ `
  varying vec2 vPx;
  uniform vec2 uSize;
  void main() {
    vPx = uv * uSize;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const sampleWeaveGlsl = /* glsl */ `
  uniform float uUseLinearWeave;
  vec3 sampleWeave(sampler2D tex, vec2 px, vec2 gridSize, float cell) {
    if (uUseLinearWeave > 0.5) {
      vec2 gUv = clamp(px / max(gridSize * cell, vec2(1.0)), vec2(0.0), vec2(1.0));
      vec2 rg = texture2D(tex, gUv).rg;
      float wall = smoothstep(11.0, 12.0, rg.r);
      return vec3(rg.r, rg.g, wall);
    }
    vec2 gc = px / max(cell, 0.5) - 0.5;
    vec2 g0 = floor(gc);
    vec2 f = clamp(gc - g0, 0.0, 1.0);
    vec2 invG = 1.0 / max(gridSize, vec2(1.0));
    vec2 maxG = max(gridSize - 1.0, vec2(0.0));
    vec4 t00 = texture2D(tex, (clamp(g0, vec2(0.0), maxG) + 0.5) * invG);
    vec4 t10 = texture2D(tex, (clamp(g0 + vec2(1.0, 0.0), vec2(0.0), maxG) + 0.5) * invG);
    vec4 t01 = texture2D(tex, (clamp(g0 + vec2(0.0, 1.0), vec2(0.0), maxG) + 0.5) * invG);
    vec4 t11 = texture2D(tex, (clamp(g0 + vec2(1.0, 1.0), vec2(0.0), maxG) + 0.5) * invG);

    float w00 = (1.0 - f.x) * (1.0 - f.y) * (1.0 - step(0.5, t00.a));
    float w10 = f.x * (1.0 - f.y) * (1.0 - step(0.5, t10.a));
    float w01 = (1.0 - f.x) * f.y * (1.0 - step(0.5, t01.a));
    float w11 = f.x * f.y * (1.0 - step(0.5, t11.a));
    float wSum = w00 + w10 + w01 + w11;
    if (wSum < 0.001) return vec3(12.0, 32.0, 1.0);

    float T00 = (t00.r * 65280.0 + t00.g * 255.0) / 65534.0 * 12.0;
    float T10 = (t10.r * 65280.0 + t10.g * 255.0) / 65534.0 * 12.0;
    float T01 = (t01.r * 65280.0 + t01.g * 255.0) / 65534.0 * 12.0;
    float T11 = (t11.r * 65280.0 + t11.g * 255.0) / 65534.0 * 12.0;
    float T = (T00 * w00 + T10 * w10 + T01 * w01 + T11 * w11) / wSum;
    float D = (t00.b * w00 + t10.b * w10 + t01.b * w01 + t11.b * w11) / wSum * 32.0;
    float wall = 1.0 - clamp(wSum, 0.0, 1.0);
    return vec3(T, D, wall);
  }
`;

export const coverFragment = /* glsl */ `
  precision highp float;
  uniform sampler2D uWeaveTex;
  uniform sampler2D uPaintTex;
  uniform sampler2D uInkTex;
  uniform sampler2D uSkyTex;
  uniform vec4 uSkyBox;
  uniform float uHasSky;
  uniform vec2 uGridSize;
  uniform float uCell;
  uniform float uTime;
  uniform float uFeather;
  uniform vec3 uMoon;
  uniform vec2 uMoonWin;
  uniform float uHasPainting;
  uniform float uHasPaintTex;
  uniform vec4 uPaintRect;
  uniform vec4 uPaintClip;
  uniform vec4 uStageRect;
  uniform float uDesktopShade;
  uniform float uHasStageShade;
  varying vec2 vPx;

  float insideBox(vec2 p, vec4 b) {
    return step(b.x, p.x) * step(p.x, b.z) * step(b.y, p.y) * step(p.y, b.w);
  }

  // Strong ink (the thorn branch) within 8 texels; the moon's faint crater lines stay below the threshold.
  // moon-branch.ts unwalls every cell this can touch (BRANCH_INK 0.17, BRANCH_REACH 12 px).
  float branchInk(vec2 pUv) {
    vec2 s1 = vec2(2.5 / 1024.0, 2.5 / 1536.0);
    vec2 s2 = vec2(5.0 / 1024.0, 5.0 / 1536.0);
    vec2 s3 = vec2(8.0 / 1024.0, 8.0 / 1536.0);
    float ink = texture2D(uInkTex, pUv).r;
    for (int i = 0; i < 8; i++) {
      float a = float(i) * 0.7853982;
      vec2 d = vec2(cos(a), sin(a));
      ink = max(ink, texture2D(uInkTex, pUv + d * s1).r);
      ink = max(ink, texture2D(uInkTex, pUv + d * s2).r);
      ink = max(ink, texture2D(uInkTex, pUv + d * s3).r);
    }
    return smoothstep(0.17, 0.26, ink);
  }

  // The moon's own colour at pUv with the thorn branch painted over by the moon around it,
  // so the branch shows only when its cells open (spec §9a).
  vec3 cleanMoon(vec2 pUv) {
    vec3 col = texture2D(uPaintTex, pUv).rgb;
    float b = branchInk(pUv);
    if (b < 0.001) return col;
    vec2 r1 = vec2(5.0 / 1024.0, 5.0 / 1536.0);
    vec2 r2 = vec2(10.0 / 1024.0, 10.0 / 1536.0);
    vec3 taps[16];
    float hi = 0.0;
    for (int i = 0; i < 8; i++) {
      float a = float(i) * 0.7853982 + 0.3926991;
      vec2 d = vec2(cos(a), sin(a));
      taps[i] = texture2D(uPaintTex, pUv + d * r1).rgb;
      taps[i + 8] = texture2D(uPaintTex, pUv + d * r2).rgb;
    }
    for (int i = 0; i < 16; i++) hi = max(hi, dot(taps[i], vec3(0.2126, 0.7152, 0.0722)));
    // Mean of the moon taps (those near the brightest), leaving out the dark branch.
    vec3 sum = vec3(0.0);
    float wsum = 0.0;
    for (int i = 0; i < 16; i++) {
      float w = smoothstep(hi - 0.16, hi - 0.06, dot(taps[i], vec3(0.2126, 0.7152, 0.0722)));
      sum += taps[i] * w;
      wsum += w;
    }
    vec3 moon = sum / max(wsum, 0.001);
    float dark = smoothstep(0.02, 0.10, dot(moon - col, vec3(0.2126, 0.7152, 0.0722)));
    return mix(col, moon, b * dark);
  }

  // The painting's sky around the moon by distance alone: the median luminance of its sky rings
  // (1.1 r: 63/255, 1.2 r: 48, 1.3 r: 40, 1.5 r and out: about 30). No shape of the painting shows in it.
  float moonSkyLum(float md) {
    return (30.0 + 33.0 * exp(-(max(md, 1.0) - 1.1) / 0.13)) / 255.0;
  }

  vec3 calibrate(vec3 col, vec2 px) {
    if (uHasStageShade > 0.5) {
      // Match .gothic-lantern radial vignette centered at (50%, 46%) of .gothic-hero-art
      vec2 lanternCenter = uStageRect.xy + uStageRect.zw * vec2(0.5, 0.46);
      float ld = length(px - lanternCenter);
      float lanternA = 0.35 * clamp((ld - 70.0) / 142.0, 0.0, 1.0);
      col *= (1.0 - lanternA);

      // Match .gothic-hero-shade vertical linear gradient
      float fy = clamp((px.y - uStageRect.y) / max(uStageRect.w, 1.0), 0.0, 1.0);
      float shadeA = 0.0;
      if (uDesktopShade > 0.5) {
        if (fy < 0.12) shadeA = mix(1.0, 0.60, fy / 0.12);
        else if (fy < 0.30) shadeA = mix(0.60, 0.0, (fy - 0.12) / 0.18);
        else if (fy < 0.56) shadeA = 0.0;
        else if (fy < 0.70) shadeA = mix(0.0, 0.7333, (fy - 0.56) / 0.14);
        else if (fy < 0.90) shadeA = mix(0.7333, 1.0, (fy - 0.70) / 0.20);
        else shadeA = 1.0;
      } else {
        if (fy < 0.09) shadeA = 1.0;
        else if (fy < 0.26) shadeA = mix(1.0, 0.40, (fy - 0.09) / 0.17);
        else if (fy < 0.38) shadeA = mix(0.40, 0.0, (fy - 0.26) / 0.12);
        else if (fy < 0.58) shadeA = 0.0;
        else if (fy < 0.73) shadeA = mix(0.0, 0.7333, (fy - 0.58) / 0.15);
        else if (fy < 0.92) shadeA = mix(0.7333, 1.0, (fy - 0.73) / 0.19);
        else shadeA = 1.0;
      }
      col *= (1.0 - shadeA);
    }
    return col;
  }
` + sampleWeaveGlsl + /* glsl */ `
  void main() {
    vec3 wv = sampleWeave(uWeaveTex, vPx, uGridSize, uCell);
    float T = wv.x;
    float D = wv.y;
    float wall = wv.z;

    // 3 px woven warp-and-weft texture along the smooth advancing front
    vec2 tCoord = vPx / 3.0;
    vec2 cellIdx = floor(tCoord);
    vec2 cellF = fract(tCoord);
    float checker = mod(cellIdx.x + cellIdx.y, 2.0);
    float warpBar = 1.0 - smoothstep(0.18, 0.48, abs(cellF.x - 0.5));
    float weftBar = 1.0 - smoothstep(0.18, 0.48, abs(cellF.y - 0.5));
    float weaveOrder = mix(weftBar, warpBar, checker);
    float twill = mod(cellIdx.x + 2.0 * cellIdx.y, 4.0) / 3.0;
    float weaveOffset = (0.045 * (1.0 - weaveOrder) + 0.03 * twill) * smoothstep(1.0, 3.0, D);

    float dt = uTime - (T + weaveOffset);
    float x = clamp(dt / max(uFeather, 0.01), 0.0, 1.0);
    float open = x * x * (3.0 - 2.0 * x) * (1.0 - wall);
    float alpha = 1.0 - open;
    vec3 rgb = vec3(0.0);

    // One-source moon + moonlit sky across both occluded and unoccluded cells, until each cell's T opens it.
    if (uHasPainting > 0.5 && uHasPaintTex > 0.5 && alpha > 0.001) {
      float ma = smoothstep(uMoonWin.x, uMoonWin.y, uTime);
      if (ma > 0.001 && insideBox(vPx, uPaintClip) > 0.5) {
        float md = length(vPx - uMoon.xy) / max(uMoon.z, 1.0);
        if (md < 3.4) {
          vec2 pUv = (vPx - uPaintRect.xy) / max(uPaintRect.zw, vec2(1.0));
          if (pUv.x >= 0.0 && pUv.x <= 1.0 && pUv.y >= 0.0 && pUv.y <= 1.0) {
            float mGrad = mix(0.66, 0.90, smoothstep(1.06, 1.38, md)) * pow(1.0 - smoothstep(0.94, 3.4, md), 0.65);
            // The disc (window 0.94 r, feathered 0.88..1.00 r) is the painted moon without its thorn branch;
            // around it the sky depends on the distance alone, so no head, arch or thorn shows before its strand.
            float discKeep = 1.0 - smoothstep(0.88, 1.00, md);
            // The painting's own sky with its objects taken out (moon-sky.ts), at full strength to 2.6 r so the weave
            // opens onto the same brightness (no ring around a head), then fading to black by 3.4 r.
            float skyL = uHasSky > 0.5
              ? texture2D(uSkyTex, (pUv - uSkyBox.xy) / uSkyBox.zw).r * (1.0 - smoothstep(2.6, 3.4, md))
              : moonSkyLum(md) * mGrad;
            vec3 sky = vec3(skyL);
            vec3 disc = discKeep > 0.001 ? cleanMoon(pUv) : vec3(0.0);
            rgb = calibrate(mix(sky, disc, discKeep), vPx) * ma;
          }
        }
      }
    }

    if (alpha <= 0.001) discard;
    gl_FragColor = vec4(rgb * alpha, alpha);
  }
`;

export const glowVertex = /* glsl */ `
  varying vec2 vPx;
  uniform vec2 uSize;
  void main() {
    vPx = uv * uSize;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

export const glowFragment = /* glsl */ `
  precision highp float;
  uniform sampler2D uWeaveTex;
  uniform sampler2D uInkTex;
  uniform vec2 uGridSize;
  uniform float uCell;
  uniform float uTime;
  uniform float uFeather;
  uniform float uHasPainting;
  uniform vec4 uPaintRect;
  uniform vec4 uPaintClip;
  uniform vec4 uExcl[6];
  uniform float uExclCount;
  uniform vec3 uMoon;
  uniform float uMoonGlow;
  uniform vec3 uSilver;
  varying vec2 vPx;

  float insideBox(vec2 p, vec4 b) {
    return step(b.x, p.x) * step(p.x, b.z) * step(b.y, p.y) * step(p.y, b.w);
  }
` + sampleWeaveGlsl + /* glsl */ `
  void main() {
    float moonLum = 0.0;
    bool hasWv = false;
    vec3 wv = vec3(0.0);
    // 1. Moon radial aura: radiates outward from the rim to 3.4 r while keeping the interior disc (< 0.9 r) unwashed.
    // Once a cell's T has arrived (e.g. the board covering the moon), nothing of the moon window may draw over it.
    if (uMoonGlow > 0.001) {
      float md = length(vPx - uMoon.xy) / max(uMoon.z, 1.0);
      if (md < 3.4) {
        wv = sampleWeave(uWeaveTex, vPx, uGridSize, uCell);
        hasWv = true;
        float dtC = uTime - wv.x;
        float xC = clamp(dtC / max(uFeather, 0.01), 0.0, 1.0);
        float open = xC * xC * (3.0 - 2.0 * xC) * (1.0 - wv.z);
        float coverAlpha = 1.0 - open;
        float rimMask = smoothstep(0.94, 1.12, md);
        float g1 = smoothstep(3.4, 0.9, md);
        float g2 = smoothstep(1.55, 0.96, md);
        moonLum = (g1 * g1 * 0.14 + g2 * 0.12) * rimMask * uMoonGlow * coverAlpha;
      }
    }

    if (uTime < 2.0 || (uTime > 6.56 && uTime < 7.96)) {
      if (moonLum <= 0.002) discard;
      float a0 = clamp(moonLum, 0.0, 1.0);
      gl_FragColor = vec4(uSilver * a0, a0 * 0.85);
      return;
    }

    if (!hasWv) wv = sampleWeave(uWeaveTex, vPx, uGridSize, uCell);
    float T = wv.x;
    float D = wv.y;
    float wall = wv.z;

    float weaveLum = 0.0;
    // 2. Subtle woven thread shimmer right at the active weave edge
    vec2 tCoord = vPx / 3.0;
    vec2 cellIdx = floor(tCoord);
    vec2 cellF = fract(tCoord);
    float checker = mod(cellIdx.x + cellIdx.y, 2.0);
    float warpBar = 1.0 - smoothstep(0.22, 0.48, abs(cellF.x - 0.5));
    float weftBar = 1.0 - smoothstep(0.22, 0.48, abs(cellF.y - 0.5));
    float weaveOrder = mix(weftBar, warpBar, checker);
    float twill = mod(cellIdx.x + 2.0 * cellIdx.y, 4.0) / 3.0;
    float weaveOffset = (0.045 * (1.0 - weaveOrder) + 0.03 * twill) * smoothstep(1.0, 3.0, D);
    float dtW = uTime - (T + weaveOffset);
    if (wall < 0.5 && dtW > 0.0 && dtW < uFeather) {
      float wx = dtW / max(uFeather, 0.01);
      weaveLum = sin(wx * 3.14159265) * weaveOrder * 0.045 * exp(-D / 6.0);
    }

    // 3. Painting linework glow: sharpened ink only, ~2 px distance falloff, 0.8 s decay, capped at +0.25 silver
    float paintGlow = 0.0;
    if (uHasPainting > 0.5 && wall < 0.5) {
      float dt = uTime - T;
      if (dt > 0.0 && dt < 3.2) {
        float inClip = insideBox(vPx, uPaintClip);
        if (inClip > 0.5) {
          float occluded = 0.0;
          for (int i = 0; i < 6; i++) {
            if (float(i) < uExclCount) occluded = max(occluded, insideBox(vPx, uExcl[i]));
          }
          if (occluded < 0.5) {
            vec2 pUv = (vPx - uPaintRect.xy) / max(uPaintRect.zw, vec2(1.0));
            if (pUv.x >= 0.0 && pUv.x <= 1.0 && pUv.y >= 0.0 && pUv.y <= 1.0) {
              float ink = texture2D(uInkTex, pUv).r;
              float sharpInk = smoothstep(0.35, 0.75, ink);
              float fresh = exp(-dt / 0.8) * min(1.0, dt / 0.06) * exp(-D / 2.0);
              paintGlow = min(0.25, fresh * sharpInk * 0.25);
            }
          }
        }
      }
    }

    float lum = moonLum + min(0.25, weaveLum + paintGlow);
    if (lum <= 0.002) discard;
    float a = clamp(lum, 0.0, 1.0);
    gl_FragColor = vec4(uSilver * a, a * 0.85);
  }
`;

/**
 * Single-pass GPU strand renderer:
 * Every main + child + hop segment is uploaded once as an expanded quad (4 verts, 6 indices).
 * position = (x, y, segLen), aDir = (tx, ty), aTime = (t0, t1), aEnd = (endFlag 0|1, side -1|+1),
 * aMeta = (kind 0|1|2, child 0|1, strandId + domFlag*32.0 + smallFlag*64.0, pathEndTime),
 * aDist = cumulative CSS px arc length at segment start.
 */
export const strandVertex = /* glsl */ `
  attribute vec2 aDir;
  attribute vec2 aTime;
  attribute vec2 aEnd;
  attribute vec4 aMeta;
  attribute float aDist;
  uniform float uTime;
  uniform float uScale;
  varying float vAcross;
  varying float vHalfW;
  varying float vVertTime;
  varying float vDist;
  varying vec4 vMeta;

  void main() {
    float t0 = aTime.x;
    float t1 = aTime.y;
    float kind = aMeta.x;
    float isChild = aMeta.y;
    float pathEnd = aMeta.w;

    float maxAge = isChild > 0.5 ? ${f(T.childMaxAge)} : ${f(T.mainMaxAge)};
    if (uTime < t0 || uTime > max(t1, pathEnd) + maxAge) {
      gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
      vAcross = 0.0;
      vHalfW = 1.0;
      vVertTime = 0.0;
      vDist = 0.0;
      vMeta = aMeta;
      return;
    }

    float segLen = position.z;
    vec2 p0 = aEnd.x < 0.5 ? position.xy : position.xy - aDir * segLen;
    float span = max(t1 - t0, 1e-5);
    float frac = aEnd.x < 0.5 ? 0.0 : clamp((uTime - t0) / span, 0.0, 1.0);
    vec2 pos = p0 + aDir * (segLen * frac);
    float tVert = mix(t0, t1, frac);

    float isAir = (kind > 0.5 && kind < 1.5) ? 1.0 : 0.0;
    float rawId = aMeta.z;
    float isSmall = step(63.5, rawId);
    float remId = rawId - isSmall * 64.0;
    float isDom = step(31.5, remId);

    float halfW;
    float capExt;
    if (isSmall > 0.5) {
      // Parts < 32 px: crisp 1 css px core and halo radius strictly <= 3.0 css px
      halfW = isAir > 0.5 ? ${f(P.smallAirHalfW)} : ${f(P.smallHalfW)};
      capExt = min(0.5, halfW * 0.2) * (aEnd.x < 0.5 ? -1.0 : 1.0);
    } else if (isChild > 0.5) {
      halfW = isAir > 0.5 ? ${f(P.childAirHalfW)} : ${f(P.childHalfW)};
      capExt = min(0.55, segLen * 0.35) * (aEnd.x < 0.5 ? -1.0 : 1.0);
    } else if (isDom < 0.5) {
      halfW = isAir > 0.5 ? ${f(P.mainAirHalfW)} : ${f(P.mainPaintHalfW)};
      capExt = min(0.65, segLen * 0.35) * (aEnd.x < 0.5 ? -1.0 : 1.0);
    } else {
      halfW = isAir > 0.5 ? ${f(P.mainAirHalfW)} : ${f(P.mainDomHalfW)} * uScale;
      capExt = min(halfW * 0.3, 1.2 * uScale) * (aEnd.x < 0.5 ? -1.0 : 1.0);
    }
    vec2 nrm = vec2(-aDir.y, aDir.x);
    vec2 world = pos + aDir * capExt + nrm * (aEnd.y * halfW);

    vAcross = aEnd.y;
    vHalfW = halfW;
    vVertTime = tVert;
    vDist = aDist + segLen * frac;
    vMeta = aMeta;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(world.x, -world.y, 0.0, 1.0);
  }
`;

export const strandFragment = /* glsl */ `
  precision highp float;
  uniform float uTime;
  uniform vec3 uSilver;
  varying float vAcross;
  varying float vHalfW;
  varying float vVertTime;
  varying float vDist;
  varying vec4 vMeta;

  void main() {
    float kind = vMeta.x;
    float isChild = vMeta.y;
    float rawId = vMeta.z;
    float isSmall = step(63.5, rawId);
    float remId = rawId - isSmall * 64.0;
    float isDom = step(31.5, remId);
    float strandId = remId - isDom * 32.0;
    float pathEnd = vMeta.w;

    float age = uTime - vVertTime;
    if (age < 0.0) discard;

    float aa = abs(vAcross);
    float isAir = (kind > 0.5 && kind < 1.5) ? 1.0 : 0.0;
    float isDrawn = step(1.5, kind);

    float trailDur = isChild > 0.5 ? 0.25 : 0.5;
    float outFade = 1.0 - clamp((uTime - pathEnd) / trailDur, 0.0, 1.0);
    float tn = min(uTime, pathEnd);
    float trailAge = tn - vVertTime;
    float airAlpha = isAir > 0.5 ? 0.45 : 1.0;

    if (isSmall > 0.5) {
      // Parts < 32 px (header/tab icons, small glyphs): keep crisp <= 3 px look, laid glow extended to 1.2 s
      float dPx = aa * ${f(P.smallHalfW)};
      float core = exp(-pow(dPx / 0.52, 2.0));
      float halo = (1.0 - smoothstep(0.55, ${f(P.smallHalfW)}, dPx)) * 0.12;
      float activeLum = 0.0;
      if (trailAge >= 0.0 && trailAge <= trailDur && outFade > 0.001) {
        float tProg = pow(1.0 - clamp(trailAge / trailDur, 0.0, 1.0), 1.3) * outFade * airAlpha;
        activeLum = tProg * (core * 0.78 + halo);
      }
      float laidLum = 0.0;
      if (isDrawn > 0.5) {
        float settledSpan = ${f(T.smallSpan)};
        float tau = isChild > 0.5 ? 0.72 : 0.92;
        float decay = exp(-age / tau) * (1.0 - smoothstep(settledSpan * 0.65, settledSpan, age)) * smoothstep(0.0, 0.02, age);
        laidLum = (core * 0.62 + halo * 0.85) * decay;
      } else if (isAir > 0.5 && isChild > 0.5 && age < ${f(T.airChildSpan)}) {
        float decay = exp(-age / 0.1) * smoothstep(0.0, 0.015, age) * (1.0 - smoothstep(${f(T.airChildSpan * 0.7)}, ${f(T.airChildSpan)}, age));
        laidLum = core * 0.35 * decay;
      }
      float total = clamp(max(activeLum, laidLum), 0.0, 0.86);
      if (total <= 0.004) discard;
      vec3 col = mix(uSilver, vec3(${f(T.colorWhite[0])}, ${f(T.colorWhite[1])}, ${f(T.colorWhite[2])}), clamp(core * 0.3, 0.0, 0.35));
      gl_FragColor = vec4(col * total, total * 0.85);
      return;
    }

    // Spec §9c(d): cooling trail over 2.4 s (main) or 1.4 s (child) — discard expired pixels before ply trig
    vec3 colWhite = vec3(${f(T.colorWhite[0])}, ${f(T.colorWhite[1])}, ${f(T.colorWhite[2])});
    vec3 colInk = vec3(${f(T.colorInk[0])}, ${f(T.colorInk[1])}, ${f(T.colorInk[2])});
    float coolLum = 0.0;
    vec3 coolCol = uSilver;

    if (isDrawn > 0.5) {
      float span = isChild > 0.5 ? ${f(T.childSpan)} : ${f(T.mainSpan)};
      if (age >= span) discard;
      // Map child age onto the main 2.4 s curve so every knot compresses proportionally
      float ca = age * (${f(T.mainSpan)} / span);
      if (ca < ${f(T.tSilver)}) {
        float u = clamp(ca / ${f(T.tSilver)}, 0.0, 1.0);
        coolCol = mix(colWhite, uSilver, u);
        coolLum = mix(${f(T.lumHead)}, ${f(T.lumSilver)}, u);
      } else if (ca < ${f(T.tInk)}) {
        float u = clamp((ca - ${f(T.tSilver)}) / (${f(T.tInk)} - ${f(T.tSilver)}), 0.0, 1.0);
        coolCol = mix(uSilver, colInk, u);
        coolLum = mix(${f(T.lumSilver)}, ${f(T.lumInk)}, u);
      } else {
        float u = clamp((ca - ${f(T.tInk)}) / (${f(T.mainSpan)} - ${f(T.tInk)}), 0.0, 1.0);
        coolCol = colInk;
        coolLum = mix(${f(T.lumInk)}, ${f(T.lumEnd)}, u);
      }
      // Keep child clusters on dense stone/dress subordinate to main strands
      if (isChild > 0.5) coolLum *= (isDom > 0.5 ? 0.60 : 0.34);
    } else {
      // Air hops and warp launch segments fade swiftly without leaving a 2.4 s laid trail
      float airSpan = isChild > 0.5 ? ${f(T.airChildSpan)} : ${f(T.airMainSpan)};
      if (age >= airSpan) discard;
      float u = clamp(age / airSpan, 0.0, 1.0);
      coolCol = mix(colWhite, uSilver, smoothstep(0.0, 0.5, u));
      coolLum = pow(1.0 - u, 1.4) * ${f(T.lumHead)} * airAlpha * (isChild > 0.5 ? 0.6 : 0.85);
    }
    if (coolLum <= 0.004) discard;

    // Spec §9c(a): twisted plies (3 plies on main, 2 plies on child) + soft halo <= 0.14
    float yPx = vAcross * vHalfW;
    float dPx = abs(yPx);
    float plyAmp = ${f(P.offsetFrac)} * vHalfW;
    float plySigma = isChild > 0.5 ? ${f(P.childSigma)} : ${f(P.mainSigma)};
    float invTwoSig2 = 1.0 / (2.0 * plySigma * plySigma);
    float twistBase = vDist * (6.28318530718 / ${f(P.twistPeriodPx)}) + uTime * ${f(P.twistSpeed)};
    float s0 = sin(twistBase);
    float c0 = cos(twistBase);

    float ply = 0.0;
    if (isChild > 0.5) {
      // 2 plies at phases 0 and pi
      float dy0 = yPx - plyAmp * s0;
      float dy1 = yPx + plyAmp * s0;
      ply = max(
        exp(-dy0 * dy0 * invTwoSig2) * (${f(P.depthBase)} + ${f(P.depthAmp)} * c0),
        exp(-dy1 * dy1 * invTwoSig2) * (${f(P.depthBase)} - ${f(P.depthAmp)} * c0)
      );
    } else {
      // 3 plies at phases 0, 2pi/3, 4pi/3 (exact angle-addition identity)
      float s1 = -0.5 * s0 + 0.86602540378 * c0;
      float c1 = -0.5 * c0 - 0.86602540378 * s0;
      float s2 = -0.5 * s0 - 0.86602540378 * c0;
      float c2 = -0.5 * c0 + 0.86602540378 * s0;
      float dy0 = yPx - plyAmp * s0;
      float dy1 = yPx - plyAmp * s1;
      float dy2 = yPx - plyAmp * s2;
      float g0 = exp(-dy0 * dy0 * invTwoSig2) * (${f(P.depthBase)} + ${f(P.depthAmp)} * c0);
      float g1 = exp(-dy1 * dy1 * invTwoSig2) * (${f(P.depthBase)} + ${f(P.depthAmp)} * c1);
      float g2 = exp(-dy2 * dy2 * invTwoSig2) * (${f(P.depthBase)} + ${f(P.depthAmp)} * c2);
      ply = max(g0, max(g1, g2));
    }

    float flow = 0.78 + 0.22 * sin(vDist * 0.18 - uTime * 8.5 + strandId * 2.1);
    float glint = pow(max(0.0, sin(vDist * 0.27 + uTime * 7.0 + strandId * 1.7)), 14.0);
    float plyBody = clamp(ply * flow + ply * (isChild > 0.5 ? 0.18 : 0.30) * glint, 0.0, 1.0);
    float haloEdge = min(${f(P.haloRadiusPx)}, vHalfW);
    float haloA = isChild > 0.5 ? ${f(P.childHaloAlpha)} : ${f(P.haloAlpha)};
    float halo = (1.0 - smoothstep(0.6, haloEdge, dPx)) * haloA;
    float shape = clamp(plyBody + halo * (1.0 - plyBody * 0.5), 0.0, 1.0);

    float total = clamp(shape * coolLum, 0.0, ${f(T.lumHead)});
    if (total <= 0.004) discard;
    float a = clamp(total, 0.0, 1.0);
    gl_FragColor = vec4(coolCol * a, a * 0.90);
  }
`;

/**
 * Static loom frame geometry (posts, thorns, leaves, roses, finials, beam, heddle bar, brackets, heddle rings).
 * position = (x, y, halfWidth), aNormal = (nx, ny), aTiming = (tAppear, dur, animKind, baseAlpha),
 * aPivot = (pivotX, pivotY).
 * animKind: 0 = grow line (appears at tAppear, flashes fresh over 0.4 s),
 *           1 = backOut bloom around aPivot over dur,
 *           2 = fade-in after tAppear (heddle rings).
 */
export const loomStaticVertex = /* glsl */ `
  attribute vec2 aNormal;
  attribute vec4 aTiming;
  attribute vec2 aPivot;
  attribute float aSide;
  uniform float uTime;
  uniform float uFade;
  varying float vAcross;
  varying float vAlpha;

  float backOut(float x) {
    float u = clamp(x, 0.0, 1.0) - 1.0;
    return 1.0 + 2.70158 * u * u * u + 1.70158 * u * u;
  }

  void main() {
    float tAppear = aTiming.x;
    float dur = aTiming.y;
    float kind = aTiming.z;
    float baseA = aTiming.w;

    if (uTime < tAppear || uFade <= 0.002) {
      gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
      vAcross = 0.0;
      vAlpha = 0.0;
      return;
    }

    vec2 p = position.xy;
    float hw = position.z;
    float alpha = baseA * uFade;

    if (kind < 0.5) {
      float fresh = 1.0 + 0.45 * exp(-max(0.0, uTime - (tAppear + dur)) / 0.4);
      alpha *= smoothstep(tAppear, tAppear + 0.04, uTime) * fresh;
    } else if (kind < 1.5) {
      float s = max(0.0, backOut((uTime - tAppear) / max(dur, 0.05)));
      p = aPivot + (p - aPivot) * s;
      hw *= max(0.3, s);
    } else {
      alpha *= smoothstep(tAppear, tAppear + max(dur, 0.1), uTime);
    }

    vec2 world = p + aNormal * (aSide * hw);
    vAcross = aSide;
    vAlpha = alpha;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(world.x, -world.y, 0.0, 1.0);
  }
`;

export const loomStaticFragment = /* glsl */ `
  precision highp float;
  uniform vec3 uSilver;
  varying float vAcross;
  varying float vAlpha;

  void main() {
    if (vAlpha <= 0.002) discard;
    float aa = abs(vAcross);
    float core = exp(-pow(aa / 0.22, 2.0));
    float mid = exp(-pow(aa / 0.52, 2.0)) * 0.26;
    float halo = exp(-aa * 2.8) * 0.1;
    float g = (core * 0.92 + mid + halo) * vAlpha;
    if (g <= 0.003) discard;
    vec3 col = mix(uSilver, vec3(0.96, 0.97, 0.99), core * 0.6);
    float a = clamp(g, 0.0, 1.0);
    gl_FragColor = vec4(col * a, a * 0.85);
  }
`;

/**
 * Dynamic glow-line quads (warp threads, warp-over-ribbon, heddle flare, weights, head needles, shuttle outline).
 * position = (x, y, 0), aSideAlpha = (side -1|+1, alpha).
 */
export const loomDynVertex = /* glsl */ `
  attribute vec2 aSideAlpha;
  varying float vAcross;
  varying float vAlpha;
  varying vec2 vWorldPx;
  void main() {
    vAcross = aSideAlpha.x;
    vAlpha = aSideAlpha.y;
    vWorldPx = position.xy;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position.x, -position.y, 0.0, 1.0);
  }
`;

export const loomDynFragment = /* glsl */ `
  precision highp float;
  uniform vec3 uSilver;
  uniform vec3 uMoon;
  varying float vAcross;
  varying float vAlpha;
  varying vec2 vWorldPx;

  void main() {
    if (vAlpha <= 0.002) discard;
    float aa = abs(vAcross);
    float core = exp(-pow(aa / 0.18, 2.0));
    float mid = exp(-pow(aa / 0.45, 2.0)) * 0.15;
    float halo = exp(-aa * 3.4) * 0.04;
    // Keep vertical warp threads gossamer-delicate where they cross the bright moon disc
    float md = length(vWorldPx - uMoon.xy) / max(uMoon.z, 1.0);
    float moonSoft = mix(0.28, 1.0, smoothstep(0.88, 1.08, md));
    float g = (core * 0.90 + mid + halo) * vAlpha * moonSoft;
    if (g <= 0.003) discard;
    vec3 col = mix(uSilver, vec3(0.98, 0.99, 1.0), core * 0.55);
    float a = clamp(g, 0.0, 1.0);
    gl_FragColor = vec4(col * a, a * 0.85);
  }
`;

export const shuttleVertex = /* glsl */ `
  attribute float aGrad;
  varying float vGrad;
  void main() {
    vGrad = aGrad;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position.x, -position.y, 0.0, 1.0);
  }
`;

export const shuttleFragment = /* glsl */ `
  precision highp float;
  uniform vec3 uSilver;
  varying float vGrad;
  void main() {
    float g = clamp(vGrad, 0.0, 1.0);
    float a = mix(0.2, 1.0, smoothstep(0.0, 0.85, g));
    vec3 col = mix(uSilver, vec3(1.0), smoothstep(0.45, 1.0, g));
    gl_FragColor = vec4(col * a, a * 0.9);
  }
`;

/**
 * GPU-animated construction motes (Bezier from moon -> loom) + dissolve dust (drift back to moon).
 * aStart = (sx, sy), aCtrl = (cx, cy), aEnd = (tx, ty), aParams = (te, ta, size, trailLag),
 * aMode = 0 (Bezier mote with trailLag) | 1 (dissolve dust: aCtrl = (vx, vy)).
 */
export const moteVertex = /* glsl */ `
  attribute vec2 aStart;
  attribute vec2 aCtrl;
  attribute vec2 aEnd;
  attribute vec4 aParams;
  attribute float aMode;
  uniform float uTime;
  uniform float uFade;
  uniform float uDpr;
  uniform float uScale;
  varying float vAlpha;

  float easeInOut(float x) {
    return 0.5 - 0.5 * cos(3.14159265 * clamp(x, 0.0, 1.0));
  }

  void main() {
    float te = aParams.x;
    float ta = aParams.y;
    float sz = aParams.z;
    float lag = aParams.w;

    if (aMode < 0.5) {
      // Construction mote from moon
      if (uTime < te || uTime > ta + 0.4 || uFade <= 0.002) {
        gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
        gl_PointSize = 0.0;
        vAlpha = 0.0;
        return;
      }
      vec2 p;
      float r;
      float a;
      if (uTime < ta) {
        float u = max(0.0, easeInOut((uTime - te) / max(ta - te, 0.01)) - lag);
        float v = 1.0 - u;
        p = v * v * aStart + 2.0 * v * u * aCtrl + u * u * aEnd;
        float trailScale = lag < 0.01 ? 1.0 : (lag < 0.07 ? 0.8 : 0.6);
        float trailAlpha = lag < 0.01 ? 1.0 : (lag < 0.07 ? 0.45 : 0.2);
        r = 5.5 * uScale * sz * trailScale;
        a = min(1.0, (uTime - te) / 0.12) * uFade * trailAlpha;
      } else {
        if (lag > 0.01) {
          gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
          gl_PointSize = 0.0;
          vAlpha = 0.0;
          return;
        }
        float f = (uTime - ta) / 0.4;
        p = aEnd;
        r = 5.5 * uScale * sz * (1.0 + 1.6 * f);
        a = (1.0 - f) * uFade;
      }
      vAlpha = a;
      gl_PointSize = clamp(r * 2.0 * uDpr, 1.0, 128.0);
      gl_Position = projectionMatrix * modelViewMatrix * vec4(p.x, -p.y, 0.0, 1.0);
    } else {
      // Dissolve dust drifting back to moon
      float dt = uTime - te;
      float life = ta;
      if (dt < 0.0 || dt > life) {
        gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
        gl_PointSize = 0.0;
        vAlpha = 0.0;
        return;
      }
      vec2 p = aStart + aCtrl * dt;
      vAlpha = 0.9 * sin(3.14159265 * dt / max(life, 0.01));
      gl_PointSize = clamp(4.0 * uScale * sz * 2.0 * uDpr, 1.0, 128.0);
      gl_Position = projectionMatrix * modelViewMatrix * vec4(p.x, -p.y, 0.0, 1.0);
    }
  }
`;

export const dustVertex = /* glsl */ `
  attribute vec2 aOrigin;
  attribute vec2 aVel;
  attribute vec4 aParams;
  attribute float aFreq;
  uniform float uTime;
  uniform float uDpr;
  varying float vAlpha;
  varying float vTwinkle;

  void main() {
    float te = aParams.x;
    float life = aParams.y;
    float sz = aParams.z;
    float seed = aParams.w;
    float dt = uTime - te;
    if (dt < 0.0 || dt > life) {
      gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
      gl_PointSize = 0.0;
      vAlpha = 0.0;
      vTwinkle = 0.0;
      return;
    }
    vec2 p = aOrigin + aVel * dt + vec2(0.0, 0.5 * ${f(D.gravityPx)} * dt * dt);
    float s = sin(uTime * aFreq + seed);
    vAlpha = pow(1.0 - dt / max(life, 0.01), ${f(D.alphaPow)}) * (${f(D.twinkleBase)} + ${f(D.twinkleAmp)} * s);
    vTwinkle = 0.5 + 0.5 * s;
    gl_PointSize = clamp(sz * uDpr, 1.0, ${f(D.sizeMaxPx)} * uDpr);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p.x, -p.y, 0.0, 1.0);
  }
`;

export const dustFragment = /* glsl */ `
  precision highp float;
  uniform vec3 uSilver;
  varying float vAlpha;
  varying float vTwinkle;

  void main() {
    if (vAlpha <= 0.002) discard;
    float r = length(gl_PointCoord - 0.5) * 2.0;
    if (r > 1.0) discard;
    float shape = exp(-r * r * 3.8) * (1.0 - smoothstep(0.65, 1.0, r));
    float g = shape * vAlpha;
    if (g <= 0.003) discard;
    vec3 col = mix(uSilver, vec3(1.0), smoothstep(0.55, 1.0, vTwinkle));
    float a = clamp(g, 0.0, 1.0);
    gl_FragColor = vec4(col * a, a * 0.85);
  }
`;

export const sparkVertex = /* glsl */ `
  attribute vec2 aOrigin;
  attribute vec2 aVel;
  attribute vec3 aParams;
  uniform float uTime;
  uniform float uDpr;
  uniform float uScale;
  varying float vAlpha;

  void main() {
    float te = aParams.x;
    float life = aParams.y;
    float sz = aParams.z;
    float dt = uTime - te;
    if (dt < 0.0 || dt > life) {
      gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
      gl_PointSize = 0.0;
      vAlpha = 0.0;
      return;
    }
    vec2 p = aOrigin + aVel * dt + vec2(0.0, 0.5 * ${f(S.gravityPx)} * dt * dt);
    vAlpha = pow(1.0 - dt / max(life, 0.01), 1.5);
    gl_PointSize = clamp(sz * uDpr, 1.0, ${f(S.sizeMaxPx)} * uDpr);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p.x, -p.y, 0.0, 1.0);
  }
`;

export const headVertex = /* glsl */ `
  attribute vec4 aHead;
  uniform float uDpr;
  varying float vAlpha;
  varying vec2 vHeadStyle;

  void main() {
    float r = aHead.x;
    float a = aHead.y;
    if (a <= 0.002 || r <= 0.0) {
      gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
      gl_PointSize = 0.0;
      vAlpha = 0.0;
      vHeadStyle = vec2(0.0);
      return;
    }
    vAlpha = a;
    vHeadStyle = aHead.zw;
    gl_PointSize = clamp(r * 2.0 * uDpr, 1.0, 128.0);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position.x, -position.y, 0.0, 1.0);
  }
`;

/** Strictly round bead head (white core, silver rim, soft corona) or radial bloom point — never a cross or star. */
export const headFragment = /* glsl */ `
  precision highp float;
  uniform vec3 uSilver;
  varying float vAlpha;
  varying vec2 vHeadStyle;

  void main() {
    if (vAlpha <= 0.002) discard;
    float r = length(gl_PointCoord - 0.5) * 2.0;
    if (r > 1.0) discard;
    float coreFrac = vHeadStyle.x;
    if (coreFrac > 0.001) {
      float coronaA = vHeadStyle.y;
      float core = 1.0 - smoothstep(coreFrac * 0.78, coreFrac * 1.15, r);
      float rim = exp(-pow((r - coreFrac * 1.15) / max(0.08, coreFrac * 0.36), 2.0)) * 0.65;
      float cf = 1.0 - smoothstep(coreFrac, 1.0, r);
      float corona = cf * cf * coronaA;
      float g = clamp(max(core, rim) + corona, 0.0, 1.0) * vAlpha;
      if (g <= 0.003) discard;
      vec3 col = mix(uSilver, vec3(1.0), clamp(core * 0.95, 0.0, 1.0));
      gl_FragColor = vec4(col * g, g * 0.92);
      return;
    }
    float core = exp(-r * r * 14.0);
    float mid = exp(-r * r * 4.2) * 0.45;
    float soft = (1.0 - smoothstep(0.45, 1.0, r)) * 0.14;
    float g = (core + mid + soft) * vAlpha;
    if (g <= 0.003) discard;
    vec3 col = mix(uSilver, vec3(1.0), clamp(core * 0.85, 0.0, 1.0));
    float a = clamp(g, 0.0, 1.0);
    gl_FragColor = vec4(col * a, a * 0.85);
  }
`;

export const bloomPointFragment = /* glsl */ `
  precision highp float;
  uniform vec3 uSilver;
  varying float vAlpha;

  void main() {
    if (vAlpha <= 0.002) discard;
    float r = length(gl_PointCoord - 0.5) * 2.0;
    if (r > 1.0) discard;
    float core = exp(-r * r * 14.0);
    float mid = exp(-r * r * 4.2) * 0.45;
    float soft = (1.0 - smoothstep(0.45, 1.0, r)) * 0.14;
    float g = (core + mid + soft) * vAlpha;
    if (g <= 0.003) discard;
    vec3 col = mix(uSilver, vec3(1.0), clamp(core * 0.85, 0.0, 1.0));
    float a = clamp(g, 0.0, 1.0);
    gl_FragColor = vec4(col * a, a * 0.85);
  }
`;

/**
 * Spinning silver diamond shards swept from the moon into passing strand & shuttle heads.
 * 4 vertices per shard: aLocal = (lx, ly) in [-1, 1] diamond space.
 */
export const shardVertex = /* glsl */ `
  attribute vec2 aLocal;
  attribute vec2 aStart;
  attribute vec2 aCtrl;
  attribute vec2 aHover;
  attribute vec2 aTarget;
  attribute vec4 aTimes;
  attribute vec4 aSpin;
  uniform float uTime;
  uniform float uScale;
  varying vec2 vLocal;
  varying float vAlpha;

  float easeInOut(float x) {
    return 0.5 - 0.5 * cos(3.14159265 * clamp(x, 0.0, 1.0));
  }

  void main() {
    float te = aTimes.x;
    float ta = aTimes.y;
    float tc = aTimes.z;
    float len = aTimes.w;
    if (uTime < te || uTime > tc + 0.16) {
      gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
      vLocal = vec2(0.0);
      vAlpha = 0.0;
      return;
    }

    float ang0 = aSpin.x;
    float spin = aSpin.y;
    float ph = aSpin.z;

    if (uTime > tc) {
      // Impact flash at target
      float f = (uTime - tc) / 0.16;
      float r = 7.0 * uScale * (1.0 + f);
      vec2 world = aTarget + aLocal * r;
      vLocal = aLocal;
      vAlpha = (1.0 - f) * 0.9;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(world.x, -world.y, 0.0, 1.0);
      return;
    }

    vec2 p;
    if (uTime < ta) {
      float u = easeInOut((uTime - te) / max(ta - te, 0.01));
      float v = 1.0 - u;
      p = v * v * aStart + 2.0 * v * u * aCtrl + u * u * aHover;
    } else {
      p = aHover + vec2(sin(uTime * 1.3 + ph) * 3.0, cos(uTime * 1.1 + ph) * 4.0) * uScale;
    }

    float ang = ang0 + uTime * spin;
    float stretch = 1.0;
    float tp = tc - 0.3;
    if (uTime > tp) {
      float x = (uTime - tp) / 0.3;
      float e = x * x * x;
      vec2 d = aTarget - p;
      ang = atan(d.y, d.x);
      p = p + d * e;
      stretch = 1.0 + 2.5 * x;
    }

    float c = cos(ang);
    float s = sin(ang);
    float L = len * stretch * 0.5;
    float W = 1.15 * uScale;
    vec2 off = vec2(aLocal.x * L, aLocal.y * W);
    vec2 rot = vec2(off.x * c - off.y * s, off.x * s + off.y * c);
    vec2 world = p + rot;

    vLocal = aLocal;
    vAlpha = min(1.0, (uTime - te) / 0.15) * (0.68 + 0.32 * sin(uTime * 7.0 + ph * 3.0));
    gl_Position = projectionMatrix * modelViewMatrix * vec4(world.x, -world.y, 0.0, 1.0);
  }
`;

export const shardFragment = /* glsl */ `
  precision highp float;
  uniform vec3 uSilver;
  varying vec2 vLocal;
  varying float vAlpha;

  void main() {
    if (vAlpha <= 0.002) discard;
    float d = abs(vLocal.x) + abs(vLocal.y);
    float shape = 1.0 - smoothstep(0.65, 1.05, d);
    float glow = exp(-d * d * 2.5) * 0.45;
    float g = (shape * 0.92 + glow) * vAlpha;
    if (g <= 0.003) discard;
    vec3 col = mix(uSilver, vec3(0.95, 0.97, 1.0), shape * 0.7);
    float a = clamp(g, 0.0, 1.0);
    gl_FragColor = vec4(col * a, a * 0.85);
  }
`;
