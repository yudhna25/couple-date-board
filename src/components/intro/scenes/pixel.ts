import { at, atTime, mascot, svg } from './html';
import { CUT, STEP, type IntroScene, type SceneContext, type SceneTrack } from './types';
import './pixel.css';

const pixelHeart = '<path d="M4 0h8v4h4V0h8v4h4v12h-4v4h-4v4h-4v4h-4v-4H8v-4H4v-4H0V4h4z"/>';

// Pixel artwork snaps to a four-pixel grid, including the silhouettes and tile seams.
function pixelLevel(): string {
  const clouds = [[20, 208], [166, 152], [314, 206], [468, 160], [584, 250]].map(([x, y]) =>
    `<path d="M0 24h12V12h16V4h28v8h12v8h16v16H0z" fill="var(--card)" transform="translate(${x} ${y})"/>
     <path d="M0 36h84v4H8v-4" fill="#bbd6ad" transform="translate(${x} ${y})"/>`).join('');
  return svg('0 0 630 844', `<defs>
    <pattern id="px-tile" width="32" height="32" patternUnits="userSpaceOnUse">
      <path fill="#794b31" d="M0 0h32v32H0z"/><path fill="#9e6741" d="M2 2h28v28H2z"/>
      <path fill="#b78651" d="M2 2h18v4H6v11H2zm15 12h8v4h-8zM8 23h6v4H8z"/>
      <path fill="#5d412e" d="M23 23h7v7h-5v-3h-2z"/>
    </pattern><pattern id="px-grass" width="32" height="20" patternUnits="userSpaceOnUse">
      <path fill="var(--ink)" d="M0 0h32v12H24v4H8v-4H0z"/>
      <path fill="#55915c" d="M0 3h32v6H21v4H11V9H0z"/><path fill="#92af64" d="M0 3h32v3H0z"/>
    </pattern></defs>
    <path fill="var(--bg)" d="M0 0h630v844H0z"/><path fill="var(--sun)" d="M334 122h44v8h14v44h-14v8h-44v-8h-12v-44h12z"/>
    ${clouds}
    <path fill="#d3e3ba" d="M0 605h36v-24h24v-24h24v-28h24v-24h24v-24h33v-24h34v24h29v24h24v24h38v28h32v28h24v-16h24v-32h24v-32h24v-28h40v-24h38v24h24v32h24v40h24v28h62v98H0z"/>
    <path fill="#bbcfa0" d="M0 633h40v-28h28v-28h24v-24h28v-28h44v28h24v24h29v28h40v38h76v-16h30v-24h44v-24h44v24h28v-24h24v-32h40v-24h30v24h30v24h28v104H0z"/>
    <path fill="var(--bg)" d="M108 505h40v8h-16v8h-24zm333 4h37v8h-37z" opacity=".6"/>
    <path fill="#8cb178" d="M0 660h24v-24h20v-13h23v13h24v24h30v17H0zm267 17v-20h21v-17h24v-12h24v12h24v17h24v20zm190 0v-19h20v-20h24v-12h24v12h24v20h24v19z"/>
    <path fill="var(--sun)" d="M23 661h4v-8h4v8h5v4H23zm120 1h4v-8h4v8h5v4h-13zm138-4h4v-8h4v8h5v4h-13zm122 3h4v-8h4v8h5v4h-13z"/>
    <path fill="url(#px-tile)" d="M0 678h630v166H0z"/><path fill="url(#px-grass)" d="M0 672h630v20H0z"/>
    <path fill="#6b462d" opacity=".67" d="M0 816h630v28H0z"/>
  `, 'art px-level');
}

function pixelScene(ctx: SceneContext): string {
  return `
    <div class="layer px-window cue">${pixelLevel()}</div>
    <div class="at display px-start">${svg('0 0 28 28', `<g fill="var(--hot)">${pixelHeart}</g>`, '')}
      <div class="px-blink">PRESS START</div><strong>STAGE 1</strong>
    </div>
    <div class="at display px-hud cue"><div>STAGE 1<small>MEADOW / 1–1</small></div><div class="px-counter">♥ <span class="px-score">00</span><small>HEARTS</small></div></div>
    <div class="at px-block cue">?</div>
    <div class="at px-coin cue">${svg('0 0 34 34', `<path d="M8 0h18v4h4v4h4v18h-4v4h-4v4H8v-4H4v-4H0V8h4V4h4z" fill="#a6573e"/><path d="M8 4h18v4h4v18h-4v4H8v-4H4V8h4z" fill="var(--sun)"/><g fill="var(--hot)" transform="translate(7 8) scale(.72)">${pixelHeart}</g>`)}</div>
    ${Array.from({ length: 9 }, () => at('px-step cue', 250, 402, 7, 7)).join('')}
    ${at('px-boy cue', 73, 464, 218, 218, mascot(ctx.src('boy')))}
    ${at('px-girl cue', 118, 465, 218, 218, mascot(ctx.src('girl')))}
    ${at('px-hug cue', 79, 449, 232, 232, mascot(ctx.src('hug')))}
    <div class="at px-flag cue">${svg('0 0 41 316', '<path d="M32 0h6v304h-6z" fill="var(--border)"/><path d="M32 0h6v7h-6z" fill="var(--sun)"/><path d="M0 18h32v34H0v-8h8V26H0z" fill="var(--hot)"/><path d="M20 27h6v6h-6zm-6 6h12v6H14z" fill="var(--sun)"/><path d="M23 304h18v8H23z" fill="var(--ink)"/>')}</div>
    <div class="at display px-clear cue">STAGE CLEAR</div>
  `;
}

