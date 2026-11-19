import { at, atTime, mascot, OUT, SOFT, svg } from './html';
import type { IntroScene, SceneTrack } from './types';
import './illustration.css';

const heart = 'M0 4C0-2 8-1 10 3c2-4 10-5 10 1 0 6-6 9-10 13C6 13 0 10 0 4Z';

function illustrationScene(src: string): string {
  const desk = svg('0 0 390 844', `
    <g transform="translate(292 107) rotate(14)">
      <rect width="129" height="147" rx="3" fill="#ceb18c" opacity=".35" x="4" y="6"/>
      <rect width="129" height="147" rx="3" fill="var(--card)" stroke="#bf9c78"/>
      <path d="M16 30h99m-99 16h99m-99 16h99m-99 16h99m-99 16h99m-99 16h99" stroke="#529fc9" stroke-opacity=".35"/>
      <path d="${heart}" fill="none" stroke="var(--hot)" stroke-width="1.6" transform="translate(44 52) rotate(-15) scale(1.6)"/>
    </g>
    <g transform="translate(38 622) rotate(14)">
      <path d="M0 4h165l24 9-24 9H0Z" fill="#795436" opacity=".25"/>
      <path d="M0 0h165v17H0z" fill="#f0bb53" stroke="#61423a" stroke-width="1.4"/>
      <path d="M2 5h163M0 13h165" stroke="#aa6b3b" stroke-width="1.3"/>
      <path d="M165 0l26 8-26 9Z" fill="#e3ba87" stroke="#61423a" stroke-width="1.3"/>
      <path d="M183 5l8 3-8 3Z" fill="#493744"/>
      <path d="M-3 0h17v17H-3q-7-1-6-8t6-9Z" fill="#e68479" stroke="#61423a" stroke-width="1.5"/>
      <path d="M6 0h8v17H6Z" fill="#8ba9a6" stroke="#61423a"/>
    </g>
    <path d="M-24 189q21 8 36-7t7-35M326 705q19 14 29-3t-7-28q-9-6-14 1t7 15" stroke="#a86651" stroke-width="1.6" fill="none" opacity=".75"/>
    <filter id="graphite" x="-10%" y="-10%" width="120%" height="120%"><feMorphology in="SourceAlpha" operator="dilate" radius="1" result="outer"/>
      <feMorphology in="SourceAlpha" operator="erode" radius="1" result="inner"/><feComposite in="outer" in2="inner" operator="out" result="edge"/>
      <feFlood flood-color="#685064" flood-opacity=".73"/><feComposite in2="edge" operator="in"/></filter>`);
  const cover = svg('0 0 176 260', `<defs><pattern id="il-linen" width="4" height="4" patternUnits="userSpaceOnUse"><path d="M0 1h4M1 0v4" stroke="#7c3f29" stroke-width=".5" opacity=".24"/></pattern></defs>
    <path d="M11 6L160 8q13 1 13 16l1 219q-1 14-17 14l-146-3q-8-1-8-11V21Q3 7 11 6Z" fill="#e5c69b" stroke="var(--ink)" stroke-width="2"/>
    <path d="M12 2l149 3q13 0 13 15v218q0 13-15 13l-145-3q-12 0-12-13L3 17Q3 4 12 2Z" fill="var(--sun)" stroke="var(--ink)" stroke-width="2.3"/>
    <path d="M12 2l149 3q13 0 13 15v218q0 13-15 13l-145-3q-12 0-12-13L3 17Q3 4 12 2Z" fill="url(#il-linen)"/>
    <path d="M13 5v240m7-238 2 237" fill="none" stroke="#9b552f" stroke-width="1.8"/>
    <rect x="30" y="15" width="132" height="221" rx="13" fill="none" stroke="#79533c" stroke-dasharray="3 4"/>
    <g fill="none" stroke="#8e4a34" stroke-width="1.5"><path d="M50 54q4-12 27-11 14-1 19-9 6 9 21 9 20 0 25 13M50 207q4 12 27 11 14 1 19 8 6-8 21-8 20 0 25-13"/>
      <path d="M52 179q14 7 23 0m44 0q10 7 22-1"/></g>
    <path d="${heart}" fill="var(--hot)" stroke="var(--ink)" stroke-width="1.6" transform="translate(81 158) rotate(-5) scale(1.4)"/>`);
  const spread = svg('0 0 348 265', `<defs><linearGradient id="il-pages"><stop stop-color="#f8e7c7"/><stop offset=".49" stop-color="#fffaf0"/><stop offset=".50" stop-color="#dcc099"/><stop offset=".53" stop-color="var(--card)"/><stop offset="1" stop-color="#fff6e4"/></linearGradient></defs>
    <path d="M5 18Q74-1 174 14Q273-1 343 18v226q-72-17-169 0-100-18-169 0Z" fill="#a66c48" stroke="var(--ink)" stroke-width="2"/>
    <path d="M3 11Q72-8 174 11Q274-8 345 11v221q-75-14-171 8-95-23-171-8Z" fill="url(#il-pages)" stroke="#977553" stroke-width="1.7"/>
    <path d="M8 225q80-10 166 10 79-18 166-10M174 13v224" fill="none" stroke="#bd9d7d" stroke-width="1.5"/>
    <path d="M27 130q65-7 119 4m-113 8q60-5 98 3m-92 8q43-3 79 2" fill="none" stroke="#b89085" stroke-width="1.25" opacity=".7"/>
    <path d="M206 45q53-18 116 0m-118 155q55-12 112 0" fill="none" stroke="#a27676" stroke-width="1.15" stroke-dasharray="2 4"/>`);
  return `<div class="layer il-desk">${desk}</div><div class="at il-book">
    <div class="il-spread cue">${spread}<span class="display">Một ngày<br>của hai đứa</span>
      <div class="at il-matte">
        ${mascot(src, 'il-pencil cue')}
        <div class="layer il-drawing cue">${mascot(src, 'il-outline')}${svg('0 0 172 172',
          '<g fill="none" stroke="#765569" stroke-width="1.35" stroke-linecap="round"><path class="il-strokes" pathLength="1" d="M21 141q55-6 128 3M28 153q27-1 45-3m51-116q13-12 22-8m-5 15q11-6 18-4M24 46l-8-10m3 17-8-4"/></g>')}</div>
        ${mascot(src, 'il-color cue')}
      </div>
    </div>
    <div class="il-page il-turn2 cue"></div><div class="il-page il-turn1 cue"></div>
    <div class="il-closed"><div class="il-front">${cover}<span class="display">Chuyện<br>hai đứa</span></div><div class="il-back"></div></div>
    </div>
    ${at('il-live cue', 34, 281, 322, 322, mascot(src))}`;
}

