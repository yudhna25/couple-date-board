/* Gothic world, mock v2: every effect from spec §7 running for real. Plain script, GSAP from cdnjs. */
(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const html = document.documentElement;
  const mq = matchMedia('(prefers-reduced-motion: reduce)');
  const RM = () => html.classList.contains('rm') || mq.matches;
  const buzz = (p) => { try { if (navigator.vibrate) navigator.vibrate(p); } catch (_) { /* not allowed here */ } };
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const rnd = (a, b) => a + Math.random() * (b - a);
  if (typeof gsap === 'undefined') {
    document.querySelector('.doc-head p').textContent = 'Không tải được thư viện chuyển động (GSAP). Tải lại trang để thử lại.';
    return;
  }
  gsap.defaults({ ease: 'expo.out' });

  const device = $('#device'), wrap = $('#device-wrap'), app = $('#app');
  const scale = () => (device.getBoundingClientRect().width / device.offsetWidth) || 1;
  /** client point → app-local px (undoes the desktop scale) */
  const toApp = (cx, cy) => { const r = app.getBoundingClientRect(), s = scale(); return [(cx - r.left) / s, (cy - r.top) / s]; };
  const centerOf = (el) => { const r = el.getBoundingClientRect(); return toApp(r.left + r.width / 2, r.top + r.height / 2); };

  /* ---------------- drawing helpers ---------------- */
  /** A stem along fn(t) with small thorns every few steps, as one path so a dash draws stem and thorns in order. */
  function thornPath(fn, { steps = 60, every = 7, len = 4.5, start = 3 } = {}) {
    let prev = fn(0), side = 1;
    let d = `M${prev[0].toFixed(1)} ${prev[1].toFixed(1)}`;
    for (let i = 1; i <= steps; i++) {
      const t = i / steps, p = fn(t);
      d += `L${p[0].toFixed(1)} ${p[1].toFixed(1)}`;
      if (i >= start && i % every === 0 && i < steps - 1) {
        let tx = p[0] - prev[0], ty = p[1] - prev[1];
        const m = Math.hypot(tx, ty) || 1; tx /= m; ty /= m;
        const nx = -ty * side, ny = tx * side;
        const tip = [p[0] + nx * len - tx * len * 0.6, p[1] + ny * len - ty * len * 0.6];
        d += `L${tip[0].toFixed(1)} ${tip[1].toFixed(1)}L${p[0].toFixed(1)} ${p[1].toFixed(1)}`;
        side = -side;
      }
      prev = p;
    }
    return d;
  }
  const wave = (a, b, amp = 4, waves = 1.5, ph = 0) => (t) => {
    const dx = b[0] - a[0], dy = b[1] - a[1], m = Math.hypot(dx, dy) || 1, s = amp * Math.sin(t * Math.PI * 2 * waves + ph);
    return [a[0] + dx * t - (dy / m) * s, a[1] + dy * t + (dx / m) * s];
  };
  const arch = (cx, base, w, h) => (t) => [cx - (w / 2) * Math.cos(Math.PI * t), base - h * Math.pow(Math.sin(Math.PI * t), 0.62)];
  const circ = (cx, cy, r, ph = -Math.PI / 2, sq = 1) => (t) => [cx + r * Math.cos(ph + t * Math.PI * 2), cy + r * sq * Math.sin(ph + t * Math.PI * 2)];
  const coil = (cx, cy, r0, r1, turns) => (t) => { const a = -Math.PI / 2 + t * turns * Math.PI * 2, r = r0 + (r1 - r0) * t; return [cx + r * Math.cos(a), cy + r * 0.86 * Math.sin(a)]; };
  const quad = (a, c, b) => (t) => [(1 - t) ** 2 * a[0] + 2 * (1 - t) * t * c[0] + t * t * b[0], (1 - t) ** 2 * a[1] + 2 * (1 - t) * t * c[1] + t * t * b[1]];
  const rectLoop = (w, h, i) => (t) => {
    const W = w - 2 * i, H = h - 2 * i, P = 2 * (W + H); let s = t * P;
    if (s < W) return [i + s, i]; s -= W;
    if (s < H) return [i + W, i + s]; s -= H;
    if (s < W) return [i + W - s, i + H]; s -= W;
    return [i, i + H - s];
  };

  /** Prepare a path for drawing; returns its length. */
  function prime(path, shown = false) {
    const L = path.getTotalLength();
    path.style.strokeDasharray = `${L} ${L}`;
    path.style.strokeDashoffset = shown ? 0 : L;
    return L;
  }
  function drawIn(path, dur = 0.8, delay = 0, ease = 'power2.inOut') {
    prime(path);
    if (RM()) { gsap.set(path, { strokeDashoffset: 0 }); return gsap.fromTo(path, { opacity: 0 }, { opacity: 1, duration: 0.2, delay }); }
    return gsap.to(path, { strokeDashoffset: 0, duration: dur, delay, ease });
  }
  function drawOut(path, dur = 0.8, delay = 0) {
    const L = path.getTotalLength();
    if (RM()) return gsap.to(path, { opacity: 0, duration: 0.2, delay });
    path.style.strokeDasharray = `${L} ${L}`;
    return gsap.fromTo(path, { strokeDashoffset: 0 }, { strokeDashoffset: -L, duration: dur, delay, ease: 'power2.in' });
  }

  /* ---------------- the rose ---------------- */
  const PETAL = 'M0 0C-6.5-2-8.4-10.5-2.8-13.6C-1-14.5 1-14.5 2.8-13.6C8.4-10.5 6.5-2 0 0Z';
  function roseInner({ stem = true } = {}) {
    const ring = (n, s, rot, cls) => Array.from({ length: n }, (_, i) => `<path class="p ${cls}" d="${PETAL}" transform="rotate(${rot + (i * 360) / n}) scale(${s})"/>`).join('');
    return '<g class="r-glow"><circle cx="0" cy="-4" r="17"/></g>'
      + (stem ? '<path class="stem" d="M0 6C1 11-1 15 .5 21M.4 13.5l3.4-2.2M-.2 17.6l-3-1.6"/>' : '')
      + '<g class="r-bud"><path class="s" d="M-4.5 2.5C-7 0-7.5-3-9.5-4.5M4.5 2.5C7 0 7.5-3 9.5-4.5"/><path class="p" d="M0-12.5C4.2-8.4 6-4.3 6-.8A6 6 0 0 1-6-.8C-6-4.3-4.2-8.4 0-12.5Z"/><path class="s" d="M0-12.5C-1.6-7-1-2.6 2 1.2"/></g>'
      + `<g class="r-open" transform="translate(0 -4)"><g class="ring-o">${ring(5, 1, 0, 'o')}</g><g class="ring-m">${ring(3, 0.74, 36, 'm')}</g><g class="ring-i"><circle class="p" r="6.4"/></g><path class="r-core" d="M.2.3C1.7-.2 2.2 1.9.6 2.7-1.8 3.9-3.8.9-2.6-1.6-1.3-4.4 3-4.8 4.5-1.9 5.9.9 4.2 4.9.8 5.6"/></g>`;
  }
  const roseSVG = (state, cls = '', opts) => `<svg class="rose ${cls}" viewBox="-20 -22 40 44" data-state="${state}" aria-hidden="true">${roseInner(opts)}</svg>`;

  /** Bud (or lit rose) opens layer by layer. */
  function bloom(svg, to = 'open') {
    const bud = $('.r-bud', svg), ri = $('.ring-i', svg), rm = $('.ring-m', svg), ro = $('.ring-o', svg), core = $('.r-core', svg);
    const from = svg.dataset.state;
    svg.dataset.state = to;
    if (RM()) return gsap.fromTo($('.r-open', svg), { opacity: 0 }, { opacity: 1, duration: 0.2 });
    const o = { transformOrigin: '50% 50%', smoothOrigin: false };
    const tl = gsap.timeline();
    if (from === 'bud' || from === 'bud-lit') {
      tl.fromTo(bud, { opacity: 1 }, { scaleY: 0.3, scaleX: 1.25, opacity: 0, transformOrigin: '50% 100%', smoothOrigin: false, duration: 0.28, ease: 'power2.in' }, 0)
        .fromTo(ri, { scale: 0.15, rotation: -70, opacity: 0 }, { scale: 1, rotation: 0, opacity: 1, duration: 0.7, ...o }, 0.12)
        .fromTo(rm, { scale: 0.2, rotation: -50, opacity: 0 }, { scale: 1, rotation: 0, opacity: 1, duration: 0.8, ...o }, 0.22)
        .fromTo(ro, { scale: 0.25, rotation: -35, opacity: 0 }, { scale: 1, rotation: 0, opacity: 1, duration: 0.9, ...o }, 0.32)
        .fromTo(core, { scale: 0, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.6, ...o }, 0.3)
        .add(() => gsap.set(bud, { clearProps: 'all' }));
    } else {
      // an open rose opening fully: the outer petals spread, then settle
      tl.fromTo([ro, rm], { scale: 1 }, { scale: 1.16, rotation: 8, duration: 0.45, ease: 'power2.out', ...o })
        .to([ro, rm], { scale: 1, rotation: 0, duration: 0.8, ...o })
        .fromTo(core, { rotation: -90 }, { rotation: 0, duration: 1, ...o }, 0);
    }
    return tl;
  }
  function wither(svg) {
    if (RM()) return gsap.to(svg, { opacity: 0.2, duration: 0.2 });
    const tl = gsap.timeline();
    tl.to($$('.r-open .p', svg), { fill: '#000', stroke: '#5a5a5a', duration: 0.3, ease: 'none' })
      .to($('.r-open', svg), { rotation: 32, y: 3, transformOrigin: '50% 100%', smoothOrigin: false, duration: 0.45, ease: 'power2.in' }, 0.05)
      .to(svg, { opacity: 0.15, duration: 0.3, ease: 'power1.in' }, 0.2);
    return tl;
  }
  function revive(svg) {
    gsap.set(svg, { clearProps: 'opacity' });
    gsap.set($('.r-open', svg), { rotation: 0, y: 0 });
    gsap.set($$('.r-open .p', svg), { clearProps: 'fill,stroke' });
    svg.dataset.state = 'bud';
    return bloom(svg, 'open');
  }

  /* ---------------- sound: a music box in a stone hall (spec 7.5) ----------------
     Everything pitched is synthesised in D minor around one waltz motif. Recorded foley
     (paper, candle, thorn creak, cloth, wind) plays from sounds/<name>.mp3 once a name is
     listed in FOLEY_READY; until then each name has a synthesised stand-in below. */
  const NOTE = { A2: 110, D3: 146.83, G3: 196, A3: 220, Bb3: 233.08, Cs4: 277.18, D4: 293.66, E4: 329.63, F4: 349.23, A4: 440, Bb4: 466.16, Cs5: 554.37, D5: 587.33, E5: 659.26, F5: 698.46, G5: 783.99, A5: 880, Bb5: 932.33, Cs6: 1108.73, D6: 1174.66, E6: 1318.51, F6: 1396.91, A6: 1760 };
  // CC0 recordings from BigSoundBank, cut and peak-normalised to -3 dBFS (sounds/CREDITS.md)
  const FOLEY_READY = ['page', 'unfold', 'wind', 'match', 'wick', 'snuff', 'creak', 'leaves', 'cloth', 'bookshut'];
  const FOLEY_GAIN = { page: 0.45, unfold: 0.35, wind: 0.38, match: 0.35, wick: 0.16, snuff: 0.35, creak: 0.35, leaves: 0.22, cloth: 0.45, bookshut: 0.45 };
  const pick = (a) => a[Math.floor(Math.random() * a.length)];
  const Sound = {
    on: true, music: false, ctx: null, bus: null, mbus: null, buffers: {}, last: {}, wick: null, mTimer: 0,
    ac() {
      if (!this.ctx) {
        const C = window.AudioContext || window.webkitAudioContext; if (!C) return null;
        try { if (navigator.audioSession) navigator.audioSession.type = 'ambient'; } catch (_) { /* older Safari */ }
        const c = this.ctx = new C();
        const comp = c.createDynamicsCompressor();
        comp.threshold.value = -16; comp.knee.value = 8; comp.ratio.value = 5; comp.attack.value = 0.004; comp.release.value = 0.25;
        const master = c.createGain(); master.gain.value = 0.9; comp.connect(master); master.connect(c.destination);
        const verb = c.createConvolver(); verb.buffer = this.hall(c);
        const wet = c.createGain(); wet.gain.value = 0.5; verb.connect(wet); wet.connect(comp);
        const lane = (dry) => { const g = c.createGain(), d = c.createGain(); d.gain.value = dry; g.connect(d); d.connect(comp); g.connect(verb); return g; };
        this.bus = lane(0.8); this.mbus = lane(0.55); this.mbus.gain.value = 0;
        FOLEY_READY.forEach((n) => fetch(`sounds/${n}.mp3`).then((r) => r.arrayBuffer()).then((a) => c.decodeAudioData(a)).then((b) => { this.buffers[n] = b; }).catch(() => {}));
      }
      if (this.ctx.state === 'suspended' && !document.hidden) this.ctx.resume();
      return this.ctx;
    },
    // the stone hall: 3.2 s of noise that darkens as it decays, after a few early reflections
    hall(c) {
      const sr = c.sampleRate, len = Math.floor(sr * 3.2), pre = Math.floor(sr * 0.018), b = c.createBuffer(2, len, sr);
      for (let ch = 0; ch < 2; ch++) {
        const d = b.getChannelData(ch); let lp = 0;
        for (let i = pre; i < len; i++) {
          const t = (i - pre) / sr, k = 0.5 + 0.45 * Math.min(1, t / 2.4);
          lp += (1 - k) * (Math.random() * 2 - 1 - lp);
          d[i] = lp * Math.exp(-t * 2.15);
        }
        [0.011, 0.023, 0.037, 0.052, 0.071].forEach((s, j) => { d[pre + Math.floor((s + ch * 0.003) * sr)] += (0.6 - j * 0.09) * (j % 2 ? -1 : 1); });
      }
      return b;
    },
    white() {
      if (!this._w) { const c = this.ctx, n = c.sampleRate, b = c.createBuffer(1, n, n), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1; this._w = b; }
      return this._w;
    },
    env(g, t, v, a, d) { g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); },
    // a music-box tine: fundamental plus the clamped-bar overtones (6.27x, 17.55x) and a tiny pluck
    box(n, t, v = 0.14, { dest = this.bus, len = 1 } = {}) {
      const c = this.ctx, f = (NOTE[n] || n) * (1 + (Math.random() - 0.5) * 0.006);
      [[1, 1, 1.8], [2, 0.07, 0.9], [6.27, 0.2, 0.22], [17.55, 0.05, 0.07]].forEach(([m, a, d]) => {
        if (f * m > 15000) return;
        const o = c.createOscillator(), g = c.createGain();
        o.frequency.value = f * m; this.env(g, t, a * v, 0.002, d * len);
        o.connect(g); g.connect(dest); o.start(t); o.stop(t + d * len + 0.05);
      });
      this.noise(t, 0.012, { f: 5200, q: 1.2, v: v * 0.35, dest });
    },
    // an old bell: hum, prime, minor-third tierce, quint, nominal and the upper partials, slightly beating
    bell(n, t, v = 0.07, dest = this.bus) {
      const c = this.ctx, f = NOTE[n] || n, lp = c.createBiquadFilter();
      lp.type = 'lowpass'; lp.frequency.value = 3600; lp.connect(dest);
      [[0.5, 0.5, 6], [0.502, 0.3, 6.5], [1, 0.55, 4.2], [1.003, 0.3, 4], [1.2, 0.42, 3.2], [1.5, 0.2, 2.6], [2, 0.5, 2.6], [2.5, 0.12, 1.6], [2.67, 0.1, 1.4], [3, 0.12, 1.2], [4.07, 0.06, 0.8]].forEach(([m, a, d]) => {
        const o = c.createOscillator(), g = c.createGain();
        o.frequency.value = f * m; this.env(g, t, a * v, 0.004, d);
        o.connect(g); g.connect(lp); o.start(t); o.stop(t + d + 0.05);
      });
      this.noise(t, 0.05, { f: 2400, q: 0.6, v: v * 0.5, dest });
    },
    noise(t, dur, { f = 3000, q = 0.8, type = 'bandpass', v = 0.1, a = 0.002, dest = this.bus, sweep = 0 } = {}) {
      const c = this.ctx, s = c.createBufferSource(), fl = c.createBiquadFilter(), g = c.createGain();
      s.buffer = this.white(); s.loop = true; fl.type = type; fl.frequency.setValueAtTime(f, t); fl.Q.value = q;
      if (sweep) fl.frequency.exponentialRampToValueAtTime(f * sweep, t + a + dur);
      this.env(g, t, v, a, dur);
      s.connect(fl); fl.connect(g); g.connect(dest); s.start(t, Math.random() * 0.5); s.stop(t + a + dur + 0.05);
    },
    // paper, petals, leaves: many tiny grains of filtered noise
    grains(t, dur, n, lo, hi, v, dest = this.bus) {
      for (let i = 0; i < n; i++) this.noise(t + Math.random() * dur, 0.015 + Math.random() * 0.05, { f: lo + Math.random() * (hi - lo), q: 1.4, v: v * (0.4 + Math.random() * 0.6), dest });
    },
    thud(t, v = 0.3, dest = this.bus) {
      const c = this.ctx, o = c.createOscillator(), g = c.createGain();
      o.frequency.setValueAtTime(110, t); o.frequency.exponentialRampToValueAtTime(46, t + 0.22);
      this.env(g, t, v, 0.004, 0.3); o.connect(g); g.connect(dest); o.start(t); o.stop(t + 0.36);
      this.noise(t, 0.07, { type: 'lowpass', f: 1400, v: v * 0.4, dest });
    },
    // stand-ins for the recorded foley, used until the files are in FOLEY_READY
    fake: {
      page(t, v, r, dest) { this.grains(t, 0.3, 14, 1600, 4800, v * 0.34, dest); this.noise(t + 0.04, 0.26, { f: 1200, q: 0.5, v: v * 0.12, a: 0.06, sweep: 2.4, dest }); },
      unfold(t, v, r, dest) { this.grains(t, 0.55, 22, 2000, 6500, v * 0.2, dest); },
      leaves(t, v, r, dest) { this.grains(t, 0.6, 18, 2600, 7500, v * 0.12, dest); },
      cloth(t, v, r, dest) { this.noise(t, 0.3, { f: 700, q: 0.7, v: v * 0.22, a: 0.12, sweep: 2, dest }); },
      match(t, v, r, dest) { this.grains(t, 0.12, 8, 3000, 7500, v * 0.3, dest); this.noise(t + 0.1, 0.6, { type: 'lowpass', f: 900, v: v * 0.25, a: 0.05, dest }); },
      snuff(t, v, r, dest) { this.noise(t, 0.35, { type: 'lowpass', f: 1300, v: v * 0.3, a: 0.02, sweep: 0.4, dest }); },
      bookshut(t, v, r, dest) { this.thud(t, v * 0.45, dest); },
      creak(t, v, rate = 1, dest = this.bus) {
        const c = this.ctx, o = c.createOscillator(), bp = c.createBiquadFilter(), g = c.createGain();
        o.type = 'sawtooth'; bp.type = 'bandpass'; bp.frequency.value = 950 * rate; bp.Q.value = 9;
        const f0 = 70 * rate; o.frequency.setValueAtTime(f0, t);
        for (let k = 1; k <= 8; k++) o.frequency.setValueAtTime(f0 * (0.8 + Math.random() * 0.5), t + k * 0.045); // stick-slip
        this.env(g, t, v * 1.5, 0.05, 0.4); o.connect(bp); bp.connect(g); g.connect(dest); o.start(t); o.stop(t + 0.5);
      },
      wind(t, v, r, dest = this.bus) {
        const c = this.ctx, s = c.createBufferSource(), lp = c.createBiquadFilter(), g = c.createGain();
        s.buffer = this.white(); s.loop = true; lp.type = 'lowpass'; lp.Q.value = 3;
        lp.frequency.setValueAtTime(320, t); lp.frequency.linearRampToValueAtTime(620, t + 1.6); lp.frequency.linearRampToValueAtTime(380, t + 3.2); lp.frequency.linearRampToValueAtTime(540, t + 4.6);
        g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v * 0.16, t + 1.2); g.gain.linearRampToValueAtTime(v * 0.1, t + 3.8); g.gain.linearRampToValueAtTime(0, t + 5.4);
        s.connect(lp); lp.connect(g); g.connect(dest); s.start(t); s.stop(t + 5.5);
      },
      wick(t, v) {
        // a candle wick: soft random crackles until stopped
        let alive = true;
        const pop = () => { if (!alive || !this.on) return; this.noise(this.ctx.currentTime, 0.006, { f: 2500 + Math.random() * 3000, q: 2, v: v * (0.05 + Math.random() * 0.08) }); setTimeout(pop, 90 + Math.random() * 420); };
        setTimeout(pop, Math.max(0, (t - this.ctx.currentTime) * 1000));
        return { stop() { alive = false; } };
      },
    },
    foley(name, t, { v = 1, rate = 1, loop = false, dest = this.bus } = {}) {
      const b = this.buffers[name];
      if (!b) return this.fake[name]?.call(this, t, v, rate, dest);
      const c = this.ctx, s = c.createBufferSource(), g = c.createGain();
      s.buffer = b; s.loop = loop; s.playbackRate.value = rate * (1 + (Math.random() - 0.5) * 0.04); g.gain.value = v * (FOLEY_GAIN[name] ?? 1) * (0.9 + Math.random() * 0.2);
      s.connect(g); g.connect(dest); s.start(t);
      return { stop(at = c.currentTime) { g.gain.setTargetAtTime(0, at, 0.05); s.stop(at + 0.3); } };
    },
    arp(notes, t, step, v, dest = this.bus) { notes.forEach((n, i) => this.box(n, t + i * step, v, { dest })); },
    // one handler per moment; each gets the start time first
    ev: {
      pinKey(t, i) { this.box(['A4', 'D5', 'F5', 'E5'][i] || 'D5', t, 0.16); },
      pinOk(t) {
        [['D5', 0], ['Cs5', 0.3], ['D5', 0.55], ['E5', 0.8], ['D5', 1.12]].forEach(([n, at]) => this.box(n, t + at, 0.15));
        this.box('D3', t + 1.12, 0.12, { len: 1.6 }); this.box('A3', t + 1.12, 0.06, { len: 1.4 });
        this.bell('D4', t + 1.12, 0.06); this.foley('match', t + 0.95, { v: 0.7 });
      },
      pinBad(t) { this.thud(t, 0.28); this.box('E5', t + 0.02, 0.07, { len: 0.18 }); this.box('F5', t + 0.02, 0.07, { len: 0.18 }); },
      error(t) { this.thud(t, 0.18); },
      banner(t) {
        this.bell('D4', t, 0.07); this.arp(['D4', 'F4', 'A4', 'D5'], t + 0.08, 0.12, 0.1);
        if (this.music) { this.mbus.gain.setTargetAtTime(0.2, t, 0.1); this.mbus.gain.setTargetAtTime(0.55, t + 2.6, 0.6); }
      },
      bloom(t) { this.arp(pick([['D5', 'F5', 'A5'], ['A4', 'D5', 'F5'], ['F5', 'A5', 'D6']]), t, 0.075, 0.11); },
      reveal(t) { this.foley('creak', t, { v: 0.8, rate: 1.2 }); this.foley('unfold', t + 0.3, { v: 0.8 }); this.bell('A4', t + 0.45, 0.05); this.arp(['D5', 'F5', 'A5', 'D6'], t + 0.5, 0.09, 0.08); },
      del(t) { this.foley('match', t, { v: 0.8 }); this.wick?.stop(t); this.wick = this.foley('wick', t + 0.5, { v: 1, loop: true }); },
      snuff(t) { this.wick?.stop(t); this.wick = null; this.foley('snuff', t, { v: 0.8 }); },
      undo(t) { this.wick?.stop(t); this.wick = null; this.ev.bloom.call(this, t + 0.25); },
      create(t) { this.foley('match', t, { v: 0.7 }); this.foley('creak', t + 0.45, { v: 0.7, rate: 0.85 }); this.ev.bloom.call(this, t + 1.15); },
      bookOpen(t) { this.foley('page', t, { v: 0.9, rate: 0.8 }); this.box('D4', t + 0.5, 0.05, { len: 1.4 }); },
      page(t) { this.foley('page', t, { v: 0.9, rate: 0.95 + Math.random() * 0.1 }); },
      press(t) { this.foley('bookshut', t, { v: 0.9 }); this.box('D5', t + 0.05, 0.09); this.box('A4', t + 0.05, 0.06); },
      creak(t, k = 1) { this.foley('creak', t, { v: 0.5 + 0.5 * k, rate: 0.85 + 0.3 * k }); },
      leaves(t) { this.foley('leaves', t, { v: 0.8 }); },
      dbl(t) { this.arp(pick([['A5', 'F5', 'D5'], ['D6', 'A5', 'F5']]), t, 0.05, 0.08); this.foley('leaves', t, { v: 0.6 }); },
      hug(t) { this.foley('cloth', t, { v: 0.9 }); this.box('D5', t + 1.0, 0.1); this.box('F5', t + 1.0, 0.09); },
      poke(t) { this.box(pick(['A5', 'D6', 'E6', 'F6', 'Cs6']), t, 0.09, { len: 0.7 }); },
      petal(t) { this.box('D6', t, 0.05, { len: 0.8 }); },
      tab(t, i) { this.box(['D5', 'E5', 'F5', 'A5', 'D6'][i] || 'D5', t, 0.06, { len: 0.8 }); },
      cloth(t) { this.foley('cloth', t, { v: 0.7 }); },
      tick(t, i) { this.box(['D5', 'E5', 'F5', 'G5', 'A5'][i] || 'A5', t, 0.08, { len: 0.6 }); },
      swatch(t) { this.box('A5', t, 0.06); this.box('D6', t + 0.06, 0.05); },
      intro(t) {
        // wind rises, the motif plays slowly, the bell lands with the couple at 2.7 s
        const c = this.ctx, g = c.createGain(); g.connect(this.bus);
        this.foley('wind', t, { v: 0.9, dest: g });
        const beat = 0.36, motif = [['A4', 0], ['D5', 1], ['F5', 2], ['E5', 3], ['D5', 5], ['Cs5', 6], ['D5', 7], ['E5', 8], ['D5', 9]];
        motif.forEach(([n, b]) => this.box(n, t + 0.5 + b * beat, 0.13, { dest: g }));
        this.bell('D4', t + 2.7, 0.07, g); this.foley('leaves', t + 2.75, { v: 0.6, dest: g });
        this.box('D3', t + 0.5 + 9 * beat, 0.1, { dest: g, len: 1.6 }); this.box('A3', t + 0.5 + 9 * beat, 0.05, { dest: g, len: 1.4 });
        return { stop: () => g.gain.setTargetAtTime(0, c.currentTime, 0.12) };
      },
    },
    play(name, ...args) {
      if (!this.on) return null;
      const c = this.ac(); if (!c) return null;
      const now = performance.now(); if (now - (this.last[name] || 0) < 60) return null; this.last[name] = now;
      try { return this.ev[name]?.call(this, c.currentTime + 0.01, ...args) ?? null; } catch (_) { return null; }
    },
    // background waltz: bass on one, two soft chord notes on two and three, a melody from the motif
    startMusic() {
      const c = this.ac(); if (!c) return;
      this.music = true; this.mbus.gain.cancelScheduledValues(c.currentTime); this.mbus.gain.setTargetAtTime(0.55, c.currentTime, 0.8);
      if (this.mTimer) return;
      const beat = 60 / 84, CH = { Dm: ['D3', 'F4', 'A4', ['D5', 'F5', 'A5']], A: ['A2', 'Cs4', 'E4', ['Cs5', 'E5', 'A5']], Gm: ['G3', 'Bb3', 'D4', ['D5', 'G5', 'Bb5']], Bb: ['Bb3', 'D4', 'F4', ['D5', 'F5', 'Bb5']] };
      const A = [['Dm', [['A4', 0], ['D5', 1], ['F5', 2]]], ['A', [['E5', 0], ['D5', 2]]], ['A', [['Cs5', 0], ['D5', 1], ['E5', 2]]], ['Dm', [['D5', 0]]]];
      const B = ['Gm', 'Dm', 'Bb', 'A'];
      let next = c.currentTime + 0.15, bar = 0;
      const schedule = () => {
        while (next < c.currentTime + 0.6) {
          const i = bar % 8, [ch, mel] = i < 4 ? A[i] : [B[i - 4], pick([[0, 1, 2], [0, 2], [0, 1], [0]]).map((b) => [pick(CH[B[i - 4]][3]), b])];
          const [bass, p1, p2] = CH[ch], d = this.mbus;
          this.box(bass, next, 0.11, { dest: d, len: 1.4 });
          [1, 2].forEach((b) => { this.box(p1, next + b * beat, 0.035, { dest: d, len: 0.6 }); this.box(p2, next + b * beat, 0.03, { dest: d, len: 0.6 }); });
          const up = bar % 16 >= 8 && i < 4 ? 2 : 1; // the second time round the motif sits an octave higher
          mel.forEach(([n, b]) => { const f = NOTE[n] * up; if (b === 0 && Math.random() < 0.25) this.box(f * 1.1225, next - 0.07, 0.04, { dest: d, len: 0.3 }); this.box(f, next + b * beat, 0.09, { dest: d }); });
          next += 3 * beat; bar++;
        }
      };
      schedule(); this.mTimer = setInterval(schedule, 120);
    },
    stopMusic() {
      this.music = false; if (!this.ctx) return;
      this.mbus.gain.setTargetAtTime(0, this.ctx.currentTime, 0.25);
      setTimeout(() => { if (!this.music) { clearInterval(this.mTimer); this.mTimer = 0; } }, 1500);
    },
  };
  // browsers only start audio after a gesture; the first touch anywhere wakes it
  ['pointerdown', 'keydown'].forEach((ev) => addEventListener(ev, () => { if (Sound.on || Sound.music) Sound.ac(); }, { capture: true, passive: true }));
  window.GothicSound = Sound; // mock only: lets the sound check render each moment offline

  /* ---------------- fill static marks ---------------- */
  function frameMarkup() {
    return '<svg class="sign-frame" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><rect x="1.5" y="1.5" width="97" height="97"/><rect class="thin" x="4" y="4" width="92" height="92"/></svg>'
      + ['tl', 'tr', 'bl', 'br'].map((c) => `<svg class="corner ${c}" viewBox="0 0 22 22" aria-hidden="true"><path d="M2 20V9C2 5 5 2 9 2h11"/><path d="M6 15c0-5 4-9 9-9"/><circle cx="8" cy="8" r="2.4"/><path d="M6.6 7.4c.8-.9 2.3-.6 2.6.5"/><path d="M13 3.6l1.2-2.2M3.6 13l-2.2 1.2"/></svg>`).join('');
  }
  $$('.frame-slot').forEach((el) => { el.innerHTML = frameMarkup(); });
  $$('[data-mini-rose]').forEach((el) => { el.setAttribute('viewBox', '-16 -20 32 32'); el.classList.add('rose'); el.dataset.state = 'open'; el.innerHTML = roseInner({ stem: false }); });
  $$('[data-rose-icon]').forEach((el) => { el.classList.add('rose'); el.dataset.state = el.dataset.roseIcon; el.innerHTML = roseInner(); });
  $$('[data-bud]').forEach((el) => { el.setAttribute('viewBox', '-10 -13 20 19'); el.classList.add('rose'); el.dataset.state = 'bud'; el.innerHTML = roseInner({ stem: false }); });

  // the plus rose: a thorn ring around an open rose
  $('#create-svg').innerHTML = `<g class="ring"><g class="ring-spin"><path d="${thornPath(circ(0, 0, 19), { steps: 48, every: 4, len: 3.4, start: 2 })}" fill="none" stroke="#e6e6e6" stroke-width="1" stroke-linecap="round"/></g></g><g class="rose-head"><g class="rose" data-state="open" transform="scale(.82) translate(0 4)">${roseInner({ stem: false })}</g></g>`;

  /* ---------------- toast ---------------- */
  let toastTl;
  function toast(text) {
    const t = $('#toast');
    toastTl?.kill();
    $('#toast-text').textContent = text; t.hidden = false;
    toastTl = gsap.timeline()
      .fromTo(t, { opacity: 0, y: RM() ? 0 : 16 }, { opacity: 1, y: 0, duration: 0.35 })
      .fromTo($$('.hl', t), { scaleX: RM() ? 1 : 0 }, { scaleX: 1, duration: 0.6 }, 0)
      .to(t, { opacity: 0, duration: 0.3, ease: 'power2.in' }, '+=2.4')
      .add(() => { t.hidden = true; });
  }

  /* ---------------- banner (moments) ---------------- */
  let bannerTl;
  function banner(main, sub) {
    const b = $('#banner'), p = $('#banner-main'), s = $('#banner-sub');
    bannerTl?.kill();
    p.innerHTML = main.split(' ').map((w) => `<span>${w} </span>`).join('');
    s.textContent = sub; b.hidden = false;
    Sound.play('banner');
    if (RM()) {
      bannerTl = gsap.timeline().set(b, { opacity: 1 }).to(b, { opacity: 0, duration: 0.3, delay: 3 }).add(() => { b.hidden = true; });
      return bannerTl;
    }
    bannerTl = gsap.timeline()
      .fromTo(b, { opacity: 0 }, { opacity: 1, duration: 0.5, ease: 'power1.out' })
      .fromTo($$('.hl', b), { scaleX: 0 }, { scaleX: 1, duration: 1.1 }, 0)
      .fromTo(p.children, { opacity: 0, filter: 'blur(8px)', scale: 1.08 }, { opacity: 1, filter: 'blur(0px)', scale: 1, duration: 0.9, stagger: 0.08 }, 0.1)
      .fromTo(s, { opacity: 0, filter: 'blur(4px)' }, { opacity: 1, filter: 'blur(0px)', duration: 0.7 }, 0.55)
      .to(b, { opacity: 0, duration: 0.6, ease: 'power2.in' }, '+=2.6')
      .add(() => { b.hidden = true; });
    return bannerTl;
  }
  $('#banner').addEventListener('click', () => {
    bannerTl?.kill();
    gsap.to('#banner', { opacity: 0, duration: 0.2, onComplete: () => { $('#banner').hidden = true; } });
  });

  /* ---------------- petal bursts (replace the coloured hearts) ---------------- */
  const PETAL_SVG = (w, fill = '#ececec') => `<svg viewBox="-6 -8 12 16" width="${w.toFixed(1)}" height="${(w * 1.33).toFixed(1)}"><path d="M0-7.5C5-4.5 4.4 4 0 7.5-4.4 4-5-4.5 0-7.5Z" fill="${fill}"/><path d="M0-5.5C.6-1 .4 2 0 5" stroke="#000" stroke-opacity=".35" stroke-width=".6" fill="none"/></svg>`;
  function petalBurst(x, y, { n = 14, heart = true, power = 1 } = {}) {
    const layer = $('#burst');
    if (heart) {
      layer.insertAdjacentHTML('beforeend', '<svg viewBox="0 0 24 24" width="34" height="34"><path d="M12 21s-8.5-4.9-8.5-11A4.6 4.6 0 0 1 12 7.4 4.6 4.6 0 0 1 20.5 10c0 6.1-8.5 11-8.5 11z" fill="var(--accent)" stroke="#000" stroke-width="1"/></svg>');
      const h = layer.lastElementChild;
      gsap.set(h, { x: x - 17, y: y - 17 });
      gsap.timeline({ onComplete: () => h.remove() })
        .fromTo(h, { scale: RM() ? 1 : 0, opacity: RM() ? 0 : 1 }, { scale: 1, opacity: 1, duration: RM() ? 0.2 : 0.55 })
        .to(h, { y: `-=${RM() ? 0 : 46}`, opacity: 0, duration: 0.8, ease: 'power2.in' }, '+=0.35');
    }
    if (RM()) return;
    for (let i = 0; i < n; i++) {
      const w = rnd(7, 13);
      layer.insertAdjacentHTML('beforeend', PETAL_SVG(w));
      const el = layer.lastElementChild;
      const a = rnd(-Math.PI * 0.95, -Math.PI * 0.05), dist = rnd(40, 120) * power;
      gsap.set(el, { x: x - w / 2, y: y - w / 2, rotation: rnd(0, 360), transformPerspective: 400 });
      gsap.timeline({ onComplete: () => el.remove() })
        .to(el, { x: `+=${Math.cos(a) * dist}`, y: `+=${Math.sin(a) * dist}`, rotation: `+=${rnd(-160, 160)}`, rotationY: rnd(120, 420), duration: rnd(0.6, 0.9), ease: 'power3.out' })
        .to(el, { y: `+=${rnd(60, 130)}`, x: `+=${rnd(-20, 20)}`, rotation: `+=${rnd(-90, 90)}`, opacity: 0, duration: rnd(0.9, 1.3), ease: 'power1.in' });
    }
  }

  /* ---------------- falling petals over the painting ---------------- */
  const Petals = (() => {
    const cv = $('#petals'), ctx = cv.getContext('2d');
    let W = 0, H = 0, list = [], raf = 0, running = false, last = 0;
    const dust = [];
    const spawn = (p = {}) => ({ x: p.x ?? Math.random() * W, y: p.y ?? -20 - Math.random() * 60, r: rnd(2.6, 5.2), vy: p.vy ?? rnd(14, 30), vx: p.vx ?? rnd(-6, 6), sw: rnd(0, 6.3), swS: rnd(0.6, 1.6), rot: rnd(0, 6.3), vr: rnd(-1, 1), flip: rnd(0, 6.3), vf: rnd(1.5, 3.5), a: rnd(0.5, 0.85), die: 0 });
    function size() {
      const dpr = Math.min(2, devicePixelRatio || 1);
      W = cv.clientWidth; H = cv.clientHeight;
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    function init() { size(); list = Array.from({ length: 16 }, () => { const p = spawn(); p.y = Math.random() * H; return p; }); }
    function drawPetal(p) {
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.scale(Math.cos(p.flip) || 0.01, 1);
      ctx.globalAlpha = p.a * (p.die ? 1 - p.die : 1);
      const r = p.r; ctx.beginPath(); ctx.moveTo(0, -r * 1.3);
      ctx.bezierCurveTo(r * 1.1, -r * 0.7, r * 0.9, r * 0.9, 0, r * 1.3); ctx.bezierCurveTo(-r * 0.9, r * 0.9, -r * 1.1, -r * 0.7, 0, -r * 1.3);
      ctx.fillStyle = '#e9e9e9'; ctx.fill(); ctx.restore();
    }
    function frame(t) {
      raf = requestAnimationFrame(frame);
      const dt = Math.min(0.05, (t - last) / 1000 || 0.016); last = t;
      ctx.clearRect(0, 0, W, H);
      for (const p of list) {
        p.sw += p.swS * dt; p.x += (p.vx + Math.sin(p.sw) * 10) * dt; p.y += p.vy * dt; p.rot += p.vr * dt; p.flip += p.vf * dt;
        p.vx *= 0.995;
        if (p.die) p.die += dt * 1.4;
        if (p.y > H + 20 || p.die >= 1) Object.assign(p, spawn());
        drawPetal(p);
      }
      for (let i = dust.length - 1; i >= 0; i--) {
        const d = dust[i]; d.x += d.vx * dt; d.y += d.vy * dt; d.vy -= 6 * dt; d.l -= dt * 0.9;
        if (d.l <= 0) { dust.splice(i, 1); continue; }
        ctx.globalAlpha = d.l; ctx.fillStyle = '#fff'; ctx.fillRect(d.x, d.y, 1.3, 1.3);
      }
      ctx.globalAlpha = 1;
    }
    function start() { if (running || RM()) return; running = true; last = performance.now(); raf = requestAnimationFrame(frame); }
    function stop() { running = false; cancelAnimationFrame(raf); ctx.clearRect(0, 0, W, H); }
    function hit(x, y) {
      let best = null, bd = 28;
      for (const p of list) { const d = Math.hypot(p.x - x, p.y - y); if (d < bd && !p.die) { bd = d; best = p; } }
      if (!best) return false;
      best.vf = 22; best.vr = 8; best.die = 0.001; best.vy = -14;
      for (let i = 0; i < 18; i++) dust.push({ x: best.x, y: best.y, vx: rnd(-26, 26), vy: rnd(-30, 8), l: rnd(0.6, 1) });
      return true;
    }
    function add(x, y, vx, vy) { list.push(spawn({ x, y, vx, vy })); if (list.length > 26) list.splice(0, 1); }
    return { init, start, stop, hit, add, size };
  })();

  /* ---------------- lantern (§7.3) ---------------- */
  const Lantern = (() => {
    const el = $('#lantern'), art = $('#hero-art'), img = $('#hero-img');
    let drift = null, flick = null, xTo, yTo, held = false, resumeT = 0;
    function spot(fx, fy) {
      const a = art.getBoundingClientRect(), i = img.getBoundingClientRect(), s = scale();
      return [(i.left - a.left + i.width * fx) / s, (i.top - a.top + i.height * fy) / s];
    }
    function startDrift() {
      drift?.kill(); flick?.kill();
      if (RM()) { const c = spot(0.5, 0.46); gsap.set(el, { x: c[0], y: c[1], opacity: 1 }); return; }
      const moon = spot(0.5, 0.25), couple = spot(0.49, 0.47);
      drift = gsap.timeline({ repeat: -1 })
        .to(el, { x: couple[0], y: couple[1], duration: 3.5, ease: 'sine.inOut' })
        .to(el, { x: moon[0], y: moon[1], duration: 7, ease: 'sine.inOut' })
        .to(el, { x: couple[0], y: couple[1], duration: 7, ease: 'sine.inOut' });
      flick = gsap.to(el, { opacity: () => rnd(0.84, 1), duration: () => rnd(0.07, 0.28), repeat: -1, repeatRefresh: true, ease: 'none' });
    }
    function follow(e) { const r = art.getBoundingClientRect(), s = scale(); xTo((e.clientX - r.left) / s); yTo((e.clientY - r.top) / s); }
    function resume(ms) { clearTimeout(resumeT); resumeT = setTimeout(() => { if (!held) startDrift(); }, ms); }
    function init() {
      const c = spot(0.5, 0.46); gsap.set(el, { x: c[0], y: c[1] });
      xTo = gsap.quickTo(el, 'x', { duration: 0.45, ease: 'power3' });
      yTo = gsap.quickTo(el, 'y', { duration: 0.45, ease: 'power3' });
      art.addEventListener('pointermove', (e) => {
        if (RM()) return;
        if (e.pointerType === 'mouse' || held) { drift?.pause(); clearTimeout(resumeT); follow(e); }
      });
      art.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') resume(200); });
      art.addEventListener('pointerdown', (e) => {
        const [px, py] = toApp(e.clientX, e.clientY), cr = $('#petals').getBoundingClientRect(), [cx, cy] = toApp(cr.left, cr.top);
        if (Petals.hit(px - cx, py - cy)) { Sound.play('petal'); return; }
        if (RM() || e.pointerType === 'mouse') return;
        held = true; drift?.pause(); clearTimeout(resumeT); follow(e);
      });
      const up = () => { if (held) { held = false; resume(700); } };
      art.addEventListener('pointerup', up); art.addEventListener('pointercancel', up);
    }
    function stop() { drift?.kill(); flick?.kill(); drift = flick = null; }
    return { init, start: startDrift, stop };
  })();

  /* ---------------- hanging sign ---------------- */
  const faces = [
    { pill: 'Sắp diễn ra', title: 'Chủ Nhật tui iu', cap: 'Buổi hẹn bắt đầu sau', target: Date.now() + ((2 * 24 + 4) * 3600 + 12 * 60 + 40) * 1000 },
    { pill: 'Bí mật', title: 'Lịch hẹn bí mật', cap: 'Kế hoạch tự mở khoá sau', target: Date.now() + ((9 * 24 + 23) * 3600 + 5 * 60 + 12) * 1000, note: 'Mở lúc 20:00 · 30 · XI', secret: true },
  ];
  let face = 0, cdCells = [];
  function renderFace(i, animate) {
    const f = faces[i], body = $('#sign-body');
    body.innerHTML = `<span class="sign-pill"><i></i>${f.pill}</span>`
      + (f.secret ? `<svg class="coilmark" viewBox="0 0 40 40" aria-hidden="true"><g transform="translate(20 24) scale(.62)"><g class="rose" data-state="black">${roseInner({ stem: false })}</g></g><path d="${thornPath(coil(20, 21, 15, 9, 2.2), { steps: 70, every: 6, len: 2.6 })}" fill="none" stroke="#e0e0e0" stroke-width=".9" stroke-linecap="round"/></svg>` : '')
      + `<h2 class="sign-title">${f.title}</h2><div class="sign-cap">${f.cap}</div>`
      + '<div class="cd">' + ['ngày', 'giờ', 'phút', 'giây'].map((u) => `<div><span class="num"><i>00</i></span><small>${u}</small></div>`).join('') + '</div>'
      + (f.note ? `<div class="sign-cap" style="margin-top:6px">${f.note}</div>` : '');
    cdCells = $$('.cd .num', body);
    tickCd(true);
    $$('#sign-dots button').forEach((b, j) => b.setAttribute('aria-pressed', String(j === i)));
    if (animate && !RM()) { body.classList.remove('swap'); void body.offsetWidth; body.classList.add('swap'); }
  }
  function tickCd(force) {
    const left = Math.max(0, faces[face].target - Date.now()) / 1000;
    const vals = [Math.floor(left / 86400), Math.floor((left % 86400) / 3600), Math.floor((left % 3600) / 60), Math.floor(left % 60)].map((v) => String(v).padStart(2, '0'));
    cdCells.forEach((cell, i) => {
      const cur = cell.lastElementChild;
      if (cur.textContent === vals[i]) return;
      if (force || RM()) { cur.textContent = vals[i]; return; }
      const nu = document.createElement('i'); nu.textContent = vals[i]; cell.appendChild(nu);
      gsap.to(cur, { opacity: 0, y: -7, filter: 'blur(4px)', duration: 0.35, ease: 'power2.in', onComplete: () => cur.remove() });
      gsap.fromTo(nu, { opacity: 0, y: 7, filter: 'blur(5px)' }, { opacity: 1, y: 0, filter: 'blur(0px)', duration: 0.5 });
    });
  }
  setInterval(() => { if (!$('#v-now').hidden) tickCd(false); }, 1000);

  const Sign = (() => {
    const swing = $('#swing'), sign = $('#sign');
    let ang = 0, vel = 0, drop = 0, dvel = 0, raf = 0, dragging = false, sx = 0, sy = 0, moved = false, lastTap = 0, prevAng = 0, prevT = 0;
    function vines() {
      $('#vine-l').setAttribute('d', thornPath(wave([86, -20], [36, 142], 4, 1.4, 0.4), { steps: 52, every: 5, len: 4.5 }));
      $('#vine-r').setAttribute('d', thornPath(wave([214, -20], [264, 142], 4, 1.4, 2.2), { steps: 52, every: 5, len: 4.5 }));
    }
    const apply = () => { swing.style.transform = `translateY(${drop.toFixed(2)}px) rotate(${ang.toFixed(3)}deg)`; };
    function step() {
      if (dragging) { raf = 0; return; }
      const dt = 1 / 60;
      vel += (-40 * ang - 3.2 * vel) * dt; ang += vel * dt;
      dvel += (-70 * drop - 10 * dvel) * dt; drop += dvel * dt;
      apply();
      if (Math.abs(ang) < 0.02 && Math.abs(vel) < 0.05 && Math.abs(drop) < 0.05 && Math.abs(dvel) < 0.05) { ang = vel = drop = dvel = 0; apply(); raf = 0; return; }
      raf = requestAnimationFrame(step);
    }
    function kick(v, dv = 0) { if (RM()) return; vel += v; dvel += dv; if (!raf) raf = requestAnimationFrame(step); }
    function shedPetals(n) {
      const vr = $('#vines').getBoundingClientRect(), cr = $('#petals').getBoundingClientRect();
      const [cx, cy] = toApp(cr.left, cr.top);
      for (let i = 0; i < n; i++) {
        const left = i % 2 === 0;
        const [x, y] = toApp(vr.left + vr.width * (left ? rnd(0.12, 0.25) : rnd(0.75, 0.88)), vr.top + vr.height * rnd(0.55, 0.9));
        Petals.add(x - cx, y - cy, rnd(-25, 25), rnd(10, 40));
      }
    }
    function init() {
      vines();
      sign.addEventListener('pointerdown', (e) => {
        if (e.target.closest('#sign-dots')) return;
        dragging = true; moved = false; sx = e.clientX; sy = e.clientY; prevAng = ang; prevT = performance.now();
        sign.setPointerCapture(e.pointerId);
      });
      sign.addEventListener('pointermove', (e) => {
        if (!dragging) return;
        const s = scale(), dx = (e.clientX - sx) / s, dy = (e.clientY - sy) / s;
        if (Math.hypot(dx, dy) > 6) moved = true;
        if (!moved || RM()) return;
        const now = performance.now();
        ang = clamp(dx * 0.11, -16, 16); drop = clamp(dy * 0.18, 0, 14);
        vel = ((ang - prevAng) / Math.max(1, now - prevT)) * 1000 * 0.6; prevAng = ang; prevT = now;
        apply();
      });
      const end = (e) => {
        if (!dragging) return;
        dragging = false;
        if (!moved) {
          const now = performance.now();
          if (now - lastTap < 320) { const [x, y] = toApp(e.clientX, e.clientY); petalBurst(x, y, { n: 16 }); buzz(10); Sound.play('dbl'); lastTap = 0; } else lastTap = now;
          return;
        }
        if (Math.abs(ang) > 4) Sound.play('creak', Math.min(1, Math.abs(ang) / 16));
        if (Math.abs(ang) > 7) { shedPetals(Math.min(3, 1 + Math.floor(Math.abs(ang) / 6))); Sound.play('leaves'); }
        kick(0);
      };
      sign.addEventListener('pointerup', end); sign.addEventListener('pointercancel', end);
      $$('#sign-dots button').forEach((b, i) => b.addEventListener('click', () => {
        if (i === face) return;
        kick(i > face ? -60 : 60); face = i; renderFace(i, true); Sound.play('creak', 0.5);
      }));
    }
    function descend() {
      // the new board comes down on its two vines, as at the end of the intro
      if (RM()) { gsap.fromTo(swing, { opacity: 0 }, { opacity: 1, duration: 0.3 }); return; }
      gsap.fromTo(swing, { y: -300 }, { y: 0, duration: 1.1, ease: 'power3.out', onComplete: () => { gsap.set(swing, { clearProps: 'transform' }); kick(14, 30); shedPetals(3); } });
      $$('#vines path').forEach((p, i) => drawIn(p, 1, 0.15 * i));
    }
    return { init, kick, descend };
  })();

  /* ---------------- journey ---------------- */
  const stages = [
    { n: 'I', vibe: 'move', t: '07:00 – 08:00', name: 'Đón em và đi thôiii', loc: 'Bcons Greenview', lore: 'Gai nào cũng không giữ nổi bước chân người đến đón.', st: 'past' },
    { n: 'II', vibe: 'main', t: '08:15 – 11:45', name: 'Xem phimm', loc: 'Chưa bíc nhenn :3', lore: 'Trong bóng tối của rạp, chỉ có hai bàn tay tìm nhau.', st: 'past' },
    { n: 'III', vibe: 'food', t: '12:00 – 13:30', left: 'còn 50 phút', name: 'Ăn trưaaaa', loc: 'Beefsteak', lore: 'Đoá hồng nở giữa trưa, chỉ dành cho hai người.', st: 'now', todos: [['Đặt bàn cạnh cửa sổ', true], ['Gọi món tráng miệng cho em', false], ['Chụp một tấm ảnh hai đứa', false]] },
    { n: 'IV', vibe: 'chill', t: '13:45 – 15:15', name: 'Cà phê chiều', loc: 'Chidori', note: 'Nhớ mang ô nha, chiều nay có mưa.', st: 'up' },
    { n: 'V', vibe: 'surprise', t: '15:30 – 17:00', name: 'Đi dạooo', loc: 'Công viên Sala', lore: 'Cuối con đường gai là một khu vườn.', st: 'up' },
  ];
  const VIBE_ALT = { food: 'Hai bạn dùng bữa tối dưới ánh nến trong sảnh lâu đài', move: 'Cỗ xe ngựa đưa hai bạn về lâu đài dưới trăng', main: 'Hai bạn trong lô ghế nhà hát nhìn xuống sân khấu sáng đèn', chill: 'Hai bạn tựa vai nhau trên ghế đá trong vườn hồng', surprise: 'Jue che mắt Minthư dẫn tới vọng lâu thắp nến' };
  const fillFor = { past: '100%', now: '45%', up: '0%' };
  const roseFor = { past: 'open', now: 'now', up: 'bud' };
  const tickSVG = () => `<svg class="tick" viewBox="0 0 24 24" aria-hidden="true"><path class="tr" d="${thornPath(circ(12, 12, 9), { steps: 36, every: 6, len: 2.6, start: 1 })}"/><g class="tb"><g class="rose" data-state="bud" transform="translate(12 13.4) scale(.55)">${roseInner({ stem: false })}</g></g></svg>`;
  function renderStops() {
    $('#stops').innerHTML = stages.map((s, i) => `
      <li class="stop ${s.st}" data-i="${i}" data-vibe="${s.vibe}">
        <span class="band"></span>
        <div class="mk">${roseSVG(roseFor[s.st], s.st === 'now' ? 'breathe' : '')}<span class="branch" style="--fill:${fillFor[s.st]}"><span class="dim"></span><span class="lit"></span></span></div>
        <div class="live"><div><div class="vibe" role="img" aria-label="${VIBE_ALT[s.vibe]}"></div><span class="here">Hai đứa đang ở đây</span></div></div>
        <button class="opener" type="button" aria-expanded="false"><span class="t">${s.n} · ${s.t}${s.st === 'now' ? ` · ${s.left}` : ''}</span><b class="name">${s.name}</b><span class="loc">${s.loc}</span></button>
        <span class="lore">${s.note ? `Ghi chú: ${s.note}` : s.lore}</span>
        <div class="more"><div>${s.todos ? `<ul class="todos">${s.todos.map(([txt, on]) => `<li><button class="todo" type="button" role="checkbox" aria-checked="${on}">${tickSVG()}<span class="txt">${txt}</span></button></li>`).join('')}</ul>` : '<p class="lore" style="margin:8px 0 0">Chưa có việc cần làm cho chặng này.</p>'}</div></div>
      </li>`).join('');
  }
  /** Touch-and-hold shows the same effect as hover. */
  function holdClass(root, sel, cls) {
    let cur = null;
    root.addEventListener('pointerdown', (e) => { if (e.pointerType === 'mouse') return; cur = e.target.closest(sel); cur?.classList.add(cls); });
    const off = () => { cur?.classList.remove(cls); cur = null; };
    ['pointerup', 'pointercancel', 'pointerleave'].forEach((ev) => root.addEventListener(ev, off));
  }
  function wireStops() {
    $('#stops').addEventListener('click', (e) => {
      const op = e.target.closest('.opener');
      if (op) { const li = op.closest('.stop'); const open = li.classList.toggle('open'); op.setAttribute('aria-expanded', String(open)); return; }
      const td = e.target.closest('.todo');
      if (td) {
        const on = td.getAttribute('aria-checked') !== 'true';
        td.setAttribute('aria-checked', String(on));
        if (on) { buzz(8); Sound.play('tick', $$('.todo', td.closest('.stop')).indexOf(td)); if (!RM()) gsap.fromTo($('.tb .rose', td), { rotation: -30 }, { rotation: 0, transformOrigin: '50% 70%', smoothOrigin: false, duration: 0.3 }); }
      }
    });
    holdClass($('#stops'), '.stop', 'held');
  }
  let journeyDrawn = false;
  function drawJourney() {
    if (journeyDrawn) return; journeyDrawn = true;
    if (RM()) return;
    const tl = gsap.timeline();
    $$('#stops .stop').forEach((li, i) => {
      const br = $('.branch', li), target = br.style.getPropertyValue('--fill');
      tl.fromTo($('.mk .rose', li), { opacity: 0, scale: 0.6, transformOrigin: '50% 60%' }, { opacity: 1, scale: 1, duration: 0.45 }, i * 0.14)
        .fromTo([$('.opener', li), $(':scope > .lore', li)], { opacity: 0, filter: 'blur(6px)' }, { opacity: 1, filter: 'blur(0px)', duration: 0.45, stagger: 0.06, clearProps: 'filter' }, i * 0.14 + 0.04)
        .fromTo(br, { '--fill': '0%' }, { '--fill': target, duration: 0.3, ease: 'power1.inOut' }, i * 0.14 + 0.12);
    });
  }

  /* ---------------- calendar ---------------- */
  const chapters = [
    { n: 'I', name: 'Chủ Nhật tui iu', when: 'Chủ Nhật · 23 · XI · năm chặng', lore: 'Năm đoá hồng chờ trên một cành gai.', st: 'bud' },
    { n: 'II', name: 'Đi Đà Lạt', when: 'Thứ Bảy · 06 · XII · ba chặng', lore: 'Sương núi sẽ giữ bí mật cho hai người.', st: 'bud', del: true },
    { n: 'III', secret: true, name: 'Lịch hẹn bí mật', when: 'Gai mở lúc 20:00 · 30 · XI', open: { name: 'Đêm cuối năm trên sân thượng', when: 'Thứ Năm · 31 · XII · hai chặng', lore: 'Năm cũ khép lại bằng một đoá hồng.' } },
    { n: 'IV', name: 'Ngày quen nhau', when: 'Thứ Tư · 12 · XI · chờ chấm điểm', lore: 'Gai vẫn chưa làm ai đau.', st: 'open' },
  ];
  function renderChapters() {
    $('#chapters').innerHTML = chapters.map((c, i) => `
      <li class="chapter ${c.secret ? 'secret' : ''}" data-i="${i}"><div>
        <button class="row" type="button">
          ${c.secret
            ? `<span class="mark">${roseSVG('black')}<svg class="coil" viewBox="0 0 40 44" aria-hidden="true"><path d="${thornPath(coil(20, 18, 18, 7, 2.6), { steps: 90, every: 6, len: 2.8 })}"/></svg></span>`
            : `<span class="mark">${roseSVG(c.st)}</span>`}
          <span><span class="numeral">Chương ${c.n}</span><b class="name">${c.name}</b><span class="when">${c.when}</span>${c.secret ? '<span class="oath">Gai giữ lời hứa thay bạn.</span>' : `<span class="lore">${c.lore}</span>`}</span>
        </button>
        ${c.del ? '<div class="row-tools"><button class="ghost" type="button" data-del>Xoá chương này</button></div>' : ''}
      </div></li>`).join('');
    holdClass($('#chapters'), '.row', 'held');
    $('#chapters').addEventListener('click', (e) => { if (e.target.closest('[data-del]')) deleteChapter(); });
  }
  function staggerChapters() {
    if (RM()) return;
    const rows = $$('#chapters .chapter:not(.gone) .row');
    gsap.fromTo(rows.slice(0, 6), { opacity: 0, filter: 'blur(5px)' }, { opacity: 1, filter: 'blur(0px)', duration: 0.4, stagger: 0.04, clearProps: 'filter' });
  }

  /* ---------------- undo with a burning wick ---------------- */
  let undoTimer = 0, fuseTl = null;
  function deleteChapter() {
    const li = $('#chapters .chapter[data-i="1"]');
    if (!li || li.classList.contains('gone')) return;
    Sound.play('del');
    const rose = $('.rose', li);
    const [x, y] = centerOf(rose);
    wither(rose);
    if (!RM()) for (let i = 0; i < 5; i++) setTimeout(() => petalBurst(x, y, { n: 1, heart: false, power: 0.4 }), i * 60);
    setTimeout(() => li.classList.add('gone'), 300);
    // the wick: 5 minutes of thorn branch burning from right to left
    const u = $('#undo'); u.hidden = false;
    const live = $('#fuse-live'), burnt = $('#fuse-burnt');
    const d = thornPath(wave([300, 7], [0, 7], 1.2, 6), { steps: 120, every: 8, len: 3.2 });
    live.setAttribute('d', d); burnt.setAttribute('d', d);
    const L = live.getTotalLength();
    live.style.strokeDasharray = `${L} ${L}`;
    gsap.fromTo(u, { opacity: 0, y: RM() ? 0 : 20 }, { opacity: 1, y: 0, duration: 0.4 });
    gsap.fromTo($$('.hl', u), { scaleX: RM() ? 1 : 0 }, { scaleX: 1, duration: 0.6 });
    const total = 300, start = Date.now();
    fuseTl?.kill();
    fuseTl = gsap.fromTo(live, { strokeDashoffset: 0 }, { strokeDashoffset: -L, duration: total, ease: 'none', onUpdate() { $('#ember').style.left = `${(1 - this.progress()) * 100}%`; } });
    clearInterval(undoTimer);
    const tick = () => {
      const left = Math.max(0, total - Math.floor((Date.now() - start) / 1000));
      $('#fuse-time').textContent = `Còn ${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')} để lấy lại`;
      if (!left) closeUndo(true);
    };
    tick(); undoTimer = setInterval(tick, 1000);
  }
  function closeUndo(expired) {
    if (expired) Sound.play('snuff');
    clearInterval(undoTimer); fuseTl?.kill();
    gsap.to('#undo', { opacity: 0, duration: 0.25, onComplete: () => { $('#undo').hidden = true; } });
  }
  $('#undo-btn').addEventListener('click', () => {
    const li = $('#chapters .chapter[data-i="1"]');
    closeUndo();
    Sound.play('undo');
    li.classList.remove('gone');
    setTimeout(() => { revive($('.rose', li)); }, 250);
    toast('Đã lấy lại “Đi Đà Lạt”.');
  });

  /* ---------------- secret unwrap ---------------- */
  function unwrapSecret() {
    const li = $('#chapters .chapter[data-i="2"]'); if (!li || li.dataset.open) return;
    li.dataset.open = '1';
    const c = chapters[2].open, coilPath = $('.coil path', li), rose = $('.rose', li), name = $('.name', li), when = $('.when', li);
    Sound.play('reveal');
    const tl = gsap.timeline();
    tl.add(drawOut(coilPath, 0.8), 0)
      .add(() => { rose.dataset.state = 'bud'; bloom(rose, 'open'); buzz(12); }, 0.45)
      .to([name, when], { opacity: 0, filter: 'blur(6px)', duration: 0.25, ease: 'power2.in' }, 0.3)
      .add(() => { name.textContent = c.name; when.textContent = c.when; $('.oath', li).outerHTML = `<span class="lore">${c.lore}</span>`; li.classList.remove('secret'); }, 0.56)
      .to([name, when], { opacity: 1, filter: 'blur(0px)', duration: 0.65 }, 0.6)
      .add(() => { const l = $('.lore', li); if (l && !RM()) gsap.fromTo(l, { opacity: 0 }, { opacity: 1, duration: 0.5 }); }, 0.8);
    if (RM()) tl.progress(1);
  }

  /* ---------------- scrapbook ---------------- */
  const Book = (() => {
    const cover = $('#cover'), tilt = $('#cover-tilt'), sheen = $('#sheen');
    const leaves = [0, 1, 2].map((i) => $(`.leaf[data-leaf="${i}"]`));
    let open = false, page = 0, busy = false;
    function ornament() {
      const W = 300, H = 470;
      $('#cover-orn').innerHTML = `<rect x="10" y="10" width="${W - 20}" height="${H - 20}"/><rect x="18" y="18" width="${W - 36}" height="${H - 36}" stroke-opacity=".45"/>`
        + `<path d="${thornPath(wave([30, 60], [270, 60], 5, 2.5), { steps: 70, every: 5, len: 4 })}"/><path d="${thornPath(wave([30, H - 60], [270, H - 60], 5, 2.5, 1.7), { steps: 70, every: 5, len: 4 })}"/>`
        + `<g transform="translate(150 60)"><g class="rose" data-state="open">${roseInner({ stem: false })}</g></g><g transform="translate(150 ${H - 56}) scale(.8)"><g class="rose" data-state="bud">${roseInner({ stem: false })}</g></g>`;
    }
    const sheenOnce = () => { sheen.classList.remove('run'); void sheen.offsetWidth; sheen.classList.add('run'); };
    function setLabel() { $('#pg-label').textContent = `Trang ${page + 1} / 3`; }
    function openBook() {
      if (open || busy) return Promise.resolve();
      busy = true; open = true;
      Sound.play('bookOpen');
      tilt.style.transform = '';
      return new Promise((res) => {
        gsap.timeline({ onComplete: () => { cover.style.visibility = 'hidden'; busy = false; $('#book-nav').hidden = false; $('#book-close').hidden = false; res(); } })
          .to(cover, { rotationY: RM() ? 0 : -168, opacity: RM() ? 0 : 1, transformPerspective: 1400, duration: RM() ? 0.2 : 1.1, ease: 'power3.inOut' })
          .fromTo($('.paper', leaves[0]), { filter: 'brightness(.15)' }, { filter: 'brightness(1)', duration: RM() ? 0.2 : 1, clearProps: 'filter' }, RM() ? 0 : 0.3);
      });
    }
    function turn(dir) {
      if (!open || busy) return Promise.resolve();
      const to = page + dir; if (to < 0 || to > 2) return Promise.resolve();
      busy = true; Sound.play('page');
      const leaf = dir > 0 ? leaves[page] : leaves[to];
      if (dir < 0) leaf.style.visibility = 'visible';
      return new Promise((res) => {
        const tl = gsap.timeline({ onComplete: () => { if (dir > 0) leaf.style.visibility = 'hidden'; page = to; setLabel(); busy = false; res(); } });
        if (RM()) { tl.set(leaf, { rotationY: dir > 0 ? -180 : 0 }); return; }
        tl.fromTo(leaf, { rotationY: dir > 0 ? 0 : -180 }, { rotationY: dir > 0 ? -180 : 0, transformPerspective: 1400, duration: 0.8, ease: 'power2.inOut' })
          .fromTo($('.shadow', leaf), { opacity: 0 }, { opacity: 0.85, duration: 0.4, yoyo: true, repeat: 1, ease: 'sine.inOut' }, 0);
      });
    }
    function close() {
      if (!open || busy) return;
      leaves.forEach((l) => { gsap.set(l, { rotationY: 0 }); l.style.visibility = 'visible'; });
      page = 0; setLabel(); cover.style.visibility = 'visible'; busy = true;
      gsap.to(cover, { rotationY: 0, opacity: 1, duration: RM() ? 0.2 : 0.9, ease: 'power3.inOut', onComplete: () => { open = false; busy = false; } });
      $('#book-nav').hidden = true; $('#book-close').hidden = true;
    }
    async function goTo(p) { await openBook(); while (page < p) await turn(1); }
    function init() {
      ornament();
      cover.addEventListener('pointermove', (e) => {
        if (e.pointerType !== 'mouse' || RM()) return;
        const r = cover.getBoundingClientRect(), fx = (e.clientX - r.left) / r.width - 0.5, fy = (e.clientY - r.top) / r.height - 0.5;
        tilt.style.transform = `rotateY(${(fx * 12).toFixed(2)}deg) rotateX(${(-fy * 9).toFixed(2)}deg)`;
      });
      cover.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') sheenOnce(); });
      cover.addEventListener('pointerleave', () => { tilt.style.transform = ''; });
      cover.addEventListener('pointerdown', (e) => { if (e.pointerType !== 'mouse') sheenOnce(); });
      cover.addEventListener('click', () => openBook());
      cover.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openBook(); } });
      $('#pg-next').addEventListener('click', () => turn(1));
      $('#pg-prev').addEventListener('click', () => turn(-1));
      $('#book-close').addEventListener('click', close);
      let last = 0, lastT = 0;
      leaves.forEach((leaf) => leaf.addEventListener('pointerup', (e) => {
        const r = leaf.getBoundingClientRect(), fx = (e.clientX - r.left) / r.width, now = performance.now();
        if (now - lastT < 320 && Math.abs(e.clientX - last) < 30) { const [x, y] = toApp(e.clientX, e.clientY); petalBurst(x, y, { n: 14 }); Sound.play('dbl'); lastT = 0; return; }
        lastT = now; last = e.clientX;
        if (fx > 0.72) turn(1); else if (fx < 0.18) turn(-1);
      }));
    }
    return { init, goTo, close };
  })();

  async function pressRose() {
    await Book.goTo(2);
    const svg = $('#pressed');
    svg.innerHTML = `<g class="pr">${roseInner()}</g>`;
    const g = $('.pr', svg);
    gsap.set($$('.p', svg), { fill: 'rgba(40,10,16,.18)', stroke: 'rgba(40,10,16,.75)' });
    gsap.set($$('.r-core, .stem, .s', svg), { stroke: 'rgba(40,10,16,.75)' });
    gsap.set($('.r-bud', svg), { opacity: 0 });
    const tl = gsap.timeline();
    if (RM()) tl.set(svg, { opacity: 1 }).set(g, { scaleY: 0.45, scaleX: 1.15, transformOrigin: '50% 60%', smoothOrigin: false }).add(() => Sound.play('press'));
    else {
      tl.fromTo(svg, { opacity: 0, y: -260, rotation: -40 }, { opacity: 1, y: 0, rotation: -8, duration: 0.9, ease: 'power2.in' })
        .add(() => Sound.play('press'))
        .to(g, { scaleY: 0.45, scaleX: 1.18, transformOrigin: '50% 60%', smoothOrigin: false, duration: 0.18, ease: 'power4.out' })
        .to(svg, { rotation: -12, duration: 0.18 }, '<')
        .add(() => { const [x, y] = centerOf(svg); petalBurst(x, y, { n: 6, heart: false, power: 0.5 }); buzz(14); });
    }
    tl.add(() => banner('Ký ức đã được ép vào trang sách', 'Chủ Nhật tui iu'), '+=0.15');
  }

  /* ---------------- our corner ---------------- */
  let countsDone = false;
  function countUp() {
    if (countsDone) return; countsDone = true;
    $$('[data-count]').forEach((el) => {
      const to = +el.dataset.count;
      if (RM()) { el.textContent = to; return; }
      const o = { v: 0 };
      gsap.to(o, { v: to, duration: 0.9, ease: 'power2.out', onUpdate: () => { el.textContent = Math.round(o.v); } });
    });
  }
  function hug() {
    const view = $('#v-us'), svg = $('#hugpath'), path = $('#hug-vine');
    const vr = view.getBoundingClientRect(), s = scale();
    const at = (el) => { const r = el.getBoundingClientRect(); return [(r.left + r.width / 2 - vr.left) / s, (r.top + r.height * 0.35 - vr.top) / s + view.scrollTop]; };
    const a = at($('#who-jue')), b = at($('#who-minthu'));
    const c = [(a[0] + b[0]) / 2, Math.min(a[1], b[1]) - 70];
    path.setAttribute('d', thornPath(quad(a, c, b), { steps: 70, every: 6, len: 4.5 }));
    gsap.set(path, { opacity: 1 });
    $$('.hug-rose', svg).forEach((n) => n.remove());
    svg.insertAdjacentHTML('beforeend', `<g class="hug-rose" transform="translate(${b[0].toFixed(1)} ${(b[1] - 14).toFixed(1)})"><g class="rose" data-state="bud">${roseInner({ stem: false })}</g></g>`);
    const hr = $('.hug-rose .rose', svg);
    buzz([10, 30, 10, 30, 40]);
    Sound.play('hug');
    const tl = gsap.timeline();
    tl.add(drawIn(path, 1.1, 0, 'power2.inOut'), 0)
      .add(() => { bloom(hr, 'open'); }, 1.0);
    if (!RM()) {
      const L = path.getTotalLength(), layer = $('#burst'), [vx0, vy0] = toApp(vr.left, vr.top);
      for (let i = 0; i < 6; i++) {
        const o = { t: 0 };
        layer.insertAdjacentHTML('beforeend', PETAL_SVG(rnd(7, 11)));
        const el = layer.lastElementChild;
        gsap.set(el, { opacity: 0 });
        tl.to(o, { t: 1, duration: 1.2, ease: 'power1.inOut', onStart: () => gsap.set(el, { opacity: 0.9 }), onUpdate: () => {
          const pt = path.getPointAtLength(o.t * L);
          gsap.set(el, { x: vx0 + pt.x + Math.sin(o.t * 9 + i) * 8 - 5, y: vy0 + pt.y - view.scrollTop + Math.cos(o.t * 7 + i) * 8 - 6, rotation: o.t * 540 + i * 40 });
        }, onComplete: () => gsap.to(el, { opacity: 0, y: '+=30', duration: 0.6, onComplete: () => el.remove() }) }, 0.25 + i * 0.09);
      }
    }
    tl.to([path, $('.hug-rose', svg)], { opacity: 0, duration: 0.6 }, '+=0.9');
    toast('Đã gửi một cái ôm cho Minthư.');
  }
  $('#hug-btn').addEventListener('click', hug);
  $('#who-minthu').addEventListener('click', (e) => {
    const [x, y] = e.clientX ? toApp(e.clientX, e.clientY) : centerOf(e.currentTarget);
    petalBurst(x, y, { n: 1, heart: false, power: 1.4 }); buzz(15); Sound.play('poke');
    toast('Đã chọc yêu Minthư.');
  });

  /* ---------------- theme tab ---------------- */
  function hexToRgb(h) { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
  const lum = ([r, g, b]) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
  const onBlack = (rgb) => (lum(rgb) + 0.05) / 0.05;
  function lift(rgb) { let c = rgb.slice(), k = 0; while (onBlack(c) < 3 && k < 40) { c = c.map((v) => Math.round(v + (255 - v) * 0.06)); k++; } return c; }
  const rgbStr = (c) => `rgb(${c[0]}, ${c[1]}, ${c[2]})`;
  function setAccent(rgb) {
    if (RM()) { html.style.setProperty('--accent', rgbStr(rgb)); return; }
    const cur = getComputedStyle(html).getPropertyValue('--accent').trim();
    gsap.fromTo(html, { '--accent': cur }, { '--accent': rgbStr(rgb), duration: 0.3, ease: 'power1.inOut' });
  }
  function ringOn(btn) {
    const sv = $('svg', btn), p = $('path', sv);
    sv.setAttribute('viewBox', '0 0 52 52');
    p.setAttribute('d', thornPath(circ(26, 26, 22), { steps: 48, every: 4, len: 3, start: 2 }));
    gsap.set(p, { opacity: 1 });
    drawIn(p, 0.6);
  }
  function wireTheme() {
    const sws = $$('#swatches .sw');
    const clear = () => sws.forEach((o) => { if (o.tagName === 'BUTTON') o.setAttribute('aria-pressed', 'false'); gsap.set($('svg path', o), { opacity: 0 }); });
    sws.forEach((b) => {
      if (b.tagName !== 'BUTTON') return;
      b.addEventListener('click', () => { clear(); b.setAttribute('aria-pressed', 'true'); ringOn(b); setAccent(hexToRgb(b.dataset.c)); $('#lift-note').textContent = ''; Sound.play('swatch'); });
    });
    const custom = $('#custom-color'), cl = $('#sw-custom');
    custom.addEventListener('change', () => Sound.play('swatch'));
    custom.addEventListener('input', () => {
      const raw = hexToRgb(custom.value), ok = lift(raw), lifted = ok.join() !== raw.join();
      clear(); ringOn(cl);
      gsap.fromTo($('.dot', cl), { background: rgbStr(raw) }, { background: rgbStr(ok), duration: lifted && !RM() ? 0.9 : 0.01, ease: 'power2.inOut' });
      setAccent(ok);
      $('#lift-note').textContent = lifted ? 'Màu này hơi tối trên nền đen, nên đã được nâng sáng một chút để vẫn nhìn rõ.' : '';
    });
    clear(); sws[0].setAttribute('aria-pressed', 'true');
    const p0 = $('svg path', sws[0]); $('svg', sws[0]).setAttribute('viewBox', '0 0 52 52');
    p0.setAttribute('d', thornPath(circ(26, 26, 22), { steps: 48, every: 4, len: 3, start: 2 })); gsap.set(p0, { opacity: 1 });

    const worlds = $$('#worlds .world');
    const frameFor = (w) => {
      const p = $('.frame path', w), W = w.offsetWidth, H = w.offsetHeight;
      $('.frame', w).setAttribute('viewBox', `0 0 ${W} ${H}`);
      p.setAttribute('d', thornPath(rectLoop(W, H, 2), { steps: 120, every: 6, len: 3.4, start: 2 }));
      return p;
    };
    worlds.forEach((w) => w.addEventListener('click', () => {
      worlds.forEach((o) => { o.setAttribute('aria-pressed', 'false'); gsap.set($('.frame path', o), { opacity: 0 }); });
      w.setAttribute('aria-pressed', 'true');
      const p = frameFor(w); gsap.set(p, { opacity: 1 }); drawIn(p, 0.9);
      if (w.dataset.world !== 'gothic') toast('Mock này chỉ dựng world gothic.');
    }));
    worlds.forEach((o) => gsap.set($('.frame path', o), { opacity: 0 }));
    // draw the selected frame the first time the tab is seen
    themeFrame = () => { const w = worlds.find((x) => x.getAttribute('aria-pressed') === 'true'); const p = frameFor(w); gsap.set(p, { opacity: 1 }); drawIn(p, 0.9); };

    $$('#fonts button').forEach((b) => b.addEventListener('click', () => {
      $$('#fonts button').forEach((o) => o.setAttribute('aria-pressed', 'false'));
      b.setAttribute('aria-pressed', 'true');
      html.style.setProperty('--f-black', getComputedStyle($('.sample', b)).fontFamily);
    }));
  }
  let themeFrame = () => {}, themeSeen = false;

  /* ---------------- sheet ---------------- */
  let sheetOpen = false;
  function openSheet() {
    if (sheetOpen) return; sheetOpen = true;
    Sound.play('cloth');
    const sh = $('#sheet'), sc = $('#scrim');
    sh.hidden = false; sc.hidden = false; requestAnimationFrame(() => sc.classList.add('on'));
    $('#f-title').classList.remove('bad');
    gsap.timeline()
      .fromTo(sh, { yPercent: 102 }, { yPercent: 0, duration: RM() ? 0.01 : 0.32 })
      .fromTo('#sheet-edge', { scaleX: RM() ? 1 : 0 }, { scaleX: 1, duration: 0.45 }, 0.1)
      .fromTo('#sheet-title', { opacity: 0, filter: 'blur(6px)' }, { opacity: 1, filter: 'blur(0px)', duration: RM() ? 0.01 : 0.45 }, 0.12);
  }
  function closeSheet() {
    if (!sheetOpen) return Promise.resolve(); sheetOpen = false;
    const sh = $('#sheet'), sc = $('#scrim');
    sc.classList.remove('on');
    return new Promise((res) => gsap.to(sh, { yPercent: 102, duration: RM() ? 0.01 : 0.2, ease: 'power3.in', onComplete: () => { sh.hidden = true; sc.hidden = true; res(); } }));
  }
  function wireSheet() {
    const create = $('#create');
    create.addEventListener('pointerdown', () => create.classList.add('pressed'));
    ['pointerup', 'pointercancel', 'pointerleave'].forEach((ev) => create.addEventListener(ev, () => create.classList.remove('pressed')));
    create.addEventListener('click', openSheet);
    $('#scrim').addEventListener('click', closeSheet);
    $('#sheet-cancel').addEventListener('click', closeSheet);
    $$('#vis button').forEach((b) => b.addEventListener('click', () => { $$('#vis button').forEach((o) => o.setAttribute('aria-pressed', String(o === b))); }));
    $('#in-title').addEventListener('input', () => $('#f-title').classList.remove('bad'));
    $('#sheet').addEventListener('submit', async (e) => {
      e.preventDefault();
      const title = $('#in-title').value.trim(), f = $('#f-title');
      if (!title) {
        f.classList.add('bad'); buzz([20, 40, 20]); Sound.play('error');
        if (!RM()) gsap.fromTo(f, { x: 0 }, { keyframes: { x: [-6, 6, -4, 4, 0] }, duration: 0.32, ease: 'none' });
        $('#in-title').focus();
        return;
      }
      const btn = $('#sheet-save'); btn.classList.add('busy'); $('.txt', btn).textContent = 'Đang lưu…';
      await new Promise((r) => setTimeout(r, 900));
      btn.classList.remove('busy'); $('.txt', btn).textContent = 'Treo lên bảng';
      await closeSheet();
      const [y, m, d] = $('#in-date').value.split('-').map(Number), [hh, mm] = $('#in-time').value.split(':').map(Number);
      const when = new Date(y, (m || 1) - 1, d || 1, hh || 0, mm || 0).getTime();
      faces[0] = { ...faces[0], title, target: when > Date.now() ? when : Date.now() + 86400000 };
      face = 0; $('#in-title').value = '';
      await go('v-now');
      $('#v-now').scrollTo({ top: 0, behavior: RM() ? 'auto' : 'smooth' });
      renderFace(0, false);
      Sound.play('create');
      Sign.descend();
      toast('Đã treo lịch hẹn mới lên bảng.');
    });
  }

  /* ---------------- PIN, loader, intro ---------------- */
  function buildPin() {
    $('#pin-buds').innerHTML = [0, 1, 2, 3].map(() => roseSVG('bud', '', { stem: false })).join('');
    $('#keys').innerHTML = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', 'del'].map((k) => (k === '' ? '<span></span>' : k === 'del'
      ? '<button type="button" data-k="del" aria-label="Xoá một số"><svg><use href="#i-del"/></svg></button>'
      : `<button type="button" data-k="${k}">${k}</button>`)).join('');
    $('#gate-l').setAttribute('d', thornPath(wave([0, 12], [200, 12], 3, 1.5), { steps: 50, every: 5, len: 4 }));
    $('#gate-r').setAttribute('d', thornPath(wave([0, 12], [200, 12], 3, 1.5, Math.PI), { steps: 50, every: 5, len: 4 }));
  }
  let code = '', pinDone = null;
  function showPin() {
    code = ''; buildPin();
    const pin = $('#pin'); pin.hidden = false; gsap.set(pin, { clipPath: 'inset(0% 0% 0% 0%)', opacity: 1 });
    gsap.set('#gate svg', { x: 0 });
    $('#pin-msg').textContent = 'Mã nào cũng mở được, trừ 0000 để thử nhập sai.';
    $$('#gate path').forEach((p, i) => drawIn(p, 0.9, 0.1 * i));
    return new Promise((res) => { pinDone = res; });
  }
  $('#keys').addEventListener('click', (e) => {
    const k = e.target.closest('button')?.dataset.k; if (!k) return;
    const buds = $$('#pin-buds .rose');
    if (k === 'del') { if (code.length) { code = code.slice(0, -1); gsap.to(buds[code.length], { scale: 1, filter: 'none', duration: 0.2, transformOrigin: '50% 60%' }); } return; }
    if (code.length >= 4) return;
    const b = buds[code.length]; code += k;
    gsap.to(b, { scale: 1.16, filter: 'drop-shadow(0 0 4px rgba(255,255,255,.7))', duration: 0.18, transformOrigin: '50% 60%' });
    buzz(6); Sound.play('pinKey', code.length - 1);
    if (code.length === 4) setTimeout(checkPin, 220);
  });
  function checkPin() {
    const buds = $$('#pin-buds .rose');
    if (code === '0000') {
      Sound.play('pinBad'); buzz([20, 40, 20]);
      $('#pin-msg').textContent = 'Mã chưa đúng. Cổng gai vẫn khép.';
      const tl = gsap.timeline({ onComplete: () => { code = ''; } });
      if (!RM()) tl.to('#pin-buds', { keyframes: { x: [-8, 8, -6, 6, -3, 0] }, duration: 0.42, ease: 'none' });
      tl.to(buds, { scale: 1, filter: 'none', duration: 0.25 });
      return;
    }
    $('#pin-msg').textContent = 'Cổng đang mở…';
    const tl = gsap.timeline({ onComplete: () => { $('#pin').hidden = true; pinDone?.(); } });
    buds.forEach((b, i) => tl.add(() => { gsap.set(b, { scale: 1, filter: 'none' }); bloom(b, 'open'); }, i * 0.14));
    Sound.play('pinOk');
    tl.add(() => { buzz(12); }, 0.2);
    if (RM()) tl.to('#pin', { opacity: 0, duration: 0.3 }, 0.8);
    else {
      tl.to('#gate .l', { x: '-105%', duration: 0.8, ease: 'power3.inOut' }, 0.95)
        .to('#gate .r', { x: '105%', duration: 0.8, ease: 'power3.inOut' }, 0.95)
        .to('#pin', { clipPath: 'inset(0% 50% 0% 50%)', duration: 0.9, ease: 'power3.inOut' }, 1.05);
    }
  }
  function showLoader() {
    const ld = $('#loader'); ld.hidden = false; gsap.set(ld, { opacity: 1 });
    const v = $('#loader-vine'), w = wave([10, 34], [270, 34], 6, 1.5);
    v.setAttribute('d', thornPath(w, { steps: 70, every: 7, len: 5 }));
    $('#loader-buds').innerHTML = [0.22, 0.5, 0.78].map((t) => { const p = w(t); return `<g transform="translate(${p[0].toFixed(1)} ${(p[1] - 12).toFixed(1)}) scale(.62)"><g class="rose" data-state="bud">${roseInner({ stem: false })}</g></g>`; }).join('');
    return new Promise((res) => {
      const tl = gsap.timeline({ onComplete: () => { ld.hidden = true; res(); } });
      tl.add(drawIn(v, 1, 0), 0)
        .fromTo($$('#loader-buds .rose'), { opacity: 0 }, { opacity: 1, duration: 0.4, stagger: 0.22 }, 0.2)
        .to(ld, { opacity: 0, duration: 0.3 }, '+=0.25');
    });
  }

  let introTl = null;
  function buildScene() {
    const svg = $('#scene');
    const vine = thornPath(wave([-10, 410], [400, 410], 7, 2), { steps: 80, every: 6, len: 6 });
    const arches = [arch(195, 690, 290, 470), arch(48, 640, 120, 300), arch(342, 640, 120, 300)];
    const roseAt = [[0, 0.12], [0, 0.3], [0, 0.5], [0, 0.7], [0, 0.88], [1, 0.4], [1, 0.75], [2, 0.25], [2, 0.6]];
    svg.innerHTML = `<path id="sc-vine" d="${vine}"/>`
      + arches.map((a, i) => `<path class="sc-arch" d="${thornPath(a, { steps: 70, every: 6, len: 5.5 })}" data-i="${i}"/>`).join('')
      + roseAt.map(([ai, t]) => { const p = arches[ai](t); return `<g class="sc-rose" transform="translate(${p[0].toFixed(1)} ${p[1].toFixed(1)}) scale(1.35)"><g class="rose" data-state="bud" style="opacity:0">${roseInner({ stem: false })}</g></g>`; }).join('');
  }
  function playIntro() {
    return new Promise((res) => {
      const intro = $('#intro'); buildScene(); intro.hidden = false;
      gsap.set(intro, { opacity: 1, backgroundColor: '#000' });
      gsap.set(['#scene', '#intro-title'], { opacity: 1 });
      gsap.set('#intro-couple', { opacity: 0 }); gsap.set('#intro-title', { opacity: 0 });
      gsap.set('#intro-mini', { yPercent: -120, xPercent: -50, x: 0, y: 0, scale: 1, opacity: 1, top: 0, left: '50%' });
      const finish = () => { intro.hidden = true; res(); };
      if (RM()) { finish(); return; }
      const snd = Sound.play('intro');
      const vine = $('#sc-vine'), arches = $$('.sc-arch'), roses = $$('.sc-rose .rose');
      arches.forEach((a) => prime(a)); prime(vine);
      introTl?.kill();
      introTl = gsap.timeline({ onComplete: finish });
      introTl.to(vine, { strokeDashoffset: 0, duration: 0.8, ease: 'power2.inOut' }, 0)
        .to(vine, { opacity: 0, duration: 0.5 }, 0.9)
        .to(arches, { strokeDashoffset: 0, duration: 0.8, ease: 'power2.inOut', stagger: 0.08 }, 0.8);
      roses.forEach((r, i) => introTl.add(() => { gsap.set(r, { opacity: 1 }); bloom(r, 'open'); }, 1.6 + i * 0.1));
      introTl.fromTo('#intro-couple', { opacity: 0, scale: 1.05, filter: 'blur(10px)' }, { opacity: 1, scale: 1, filter: 'blur(0px)', duration: 1, ease: 'power2.out' }, 2.6)
        .add(() => { const r = $('#intro-couple').getBoundingClientRect(); const [x, y] = toApp(r.left + r.width / 2, r.top + r.height * 0.4); petalBurst(x, y, { n: 18, heart: false, power: 1.6 }); }, 2.7)
        .fromTo('#intro-title', { opacity: 0, filter: 'blur(8px)' }, { opacity: 1, filter: 'blur(0px)', duration: 0.8 }, 2.9)
        .to('#intro-mini', { yPercent: 0, top: '15%', duration: 0.6, ease: 'power3.out' }, 3.6)
        // tail: the board flies to the real sign while the scene fades
        .add(() => {
          const m = $('#intro-mini'), a = m.getBoundingClientRect(), b = $('#sign').getBoundingClientRect(), s = scale();
          gsap.to(m, { x: `+=${(b.left + b.width / 2 - (a.left + a.width / 2)) / s}`, y: `+=${(b.top + b.height / 2 - (a.top + a.height / 2)) / s}`, scale: b.width / a.width, duration: 1, ease: 'power3.inOut' });
        }, 4.2)
        .to(['#scene', '#intro-couple', '#intro-title'], { opacity: 0, duration: 0.6 }, 4.2)
        .to(intro, { backgroundColor: 'rgba(0,0,0,0)', duration: 0.8 }, 4.3)
        .to('#intro-mini', { opacity: 0, duration: 0.35 }, 5.1)
        .add(() => { Sign.kick(20, 20); }, 5.2);
      $('#intro-skip').onclick = () => { introTl.kill(); snd?.stop(); finish(); };
    });
  }

  /* ---------------- navigation ---------------- */
  const navBtns = $$('#gnav button');
  function placeDiamond(btn, animate) {
    if (!btn) return;
    const x = btn.offsetLeft + btn.offsetWidth / 2;
    if (animate && !RM()) gsap.to('#diamond', { x, duration: 0.3, ease: 'power3.out' }); else gsap.set('#diamond', { x });
  }
  let switching = Promise.resolve();
  function go(id) {
    switching = switching.then(() => new Promise((res) => {
      const cur = $('.view:not([hidden])'), next = $(`#${id}`);
      if (cur === next) { res(); return; }
      const btn = navBtns.find((b) => b.dataset.view === id);
      navBtns.forEach((b) => b.removeAttribute('aria-current')); btn.setAttribute('aria-current', 'page');
      placeDiamond(btn, true);
      Sound.play('tab', navBtns.indexOf(btn));
      if (!RM()) gsap.fromTo($('svg', btn), { strokeDasharray: 90, strokeDashoffset: 90 }, { strokeDashoffset: 0, duration: 0.26, ease: 'power2.out', clearProps: 'strokeDasharray,strokeDashoffset' });
      gsap.to(cur, { opacity: 0, duration: RM() ? 0.01 : 0.16, ease: 'power1.in', onComplete: () => {
        cur.hidden = true; gsap.set(cur, { clearProps: 'opacity' });
        next.hidden = false;
        onShow(id);
        if (RM()) { res(); return; }
        gsap.fromTo(next, { opacity: 0, filter: 'blur(6px)' }, { opacity: 1, filter: 'blur(0px)', duration: 0.28, clearProps: 'filter', onComplete: res });
      } });
    }));
    return switching;
  }
  function onShow(id) {
    if (id === 'v-now') { Petals.size(); if (heroSeen) { Petals.start(); Lantern.start(); } } else { Petals.stop(); Lantern.stop(); }
    if (id === 'v-cal') staggerChapters();
    if (id === 'v-us') countUp();
    if (id === 'v-theme' && !themeSeen) { themeSeen = true; requestAnimationFrame(themeFrame); }
    $$(`#${id} [data-rule].closed`).forEach((r) => io.observe(r));
  }
  navBtns.forEach((b) => b.addEventListener('click', () => go(b.dataset.view)));

  /* ---------------- moments deck ---------------- */
  async function bloomStage() {
    await go('v-now');
    const li = $('#stops .stop[data-i="2"]'), next = $('#stops .stop[data-i="3"]');
    if (!li.classList.contains('now')) { toast('Chặng III đã nở rồi. Bấm “Đặt lại mock” để xem lại.'); return; }
    drawJourney();
    li.scrollIntoView({ behavior: RM() ? 'auto' : 'smooth', block: 'center' });
    await new Promise((r) => setTimeout(r, RM() ? 50 : 700));
    banner('Một đoá hồng đã nở', 'Ăn trưaaaa');
    const rose = $('.mk .rose', li);
    rose.classList.remove('breathe');
    gsap.delayedCall(0.2, () => {
      bloom(rose, 'open'); Sound.play('bloom'); buzz(12);
      const [x, y] = centerOf(rose); petalBurst(x, y, { n: 7, heart: false, power: 0.7 });
      li.classList.remove('now'); li.classList.add('past');
      $('.opener .t', li).textContent = 'III · 12:00 – 13:30';
    });
    gsap.delayedCall(0.55, () => gsap.fromTo($('.branch', li), { '--fill': '45%' }, { '--fill': '100%', duration: RM() ? 0.01 : 0.6, ease: 'power1.inOut' }));
    gsap.delayedCall(1.15, () => {
      next.classList.remove('up'); next.classList.add('now');
      $('.opener .t', next).textContent = 'IV · 13:45 – 15:15 · còn 1 giờ 30 phút';
      const nr = $('.mk .rose', next); bloom(nr, 'now'); nr.classList.add('breathe');
      gsap.fromTo($('.branch', next), { '--fill': '0%' }, { '--fill': '45%', duration: RM() ? 0.01 : 0.6, delay: 0.4 });
      const rc = $('#rose-count'); rc.textContent = 'Năm đoá hồng. Ba đoá đã nở.';
      if (!RM()) gsap.fromTo(rc, { opacity: 0, filter: 'blur(5px)' }, { opacity: 1, filter: 'blur(0px)', duration: 0.6 });
    });
  }
  async function revealMoment() {
    await go('v-cal');
    const li = $('#chapters .chapter[data-i="2"]');
    if (li.dataset.open) { toast('Hẹn bí mật đã mở. Bấm “Đặt lại mock” để xem lại.'); return; }
    li.scrollIntoView({ behavior: RM() ? 'auto' : 'smooth', block: 'center' });
    setTimeout(unwrapSecret, RM() ? 50 : 500);
  }
  const moments = {
    pin: async () => { await go('v-now'); $('#v-now').scrollTo({ top: 0 }); await showPin(); await showLoader(); await playIntro(); },
    intro: async () => { await go('v-now'); $('#v-now').scrollTo({ top: 0 }); await playIntro(); },
    bloom: bloomStage,
    reveal: revealMoment,
    delete: async () => { await go('v-cal'); setTimeout(deleteChapter, 250); },
    rate: async () => { await go('v-book'); setTimeout(pressRose, 200); },
    hug: async () => { await go('v-us'); setTimeout(hug, 300); },
    create: openSheet,
    reset: () => location.reload(),
  };
  $$('#moments .moment').forEach((b) => b.addEventListener('click', () => {
    if (b.dataset.m !== 'reset' && matchMedia('(max-width: 700px)').matches) device.scrollIntoView({ behavior: RM() ? 'auto' : 'smooth', block: 'start' });
    moments[b.dataset.m]?.();
  }));

  /* ---------------- switches ---------------- */
  const paintSwitch = (sel, on) => $$(sel).forEach((b) => { b.setAttribute('aria-pressed', String(on)); const r = $('.rose', b); if (r) r.dataset.state = on ? 'now' : 'open'; });
  function setSound(on) {
    Sound.on = on; paintSwitch('#sw-sound, #sw-sound-2', on);
    if (on) Sound.play('bloom');
  }
  function setMusic(on) {
    paintSwitch('#sw-music, #sw-music-2', on);
    if (on) Sound.startMusic(); else Sound.stopMusic();
  }
  $$('#sw-sound, #sw-sound-2').forEach((b) => b.addEventListener('click', () => setSound(!Sound.on)));
  $$('#sw-music, #sw-music-2').forEach((b) => b.addEventListener('click', () => setMusic(!Sound.music)));
  paintSwitch('#sw-sound, #sw-sound-2', Sound.on);
  $('#sw-rm').addEventListener('click', (e) => {
    const on = !html.classList.contains('rm'); html.classList.toggle('rm', on);
    e.currentTarget.setAttribute('aria-pressed', String(on));
    const r = $('.rose', e.currentTarget); if (r) r.dataset.state = on ? 'now' : 'open';
    if (on) { Petals.stop(); Lantern.start(); } else if (!$('#v-now').hidden && heroSeen) { Petals.start(); Lantern.start(); }
  });

  function fitDesk() {
    if (!device.classList.contains('desk')) { device.style.transform = ''; wrap.style.height = ''; wrap.style.justifyItems = ''; return; }
    const s = Math.min(1, wrap.clientWidth / 1280);
    device.style.transform = `scale(${s})`; wrap.style.height = `${Math.ceil(800 * s)}px`;
    wrap.style.justifyItems = s < 1 ? 'start' : 'center';
  }
  function setSize(desk) {
    device.classList.toggle('desk', desk);
    $('#sz-phone').setAttribute('aria-pressed', String(!desk)); $('#sz-desk').setAttribute('aria-pressed', String(desk));
    fitDesk();
    requestAnimationFrame(() => { Petals.size(); placeDiamond($('#gnav button[aria-current="page"]'), false); if (!$('#v-now').hidden && heroSeen) Lantern.start(); });
  }
  $('#sz-phone').addEventListener('click', () => setSize(false));
  $('#sz-desk').addEventListener('click', () => setSize(true));
  addEventListener('resize', () => { fitDesk(); Petals.size(); placeDiamond($('#gnav button[aria-current="page"]'), false); });

  /* ---------------- parallax + visibility ---------------- */
  const heroImg = $('#hero-img');
  gsap.set(heroImg, { xPercent: -50, x: 0, y: 0 });
  let ticking = false;
  $('#v-now').addEventListener('scroll', () => {
    if (ticking) return; ticking = true;
    requestAnimationFrame(() => { ticking = false; if (!RM()) gsap.set(heroImg, { y: $('#v-now').scrollTop * 0.4 }); });
  }, { passive: true });
  let heroSeen = false;
  const io = new IntersectionObserver((entries) => {
    entries.forEach((en) => {
      if (en.target.id === 'hero') {
        heroSeen = en.isIntersecting;
        if (en.isIntersecting && !$('#v-now').hidden) { Petals.start(); Lantern.start(); } else { Petals.stop(); Lantern.stop(); }
      } else if (en.target.id === 'stops') {
        if (en.isIntersecting) drawJourney();
      } else if (en.isIntersecting) {
        en.target.classList.remove('closed'); io.unobserve(en.target);
      }
    });
  }, { threshold: 0.12 });
  document.addEventListener('visibilitychange', () => {
    if (Sound.ctx) { if (document.hidden) Sound.ctx.suspend(); else if (Sound.on || Sound.music) Sound.ctx.resume(); }
    if (document.hidden) { Petals.stop(); Lantern.stop(); } else if (!$('#v-now').hidden && heroSeen) { Petals.start(); Lantern.start(); }
  });

  $('#go-journey').addEventListener('click', (e) => {
    e.preventDefault();
    const link = e.currentTarget; link.classList.add('lit'); setTimeout(() => link.classList.remove('lit'), 500);
    $('#v-now').scrollTo({ top: $('#journey').offsetTop, behavior: RM() ? 'auto' : 'smooth' });
  });

  /* ---------------- boot ---------------- */
  gsap.set('#sheet', { yPercent: 102 });
  renderFace(0, false);
  renderStops(); wireStops();
  renderChapters();
  Sign.init(); Book.init(); wireTheme(); wireSheet();
  Petals.init(); Lantern.init();
  placeDiamond(navBtns[0], false);
  io.observe($('#hero')); io.observe($('#stops')); $$('#v-now [data-rule]').forEach((r) => io.observe(r));
  mq.addEventListener?.('change', () => { if (RM()) { Petals.stop(); Lantern.start(); } });
})();