function track(target: string, at: number, ms: number, keyframes: SceneTrack['keyframes'], easing = CUT): SceneTrack {
  return { target, at, ms, keyframes, easing };
}

export const scene: IntroScene = {
  poses: ['boy', 'girl', 'hug'],
  slot: { x: 37, y: 219, w: 316, h: 170 },
  mount(canvas, ctx) {
    canvas.parentElement?.classList.remove('px-meadow');
    canvas.innerHTML = pixelScene(ctx);
  },
  tracks: [
    track('.px-blink', 0, 600, [{ opacity: 1 }, { opacity: .15, offset: .42 }, { opacity: 1, offset: .6 }, { opacity: 1 }], CUT),
    track('.px-start', 600, 1, [{ opacity: 0 }, { opacity: 0 }]),
    track('.px-window', 600, 380, [atTime(0, 1, 'translateX(-390px)'), atTime(1, 1, 'translateX(0)')], STEP),
    track('.px-level', 980, 2300, [{ transform: 'translateX(0)' }, { transform: 'translateX(-128px)' }], 'steps(16, end)'),
    track('.px-hud', 900, 1, [{ opacity: 1 }, { opacity: 1 }]),
    track('.px-block', 930, 1690, [
      atTime(0, 1, 'translate(0,0)'), atTime(.53, 1, 'translate(0,-13px)'), atTime(.59, 1, 'translate(0,0)'),
      atTime(.94, 1, 'translate(0,0)'), atTime(1, 0, 'translate(0,0)'),
    ], CUT),
    track('.px-girl', 1000, 1600, [
      atTime(0, 1, 'translate(-196px,0) scaleX(-1)'), atTime(.12, 1, 'translate(-142px,-5px) scaleX(-1)'),
      atTime(.26, 1, 'translate(-112px,0) scaleX(-1)'), atTime(.4, 1, 'translate(-91px,-5px) scaleX(-1)'),
      atTime(.54, 1, 'translate(-85px,0) scaleX(-1)'), atTime(.73, 1, 'translate(-78px,-5px) scaleX(-1)'),
      atTime(.87, 1, 'translate(-62px,0) scaleX(-1)'), atTime(1, 0, 'translate(-62px,0) scaleX(-1)'),
    ], CUT),
    track('.px-boy', 1000, 1600, [
      atTime(0, 1, 'translate(212px,0)'), atTime(.11, 1, 'translate(153px,-7px)'),
      atTime(.23, 1, 'translate(125px,0)'), atTime(.35, 1, 'translate(102px,-7px)'),
      atTime(.47, 1, 'translate(77px,0)'), atTime(.5, 1, 'translate(77px,-13px)'),
      atTime(.53, 1, 'translate(74px,-31px)'), atTime(.61, 1, 'translate(69px,-43px)'),
      atTime(.67, 1, 'translate(65px,-21px)'), atTime(.75, 1, 'translate(56px,0)'),
      atTime(.88, 1, 'translate(47px,-5px)'), atTime(1, 0, 'translate(37px,0)'),
    ], CUT),
    track('.px-coin', 1870, 650, [
      atTime(0, 1, 'translateY(-4px) scaleX(.45)'), atTime(.58, 1, 'translateY(-107px) scaleX(1)'),
      atTime(.75, 1, 'translateY(-107px) scaleX(1)'), atTime(1, 0, 'translateY(-119px) scaleX(.4)'),
    ], STEP),
    track('.px-step', 1920, 630, (i) => {
      const angle = i * Math.PI / 4.5;
      return [
        atTime(0, 1, 'translateY(-38px)'),
        atTime(.75, 1, `translate(${Math.round(Math.cos(angle) * 62)}px,${Math.round(-69 + Math.sin(angle) * 57)}px)`),
        { offset: 1, opacity: 0 },
      ];
    }, STEP),
    track('.px-hug', 2600, 350, [atTime(0, 1, 'translateY(3px)'), atTime(.35, 1, 'translateY(-9px)'), atTime(1, 1, 'translateY(0)')], CUT),
    track('.px-clear', 3200, 400, [atTime(0, 1, 'translateY(8px)'), atTime(.20, 1, 'translateY(0)'), atTime(.83, 1, 'translateY(0)'), atTime(1, 0, 'translateY(0)')], CUT),
    track('.px-flag', 3610, 530, [atTime(0, 1, 'scaleY(.12)'), atTime(1, 1, 'scaleY(1)')], STEP),
  ],
  board(k) {
    return [
      track('.board', 3600, 600, [atTime(0, 1, `translateY(${-308 * k}px)`), atTime(1, 1, 'translateY(0)')], STEP),
    ];
  },
  tick(canvas, ms) {
    // Extend the meadow past the canvas once the cartridge wipe has filled it.
    canvas.parentElement?.classList.toggle('px-meadow', ms >= 980);
    const score = canvas.querySelector('.px-score');
    const hearts = ms < 1910 ? '00' : '01';
    if (score && score.textContent !== hearts) score.textContent = hearts;
  },
};
