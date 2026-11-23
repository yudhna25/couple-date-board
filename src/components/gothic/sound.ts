export type GothicSoundEvent =
  | 'pinKey' | 'pinOk' | 'pinBad' | 'error' | 'banner' | 'bloom' | 'reveal' | 'del' | 'snuff' | 'undo' | 'create'
  | 'bookOpen' | 'page' | 'press' | 'creak' | 'leaves' | 'dbl' | 'hug' | 'poke' | 'petal' | 'tab' | 'cloth'
  | 'tick' | 'swatch' | 'intro' | 'loomLaunch' | 'loomShimmer' | 'loomPass' | 'loomVelvet' | 'loomChrome';

export interface SoundPrefs { sound: boolean; music: boolean }
export type SoundHandle = { stop(at?: number): void };

const PREFS_KEY = 'gothic-sound-prefs';

export function readSoundPrefs(): SoundPrefs {
  try {
    const value = JSON.parse(localStorage.getItem(PREFS_KEY) ?? 'null');
    return { sound: value?.sound !== false, music: value?.music === true };
  } catch {
    return { sound: true, music: false };
  }
}

/**
 * Arms the audio unlock on the first user gestures. iOS Safari does not count touchstart/pointerdown as a
 * gesture that may start audio, only touchend, click and key presses; so pointerdown unlocks early on
 * desktop but the listeners stay until one of those real activations has run. Returns a remover.
 */
export function installAudioUnlock(target: Pick<Document, 'addEventListener' | 'removeEventListener'>, unlock: () => void): () => void {
  const passive = ['pointerdown'] as const;
  const activating = ['touchend', 'click', 'keydown'] as const;
  const onPassive = () => unlock();
  const onActivate = () => { unlock(); remove(); };
  function remove() {
    for (const type of passive) target.removeEventListener(type, onPassive, true);
    for (const type of activating) target.removeEventListener(type, onActivate, true);
  }
  for (const type of passive) target.addEventListener(type, onPassive, true);
  for (const type of activating) target.addEventListener(type, onActivate, true);
  return remove;
}

export function writeSoundPrefs(prefs: SoundPrefs): void {
  try { localStorage.setItem(PREFS_KEY, JSON.stringify(prefs)); } catch { /* Device storage is optional. */ }
}

const NOTE = {
  A2: 110, D3: 146.83, G3: 196, A3: 220, Bb3: 233.08, Cs4: 277.18, D4: 293.66, E4: 329.63,
  F4: 349.23, A4: 440, Bb4: 466.16, Cs5: 554.37, D5: 587.33, E5: 659.26, F5: 698.46,
  G5: 783.99, A5: 880, Bb5: 932.33, Cs6: 1108.73, D6: 1174.66, E6: 1318.51, F6: 1396.91, A6: 1760,
};
type Note = keyof typeof NOTE;
type Phrase = [Note, number][];

// CC0 recordings, cut and peak-normalised to -3 dBFS (public/sounds/gothic/CREDITS.md).
const FOLEY_GAIN = {
  page: 0.45, unfold: 0.35, wind: 0.38, match: 0.35, wick: 0.16,
  snuff: 0.35, creak: 0.35, leaves: 0.22, cloth: 0.45, bookshut: 0.45,
};
type FoleyName = keyof typeof FOLEY_GAIN;
const FOLEY_READY = Object.keys(FOLEY_GAIN) as FoleyName[];
const pick = <T>(items: readonly T[]): T => items[Math.floor(Math.random() * items.length)];

class Sound {
  readonly bus: GainNode;
  readonly mbus: GainNode;
  private buffers: Partial<Record<FoleyName, AudioBuffer>> = {};
  private pendingFoley?: AbortController;
  private whiteBuffer?: AudioBuffer;
  private last: Partial<Record<GothicSoundEvent, number>> = {};
  private mTimer?: ReturnType<typeof setInterval>;
  private mFade?: ReturnType<typeof setTimeout>;
  wick?: SoundHandle | void;
  music = false;

