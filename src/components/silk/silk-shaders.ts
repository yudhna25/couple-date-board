export const silkVertex = /* glsl */ `
  attribute float screenDirection;
  attribute float screenSideDirection;
  varying float vScreenDirection;
  varying float vScreenSideDirection;
  varying vec2 vUv;
  varying vec3 vNormal;
  varying vec2 vPage;
  void main() {
    vUv = uv;
    // Strip positions are page (or hero-layer) px, y down: the card mask works in them.
    vPage = position.xy;
    vScreenDirection = screenDirection;
    vScreenSideDirection = screenSideDirection;
    vNormal = normalize(normalMatrix * normal);
    vec4 view = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * view;
  }
`;

export const silkFragment = /* glsl */ `
  uniform vec3 uBase;
  uniform vec3 uEdge;
  uniform vec3 uStripe;
  uniform vec3 uHighlight;
  uniform float uKind;
  uniform float uSheen;
  uniform float uSteps;
  uniform float uProgress;
  uniform float uOffset;
  uniform float uRepeat;
  uniform float uEdgePass;
  uniform sampler2D uText;
  uniform vec4 uMask[16];
  uniform vec4 uZone[32];
  uniform int uMaskCount;
  varying vec2 vPage;
  varying float vScreenDirection;
  varying float vScreenSideDirection;
  varying vec2 vUv;
  varying vec3 vNormal;
  void main() {
    if (vUv.x > uProgress) discard;
    // card mask
    float maskKeep = 1.0;
    for (int i = 0; i < 16; i++) {
      if (i >= uMaskCount) break;
      vec4 m = uMask[i];
      vec4 a = uZone[i * 2];
      vec4 b = uZone[i * 2 + 1];
      // Inside the card (soft over ~1px), unless inside one of its corner zones.
      float inCard = smoothstep(m.x - 0.5, m.x + 0.5, vPage.x) * (1.0 - smoothstep(m.x + m.z - 0.5, m.x + m.z + 0.5, vPage.x))
        * smoothstep(m.y - 0.5, m.y + 0.5, vPage.y) * (1.0 - smoothstep(m.y + m.w - 0.5, m.y + m.w + 0.5, vPage.y));
      float inA = step(a.x, vPage.x) * step(vPage.x, a.x + a.z) * step(a.y, vPage.y) * step(vPage.y, a.y + a.w);
      float inB = step(b.x, vPage.x) * step(vPage.x, b.x + b.z) * step(b.y, vPage.y) * step(vPage.y, b.y + b.w);
      maskKeep = min(maskKeep, 1.0 - inCard * (1.0 - max(inA, inB)));
    }
    if (maskKeep < 0.01) discard;
    // end card mask
    float across = abs(vUv.y - 0.5) * 2.0;
    float edge = smoothstep(0.90, 0.99, across);
    if (uKind > 4.5) {
      float tooth = mod(floor(vUv.x * 160.0), 2.0) * 0.025;
      if (across > 0.975 - tooth) discard;
      edge = step(0.90, across);
    }
    if (uEdgePass > 0.5) {
      if (uKind < 1.5 || uKind > 2.5) discard;
      gl_FragColor = vec4(mix(uBase, uEdge, vUv.y), edge * 0.85 * maskKeep);
    } else {
      vec3 n = normalize(vNormal) * (gl_FrontFacing ? 1.0 : -1.0);
      vec3 light = normalize(vec3(-0.3, 0.6, 1.0));
      float diffuse = max(dot(n, light), 0.0);
      float shade = 0.48 + 0.52 * diffuse;
      if (uKind > 0.5 && uKind < 1.5) shade = mix(0.55, 1.0, step(0.5, diffuse));
      if (uKind > 4.5) shade = 0.5 + 0.5 * floor(diffuse * (uSteps - 1.0) + 0.5) / (uSteps - 1.0);
      vec3 fabric = uBase;
      if (uKind > 2.5 && uKind < 3.5) {
        fabric = vUv.y < 0.333 ? uBase : (vUv.y < 0.667 ? uEdge : uStripe);
      }
      if (uKind > 3.5 && uKind < 4.5) {
        float stripe = step(0.5, fract(vUv.x * uRepeat * 4.0 + vUv.y * 1.6));
        fabric = mix(uBase, uStripe, stripe);
      }
      // Orthographic viewing direction is constant across the screen. A broad
      // satin lobe and a tighter fold highlight follow the rolling normals.
      vec3 halfVector = normalize(light + vec3(0.0, 0.0, 1.0));
      float shine = max(dot(n, halfVector), 0.0);
      float specular = (pow(shine, 24.0) * 1.6 + pow(shine, 5.0) * 0.2) * uSheen;
      if (!gl_FrontFacing) { shade *= 0.9; specular *= 0.6; }
      // Capped so a flex turned toward the light glints rather than bleaching the band.
      vec3 lit = mix(fabric * shade, uHighlight, min(0.5, specular));
      if (uKind < 0.5 || (uKind > 3.5 && uKind < 4.5)) {
        lit *= 1.0 - 0.18 * smoothstep(0.65, 1.0, across);
      }
      if (uKind < 1.5 || uKind > 4.5) lit = mix(lit, uEdge, edge);
      float alpha = uKind > 1.5 && uKind < 2.5 ? 0.12 : 1.0;
      // Text and its narrow fabric-colour halo are unlit printed ink. Thus
      // neither fold highlights nor decorative stripes compromise contrast.
      // Print on both faces: u and v are each re-oriented to screen right/down
      // below, so the text reads upright and unmirrored whichever face shows.
      vec4 print = vec4(0.0);
      {
        // Orient print in screen space independently along and across the band.
        // Cloth UVs and the travelling phase remain continuous through bends.
        float printU = fract(vUv.x * uRepeat + uOffset);
        float printV = vUv.y;
        if (vScreenDirection < 0.0) printU = 1.0 - printU;
        if (vScreenSideDirection < 0.0) printV = 1.0 - printV;
        print = texture2D(uText, vec2(printU, printV));
        print.a *= smoothstep(0.12, 0.30, abs(vScreenDirection));
        print.a *= smoothstep(0.12, 0.30, abs(vScreenSideDirection));
        print.a *= smoothstep(0.18, 0.5, abs(vNormal.z));
      }
      gl_FragColor = vec4(mix(lit, print.rgb, print.a), max(alpha, print.a) * maskKeep);
    }
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    #include <premultiplied_alpha_fragment>
  }
`;
