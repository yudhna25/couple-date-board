export const LOOM_STRETCH = 1.5;

export const LOOM = {
  moon: [0.05, 0.7],
  posts: [0.45, 1.25],
  beam: [1.0, 1.45],
  bar: [1.45, 1.8],
  finial: 1.2,
  thread0: 1.15,
  threadStep: 0.035,
  threadDur: 0.6,
  letGo: 2.05,
  strands: {
    trang: [2.15, 4.75],
    nang: [2.22, 5.5],
    chang: [2.29, 5.55],
    bang: [2.36, 5.7],
    trai: [2.43, 5.6],
    phai: [2.5, 5.75],
    ten: [2.57, 5.85],
    dauTrai: [8.55, 9.45],
    dauPhai: [8.59, 9.5],
    tabTrai: [8.63, 9.55],
    tabPhai: [8.67, 9.6],
  },
  passes: [
    [6.0, 6.5],
    [6.56, 7.0],
    [7.06, 7.46],
    [7.52, 7.89],
    [7.95, 8.35],
  ],
  form: [8.4, 9.25],
  fade: [8.5, 9.55],
  dissolve: [8.5, 9.15],
  amp: [8.85, 10.35],
  speed: [24, 40, 45, 60, 60],
  finale: [
    [5.4, 6.1],
    [5.4, 6.1],
    [5.4, 6.1],
    [9.45, 9.85],
    [9.45, 9.85],
  ],
  maxSpread: 12,
  feather: 0.34,
  end: 10.2,
} as const;

export interface LoomClock {
  t: number;
  lanes: [number, number, number, number, number];
  form: number;
  amp: number;
  shed: number;
  shedPass: number | null;
  fade: number;
}

const clamp01 = (v: number): number => Math.min(1, Math.max(0, v));
const easeInOut = (x: number): number => 0.5 - 0.5 * Math.cos(Math.PI * x);
const smooth = (a: number, b: number, t: number): number => {
  const x = clamp01((t - a) / (b - a));
  return x * x * (3 - 2 * x);
};

function shedAt(t: number): { shed: number; shedPass: number | null } {
  const passes = LOOM.passes;
  const first = passes[0][0];
  if (t < first - 0.12) return { shed: 0, shedPass: null };
  if (t < first) return { shed: easeInOut((t - (first - 0.12)) / 0.12), shedPass: 0 };
  for (let n = 0; n < passes.length; n++) {
    const sg = n % 2 ? -1 : 1;
    const b = passes[n][1];
    if (t < b) return { shed: sg, shedPass: n };
    const next = passes[n + 1];
    if (next && t < next[0]) {
      const f = easeInOut((t - b) / (next[0] - b));
      return { shed: sg * (1 - 2 * f), shedPass: f < 0.5 ? n : n + 1 };
    }
  }
  const lastN = passes.length - 1;
  const sg = lastN % 2 ? -1 : 1;
  const tail = clamp01((t - passes[lastN][1]) / 0.25);
  return { shed: sg * (1 - easeInOut(tail)), shedPass: tail < 1 ? lastN : null };
}

export function loomClock(t: number): LoomClock {
  const passes = LOOM.passes;
  const lanes: [number, number, number, number, number] = [
    easeInOut(clamp01((t - passes[0][0]) / (passes[0][1] - passes[0][0]))),
    easeInOut(clamp01((t - passes[1][0]) / (passes[1][1] - passes[1][0]))),
    easeInOut(clamp01((t - passes[2][0]) / (passes[2][1] - passes[2][0]))),
    easeInOut(clamp01((t - passes[3][0]) / (passes[3][1] - passes[3][0]))),
    easeInOut(clamp01((t - passes[4][0]) / (passes[4][1] - passes[4][0]))),
  ];
  const form = easeInOut(clamp01((t - LOOM.form[0]) / (LOOM.form[1] - LOOM.form[0])));
  const amp = easeInOut(clamp01((t - LOOM.amp[0]) / (LOOM.amp[1] - LOOM.amp[0])));
  const fade = 1 - smooth(LOOM.fade[0], LOOM.fade[1], t);
  const { shed, shedPass } = shedAt(t);
  return { t, lanes, form, amp, shed, shedPass, fade };
}