  constructor(readonly ctx: AudioContext) {
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -16;
    comp.knee.value = 8;
    comp.ratio.value = 5;
    comp.attack.value = 0.004;
    comp.release.value = 0.25;
    const master = ctx.createGain();
    master.gain.value = 0.9;
    comp.connect(master);
    master.connect(ctx.destination);
    const verb = ctx.createConvolver();
    this.buildHallAsync(ctx, verb);
    const wet = ctx.createGain();
    wet.gain.value = 0.5;
    verb.connect(wet);
    wet.connect(comp);
    const lane = (dry: number) => {
      const g = ctx.createGain(), d = ctx.createGain();
      d.gain.value = dry;
      g.connect(d);
      d.connect(comp);
      g.connect(verb);
      return g;
    };
    this.bus = lane(0.8);
    this.mbus = lane(0.55);
    this.mbus.gain.value = 0;
  }

  loadFoley(): void {
    if (this.pendingFoley) return;
    const missing = FOLEY_READY.filter((name) => !this.buffers[name]);
    if (!missing.length) return;
    const controller = this.pendingFoley = new AbortController();
    const { signal } = controller;
    void Promise.allSettled(missing.map(async (name) => {
      const response = await fetch(`/sounds/gothic/${name}.mp3`, { signal });
      if (!response.ok || signal.aborted) return;
      const bytes = await response.arrayBuffer();
      if (signal.aborted) return;
      const buffer = await this.ctx.decodeAudioData(bytes);
      if (!signal.aborted) this.buffers[name] = buffer;
    })).then(() => {
      if (this.pendingFoley === controller) this.pendingFoley = undefined;
    });
  }

  disableEffects(): void {
    this.bus.gain.value = 0;
    this.pendingFoley?.abort();
    this.pendingFoley = undefined;
    this.stopWick();
  }

  stopWick(at?: number): void {
    this.wick?.stop(at);
    this.wick = undefined;
  }

  // The stone hall: 3.2 s of noise that darkens as it decays, after a few early reflections.
  // Built in small slices off the first pointerdown gesture so scrolling never drops a frame.
  buildHallAsync(c: AudioContext, verb: ConvolverNode): void {
    const sr = c.sampleRate, len = Math.floor(sr * 3.2), pre = Math.floor(sr * 0.018);
    const b = c.createBuffer(2, len, sr);
    const CHUNK = 16_000;
    let ch = 0, i = pre, lp = 0;
    const step = () => {
      try {
        if (ch >= 2) {
          verb.buffer = b;
          return;
        }
        const d = b.getChannelData(ch);
        const end = Math.min(len, i + CHUNK);
        for (; i < end; i++) {
          const t = (i - pre) / sr, k = 0.5 + 0.45 * Math.min(1, t / 2.4);
          lp += (1 - k) * (Math.random() * 2 - 1 - lp);
          d[i] = lp * Math.exp(-t * 2.15);
        }
        if (i >= len) {
          [0.011, 0.023, 0.037, 0.052, 0.071].forEach((s, j) => {
            const idx = pre + Math.floor((s + ch * 0.003) * sr);
            if (idx < len) d[idx] += (0.6 - j * 0.09) * (j % 2 ? -1 : 1);
          });
          ch++;
          i = pre;
          lp = 0;
        }
        setTimeout(step, 16);
      } catch { /* AudioContext closed or unavailable. */ }
    };
    setTimeout(step, 250);
  }

  white(): AudioBuffer {
    if (!this.whiteBuffer) {
      const n = this.ctx.sampleRate;
      const b = this.ctx.createBuffer(1, n, n), d = b.getChannelData(0);
      for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
      this.whiteBuffer = b;
    }
    return this.whiteBuffer;
  }

