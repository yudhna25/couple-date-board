import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { scheduleLayout } from '@/lib/layout-batch';

let frames: FrameRequestCallback[] = [];
const runFrame = () => { const due = frames; frames = []; due.forEach((cb) => cb(0)); };

beforeEach(() => {
  frames = [];
  vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => frames.push(cb));
  vi.stubGlobal('cancelAnimationFrame', () => {});
});
afterEach(() => vi.unstubAllGlobals());

const job = (name: string, log: string[]) => ({
  read: () => log.push(`read ${name}`),
  write: () => log.push(`write ${name}`),
  verify: () => log.push(`verify ${name}`),
  settle: () => log.push(`settle ${name}`),
});

describe('scheduleLayout', () => {
  it('runs the reads of every queued panel before any writes, in one frame', () => {
    const log: string[] = [];
    for (const name of ['a', 'b', 'c']) scheduleLayout(job(name, log));
    expect(log).toEqual([]);
    expect(frames).toHaveLength(1);
    runFrame();
    expect(log).toEqual([
      'read a', 'read b', 'read c', 'write a', 'write b', 'write c',
      'verify a', 'verify b', 'verify c', 'settle a', 'settle b', 'settle c',
    ]);
  });

  it('runs a job once per frame however often it is scheduled', () => {
    const log: string[] = [];
    const one = job('a', log);
    scheduleLayout(one);
    scheduleLayout(one);
    runFrame();
    expect(log.filter((line) => line === 'read a')).toHaveLength(1);
  });

  it('drops a cancelled job', () => {
    const log: string[] = [];
    const cancel = scheduleLayout(job('a', log));
    scheduleLayout(job('b', log));
    cancel();
    runFrame();
    expect(log.some((line) => line.endsWith(' a'))).toBe(false);
    expect(log).toContain('read b');
  });

  it('flushes mount-time jobs together before the next paint, without waiting for a frame', async () => {
    const log: string[] = [];
    scheduleLayout(job('a', log), 'now');
    scheduleLayout(job('b', log), 'now');
    expect(log).toEqual([]);
    await Promise.resolve();
    expect(log.slice(0, 2)).toEqual(['read a', 'read b']);
    expect(frames).toHaveLength(0);
  });
});
