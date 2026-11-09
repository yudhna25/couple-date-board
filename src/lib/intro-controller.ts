export function createIntroController(opts: { onComplete: () => void; setTimer: (fn: () => void, ms: number) => unknown; clearTimer: (h: unknown) => void; watchdogMs?: number }) {
  let finished = false, timer: unknown, armed = false;
  const clear = () => { if (armed) { opts.clearTimer(timer); armed = false; } };
  const finish = () => { if (finished) return; finished = true; clear(); opts.onComplete(); };
  const armWatchdog = () => { clear(); if (!finished) { armed = true; timer = opts.setTimer(finish, opts.watchdogMs ?? 10000); } };
  return { finish, armWatchdog, pause: clear, resume: armWatchdog, get finished() { return finished; } };
}
