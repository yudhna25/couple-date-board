import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { GothicSoundEvent } from '@/components/gothic/sound';

class FakeParam {
  value = 0;
  setValueAtTime = vi.fn();
  linearRampToValueAtTime = vi.fn();
  exponentialRampToValueAtTime = vi.fn();
  setTargetAtTime = vi.fn();
  cancelScheduledValues = vi.fn();
}

class FakeNode {
  gain = new FakeParam();
  frequency = new FakeParam();
  Q = new FakeParam();
  playbackRate = new FakeParam();
  threshold = new FakeParam();
  knee = new FakeParam();
  ratio = new FakeParam();
  attack = new FakeParam();
  release = new FakeParam();
  buffer?: unknown;
  loop = false;
  connect = vi.fn();
  start = vi.fn();
  stop = vi.fn();
}

class FakeAudioContext {
  static instances: FakeAudioContext[] = [];
  currentTime = 10;
  sampleRate = 100;
  state = 'suspended';
  destination = new FakeNode();
  sources: FakeNode[] = [];
  gains: FakeNode[] = [];
  compressors: FakeNode[] = [];
  convolvers: FakeNode[] = [];
  decoded = {};
  constructor() { FakeAudioContext.instances.push(this); }
  createGain() {
    const node = new FakeNode();
    this.gains.push(node);
    return node;
  }
  createBiquadFilter() { return new FakeNode(); }
  createConvolver() {
    const node = new FakeNode();
    this.convolvers.push(node);
    return node;
  }
  createDynamicsCompressor() {
    const node = new FakeNode();
    this.compressors.push(node);
    return node;
  }
  createBuffer(_channels: number, length: number) {
    return { getChannelData: () => new Float32Array(length) };
  }
  createBufferSource() {
    const source = new FakeNode();
    this.sources.push(source);
    return source;
  }
  createOscillator() { return this.createBufferSource(); }
  decodeAudioData = vi.fn(async () => this.decoded);
  resume = vi.fn(async () => { this.state = 'running'; });
  suspend = vi.fn(async () => { this.state = 'suspended'; });
}

function stubBrowser() {
  let now = 0;
  const listeners = new Set<() => void>();
  const data = new Map<string, string>();
  const doc = {
    hidden: false,
    addEventListener(type: string, listener: () => void) {
      if (type === 'visibilitychange') listeners.add(listener);
    },
  };
  const fetch = vi.fn(async (_url: string, _init?: RequestInit) => ({
    ok: true, arrayBuffer: async () => new ArrayBuffer(0),
  }));
  const audioSession = { type: 'auto' };
  vi.stubGlobal('navigator', { audioSession });
  vi.stubGlobal('window', {});
  vi.stubGlobal('document', doc);
  vi.stubGlobal('AudioContext', FakeAudioContext);
  vi.stubGlobal('fetch', fetch);
  vi.stubGlobal('performance', { now: () => now });
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => { data.set(key, value); },
  });
  return {
    audioSession, data, fetch,
    advance(ms: number) { now += ms; },
    setHidden(hidden: boolean) {
      doc.hidden = hidden;
      for (const listener of listeners) listener();
    },
  };
}

const loadSound = () => import('@/components/gothic/sound');
const ctx = () => FakeAudioContext.instances[0];

