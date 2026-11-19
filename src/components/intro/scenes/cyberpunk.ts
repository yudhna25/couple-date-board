import { at, atTime, mascot, OUT, SOFT, svg } from './html';
import { CUT, type IntroScene, type SceneContext, type SceneTrack } from './types';
import './cyberpunk.css';

function cyberScene(ctx: SceneContext): string {
  const cyberFloor = svg('0 0 390 844', `
    <defs><pattern id="cy-dots" width="18" height="18" patternUnits="userSpaceOnUse"><path d="M0 0h1v1H0z" fill="#7692ad" opacity=".45"/></pattern></defs>
    <path d="M18 78H372V766H18z" fill="url(#cy-dots)"/>
    <g fill="none" stroke="#7890ac" opacity=".52"><path d="M12 225v-97h21m324 0h21v97m0 377v149h-23m-320 0H12V602M25 150v32m340-32v32M25 696v32m340-32v32" stroke-width="1.2"/>
    <path d="M43 187h27l12 12h44m181 0h22l12-12h16M25 648h33l12 12h43m253-12h-33l-12 12h-43"/></g>
    <g stroke="var(--water)" opacity=".21" fill="none"><path d="M0 626h390M0 663h390M0 707h390M0 766h390M0 838h390"/>
      ${Array.from({ length: 11 }, (_, i) => `<path d="M${105 + i * 18} 596L${-280 + i * 95} 844"/>`).join('')}</g>
    <path d="M33 778h101m122 0h101" stroke="var(--border)"/><path d="M35 780h30m256 0h34" stroke="var(--hot)"/>
  `);
  const slot = svg('0 0 166 262', `<path d="M12 1h153v249l-11 11H1V12z" fill="currentColor" fill-opacity=".04" stroke="currentColor" stroke-width="1.5"/>
    <path d="M28 47H16v12m122-12h12v12M16 192v12h12m122-12v12h-12M76 126h14m-7-7v14" fill="none" stroke="currentColor" opacity=".72"/>`, 'art cy-slot cue');
  const card = (key: 'boyFace' | 'girlFace', color: string) => `<div class="cy-id-slot" style="--cy-id:${color}">${slot}
    <div class="cy-card cue">
      <p class="label"><span>PARTNER ID</span><span>${key === 'boyFace' ? '01' : '02'}</span></p>
      <div class="cy-portrait">${mascot(ctx.src(key))}<div class="cy-scan"></div></div>
      <b class="cy-name" data-name="${key === 'boyFace' ? 'boy' : 'girl'}"></b><small>BIOMETRIC SIGNAL</small>
    </div>
  </div>`;
  return `<div class="layer cy-grid">${cyberFloor}</div>
    <div class="at cy-hud label"><span>DATEBOARD.SYS</span><b>LINK / 02</b></div>
    <div class="at cy-terminal">
      <div class="cy-line">&gt; boot dateboard.sys</div>
      <div class="cy-line cue">&gt; scanning partners…</div>
    </div>
    <div class="at cy-cards">${card('boyFace', 'var(--water)')}${card('girlFace', 'var(--hot)')}<div class="at cy-boot-scan cue"></div></div>
    <div class="at cy-match cue"><strong class="display">MATCH <output>00%</output></strong><span class="cy-meter"><i></i></span></div>
    ${svg('0 0 390 844', '<ellipse cx="195" cy="632" rx="130" ry="17" fill="#1d3348" stroke="#456b83"/><ellipse cx="195" cy="632" rx="106" ry="12" fill="none" stroke="var(--water)" stroke-opacity=".46" stroke-dasharray="60 9 12 9"/><path d="M137 658h116" stroke="var(--water)" stroke-opacity=".48"/>', 'art cy-platform cue')}
    <div class="at cy-love cue">
      ${svg('0 0 324 356', '<path d="M22 1h301v333l-21 21H1V23z" fill="#132036" stroke="var(--water)" stroke-width="2"/><path d="M28 11h285v320l-14 14H11V28z" fill="var(--card)" stroke="var(--border)"/><path d="M26 47V24h36m236 282v23h-36" fill="none" stroke="var(--hot)" stroke-width="2"/><path d="M57 47H267V298H57z" stroke="var(--border)" stroke-dasharray="2 7" fill="none"/>', 'art cy-case')}
      ${mascot(ctx.src('love'))}<span class="label cy-case">MATCH 100% · SIGNAL LOCKED</span><div class="cy-love-scan cy-case"></div>
    </div>
    ${at('cy-slice cue', 18, 344, 340, 7)}${at('cy-slice cue', 36, 444, 318, 11)}${at('cy-slice cue', 0, 512, 377, 4)}
  `;
}

function track(target: string, at: number, ms: number, keyframes: SceneTrack['keyframes'], easing = 'linear'): SceneTrack {
  return { target, at, ms, keyframes, easing };
}

