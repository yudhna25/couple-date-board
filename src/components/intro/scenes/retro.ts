import { atTime, mascot, OUT, SOFT, svg } from './html';
import { CUT, type IntroScene, type SceneTrack } from './types';
import './retro.css';

function retroScene(src: string): string {
  const room = svg('0 0 390 844', `<defs><linearGradient id="re-desk" x2="0" y2="1"><stop stop-color="#9c6747"/><stop offset="1" stop-color="#4d2f28"/></linearGradient></defs>
    <g class="re-table"><path d="M0 561h390v283H0z" fill="url(#re-desk)"/>
    <path d="M0 843h390v89H0z" fill="#4d2f28"/>
    <path d="M0 561h390v5H0zm0 108h390v3H0z" fill="var(--sun)" opacity=".32"/>
    <path d="M0 681h390m-390 68h390M0 790h390" stroke="#52382d" opacity=".6"/>
    <path d="M-80 623c147 15 266-34 527-12M-23 709c159-27 222 11 422-24M-54 785c137 24 200-18 457-5" stroke="#ebbd82" fill="none" opacity=".25"/>
    <ellipse cx="195" cy="600" rx="161" ry="23" fill="#35231e" opacity=".42"/></g>`);
  const vcr = svg('0 0 346 242', `<defs><linearGradient id="re-metal" x2="0" y2="1"><stop stop-color="#a98b70"/><stop offset=".06" stop-color="#785d51"/><stop offset=".62" stop-color="var(--ink)"/><stop offset="1" stop-color="#271c1b"/></linearGradient></defs>
    <path d="M18 26h310l16 40H2z" fill="#7f5944" stroke="#2b1c19" stroke-width="2"/>
    <path d="M37 41h272m-276 7h278m-282 7h286" stroke="#36251f" stroke-width="2"/>
    <rect x="2" y="65" width="342" height="98" rx="7" fill="url(#re-metal)" stroke="#4b3027" stroke-width="2"/>
    <path d="M7 75h332m-330 4h329m-329 73h329" stroke="#c79c76" opacity=".7"/>
    <rect x="69" y="90" width="208" height="28" rx="3" fill="#201817" stroke="#b68d72" stroke-width="2"/>
    <path d="M77 96h192v7H77z" fill="#100d0e"/><path d="M16 90h37v16H16z" fill="#231d1d"/>
    <path d="M22 97h16v3H22zm2 36h25v11H24zm31 0h19v11H55zm206 0h19v11h-19zm25 0h19v11h-19zm25 0h19v11h-19z" fill="var(--sun)" opacity=".8"/>
    <circle cx="313" cy="98" r="4" fill="#dc764b"/><path d="M53 161h33v7H53zm211 0h33v7h-33z" fill="#281e20"/>`);
  const vhs = svg('0 0 198 118', `<rect x="1" y="2" width="196" height="114" rx="6" fill="#1e2026" stroke="#a28a78" stroke-width="1.5"/>
    <rect x="13" y="14" width="172" height="53" rx="4" fill="#362c2d" stroke="#4f4546" stroke-width="2"/>
    <rect x="28" y="25" width="142" height="26" rx="4" fill="#141518" stroke="#bb9d7d"/>
    <path d="M55 38h87" stroke="var(--border)" stroke-width="8"/>
    <g fill="#ead2ae" stroke="#2b2424" stroke-width="3"><circle cx="55" cy="38" r="12"/><circle cx="142" cy="38" r="12"/></g>
    <path d="M49 38h12m-6-5v10m81-5h12m-6-5v10" stroke="var(--border)" stroke-width="2"/>
    <path d="M14 70h168v32H14z" fill="var(--bg)"/><path d="M130 70h13v32h-13zm16 0h9v32h-9z" fill="var(--hot)"/><path d="M159 70h10v32h-10z" fill="var(--water)"/>`);
  const tv = svg('0 0 356 411', `<defs><linearGradient id="re-plastic" x2="0" y2="1"><stop stop-color="#d19d75"/><stop offset=".25" stop-color="#966344"/><stop offset=".79" stop-color="#684031"/><stop offset="1" stop-color="#402925"/></linearGradient></defs>
    <rect x="1" y="3" width="354" height="395" rx="37" fill="url(#re-plastic)" stroke="#322325" stroke-width="2"/>
    <rect x="9" y="9" width="338" height="365" rx="34" fill="#513832" stroke="#c48d62" stroke-width="3"/>
    <rect x="16" y="15" width="324" height="352" rx="33" fill="#1c2031" stroke="#2a1e24" stroke-width="3"/>
    <path d="M40 384h75m-75 4h75m-75 4h75" stroke="#e1b78a" opacity=".74"/><circle cx="316" cy="384" r="4" fill="#f19c56"/>
    <rect x="30" y="395" width="38" height="13" rx="2" fill="#2c2326"/><rect x="288" y="395" width="38" height="13" rx="2" fill="#2c2326"/>`);
  const raster = svg('0 0 316 344', `<defs>
    <linearGradient id="re-sky" x2="0" y2="1"><stop stop-color="#143f47"/><stop offset=".57" stop-color="var(--water)"/><stop offset=".61" stop-color="#8b543f"/><stop offset="1" stop-color="#311f28"/></linearGradient>
    <linearGradient id="re-chrome-upper" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#fff8ed"/><stop offset=".39" stop-color="#f3e9d8"/><stop offset=".48" stop-color="#7b7889"/><stop offset=".52" stop-color="#fff6b7"/><stop offset=".81" stop-color="#ec9c58"/><stop offset="1" stop-color="#b7472e"/></linearGradient>
    <clipPath id="re-sun"><circle cx="158" cy="140" r="86"/></clipPath>
    </defs><path d="M0 0h316v344H0z" fill="url(#re-sky)"/>
    <g clip-path="url(#re-sun)"><path d="M65 57h185v63H65z" fill="var(--sun)"/><path d="M65 126h185v16H65zm0 22h185v13H65z" fill="#e5a262"/>
      <path d="M65 169h185v12H65zm0 20h185v10H65z" fill="#da844f"/><path d="M65 208h185v7H65zm0 15h185v5H65z" fill="var(--hot)"/></g>
    <g fill="none" stroke="#f5bb78" opacity=".59"><path d="M0 233h316M0 245h316M0 259h316M0 279h316M0 306h316M0 343h316"/>
    ${Array.from({ length: 13 }, (_, i) => `<path d="M${24 + i * 22} 232L${-270 + i * 72} 344"/>`).join('')}</g>
    <g stroke="#f9e5bd" stroke-width="1.2" text-anchor="middle">
      <text x="158" y="143" fill="#40252c" transform="translate(2 4)" stroke="#40252c">OUR DATE</text>
      <text x="158" y="187" fill="#40252c" transform="translate(2 4)" stroke="#40252c">BOARD</text>
      <text x="158" y="143" fill="url(#re-chrome-upper)">OUR DATE</text><text x="158" y="187" fill="url(#re-chrome-upper)">BOARD</text>
    </g>`, 'art re-title cue');
  const tape = svg('0 0 298 205', `<rect x="2" y="3" width="294" height="200" rx="14" fill="#ab522f" stroke="var(--ink)" stroke-width="3"/>
    <rect x="8" y="8" width="282" height="190" rx="10" fill="none" stroke="#eeb983" stroke-width="2"/>
    <rect x="15" y="36" width="268" height="115" rx="7" fill="var(--bg)"/>
    <path d="M15 120h268v31H15z" fill="var(--sun)"/><path d="M15 133h268v5H15z" fill="var(--water)"/><path d="M15 142h268v5H15z" fill="var(--hot)"/>
    <path d="M60 154h178l18 37H42z" fill="#784132" stroke="#533129" stroke-width="2"/>
    <rect x="79" y="158" width="140" height="25" rx="8" fill="#352829" stroke="#e2ab7e" stroke-width="1.5"/>
    <path d="M101 171h96" stroke="#bc825f" stroke-width="3"/>
    <g fill="var(--bg)" stroke="#38282c" stroke-width="2"><circle cx="101" cy="171" r="9"/><circle cx="197" cy="171" r="9"/></g>
    <path d="M97 171h8m-4-3v6m92-3h8m-4-3v6" stroke="var(--border)" stroke-width="1.4"/>
    <g fill="var(--ink)" stroke="#e2ab7e"><circle cx="16" cy="19" r="3"/><circle cx="282" cy="19" r="3"/><circle cx="16" cy="186" r="3"/><circle cx="282" cy="186" r="3"/></g>`);
  const mixtape = `${tape}<span class="label">SIDE A</span><b>OUR<br>MIX</b>${mascot(src)}`;
  return `<div class="layer re-room">${room}</div>
    <div class="at re-vcr">${vcr}<div class="re-vhs">${vhs}<b>OUR DATE</b></div></div>
    <div class="at re-tv cue">${tv}<div class="re-glass">
      <div class="layer re-signal">${raster}<div class="at re-osd"><span>PLAY ▶</span><span>SP</span></div><div class="at re-track"></div></div>
      <div class="layer re-powered cue"></div><div class="at re-beam cue"></div>
    </div></div>
    <div class="at re-mixtape re-spinning cue">${mixtape}</div>
    <div class="at re-jitter cue"><span>◀◀ REW</span><span>FF ▶▶</span></div>`;
}

