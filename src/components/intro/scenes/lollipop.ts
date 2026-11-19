import { at, atTime, mascot, OUT, SOFT, svg } from './html';
import type { IntroScene, SceneTrack } from './types';
import './lollipop.css';

const heart = 'M0 4C0-2 8-1 10 3c2-4 10-5 10 1 0 6-6 9-10 13C6 13 0 10 0 4Z';

function lollipopScene(src: string): string {
  const balls = [
    [76, 209, 23, '#f889b7'], [116, 235, 26, '#98dccc'], [179, 235, 24, '#f7c878'], [206, 197, 23, '#ceaff0'],
    [153, 200, 25, '#f799bc'], [110, 185, 21, '#f9e1a4'], [180, 163, 23, '#a7e9d7'], [140, 151, 19, '#d0b2ef'],
    [76, 160, 18, '#b9e8d8'], [148, 251, 17, '#e77aa8'], [95, 255, 15, '#e8b9f4'], [199, 253, 15, '#f589b3'],
  ] as const;
  const machine = svg('0 0 276 444', `<defs>
    <linearGradient id="lo-glass" x1="0" y1=".2" x2="1" y2="1"><stop stop-color="#fbfffc"/><stop offset=".59" stop-color="#d6f3ec"/><stop offset="1" stop-color="#add9db"/></linearGradient>
    <linearGradient id="lo-shell" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#faaecc"/><stop offset=".54" stop-color="#e7699a"/><stop offset="1" stop-color="#ae3c70"/></linearGradient>
    <linearGradient id="lo-chrome" x2="0" y2="1"><stop stop-color="#fffaef"/><stop offset=".48" stop-color="#fbddaa"/><stop offset="1" stop-color="#cf9168"/></linearGradient>
    <clipPath id="lo-globe"><path d="M64 73Q24 100 26 171t49 98q61 29 126 0 46-26 49-98T212 73Z"/></clipPath>
    </defs>
    <ellipse cx="138" cy="432" rx="127" ry="11" fill="#b2588755"/>
    <path d="M64 73Q24 100 26 171t49 98q61 29 126 0 46-26 49-98T212 73Z" fill="url(#lo-glass)" stroke="#9d7494" stroke-width="3"/>
    <g clip-path="url(#lo-globe)">${balls.map(([x, y, r, color]) => `<g><circle cx="${x}" cy="${y}" r="${r}" fill="${color}" stroke="#a66994" stroke-opacity=".57" stroke-width="1.6"/><path d="M${x - r * .59} ${y - 3}q3-9 10-10" fill="none" stroke="#fff" opacity=".7" stroke-width="4" stroke-linecap="round"/></g>`).join('')}</g>
    <path d="M64 98q-31 38-22 80M221 124q15 26 12 50" fill="none" stroke="#fff" stroke-width="8" opacity=".65" stroke-linecap="round"/>
    <path d="M57 76q-6-17 9-30 70-60 143 0 16 12 10 30-72 21-162 0Z" fill="url(#lo-shell)" stroke="#9b5478" stroke-width="3"/>
    <path d="M58 72q77 20 161 0v13q-70 24-161 0Z" fill="url(#lo-chrome)" stroke="#9b6282" stroke-width="2"/>
    <path d="M86 35q37-22 79-19" stroke="#ffe9f3" stroke-width="6" stroke-linecap="round" opacity=".78"/>
    <path class="lo-heart" d="${heart}" fill="#fff7f8" transform="translate(127 43) scale(1.1)"/>
    <path d="M77 266q57 17 122 0l37 112q18 53-22 53H63q-44 0-24-53Z" fill="url(#lo-shell)" stroke="#9b5478" stroke-width="3"/>
    <path d="M70 262q67 15 134 0l4 18q-70 17-141 0Z" fill="url(#lo-chrome)" stroke="#9b6282" stroke-width="2"/>
    <path d="M72 310l-22 75q-8 30 7 33" stroke="#fbc3dc" stroke-width="7" fill="none" stroke-linecap="round"/>
    <path d="M39 410q100 15 198 0v10q-3 14-25 14H64q-22 0-25-14Z" fill="#c25281" stroke="#9b5478" stroke-width="2"/>
    <path d="M104 387q3-20 34-20t36 20v18h-70Z" fill="#7d365f" stroke="#f6b4d3" stroke-width="3"/>
    <path d="M110 402h57" stroke="#e791b6" stroke-width="3"/>
    <g fill="var(--sun)" opacity=".85"><circle cx="87" cy="324" r="4"/><circle cx="190" cy="324" r="4"/><circle cx="77" cy="336" r="2"/><circle cx="201" cy="338" r="2"/></g>`);
  const knob = svg('0 0 64 64', `<circle cx="32" cy="32" r="30" fill="url(#lo-chrome)" stroke="#9e6085" stroke-width="2"/>
    <circle cx="32" cy="32" r="23" fill="#f6bad8" stroke="#fff1ea" stroke-width="2"/><rect class="lo-coin-slot" x="8" y="25" width="48" height="13" rx="6" fill="#ad497d"/>
    <path d="M15 28h31" stroke="#ffebf7" stroke-width="2" stroke-linecap="round"/><circle cx="32" cy="31" r="3" fill="var(--sun)"/>`);
  const capsule = `<div class="lo-cap lo-cap-b">${svg('0 0 98 76', `<path d="M4 35h90q3 38-45 39Q1 73 4 35Z" fill="#9adcc8" stroke="#608e85" stroke-width="2"/>
    <path d="M12 47q7 16 28 19" stroke="#e7fff8" fill="none" stroke-width="4" stroke-linecap="round"/><path d="M5 40h88" stroke="#73b3a5" stroke-width="2"/>`)}</div>
    <div class="lo-cap lo-cap-a">${svg('0 0 98 76', `<path d="M4 37Q2 4 48 3t46 34q-43 9-90 0Z" fill="#f4aaca" stroke="#aa5784" stroke-width="2"/>
    <path d="M15 25q8-15 34-15" stroke="#ffebf7" fill="none" stroke-width="5" stroke-linecap="round"/><path d="M7 36q39 7 85 0" stroke="#cf77a0" fill="none" stroke-width="2"/>`)}</div>`;
  const sprinkleColors = ['#b9487b', '#f4c759', '#55b29b', '#ac80ce', '#ec83aa'];
  const sprinkles = (name: string, count: number) => Array.from({ length: count }, (_, i) =>
    at(`lo-piece ${name} cue`, 0, 0, 5 + i % 3, 10 + i % 7)
      .replace('style="', `style="--lo-piece-color:${sprinkleColors[i % sprinkleColors.length]};`),
  ).join('');
  return `
    ${svg('0 0 390 844', '<ellipse cx="195" cy="650" rx="199" ry="109" fill="#f8d9e9" opacity=".72"/><path d="M0 696Q119 662 221 690t169 3M0 738q104-22 205 0t185 0" fill="none" stroke="#eaafcc" opacity=".55"/>')}
    <div class="at lo-machine cue">${machine}<div class="at lo-knob">${knob}</div></div>
    ${at('lo-capsule cue', 148, 634, 98, 76, capsule)}
    ${sprinkles('lo-burst', 18)}${sprinkles('lo-rain', 26)}
    ${at('lo-love cue', 40, 342, 310, 331, mascot(src))}`;
}

