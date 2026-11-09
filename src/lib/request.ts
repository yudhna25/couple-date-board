// In-memory fingerprints contain hashes, never a second copy of photo/comment payloads.
const pendingKeys = new Map<string, string>();
const objectKeys = new WeakMap<RequestInit, string>();
let viewer = '';
export function setMutationViewer(next: string): void {
  if (next !== viewer) { viewer = next; pendingKeys.clear(); }
}

async function fingerprint(url: string, init: RequestInit): Promise<string> {
  let body: string;
  if (init.body == null) body = '';
  else if (typeof init.body === 'string') body = init.body;
  else {
    if (!objectKeys.has(init)) objectKeys.set(init, crypto.randomUUID());
    body = objectKeys.get(init)!;
  }
  const bytes = new TextEncoder().encode(body);
  const hash = await crypto.subtle.digest('SHA-256', bytes);
  return viewer + ':' + (init.method || 'POST') + ':' + url + ':' + Array.from(new Uint8Array(hash), b => b.toString(16).padStart(2,'0')).join('');
}

/** A logical submission keeps its ID through lost responses. Explicit successful repeats get new IDs. */
export async function requestMutation(url: string, init: RequestInit): Promise<Response> {
  const identity = await fingerprint(url, init);
  const headers = new Headers(init.headers);
  const supplied = headers.get('x-cdb-request-id');
  const key = supplied || pendingKeys.get(identity) || crypto.randomUUID();
  pendingKeys.set(identity, key);
  headers.set('x-cdb-request-id', key);
  const response = await fetch(url, { ...init, headers });
  // A 200 header is not a completed save response: its body can still fail in transit.
  await response.clone().arrayBuffer();
  if (response.ok || (response.status >= 400 && response.status < 500)) {
    if (pendingKeys.get(identity) === key) pendingKeys.delete(identity);
  }
  if (response.ok && typeof window !== 'undefined') window.dispatchEvent(new Event('cdb:activity'));
  return response;
}

export async function readMutationData<T = Record<string, unknown>>(response: Response, fallback: string): Promise<T> {
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(typeof data.error === 'string' ? data.error : fallback);
  return data as T;
}