  env(g: GainNode, t: number, v: number, a: number, d: number): void {
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(v, t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
  }

  // A music-box tine: fundamental, clamped-bar overtones and a tiny pluck.
  box(n: Note | number, t: number, v = 0.14, { dest = this.bus, len = 1 }: { dest?: AudioNode; len?: number } = {}): void {
    const c = this.ctx, f = (typeof n === 'number' ? n : NOTE[n]) * (1 + (Math.random() - 0.5) * 0.006);
    [[1, 1, 1.8], [2, 0.07, 0.9], [6.27, 0.2, 0.22], [17.55, 0.05, 0.07]].forEach(([m, a, d]) => {
      if (f * m > 15000) return;
      const o = c.createOscillator(), g = c.createGain();
      o.frequency.value = f * m;
      this.env(g, t, a * v, 0.002, d * len);
      o.connect(g);
      g.connect(dest);
      o.start(t);
      o.stop(t + d * len + 0.05);
    });
    this.noise(t, 0.012, { f: 5200, q: 1.2, v: v * 0.35, dest });
  }

  // Hum, prime, minor-third tierce, quint, nominal and the upper partials, slightly beating.
  bell(n: Note, t: number, v = 0.07, dest: AudioNode = this.bus): void {
    const c = this.ctx, f = NOTE[n], lp = c.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 3600;
    lp.connect(dest);
    const partials = [
      [0.5, 0.5, 6], [0.502, 0.3, 6.5], [1, 0.55, 4.2], [1.003, 0.3, 4],
      [1.2, 0.42, 3.2], [1.5, 0.2, 2.6], [2, 0.5, 2.6], [2.5, 0.12, 1.6],
      [2.67, 0.1, 1.4], [3, 0.12, 1.2], [4.07, 0.06, 0.8],
    ];
    for (const [m, a, d] of partials) {
      const o = c.createOscillator(), g = c.createGain();
      o.frequency.value = f * m;
      this.env(g, t, a * v, 0.004, d);
      o.connect(g);
      g.connect(lp);
      o.start(t);
      o.stop(t + d + 0.05);
    }
    this.noise(t, 0.05, { f: 2400, q: 0.6, v: v * 0.5, dest });
  }

  noise(
    t: number, dur: number,
    { f = 3000, q = 0.8, type = 'bandpass', v = 0.1, a = 0.002, dest = this.bus, sweep = 0 }: {
      f?: number; q?: number; type?: BiquadFilterType; v?: number; a?: number; dest?: AudioNode; sweep?: number;
    } = {},
  ): void {
    const c = this.ctx, s = c.createBufferSource(), fl = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.white();
    s.loop = true;
    fl.type = type;
    fl.frequency.setValueAtTime(f, t);
    fl.Q.value = q;
    if (sweep) fl.frequency.exponentialRampToValueAtTime(f * sweep, t + a + dur);
    this.env(g, t, v, a, dur);
    s.connect(fl);
    fl.connect(g);
    g.connect(dest);
    s.start(t, Math.random() * 0.5);
    s.stop(t + a + dur + 0.05);
  }

  // Paper, petals and leaves use many tiny grains of filtered noise.
  grains(t: number, dur: number, n: number, lo: number, hi: number, v: number, dest: AudioNode = this.bus): void {
    for (let i = 0; i < n; i++) {
      this.noise(t + Math.random() * dur, 0.015 + Math.random() * 0.05, {
        f: lo + Math.random() * (hi - lo), q: 1.4, v: v * (0.4 + Math.random() * 0.6), dest,
      });
    }
  }

  thud(t: number, v = 0.3, dest: AudioNode = this.bus): void {
    const c = this.ctx, o = c.createOscillator(), g = c.createGain();
    o.frequency.setValueAtTime(110, t);
    o.frequency.exponentialRampToValueAtTime(46, t + 0.22);
    this.env(g, t, v, 0.004, 0.3);
    o.connect(g);
    g.connect(dest);
    o.start(t);
    o.stop(t + 0.36);
    this.noise(t, 0.07, { type: 'lowpass', f: 1400, v: v * 0.4, dest });
  }

  foley(
    name: FoleyName, t: number,
    { v = 1, rate = 1, loop = false, dest = this.bus }: { v?: number; rate?: number; loop?: boolean; dest?: AudioNode } = {},
  ): SoundHandle | void {
    const b = this.buffers[name];
    if (!b) return fake[name].call(this, t, v, rate, dest);
    const c = this.ctx, s = c.createBufferSource(), g = c.createGain();
    s.buffer = b;
    s.loop = loop;
    s.playbackRate.value = rate * (1 + (Math.random() - 0.5) * 0.04);
    g.gain.value = v * FOLEY_GAIN[name] * (0.9 + Math.random() * 0.2);
    s.connect(g);
    g.connect(dest);
    s.start(t);
    return {
      stop(at = c.currentTime) {
        g.gain.setTargetAtTime(0, at, 0.05);
        s.stop(at + 0.3);
      },
    };
  }

  arp(notes: Note[], t: number, step: number, v: number, dest: AudioNode = this.bus): void {
    notes.forEach((n, i) => this.box(n, t + i * step, v, { dest }));
  }

  play(name: GothicSoundEvent, ...args: number[]): SoundHandle | null {
    const now = performance.now(), previous = this.last[name];
    if (previous !== undefined && now - previous < 60) return null;
    this.last[name] = now;
    try {
      return ev[name].call(this, this.ctx.currentTime + 0.01, ...args) ?? null;
    } catch {
      return null;
    }
  }

  // Background waltz: bass on one, soft chord notes on two and three, and variations on the motif.
  startMusic(): void {
    const c = this.ctx;
    this.music = true;
    this.mbus.gain.cancelScheduledValues(c.currentTime);
    this.mbus.gain.setTargetAtTime(0.55, c.currentTime, 0.8);
    clearTimeout(this.mFade);
    if (this.mTimer !== undefined) return;
    const beat = 60 / 84;
    const CH = {
      Dm: ['D3', 'F4', 'A4', ['D5', 'F5', 'A5']],
      A: ['A2', 'Cs4', 'E4', ['Cs5', 'E5', 'A5']],
      Gm: ['G3', 'Bb3', 'D4', ['D5', 'G5', 'Bb5']],
      Bb: ['Bb3', 'D4', 'F4', ['D5', 'F5', 'Bb5']],
    } satisfies Record<string, [Note, Note, Note, Note[]]>;
    type Chord = keyof typeof CH;
    const A: [Chord, Phrase][] = [
      ['Dm', [['A4', 0], ['D5', 1], ['F5', 2]]],
      ['A', [['E5', 0], ['D5', 2]]],
      ['A', [['Cs5', 0], ['D5', 1], ['E5', 2]]],
      ['Dm', [['D5', 0]]],
    ];
    const B: Chord[] = ['Gm', 'Dm', 'Bb', 'A'];
    let next = c.currentTime + 0.15, bar = 0;
    const schedule = () => {
      if (document.hidden || c.state !== 'running') return;
      while (next < c.currentTime + 0.6) {
        const i = bar % 8;
        const [ch, mel]: [Chord, Phrase] = i < 4
          ? A[i]
          : [B[i - 4], pick([[0, 1, 2], [0, 2], [0, 1], [0]]).map((b) => [pick(CH[B[i - 4]][3]), b])];
        const [bass, p1, p2] = CH[ch], d = this.mbus;
        this.box(bass, next, 0.11, { dest: d, len: 1.4 });
        [1, 2].forEach((b) => {
          this.box(p1, next + b * beat, 0.035, { dest: d, len: 0.6 });
          this.box(p2, next + b * beat, 0.03, { dest: d, len: 0.6 });
        });
        const up = bar % 16 >= 8 && i < 4 ? 2 : 1;
        mel.forEach(([n, b]) => {
          const f = NOTE[n] * up;
          if (b === 0 && Math.random() < 0.25) this.box(f * 1.1225, next - 0.07, 0.04, { dest: d, len: 0.3 });
          this.box(f, next + b * beat, 0.09, { dest: d });
        });
        next += 3 * beat;
        bar++;
      }
    };
    schedule();
    this.mTimer = setInterval(schedule, 120);
  }

  stopMusic(): void {
    this.music = false;
    this.mbus.gain.cancelScheduledValues(this.ctx.currentTime);
    this.mbus.gain.setTargetAtTime(0, this.ctx.currentTime, 0.25);
    this.mFade = setTimeout(() => {
      clearInterval(this.mTimer);
      this.mTimer = undefined;
    }, 1500);
  }
}

// Synthesised stand-ins while the recordings are loading or unavailable.
const fake: Record<FoleyName, (this: Sound, t: number, v: number, rate: number, dest: AudioNode) => SoundHandle | void> = {
  page(t, v, _rate, dest) {
    this.grains(t, 0.3, 14, 1600, 4800, v * 0.34, dest);
    this.noise(t + 0.04, 0.26, { f: 1200, q: 0.5, v: v * 0.12, a: 0.06, sweep: 2.4, dest });
  },
  unfold(t, v, _rate, dest) { this.grains(t, 0.55, 22, 2000, 6500, v * 0.2, dest); },
  leaves(t, v, _rate, dest) { this.grains(t, 0.6, 18, 2600, 7500, v * 0.12, dest); },
  cloth(t, v, _rate, dest) { this.noise(t, 0.3, { f: 700, q: 0.7, v: v * 0.22, a: 0.12, sweep: 2, dest }); },
  match(t, v, _rate, dest) {
    this.grains(t, 0.12, 8, 3000, 7500, v * 0.3, dest);
    this.noise(t + 0.1, 0.6, { type: 'lowpass', f: 900, v: v * 0.25, a: 0.05, dest });
  },
  snuff(t, v, _rate, dest) { this.noise(t, 0.35, { type: 'lowpass', f: 1300, v: v * 0.3, a: 0.02, sweep: 0.4, dest }); },
  bookshut(t, v, _rate, dest) { this.thud(t, v * 0.45, dest); },
  creak(t, v, rate, dest) {
    const c = this.ctx, o = c.createOscillator(), bp = c.createBiquadFilter(), g = c.createGain();
    o.type = 'sawtooth';
    bp.type = 'bandpass';
    bp.frequency.value = 950 * rate;
    bp.Q.value = 9;
    const f0 = 70 * rate;
    o.frequency.setValueAtTime(f0, t);
    for (let k = 1; k <= 8; k++) o.frequency.setValueAtTime(f0 * (0.8 + Math.random() * 0.5), t + k * 0.045);
    this.env(g, t, v * 1.5, 0.05, 0.4);
    o.connect(bp);
    bp.connect(g);
    g.connect(dest);
    o.start(t);
    o.stop(t + 0.5);
  },
  wind(t, v, _rate, dest) {
    const c = this.ctx, s = c.createBufferSource(), lp = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.white();
    s.loop = true;
    lp.type = 'lowpass';
    lp.Q.value = 3;
    lp.frequency.setValueAtTime(320, t);
    lp.frequency.linearRampToValueAtTime(620, t + 2.4);
    lp.frequency.linearRampToValueAtTime(380, t + 5.6);
    lp.frequency.linearRampToValueAtTime(540, t + 8.2);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(v * 0.16, t + 1.2);
    g.gain.linearRampToValueAtTime(v * 0.12, t + 6.5);
    g.gain.linearRampToValueAtTime(0, t + 9.8);
    s.connect(lp);
    lp.connect(g);
    g.connect(dest);
    s.start(t);
    s.stop(t + 10.0);
    return {
      stop(at = c.currentTime) {
        g.gain.setTargetAtTime(0, at, 0.08);
        try { s.stop(at + 0.3); } catch { /* Already stopped. */ }
      },
    };
  },
  wick(t, v) {
    const c = this.ctx;
    let stopAt = Infinity;
    const pop = () => {
      if (c.currentTime >= stopAt) return;
      if (!document.hidden && c.state === 'running' && c.currentTime >= t) {
        this.noise(c.currentTime, 0.006, { f: 2500 + Math.random() * 3000, q: 2, v: v * (0.05 + Math.random() * 0.08) });
      }
      timer = setTimeout(pop, 90 + Math.random() * 420);
    };
    let timer = setTimeout(pop, Math.max(0, (t - c.currentTime) * 1000));
    return { stop(at = c.currentTime) { stopAt = at; if (at <= c.currentTime) clearTimeout(timer); } };
  },
};

const ev: Record<GothicSoundEvent, (this: Sound, t: number, ...args: number[]) => SoundHandle | void> = {
  pinKey(t, i) { this.box((['A4', 'D5', 'F5', 'E5'] as const)[i] || 'D5', t, 0.16); },
  pinOk(t) {
    const notes: Phrase = [['D5', 0], ['Cs5', 0.3], ['D5', 0.55], ['E5', 0.8], ['D5', 1.12]];
    notes.forEach(([n, at]) => this.box(n, t + at, 0.15));
    this.box('D3', t + 1.12, 0.12, { len: 1.6 });
    this.box('A3', t + 1.12, 0.06, { len: 1.4 });
    this.bell('D4', t + 1.12, 0.06);
    this.foley('match', t + 0.95, { v: 0.7 });
  },
  pinBad(t) {
    this.thud(t, 0.28);
    this.box('E5', t + 0.02, 0.07, { len: 0.18 });
    this.box('F5', t + 0.02, 0.07, { len: 0.18 });
  },
  error(t) { this.thud(t, 0.18); },
  banner(t) {
    this.bell('D4', t, 0.07);
    this.arp(['D4', 'F4', 'A4', 'D5'], t + 0.08, 0.12, 0.1);
    if (this.music) {
      this.mbus.gain.setTargetAtTime(0.2, t, 0.1);
      this.mbus.gain.setTargetAtTime(0.55, t + 2.6, 0.6);
    }
  },
  bloom(t) { this.arp(pick<Note[]>([['D5', 'F5', 'A5'], ['A4', 'D5', 'F5'], ['F5', 'A5', 'D6']]), t, 0.075, 0.11); },
  reveal(t) {
    this.foley('creak', t, { v: 0.8, rate: 1.2 });
    this.foley('unfold', t + 0.3, { v: 0.8 });
    this.bell('A4', t + 0.45, 0.05);
    this.arp(['D5', 'F5', 'A5', 'D6'], t + 0.5, 0.09, 0.08);
  },
  del(t, silentMatch = 0) {
    if (!silentMatch) this.foley('match', t, { v: 0.8 });
    this.wick?.stop(t);
    this.wick = this.foley('wick', t + (silentMatch ? 0 : 0.5), { v: 1, loop: true });
  },
  snuff(t) {
    this.stopWick(t);
    this.foley('snuff', t, { v: 0.8 });
  },
  undo(t, extinguish = 1) {
    if (extinguish) this.stopWick(t);
    ev.bloom.call(this, t + 0.25);
  },
  create(t) {
    this.foley('match', t, { v: 0.7 });
    this.foley('creak', t + 0.45, { v: 0.7, rate: 0.85 });
    ev.bloom.call(this, t + 1.15);
  },
  bookOpen(t) {
    this.foley('page', t, { v: 0.9, rate: 0.8 });
    this.box('D4', t + 0.5, 0.05, { len: 1.4 });
  },
  page(t) { this.foley('page', t, { v: 0.9, rate: 0.95 + Math.random() * 0.1 }); },
  press(t) {
    this.foley('bookshut', t, { v: 0.9 });
    this.box('D5', t + 0.05, 0.09);
    this.box('A4', t + 0.05, 0.06);
  },
  creak(t, k = 1) { this.foley('creak', t, { v: 0.5 + 0.5 * k, rate: 0.85 + 0.3 * k }); },
  leaves(t) { this.foley('leaves', t, { v: 0.8 }); },
  dbl(t) {
    this.arp(pick<Note[]>([['A5', 'F5', 'D5'], ['D6', 'A5', 'F5']]), t, 0.05, 0.08);
    this.foley('leaves', t, { v: 0.6 });
  },
  hug(t) {
    this.foley('cloth', t, { v: 0.9 });
    this.box('D5', t + 1.0, 0.1);
    this.box('F5', t + 1.0, 0.09);
  },
  poke(t) { this.box(pick<Note>(['A5', 'D6', 'E6', 'F6', 'Cs6']), t, 0.09, { len: 0.7 }); },
  petal(t) { this.box('D6', t, 0.05, { len: 0.8 }); },
  tab(t, i) { this.box((['D5', 'E5', 'F5', 'A5', 'D6'] as const)[i] || 'D5', t, 0.06, { len: 0.8 }); },
  cloth(t) { this.foley('cloth', t, { v: 0.7 }); },
  tick(t, i) { this.box((['D5', 'E5', 'F5', 'G5', 'A5'] as const)[i] || 'A5', t, 0.08, { len: 0.6 }); },
  swatch(t) {
    this.box('A5', t, 0.06);
    this.box('D6', t + 0.06, 0.05);
  },
  intro(t, k = 1) {
    const stretch = k > 0 ? k : 1;
    const c = this.ctx, g = c.createGain();
    g.connect(this.bus);
    const wind = this.foley('wind', t, { v: 0.9, loop: true, dest: g });
    // Soft crystal chimes as motes drift out of the moon to raise the loom.
    ([['D6', 0.35, 0.032], ['A5', 0.72, 0.036], ['F6', 1.12, 0.03], ['E6', 1.5, 0.028]] as const).forEach(
      ([n, at, v]) => this.box(n, t + at * stretch, v, { dest: g, len: 0.7 }),
    );
    const beat = 0.95 * stretch;
    const motif: Phrase = [['A4', 0], ['D5', 1], ['F5', 2], ['E5', 3], ['D5', 5], ['Cs5', 6], ['D5', 7], ['E5', 8], ['D5', 9]];
    motif.forEach(([n, b]) => this.box(n, t + 0.6 * stretch + b * beat, 0.13, { dest: g }));
    // Low chord when the ribbon turns to velvet at beat 8.4 s.
    this.box('D3', t + 8.4 * stretch, 0.1, { dest: g, len: 1.6 });
    this.box('A3', t + 8.4 * stretch, 0.055, { dest: g, len: 1.4 });
    this.box('D4', t + 8.4 * stretch, 0.05, { dest: g, len: 1.4 });
    // Fade the bed out cleanly after the intro end if not stopped earlier.
    g.gain.setValueAtTime(1, t);
    g.gain.setTargetAtTime(0, t + 9.9 * stretch, 0.15);
    let stopped = false;
    return {
      stop(at = c.currentTime) {
        if (stopped) return;
        stopped = true;
        g.gain.setTargetAtTime(0, at, 0.12);
        try { wind?.stop(at); } catch { /* Already stopped. */ }
      },
    };
  },
  loomLaunch(t, i = 0) {
    const notes: readonly Note[] = ['D4', 'F4', 'A4', 'D5', 'F5', 'A5', 'D6'];
    const idx = Math.max(0, Math.min(notes.length - 1, Math.floor(i)));
    this.box(notes[idx], t, 0.1, { len: 0.9 });
  },
  loomShimmer(t) {
    const c = this.ctx, g = c.createGain();
    g.connect(this.bus);
    let stopped = false;
    const glint = (at: number) => {
      this.noise(at, 0.06, { f: 4800 + Math.random() * 2600, q: 3.5, v: 0.018, a: 0.015, dest: g });
    };
    glint(t);
    const pulse = () => {
      if (stopped) return;
      if (!document.hidden && c.state === 'running' && this.bus.gain.value > 0) {
        glint(c.currentTime);
      }
      timer = setTimeout(pulse, 110 + Math.random() * 140);
    };
    let timer = setTimeout(pulse, 120);
    return {
      stop(at = c.currentTime) {
        if (stopped) return;
        stopped = true;
        clearTimeout(timer);
        g.gain.setTargetAtTime(0, at, 0.05);
      },
    };
  },
  loomPass(t, i = 0) {
    const idx = Math.max(0, Math.min(4, Math.floor(i)));
    this.noise(t, 0.32, { f: 900 + idx * 240, q: 1.6, v: 0.065, a: 0.06, sweep: 1.45 });
    const notes: readonly Note[] = ['D5', 'E5', 'F5', 'A5', 'D6'];
    this.box(notes[idx], t + 0.04, 0.035, { len: 0.4 });
  },
  loomVelvet(t) {
    this.bell('D4', t, 0.075);
  },
  loomChrome(t) {
    const chimes: readonly [Note, number, number][] = [
      ['A6', 0, 0.06],
      ['F6', 0.24, 0.052],
      ['E6', 0.5, 0.044],
      ['D6', 0.78, 0.036],
      ['A5', 1.04, 0.028],
      ['D5', 1.3, 0.022],
    ];
    for (const [note, at, v] of chimes) {
      this.box(note, t + at, v, { len: 0.7 });
    }
  },
};

let prefs: SoundPrefs | undefined;
let engine: Sound | undefined;
let unlocked = false;
// False while another world is showing: the music box and every cue fall silent there.
let worldActive = true;

function currentPrefs(): SoundPrefs {
  return prefs ??= readSoundPrefs();
}

function syncAudio(): void {
  if (!unlocked) return;
  const { sound, music } = currentPrefs();
  try {
    if (!sound) engine?.disableEffects();
    if ((!music || !worldActive) && engine?.music) engine.stopMusic();
    if (!worldActive) {
      engine?.stopWick();
      void engine?.ctx.suspend().catch(() => {});
      return;
    }
    if (document.hidden) {
      void engine?.ctx.suspend().catch(() => {});
      return;
    }
    if (!sound && !music) return;
    if (!engine) {
      const browser = window as Window & { webkitAudioContext?: typeof AudioContext };
      const Context = (typeof AudioContext !== 'undefined' ? AudioContext : undefined) ?? browser.webkitAudioContext;
      if (!Context) return;
      try {
        const session = (navigator as Navigator & { audioSession?: { type: string } }).audioSession;
        // 'playback' keeps playing with the iPhone silent switch on (Jue, 23/11); 'ambient' was muted by it.
        if (session) session.type = 'playback';
      } catch { /* Older Safari may reject audioSession writes. */ }
      engine = new Sound(new Context());
    }
    engine.bus.gain.value = sound ? 1 : 0;
    void engine.ctx.resume().catch(() => {});
    if (sound) engine.loadFoley();
    if (music && !engine.music) engine.startMusic();
  } catch { /* Audio is optional on browsers where Web Audio cannot start. */ }
}

export const gothicSound = {
  play(event: GothicSoundEvent, ...args: number[]): SoundHandle | null {
    if (!engine || !worldActive || !currentPrefs().sound || document.hidden) return null;
    return engine.play(event, ...args);
  },
  stopWick(): void {
    engine?.stopWick();
  },
  setEnabled(on: boolean): void {
    currentPrefs().sound = on;
    syncAudio();
  },
  setMusic(on: boolean): void {
    currentPrefs().music = on;
    syncAudio();
  },
  setWorldActive(on: boolean): void {
    worldActive = on;
    syncAudio();
  },
  unlock(): void {
    if (typeof window === 'undefined' || typeof document === 'undefined') return;
    if (!unlocked) {
      document.addEventListener('visibilitychange', syncAudio);
      unlocked = true;
    }
    syncAudio();
  },
};
