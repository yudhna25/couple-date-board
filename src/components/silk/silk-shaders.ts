export const silkVertex = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vNormal;
  varying vec3 vView;
  void main() {
    vUv = uv;
    vNormal = normalize(normalMatrix * normal);
    vec4 view = modelViewMatrix * vec4(position, 1.0);
    vView = -view.xyz;
    gl_Position = projectionMatrix * view;
  }
`;

export const silkFragment = /* glsl */ `
  uniform vec3 uBase;
  uniform vec3 uEdge;
  uniform vec3 uStripe;
  uniform float uKind;
  uniform float uSheen;
  uniform float uSteps;
  uniform float uProgress;
  uniform float uOffset;
  uniform float uRepeat;
  uniform float uEdgePass;
  uniform sampler2D uText;
  varying vec2 vUv;
  varying vec3 vNormal;
  varying vec3 vView;
  void main() {
    if (vUv.x > uProgress) discard;
    float across = abs(vUv.y - 0.5) * 2.0;
    float edge = smoothstep(0.90, 0.99, across);
    if (uKind > 4.5) {
      float tooth = mod(floor(vUv.x * 160.0), 2.0) * 0.025;
      if (across > 0.975 - tooth) discard;
      edge = step(0.90, across);
    }
    if (uEdgePass > 0.5) {
      if (uKind < 1.5 || uKind > 2.5) discard;
      gl_FragColor = vec4(mix(uBase, uEdge, vUv.y), edge * 0.85);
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
      vec3 halfVector = normalize(light + normalize(vView));
      float specular = pow(max(dot(n, halfVector), 0.0), 28.0) * uSheen;
      vec3 lit = fabric * shade + fabric * specular * 0.7;
      if (uKind < 1.5 || uKind > 4.5) lit = mix(lit, uEdge, edge);
      float alpha = uKind > 1.5 && uKind < 2.5 ? 0.12 : 1.0;
      // Text and its narrow fabric-colour halo are unlit printed ink. Thus
      // neither fold highlights nor decorative stripes compromise contrast.
      vec4 print = texture2D(uText, vec2(fract(vUv.x * uRepeat + uOffset), vUv.y));
      gl_FragColor = vec4(mix(lit, print.rgb, print.a), max(alpha, print.a));
    }
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    #include <premultiplied_alpha_fragment>
  }
`;