function track(target: string, at: number, ms: number, keyframes: Keyframe[], easing = 'linear'): SceneTrack {
  return { target, at, ms, keyframes, easing };
}

export const scene: IntroScene = {
  poses: ['selfie'],
  slot: { x: 37, y: 320, w: 316, h: 170 },
  mount(canvas, ctx) {
    canvas.innerHTML = retroScene(ctx.src('selfie'));
  },
  tracks: [
    track('.re-vhs', 0, 500, [
      atTime(0, 1, 'translateY(89px) rotateX(21deg) rotate(-7deg) scale(1.16)'),
      atTime(.78, 1, 'translateY(15px) rotateX(35deg) rotate(0) scale(1)'),
      atTime(1, 0, 'translateY(-3px) rotateX(88deg) scale(.96)'),
    ], 'cubic-bezier(.45,0,.55,1)'),
    track('.re-vcr', 490, 70, [{ opacity: 1 }, { opacity: 0 }], CUT),
    track('.re-tv', 500, 140, [atTime(0, 1, 'scale(.98,.97)'), atTime(1, 1, 'none')], OUT),
    track('.re-track', 550, 1250, [
      atTime(0, .8, 'translateY(-20px)'), atTime(.43, .72, 'translateY(-345px)'),
      atTime(.44, .62, 'translateY(0)'), atTime(1, 0, 'translateY(-288px)'),
    ]),
    track('.re-title', 1180, 220, [atTime(0, 0, 'translateX(-10px) scaleY(.93)'), atTime(.28, 1, 'none'), atTime(1, 1, 'none')], OUT),
    track('.re-osd', 1250, 220, [{ opacity: 1 }, { opacity: 0 }], OUT),
    track('.re-spinning', 1950, 610, [
      atTime(0, 0, 'translate(-111px,64px) rotate(-39deg) rotateY(-114deg) scale(.68)'),
      atTime(.55, 1, 'translate(19px,-11px) rotate(11deg) rotateY(21deg) scale(1.05)'),
      atTime(.81, 1, 'translate(-4px,3px) rotate(-7deg) scale(.98)'), atTime(1, 1, 'rotate(-3deg)'),
    ], 'cubic-bezier(.34,1.3,.64,1)'),
    track('.re-spinning', 3000, 395, [
      atTime(0, 1, 'rotate(-3deg)'), atTime(.13, 1, 'translateX(-14px) skewX(-3deg) rotate(-3deg)'),
      atTime(.27, 1, 'translateX(16px) rotate(-5deg)'), atTime(.42, 1, 'translateX(-8px) rotate(1deg)'),
      atTime(.84, 1, 'translateX(7px) rotate(-3deg)'), atTime(1, 1, 'translateX(6px) rotate(-3deg)'),
    ], CUT),
    track('.re-spinning', 3395, 205, [atTime(0, 1, 'translateX(6px) rotate(-3deg)'), atTime(1, 1, 'translateY(238px) rotate(-4deg)')], SOFT),
    track('.re-jitter', 3000, 395, [atTime(0, 1, 'none'), atTime(.29, .5, 'translateX(16px)'), atTime(.59, 1, 'translateX(-9px)'), atTime(1, 0, 'none')], CUT),
    track('.re-tv', 3395, 205, [{ transform: 'none' }, { transform: 'translateY(-89px) scale(.94)' }], SOFT),
    track('.re-table', 3395, 205, [{ transform: 'none' }, { transform: 'translateY(-84px)' }], SOFT),
    track('.re-signal', 3470, 130, [atTime(0, 1, 'scaleY(1)'), atTime(.95, 1, 'scaleY(.012)'), atTime(1, 0, 'scaleY(.01)')]),
    track('.re-beam', 3530, 390, [
      atTime(0, 0, 'scale(.99,.8)'), atTime(.18, 1, 'scale(1,.8)'), atTime(.36, 1, 'scale(.018,.48)'),
      atTime(.50, 1, 'scale(.018,.48)'), atTime(.62, 1, 'scale(.94,.65)'), atTime(1, 0, 'scale(1,.45)'),
    ]),
    track('.re-powered', 3740, 170, [atTime(0, 1, 'scaleY(.012)'), atTime(1, 1, 'scaleY(1)')], SOFT),
  ],
  board(k) {
    return [
      track('.board', 3740, 460, [
        atTime(0, 0, `translateY(${-113 * k}px) scale(.70,.02)`), atTime(.34, 1, `translateY(${-102 * k}px) scale(.70)`),
        atTime(.47, 1, `translateY(${-102 * k}px) scale(.70)`), atTime(.79, 1, `translateY(${9 * k}px) scale(1.02)`),
        atTime(.91, 1, `translateY(${-4 * k}px) scale(.99)`), atTime(1, 1, 'none'),
      ]),
    ];
  },
};
