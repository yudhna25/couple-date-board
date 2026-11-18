/**
 * One shared layout pass for many panels. Each job splits its work into phases; a flush runs a phase
 * for every queued job before the next phase, so N panels cost a couple of layouts instead of 2N.
 */
export interface LayoutJob {
  /** Measure only: no style writes. */
  read(): void;
  /** Write only, from what read() measured. */
  write(): void;
  /** Measure the result of every write. */
  verify?(): void;
  /** Final writes from what verify() found. */
  settle?(): void;
}

const queue = new Set<LayoutJob>();
let frame = 0;
let microtask = false;

function flush() {
  frame = 0;
  microtask = false;
  const jobs = [...queue];
  queue.clear();
  jobs.forEach((job) => job.read());
  jobs.forEach((job) => job.write());
  jobs.forEach((job) => job.verify?.());
  jobs.forEach((job) => job.settle?.());
}

/**
 * Queue a job for the next animation frame ('frame', for resizes) or for the end of the current task,
 * before paint ('now', for mount, so every panel placed in one commit shares a pass). Returns a cancel.
 */
export function scheduleLayout(job: LayoutJob, when: 'frame' | 'now' = 'frame'): () => void {
  queue.add(job);
  if (when === 'now') {
    if (!microtask) {
      microtask = true;
      queueMicrotask(() => { if (microtask) flush(); });
    }
  } else if (!frame && !microtask) {
    frame = requestAnimationFrame(flush);
  }
  return () => { queue.delete(job); };
}
