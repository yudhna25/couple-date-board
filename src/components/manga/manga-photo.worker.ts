import { mangaFilter, toTransferableBuffer } from '@/lib/manga-photo';

export interface MangaFilterWorkerRequest {
  id: number;
  width: number;
  height: number;
  buffer: ArrayBuffer;
}

export interface MangaFilterWorkerResponse {
  id: number;
  width: number;
  height: number;
  buffer?: ArrayBuffer;
  error?: string;
}

interface WorkerPostTarget {
  postMessage: (message: MangaFilterWorkerResponse, transfer?: Transferable[]) => void;
}

/**
 * Executes `mangaFilter` inside the worker and transfers the resulting `ArrayBuffer` back.
 */
export function processMangaFilterMessage(
  data: MangaFilterWorkerRequest,
  target: WorkerPostTarget
): void {
  const { id, width, height, buffer } = data;
  try {
    const input = new Uint8ClampedArray(buffer);
    const output = mangaFilter(input, width, height);
    const transferBuffer = toTransferableBuffer(output);
    target.postMessage({ id, width, height, buffer: transferBuffer }, [transferBuffer]);
  } catch (err) {
    target.postMessage({
      id,
      width,
      height,
      error: err instanceof Error ? err.message : 'Lỗi xử lý ảnh',
    });
  }
}

const workerScope =
  typeof self !== 'undefined'
    ? (self as unknown as {
        onmessage: ((event: MessageEvent<MangaFilterWorkerRequest>) => void) | null;
        postMessage?: (message: MangaFilterWorkerResponse, transfer?: Transferable[]) => void;
      })
    : null;

if (workerScope && typeof workerScope.postMessage === 'function' && typeof window === 'undefined') {
  workerScope.onmessage = (event) => {
    processMangaFilterMessage(event.data, workerScope as unknown as WorkerPostTarget);
  };
}