function track(target: string, at: number, ms: number, keyframes: SceneTrack['keyframes'], easing = 'linear'): SceneTrack {
  return { target, at, ms, keyframes, easing };
}

export const scene: IntroScene = {
  poses: ['love'],
  slot: { x: 37, y: 320, w: 316, h: 170 },
  mount(canvas, ctx) {
    canvas.innerHTML = lollipopScene(ctx.src('love'));
  },
  tracks: [
    track('.lo-machine', 0, 595, [
      atTime(0, 1, 'translateY(-510px) scale(.87,1.15)'), atTime(.56, 1, 'translateY(4px) scale(1.13,.86)'),
      atTime(.78, 1, 'translateY(-38px) scale(.97,1.025)'), atTime(1, 1, 'none'),
    ], 'cubic-bezier(.33,.66,.43,1)'),
    track('.lo-knob', 600, 600, [
      atTime(0, 1, 'rotate(0) scale(1)'), atTime(.23, 1, 'rotate(142deg) scale(1.26,.79)'), atTime(.46, 1, 'rotate(360deg) scale(1)'),
      atTime(.72, 1, 'rotate(530deg) scale(.81,1.19)'), atTime(1, 1, 'rotate(720deg) scale(1)'),
    ], SOFT),
    track('.lo-machine', 640, 560, [
      atTime(0, 1, 'none'), atTime(.3, 1, 'scale(1.037,.954) rotate(-1deg)'), atTime(.52, 1, 'none'),
      atTime(.8, 1, 'scale(1.04,.95) rotate(1deg)'), atTime(1, 1, 'none'),
    ], SOFT),
    track('.lo-capsule', 1160, 630, [
      atTime(0, 1, 'translateY(-71px) scale(.15) rotate(-60deg)'), atTime(.37, 1, 'translate(21px,-1px) scale(.73) rotate(88deg)'),
      atTime(.68, 1, 'translate(-8px,3px) scale(1.09,.9) rotate(-18deg)'), atTime(.88, 1, 'translate(1px,-4px) scale(.98,1.08) rotate(7deg)'),
      atTime(1, 1, 'none'),
    ], SOFT),
    track('.lo-machine', 1720, 280, [
      atTime(0, 1, 'none'), atTime(.36, 1, 'translateY(-15px) scale(.95,1.07)'), atTime(1, 0, 'translateY(66px) scale(.74,.77)'),
    ], SOFT),
    track('.lo-cap-a', 1790, 690, [
      atTime(0, 1, 'none'), atTime(.61, 1, 'translate(-105px,-125px) rotate(-134deg)'), atTime(1, 0, 'translate(-135px,-27px) rotate(-200deg)'),
    ], OUT),
    track('.lo-cap-b', 1790, 720, [
      atTime(0, 1, 'none'), atTime(.53, 1, 'translate(100px,-15px) rotate(65deg)'), atTime(1, 0, 'translate(124px,28px) rotate(97deg)'),
    ], SOFT),
    track('.lo-burst', 1800, 740, (i) => {
      const x = ((i * 73) % 354) + 16;
      const rise = 130 + ((i * 31) % 214);
      return [
        atTime(0, 1, 'translate(195px,655px) scale(.25)'),
        atTime(.54, 1, `translate(${x}px,${655 - rise}px) rotate(${i * 49}deg)`),
        atTime(1, 0, `translate(${x + (x - 195) * .22}px,${764 - rise}px) rotate(${i * 74}deg)`),
      ];
    }, OUT),
    track('.lo-love', 1800, 1030, [
      atTime(0, 0, 'translateY(238px) scale(.1,.25)'), atTime(.23, 1, 'translateY(-47px) scale(.89,1.1)'),
      atTime(.46, 1, 'translateY(16px) scale(1.096,.89)'), atTime(.64, 1, 'translateY(-21px) scale(.97,1.03)'),
      atTime(.81, 1, 'translateY(6px) scale(1.032,.968)'), atTime(1, 1, 'none'),
    ], SOFT),
    track('.lo-rain', 2790, 1120, (i) => {
      const x = (i * 79) % 368 + 12;
      const step = (i % 7) * .044;
      return [
        atTime(0, 0, `translate(${x}px,-48px)`), atTime(step + .025, 1, `translate(${x}px,-9px)`),
        atTime(.55 + step, 1, `translate(${x + (i % 2 ? 23 : -15)}px,432px) rotate(${91 + i * 20}deg)`),
        atTime(1, 0, `translate(${x + 11}px,823px) rotate(${191 + i * 24}deg)`),
      ];
    }),
    track('.lo-love', 3600, 440, [
      atTime(0, 1, 'none'), atTime(.42, 1, 'translateY(66px) scale(.78,.72)'), atTime(1, 1, 'translateY(95px) scale(.79)'),
    ], SOFT),
  ],
  board(k) {
    return [
      track('.board', 3600, 600, [
        atTime(0, 1, `translateY(${-504 * k}px) scale(.82,1.24)`), atTime(.58, 1, `translateY(${10 * k}px) scale(1.14,.73)`),
        atTime(.76, 1, `translateY(${-10 * k}px) scale(.96,1.07)`), atTime(.9, 1, `translateY(${3 * k}px) scale(1.025,.962)`), atTime(1, 1, 'none'),
      ], 'cubic-bezier(.36,.64,.52,1)'),
    ];
  },
};
