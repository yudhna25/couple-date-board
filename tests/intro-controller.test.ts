import { afterEach, expect, it, vi } from 'vitest';
import { createIntroController } from '@/lib/intro-controller';
afterEach(() => vi.useRealTimers());
it('finishes once', () => { const done=vi.fn(); const c=createIntroController({onComplete:done,setTimer:setTimeout,clearTimer:h=>clearTimeout(h as ReturnType<typeof setTimeout>)}); c.finish(); c.finish(); expect(done).toHaveBeenCalledTimes(1); });
it('pauses and re-arms the watchdog', () => { vi.useFakeTimers(); const done=vi.fn(); const c=createIntroController({onComplete:done,setTimer:setTimeout,clearTimer:h=>clearTimeout(h as ReturnType<typeof setTimeout>)}); c.armWatchdog(); c.pause(); vi.advanceTimersByTime(20000); expect(done).not.toHaveBeenCalled(); c.resume(); vi.advanceTimersByTime(9999); expect(done).not.toHaveBeenCalled(); vi.advanceTimersByTime(1); expect(done).toHaveBeenCalledTimes(1); });