beforeEach(() => {
  vi.resetModules();
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval'] });
  FakeAudioContext.instances = [];
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it('imports and stays silent without browser globals', async () => {
  for (const name of ['window', 'document', 'AudioContext', 'localStorage']) {
    vi.stubGlobal(name, undefined);
  }
  const { gothicSound, readSoundPrefs } = await loadSound();
  expect(readSoundPrefs()).toEqual({ sound: true, music: false });
  gothicSound.unlock();
  expect(gothicSound.play('pinKey', 0)).toBeNull();
});

it('persists boolean preferences and defaults when storage is invalid or throws', async () => {
  const { data } = stubBrowser();
  const { readSoundPrefs, writeSoundPrefs } = await loadSound();
  expect(readSoundPrefs()).toEqual({ sound: true, music: false });
  writeSoundPrefs({ sound: false, music: true });
  expect(data.get('gothic-sound-prefs')).toBe('{"sound":false,"music":true}');
  expect(readSoundPrefs()).toEqual({ sound: false, music: true });
  data.set('gothic-sound-prefs', '{"sound":false,"music":"on"}');
  expect(readSoundPrefs()).toEqual({ sound: false, music: false });
  const unavailable = () => { throw new Error('storage denied'); };
  vi.stubGlobal('localStorage', { getItem: unavailable, setItem: unavailable });
  expect(readSoundPrefs()).toEqual({ sound: true, music: false });
  expect(() => writeSoundPrefs({ sound: false, music: false })).not.toThrow();
});

it('creates no audio graph and fetches no foley before the gesture or while disabled', async () => {
  const { fetch } = stubBrowser();
  const { gothicSound, writeSoundPrefs } = await loadSound();
  gothicSound.setMusic(true);
  expect(gothicSound.play('bloom')).toBeNull();
  expect(FakeAudioContext.instances).toHaveLength(0);
  gothicSound.setMusic(false);
  writeSoundPrefs({ sound: false, music: false });
  gothicSound.setEnabled(false);
  gothicSound.unlock();
  expect(gothicSound.play('bloom')).toBeNull();
  expect(FakeAudioContext.instances).toHaveLength(0);
  expect(fetch).not.toHaveBeenCalled();
});

it('preloads the ten approved foley files only after an enabled unlock', async () => {
  const { fetch, audioSession } = stubBrowser();
  const { gothicSound } = await loadSound();
  expect(fetch).not.toHaveBeenCalled();
  gothicSound.unlock();
  // Jue (23/11): sound plays even with the iPhone silent switch on, so the session is 'playback'.
  expect(audioSession.type).toBe('playback');
  expect(ctx().compressors).toHaveLength(1);
  expect(fetch.mock.calls.map(([url]) => url).sort()).toEqual(
    ['bookshut', 'cloth', 'creak', 'leaves', 'match', 'page', 'snuff', 'unfold', 'wick', 'wind']
      .map((name) => `/sounds/gothic/${name}.mp3`),
  );
  await vi.advanceTimersByTimeAsync(0);
  gothicSound.unlock();
  expect(fetch).toHaveBeenCalledTimes(10);
  expect(ctx().decodeAudioData).toHaveBeenCalledTimes(10);
});

it('loads no foley when only music is enabled and cancels loads when sound is disabled', async () => {
  const { fetch } = stubBrowser();
  const { gothicSound, writeSoundPrefs } = await loadSound();
  writeSoundPrefs({ sound: false, music: true });
  gothicSound.unlock();
  expect(ctx()).toBeDefined();
  expect(fetch).not.toHaveBeenCalled();
  gothicSound.setEnabled(true);
  const signal = fetch.mock.calls[0][1]?.signal;
  expect(signal?.aborted).toBe(false);
  gothicSound.setEnabled(false);
  expect(signal?.aborted).toBe(true);
  await vi.advanceTimersByTimeAsync(0);
  expect(ctx().decodeAudioData).not.toHaveBeenCalled();
});

it('suspends the graph while hidden and resumes the waltz when visible', async () => {
  const { setHidden } = stubBrowser();
  const { gothicSound } = await loadSound();
  gothicSound.unlock();
  gothicSound.setMusic(true);
  expect(ctx().sources.length).toBeGreaterThan(0);
  setHidden(true);
  expect(ctx().state).toBe('suspended');
  const count = ctx().sources.length;
  ctx().currentTime += 3;
  gothicSound.play('bloom');
  await vi.advanceTimersByTimeAsync(120);
  expect(ctx().sources).toHaveLength(count);
  setHidden(false);
  expect(ctx().state).toBe('running');
  await vi.advanceTimersByTimeAsync(120);
  expect(ctx().sources.length).toBeGreaterThan(count);
});

it('silences the waltz and every cue outside the gothic world, and brings the waltz back on return', async () => {
  const { setHidden } = stubBrowser();
  const { gothicSound } = await loadSound();
  gothicSound.unlock();
  gothicSound.setMusic(true);
  gothicSound.setWorldActive(false);
  expect(ctx().state).toBe('suspended');
  await vi.advanceTimersByTimeAsync(1500);
  const count = ctx().sources.length;
  // Coming back from the background in another world must not restart the waltz.
  setHidden(true);
  setHidden(false);
  expect(ctx().state).toBe('suspended');
  expect(gothicSound.play('bloom')).toBeNull();
  ctx().currentTime += 3;
  await vi.advanceTimersByTimeAsync(120);
  expect(ctx().sources).toHaveLength(count);
  gothicSound.setWorldActive(true);
  expect(ctx().state).toBe('running');
  await vi.advanceTimersByTimeAsync(120);
  expect(ctx().sources.length).toBeGreaterThan(count);
});

it('stops scheduling the waltz after the fade-out', async () => {
  stubBrowser();
  const { gothicSound } = await loadSound();
  gothicSound.unlock();
  gothicSound.setMusic(true);
  gothicSound.setMusic(false);
  await vi.advanceTimersByTimeAsync(1500);
  const count = ctx().sources.length;
  ctx().currentTime += 3;
  await vi.advanceTimersByTimeAsync(120);
  expect(ctx().sources).toHaveLength(count);
});

it('is safe when AudioContext is missing or resume is rejected', async () => {
  stubBrowser();
  vi.stubGlobal('AudioContext', undefined);
  const { gothicSound } = await loadSound();
  expect(() => gothicSound.unlock()).not.toThrow();
  expect(gothicSound.play('pinKey', 0)).toBeNull();
  vi.stubGlobal('AudioContext', class extends FakeAudioContext {
    resume = vi.fn().mockRejectedValue(new Error('autoplay blocked'));
  });
  expect(() => gothicSound.unlock()).not.toThrow();
  await vi.advanceTimersByTimeAsync(0);
  expect(ctx().state).toBe('suspended');
});

it('guards repeats of the same event for 60 ms from the first play', async () => {
  const { advance } = stubBrowser();
  const { gothicSound } = await loadSound();
  gothicSound.unlock();
  gothicSound.play('pinKey', 0);
  const count = ctx().sources.length;
  expect(count).toBeGreaterThan(0);
  advance(59);
  gothicSound.play('pinKey', 1);
  expect(ctx().sources).toHaveLength(count);
  advance(1);
  gothicSound.play('pinKey', 1);
  expect(ctx().sources.length).toBeGreaterThan(count);
});

it('stops the recorded wick at the scheduled audio time and stops a new wick when disabled', async () => {
  const { advance } = stubBrowser();
  const { gothicSound } = await loadSound();
  gothicSound.unlock();
  await vi.advanceTimersByTimeAsync(0);
  gothicSound.play('del');
  const [wick] = ctx().sources.filter((node) => node.loop);
  expect(wick.start).toHaveBeenCalledWith(10.51);
  gothicSound.play('undo');
  expect(wick.stop.mock.calls[0][0]).toBeCloseTo(10.31);
  advance(60);
  gothicSound.play('del');
  const newest = ctx().sources.filter((node) => node.loop).at(-1)!;
  gothicSound.setEnabled(false);
  expect(newest.stop.mock.calls[0][0]).toBeCloseTo(10.3);
  expect(gothicSound.play('page')).toBeNull();
});

it('can start the wick without replaying the match foley when an existing deletion takes over', async () => {
  stubBrowser();
  const { gothicSound } = await loadSound();
  gothicSound.unlock();
  await vi.advanceTimersByTimeAsync(0);
  const before = ctx().sources.length;
  gothicSound.play('del', 1);
  const added = ctx().sources.slice(before);
  // Only the looping wick source should be created, no non-looping match foley.
  expect(added).toHaveLength(1);
  expect(added[0].loop).toBe(true);
  expect(added[0].start).toHaveBeenCalledWith(10.01);
});

it('cancels a pending synthesised wick when switched off before it lights', async () => {
  stubBrowser();
  const { gothicSound } = await loadSound();
  gothicSound.unlock();
  gothicSound.play('del');
  const count = ctx().sources.length;
  gothicSound.setEnabled(false);
  ctx().currentTime += 1;
  await vi.advanceTimersByTimeAsync(1000);
  expect(ctx().sources).toHaveLength(count);
});

it('runs every approved event through its fallback before the recordings arrive', async () => {
  stubBrowser();
  const { gothicSound } = await loadSound();
  gothicSound.unlock();
  const events = [
    'pinKey', 'pinOk', 'pinBad', 'error', 'banner', 'bloom', 'reveal', 'del', 'snuff', 'undo', 'create',
    'bookOpen', 'page', 'press', 'creak', 'leaves', 'dbl', 'hug', 'poke', 'petal', 'tab', 'cloth', 'tick', 'swatch',
    'intro', 'loomLaunch', 'loomShimmer', 'loomPass', 'loomVelvet', 'loomChrome',
  ] satisfies GothicSoundEvent[];
  for (const event of events) {
    const count = ctx().sources.length;
    const handle = gothicSound.play(event, 0);
    expect(ctx().sources.length, event).toBeGreaterThan(count);
    if (event === 'intro' || event === 'loomShimmer') expect(handle?.stop).toBeTypeOf('function');
  }
});

it('plays D4 F4 A4 D5 F5 A5 D6 for loomLaunch(0..6)', async () => {
  const { advance } = stubBrowser();
  const { gothicSound } = await loadSound();
  gothicSound.unlock();
  const expected = [293.66, 349.23, 440, 587.33, 698.46, 880, 1174.66];
  for (let i = 0; i < 7; i++) {
    advance(70);
    const before = ctx().sources.length;
    gothicSound.play('loomLaunch', i);
    const fundamental = ctx().sources[before].frequency.value;
    expect(fundamental).toBeGreaterThan(expected[i] * 0.99);
    expect(fundamental).toBeLessThan(expected[i] * 1.01);
  }
});

it('rises in frequency across loomPass(0..4)', async () => {
  const { advance } = stubBrowser();
  const { gothicSound } = await loadSound();
  gothicSound.unlock();
  const pitches: number[] = [];
  for (let i = 0; i < 5; i++) {
    advance(70);
    const before = ctx().sources.length;
    gothicSound.play('loomPass', i);
    const osc = ctx().sources.slice(before).find((s) => s.frequency.value > 0);
    pitches.push(osc!.frequency.value);
  }
  for (let i = 1; i < pitches.length; i++) {
    expect(pitches[i]).toBeGreaterThan(pitches[i - 1]);
  }
});

it('returns a stoppable handle for loomShimmer', async () => {
  stubBrowser();
  const { gothicSound } = await loadSound();
  gothicSound.unlock();
  ctx().state = 'running';
  const handle = gothicSound.play('loomShimmer');
  expect(handle?.stop).toBeTypeOf('function');
  await vi.advanceTimersByTimeAsync(400);
  const activeCount = ctx().sources.length;
  handle!.stop();
  await vi.advanceTimersByTimeAsync(1000);
  expect(ctx().sources.length).toBe(activeCount);
});

it('ends loomChrome last chime at +1.3 s', async () => {
  stubBrowser();
  const { gothicSound } = await loadSound();
  gothicSound.unlock();
  const t0 = ctx().currentTime + 0.01;
  const before = ctx().sources.length;
  gothicSound.play('loomChrome');
  const starts = ctx().sources.slice(before).map((s) => s.start.mock.calls[0]?.[0] as number);
  const lastStart = Math.max(...starts);
  expect(lastStart - t0).toBeCloseTo(1.3, 2);
});

it('stretches the intro bed across 10 s (wind from 0, motif at 0.95 s beat from 0.6 s, low chord at 8.4 s)', async () => {
  stubBrowser();
  const { gothicSound } = await loadSound();
  gothicSound.unlock();
  const t0 = ctx().currentTime + 0.01;
  const before = ctx().sources.length;
  const handle = gothicSound.play('intro');
  expect(handle?.stop).toBeTypeOf('function');
  const created = ctx().sources.slice(before);
  const starts = created.map((s) => (s.start.mock.calls[0]?.[0] as number) - t0);
  const stops = created.map((s) => (s.stop.mock.calls[0]?.[0] as number) - t0).filter(Number.isFinite);
  expect(Math.min(...starts)).toBeCloseTo(0, 2);
  expect(starts.some((s) => Math.abs(s - 0.6) < 0.01)).toBe(true);
  expect(starts.some((s) => Math.abs(s - 8.4) < 0.01)).toBe(true);
  expect(starts.some((s) => Math.abs(s - (0.6 + 9 * 0.95)) < 0.01)).toBe(true);
  expect(Math.max(...stops)).toBeGreaterThanOrEqual(10);
});

it('the intro sound spaces its notes by the stretch factor', async () => {
  stubBrowser();
  const { gothicSound } = await loadSound();
  gothicSound.unlock();
  const k = 1.5;
  const t0 = ctx().currentTime + 0.01;
  const beforeSrc = ctx().sources.length;
  const beforeGain = ctx().gains.length;
  const handle = gothicSound.play('intro', k);
  expect(handle?.stop).toBeTypeOf('function');
  const created = ctx().sources.slice(beforeSrc);
  const starts = created.map((s) => (s.start.mock.calls[0]?.[0] as number) - t0);
  // Chimes at 0.35..1.5 scaled by k
  for (const at of [0.35, 0.72, 1.12, 1.5]) {
    expect(starts.some((s) => Math.abs(s - at * k) < 0.01), `chime ${at * k}`).toBe(true);
  }
  // Motif start 0.6 and beat 0.95 scaled by k
  for (const b of [0, 1, 2, 3, 5, 6, 7, 8, 9]) {
    expect(starts.some((s) => Math.abs(s - (0.6 + b * 0.95) * k) < 0.01), `motif beat ${b}`).toBe(true);
  }
  // Low velvet chord at 8.4 * k
  expect(starts.some((s) => Math.abs(s - 8.4 * k) < 0.01)).toBe(true);
  // Fade target scheduled at 9.9 * k
  const bedGain = ctx().gains[beforeGain];
  expect(bedGain.gain.setTargetAtTime).toHaveBeenCalledWith(0, t0 + 9.9 * k, 0.15);
  // Note lengths stay unchanged (fundamental partial duration = 1.8 + 0.05 = 1.85 s)
  const firstMotif = created.find((s) => Math.abs((s.start.mock.calls[0]?.[0] as number) - (t0 + 0.6 * k)) < 0.01 && s.frequency.value > 0)!;
  expect((firstMotif.stop.mock.calls[0][0] as number) - (firstMotif.start.mock.calls[0][0] as number)).toBeCloseTo(1.85, 2);
});

it('defers building the 3.2 s hall convolver buffer off the first pointerdown gesture', async () => {
  stubBrowser();
  const { gothicSound } = await loadSound();
  gothicSound.unlock();
  expect(ctx().convolvers).toHaveLength(1);
  // Synchronous unlock must not block the gesture frame with hall impulse generation.
  expect(ctx().convolvers[0].buffer).toBeUndefined();
  await vi.advanceTimersByTimeAsync(1000);
  expect(ctx().convolvers[0].buffer).toBeDefined();
});

it('keeps listening past pointerdown and unlocks on a gesture Safari accepts (Jue, 23/11: no sound on iPhone)', async () => {
  const { installAudioUnlock } = await import('@/components/gothic/sound');
  const listeners = new Map<string, EventListener>();
  const target = {
    addEventListener: vi.fn((type: string, fn: EventListener) => { listeners.set(type, fn); }),
    removeEventListener: vi.fn((type: string) => { listeners.delete(type); }),
  };
  const unlock = vi.fn();
  const remove = installAudioUnlock(target as unknown as Document, unlock);
  expect([...listeners.keys()].sort()).toEqual(['click', 'keydown', 'pointerdown', 'touchend']);
  // iOS does not count touchstart/pointerdown as a gesture for audio: stay armed.
  listeners.get('pointerdown')!(new Event('pointerdown'));
  expect(unlock).toHaveBeenCalledTimes(1);
  expect(listeners.size).toBe(4);
  listeners.get('touchend')!(new Event('touchend'));
  expect(unlock).toHaveBeenCalledTimes(2);
  expect(listeners.size).toBe(0);
  remove();
});