function track(target: string, at: number, ms: number, keyframes: Keyframe[], easing = 'linear'): SceneTrack {
  return { target, at, ms, keyframes, easing };
}

const pageTurn = [
  atTime(0, 1, 'rotateY(0)'), atTime(.65, 1, 'rotateY(-138deg)'),
  atTime(.96, 1, 'rotateY(-179deg)'), atTime(1, 0, 'rotateY(-180deg)'),
];

export const scene: IntroScene = {
  poses: ['greet'],
  slot: { x: 37, y: 320, w: 316, h: 170 },
  mount(canvas, ctx) {
    canvas.innerHTML = illustrationScene(ctx.src('greet'));
  },
  tracks: [
    track('.il-closed', 500, 320, [
      atTime(0, 1, 'translateX(-87px) rotate(-8deg) rotateY(0)'),
      atTime(.61, 1, 'translateX(-16px) rotate(-2deg) rotateY(-92deg)'),
      atTime(.93, 1, 'rotateY(-176deg)'), atTime(1, 0, 'rotateY(-180deg)'),
    ], SOFT),
    track('.il-closed .display', 570, 1, [{ opacity: 0 }, { opacity: 0 }]),
    track('.il-spread', 530, 260, [
      atTime(0, 0, 'scaleX(.55) rotate(-5deg)'), atTime(1, 1, 'scaleX(1)'),
    ], SOFT),
    track('.il-turn1', 735, 245, pageTurn, SOFT),
    track('.il-turn2', 965, 245, pageTurn, SOFT),
    track('.il-pencil', 1290, 510, [{ opacity: 0 }, { opacity: .3 }], OUT),
    track('.il-drawing', 1290, 790, [
      { opacity: 1, clipPath: 'inset(0 100% 0 0)' }, { opacity: .85, clipPath: 'inset(0 0% 0 0)' },
    ], SOFT),
    track('.il-strokes', 1320, 675, [{ strokeDashoffset: '1' }, { strokeDashoffset: '0' }], SOFT),
    // Keep the mock's diagonal sweep while animating only clip-path.
    track('.il-color', 2100, 580, [
      { opacity: 1, clipPath: 'polygon(-60% 0, -24% 0, -56% 100%, -60% 100%)' },
      { opacity: 1, clipPath: 'polygon(-60% 0, 156% 0, 124% 100%, -60% 100%)' },
    ], SOFT),
    track('.il-matte', 2800, 110, [{ opacity: 1 }, { opacity: 0 }], SOFT),
    track('.il-live', 2800, 690, [
      atTime(0, 1, 'translate(86px,-70px) scale(.53) rotate(0)'),
      atTime(.48, 1, 'translate(-1px,-82px) scale(.99) rotate(-5deg)'),
      atTime(.8, 1, 'translate(0,-35px) scale(1.02,.98) rotate(1deg)'), atTime(1, 1, 'translateY(-39px)'),
    ], 'cubic-bezier(.34,1.24,.64,1)'),
    track('.il-live', 3490, 670, [
      atTime(0, 1, 'translateY(-39px)'), atTime(.55, .94, 'translateY(156px) scale(.82)'),
      atTime(1, .94, 'translateY(193px) scale(.78)'),
    ], SOFT),
    track('.il-spread', 3590, 330, [
      atTime(0, 1, 'none'), atTime(.7, .75, 'translateX(3px) scaleX(.53) rotate(-4deg)'),
      atTime(1, 0, 'scaleX(.5)'),
    ], SOFT),
    track('.il-closed', 3570, 440, [
      atTime(0, 1, 'rotateY(-177deg)'), atTime(.36, 1, 'translateX(-18px) rotateY(-94deg)'),
      atTime(.73, 1, 'translateX(-87px) rotate(-7deg) rotateY(0)'),
      atTime(.9, .82, 'translateX(-87px) rotate(-4deg)'), atTime(1, 0, 'translateX(-87px) rotate(-3deg)'),
    ], SOFT),
    track('.il-closed .display', 3670, 80, [{ opacity: 0 }, { opacity: 1 }], SOFT),
  ],
  board(k) {
    return [
      track('.board', 3910, 290, [
        atTime(0, 0, `translateY(${30 * k}px) scale(.55,1.43) rotate(-5deg)`),
        atTime(.38, .9, `translateY(${9 * k}px) scale(.69,1.19) rotate(-3deg)`),
        atTime(.81, 1, `translateY(${-3 * k}px) scale(1.022,.99) rotate(1deg)`),
        atTime(1, 1, 'none'),
      ], SOFT),
    ];
  },
};
