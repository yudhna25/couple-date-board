export const velvetVertex = /* glsl */ `
  attribute float aS;
  attribute float aPx;
  attribute float aHalf;
  attribute vec3 aNormal;
  varying float vS;
  varying float vPx;
  varying float vHalf;
  varying vec3 vN;
  void main() {
    vS = aS; vPx = aPx; vHalf = aHalf; vN = aNormal;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }`;

const noiseGlsl = /* glsl */ `
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
  }
  float fbm(vec2 p) {
    float a = 0.5, r = 0.0;
    for (int i = 0; i < 4; i++) { r += a * noise(p); p = p * 2.03 + 17.0; a *= 0.5; }
    return r;
  }`;

// uLane: where the shuttle has reached on each of the five weft passes (even passes run left to right).
// uReveal: where the woven light has turned into velvet.
export const velvetFragment = /* glsl */ `
  uniform sampler2D uTile;
  uniform float uTime;
  uniform float uSweep;
  uniform float uReveal;
  uniform float uCut;
  uniform float uSheen;
  uniform float uBreathe;
  uniform float uTileLen;
  uniform float uOffset;
  uniform float uSparkle;
  uniform float uPxScale;
  uniform float uLane[5];
  uniform vec3 uMoon;
  varying float vS;
  varying float vPx;
  varying float vHalf;
  varying vec3 vN;
  ${noiseGlsl}
  float laneFront(float lane) {
    float f = 0.0;
    for (int i = 0; i < 5; i++) { if (float(i) == lane) f = uLane[i]; }
    return f;
  }
  void main() {
    if (vS > uCut) discard;
    float sweepDist = (vS - uSweep) / (90.0 * uPxScale);
    float sweep = exp(-sweepDist * sweepDist);
    float formed = clamp((uReveal - vS) / (90.0 * uPxScale), 0.0, 1.0);
    float textOn = clamp((uReveal - vS - 140.0 * uPxScale) / (110.0 * uPxScale), 0.0, 1.0);
    float edgePx = abs(vPx) - vHalf;
    if (edgePx > 0.0) {
      // outside the cloth: the silver rim's glow and a thin mist that clings to the edge
      float wovenH = (vPx < 0.0 ? uLane[0] : uLane[4]) - vS;
      if (wovenH < 0.0 && formed <= 0.0) discard;
      float headH = exp(-max(wovenH, 0.0) / (40.0 * uPxScale));
      float d = edgePx / uPxScale;
      float glow = exp(-d / 1.8) * 0.42 + exp(-d / 7.0) * (0.07 + 0.06 * uBreathe);
      glow *= 0.8 + 0.2 * uBreathe + 1.6 * sweep;
      glow *= mix(0.3 + 1.4 * headH, 1.0, formed);
      float side = vPx > 0.0 ? 1.0 : -1.0;
      vec2 q = vec2(vS / uPxScale * 0.016 - uTime * 0.06, d * 0.075 + side * 4.1 + uTime * 0.045);
      float m = fbm(q + fbm(q * 1.7 + uTime * 0.03));
      float mist = smoothstep(0.52, 0.95, m) * exp(-d / 15.0) * (0.22 + 0.08 * uBreathe + 0.3 * sweep) * formed;
      float a = clamp(glow + mist, 0.0, 1.0);
      gl_FragColor = vec4(uMoon * a, a * 0.55);
      return;
    }
    float across = vPx / max(vHalf, 0.001);
    float aa = abs(across);
    float lanePos = clamp((across * 0.5 + 0.5) * 5.0, 0.0, 4.999);
    float lane = floor(lanePos);
    float lf = lanePos - lane;
    float dir = mod(lane, 2.0) < 0.5 ? 1.0 : -1.0;
    float woven = (laneFront(lane) - vS) * dir;
    if (woven < 0.0 && formed <= 0.0) discard;
    vec2 fp = vec2(vS, vPx) / uPxScale;
    // before it is velvet: each pass is a bundle of fine threads of moonlight, with light running along it
    // and brightest where the shuttle just went; the strands stay half sheer so the warp shows through
    vec4 strand = vec4(0.0);
    if (formed < 1.0) {
      float core = 1.0 - pow(abs(lf - 0.5) * 2.0, 2.5);
      float fil = 0.5 + 0.5 * cos((lf - 0.5) * 6.2832 * 5.0);
      float flow = fbm(vec2(fp.x * 0.035 - uTime * 2.2 * dir, lane * 3.1 + lf * 2.0));
      float head = exp(-max(woven, 0.0) / (36.0 * uPxScale));
      float glint = pow(max(0.0, sin(fp.x * 0.13 + uTime * 3.0 + lane * 1.7)), 24.0) * step(0.6, hash(vec2(floor(fp.x * 0.0207 + lane * 0.37), lane)));
      float lum = core * (0.3 + 0.3 * fil) * (0.5 + 0.95 * flow) + core * 0.7 * glint + core * head * 1.8;
      vec3 sc = mix(uMoon, vec3(1.0), 0.35 * head) * lum;
      float sa = clamp(core * (0.4 + 0.2 * fil) * (0.6 + 0.6 * flow) + head * core * 0.4, 0.0, 0.85);
      strand = vec4(min(sc, vec3(1.0)), sa) * step(0.0, woven);
      if (formed <= 0.0) {
        gl_FragColor = strand;
        return;
      }
    }
    // velvet: dark where it faces you, silver where the pile turns away (twists and the cupped edges)
    vec3 n = normalize(vN);
    float pile = fbm(fp * 0.9);
    float crush = fbm(fp * 0.05 + 7.3);
    vec3 light = normalize(vec3(-0.45, -0.65, 0.6));
    float diff = max(dot(n, light), 0.0);
    float graze = pow(clamp(1.0 - abs(n.z), 0.0, 1.0), 1.3);
    float sheen = (graze * 1.25 + pow(aa, 9.0) * 0.3) * (0.6 + 0.8 * crush);
    vec3 col = vec3(0.03, 0.03, 0.035) * (0.7 + 0.6 * pile) * (0.65 + 0.7 * diff);
    col += uMoon * sheen * (0.2 * uSheen + 0.07 * pile);
    col += uMoon * sweep * 0.06 * (0.5 + pile);
    // the embroidered tile sits on the inner 86% of the band; the thorns stitch in with the velvet, the letters just after
    float tv = across / 0.86 * 0.5 + 0.5;
    float inside = step(aa, 0.86);
    float u = (vS - uOffset) / uTileLen;
    vec4 tile = texture2D(uTile, vec2(u, clamp(tv, 0.0, 1.0))) * inside;
    tile.rgb *= vec3(textOn, formed, textOn);
    float stitch = 0.8 + 0.2 * sin((fp.x + fp.y * 1.4) * 2.4);
    float h = hash(floor(fp / 5.0));
    float twinkle = pow(max(0.0, sin(uTime * (1.1 + h * 1.8) + h * 50.0)), 40.0) * step(0.55, h) * uSparkle;
    vec3 thread = uMoon * (0.46 + 0.14 * uBreathe + 1.25 * sweep + 1.3 * twinkle) * stitch;
    col += uMoon * tile.b * (0.08 + 0.5 * sweep + 0.05 * uBreathe);
    col = mix(col, thread, tile.g);
    vec3 ink = vec3(0.84, 0.85, 0.87) * (0.93 + 0.07 * stitch) + uMoon * (0.9 * sweep + 0.06 * uBreathe);
    col = mix(col, ink, tile.r);
    // a crisp silver cord: a thin dark gap, then the bright thread right at the edge
    float rim = smoothstep(0.9, 0.95, aa);
    col *= 1.0 - 0.6 * smoothstep(0.86, 0.9, aa) * (1.0 - rim);
    col = mix(col, uMoon * (0.78 + 0.18 * uBreathe + 1.0 * sweep), rim);
    gl_FragColor = mix(strand, vec4(min(col, vec3(1.0)), 1.0), formed);
  }`;