export const scene: IntroScene = {
  poses: ['boyFace', 'girlFace', 'love'],
  slot: { x: 37, y: 320, w: 316, h: 170 },
  mount(canvas, ctx) {
    canvas.innerHTML = cyberScene(ctx);
    scene.names?.(canvas, ctx.names);
  },
  names(canvas, names) {
    const girl = canvas.querySelector('[data-name="girl"]');
    const boy = canvas.querySelector('[data-name="boy"]');
    if (girl) girl.textContent = names?.[0] ?? '';
    if (boy) boy.textContent = names?.[1] ?? '';
  },
  tracks: [
    track('.cy-line.cue', 90, 330, [
      { opacity: 1, clipPath: 'inset(0 100% 0 0)' }, { opacity: 1, clipPath: 'inset(0 0% 0 0)' },
    ], 'steps(20, end)'),
    track('.cy-slot', 0, 180, (i) => [{ opacity: i ? .25 : .7 }, { opacity: .82 }], OUT),
    track('.cy-boot-scan', 80, 890, [
      atTime(0, 0, 'translateY(0)'), atTime(.15, .9, 'translateY(24px)'), atTime(.88, .9, 'translateY(212px)'), atTime(1, 0, 'translateY(238px)'),
    ]),
    track('.cy-terminal', 900, 135, [{ opacity: 1 }, { opacity: 0 }], OUT),
    track('.cy-slot', 1010, 200, [{ opacity: .82 }, { opacity: 0 }], OUT),
    track('.cy-card', 990, 410, (i) => [
      atTime(0, .2, `translateX(${i ? 160 : -160}px) skewX(${i ? -10 : 10}deg)`),
      atTime(.45, 1, `translateX(${i ? 10 : -10}px) skewX(0)`),
      atTime(.51, .65, `translateX(${i ? -3 : 4}px) scaleY(.97)`), atTime(1, 1, 'none'),
    ], OUT),
    track('.cy-scan', 1100, 1420, [
      atTime(0, 1, 'translateY(0)'), atTime(.49, 1, 'translateY(155px)'), atTime(.53, .3, 'translateY(0)'), atTime(1, .65, 'translateY(155px)'),
    ]),
    track('.cy-match', 1940, 90, [{ opacity: 0 }, { opacity: 1 }], OUT),
    track('.cy-meter i', 2000, 560, [{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }], 'steps(12, end)'),
    track('.cy-card', 2690, 210, (i) => [
      atTime(0, 1, 'none'), atTime(.33, 1, `translateX(${i ? -46 : 46}px) skewX(-9deg) scaleY(.84)`),
      atTime(.63, .7, `translateX(${i ? -77 : 77}px) scale(.7,.27)`), atTime(1, 0, `translateX(${i ? -77 : 77}px) scale(.4,.05)`),
    ], CUT),
    track('.cy-match', 2740, 100, [{ opacity: 1 }, { opacity: 0 }]),
    track('.cy-slice', 2730, 390, (i) => [
      atTime(0, 0, 'translateX(-200px) scaleX(.4)'), atTime(.17, .44, `translateX(${57 - i * 73}px)`),
      atTime(.35, 0, 'translateX(0)'), atTime(.54, .55, `translateX(${46 - i * 39}px) scaleY(.44)`), atTime(.83, 0, 'translateX(0)'), { offset: 1, opacity: 0 },
    ], CUT),
    track('.cy-love', 2790, 280, [
      atTime(0, .55, 'translateX(17px) scaleY(.72)'), atTime(.27, 1, 'translateX(-7px) scaleY(.99)'),
      atTime(.49, .7, 'translateX(4px) scaleY(.98)'), atTime(.7, 1, 'none'), atTime(1, 1, 'none'),
    ], CUT),
    track('.cy-case', 3170, 260, [{ opacity: 1 }, { opacity: 0 }], SOFT),
    track('.cy-love', 3260, 340, [
      atTime(0, 1, 'none'), atTime(1, 1, 'translateY(248px) scale(.88)'),
    ], SOFT),
    track('.cy-platform', 3420, 180, [{ opacity: 0 }, { opacity: 1 }], SOFT),
  ],
  board(k) {
    return [
      track('.board', 3600, 600, [
        atTime(0, .85, `translateX(${-6 * k}px)`), atTime(.14, .13, `translateX(${2 * k}px)`), atTime(.28, 1, 'none'),
        atTime(.39, .14, `translateX(${4 * k}px)`), atTime(.58, 1, 'none'), atTime(1, 1, 'none'),
      ], CUT),
    ];
  },
  tick(canvas, ms) {
    const output = canvas.querySelector('.cy-match output');
    const count = Math.round(100 * Math.max(0, Math.min(1, (ms - 2000) / 560)));
    const value = `${String(count).padStart(2, '0')}%`;
    if (output && output.textContent !== value) output.textContent = value;
  },
};