export const velvetMoteVertex = /* glsl */ `
  attribute vec2 aBase;
  attribute float aMS;
  attribute vec4 aRand;
  uniform float uTime;
  uniform float uReveal;
  uniform float uSweep;
  uniform float uDpr;
  uniform float uCut;
  uniform float uPxScale;
  varying float vA;
  void main() {
    float life = fract(uTime * (0.05 + 0.06 * aRand.x) + aRand.y);
    vec2 p = aBase + vec2(sin(uTime * (0.4 + 0.5 * aRand.x) + aRand.y * 6.283) * 7.0, -life * 54.0) * uPxScale;
    float tw = 0.5 + 0.5 * sin(uTime * (1.6 + 2.6 * aRand.x) + aRand.y * 40.0);
    float fade = smoothstep(0.0, 0.2, life) * (1.0 - smoothstep(0.55, 1.0, life));
    float sweepDist = (aMS - uSweep) / (140.0 * uPxScale);
    float sw = exp(-sweepDist * sweepDist);
    vA = fade * (0.35 + 0.95 * tw) * (0.6 + 1.2 * sw) * step(aMS, min(uCut, uReveal));
    gl_PointSize = (1.4 + aRand.z * 2.6) * 2.4 * uDpr * pow(uPxScale, 0.5) * (1.0 + 0.5 * sw);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p.x, -p.y, 0.0, 1.0);
  }`;

export const velvetMoteFragment = /* glsl */ `
  uniform vec3 uMoon;
  varying float vA;
  void main() {
    float r = length(gl_PointCoord - 0.5) * 2.0;
    float a = (exp(-r * r * 9.0) + exp(-r * r * 2.5) * 0.35) * (1.0 - smoothstep(0.85, 1.0, r)) * vA;
    gl_FragColor = vec4(uMoon * a, a);
  }`;
