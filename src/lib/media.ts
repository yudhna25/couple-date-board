import type { ScrapItem, ScrapPage } from '@/types/domain';

/**
 * Photos (scrapbook pictures, challenge selfies) are stored as data URLs. Sending them inside every
 * board refresh made each tap download the whole photo album again, so the JSON carries a short link
 * instead and the browser fetches (and caches) each photo once.
 */

const SCRAP_PREFIX = '/api/media/scrap/';

/** Short, stable fingerprint of a photo so its link changes when the picture does. */
function fingerprint(s: string): string {
  let h = 0x811c9dc5;
  // Length plus a sample is plenty to tell two photos apart and keeps this cheap on big strings.
  const step = Math.max(1, Math.floor(s.length / 4096));
  for (let i = 0; i < s.length; i += step) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return `${(h >>> 0).toString(36)}${s.length.toString(36)}`;
}

export function scrapPhotoPath(dateId: string, item: ScrapItem): string {
  return `${SCRAP_PREFIX}${encodeURIComponent(dateId)}/${encodeURIComponent(item.id)}?v=${fingerprint(item.src || '')}`;
}

/** The page as the browser sees it: photos become links. Returns a copy, never touches the stored page. */
export function pageWithPhotoLinks(dateId: string, page: ScrapPage): ScrapPage {
  return {
    ...page,
    items: page.items.map((it) =>
      it.kind === 'photo' && it.src?.startsWith('data:') ? { ...it, src: scrapPhotoPath(dateId, it) } : it
    ),
  };
}

/**
 * An edited page comes back with links for the photos it already had. Swap each link for the stored
 * picture so the page saves exactly as before; links that point nowhere are dropped by the sanitizer.
 */
export function restorePhotoLinks(dateId: string, input: unknown, stored: ScrapPage | null | undefined): unknown {
  const raw = (input || {}) as { items?: unknown };
  if (!Array.isArray(raw.items)) return input;
  const prefix = `${SCRAP_PREFIX}${encodeURIComponent(dateId)}/`;
  const byId = new Map((stored?.items || []).map((it) => [it.id, it]));
  return {
    ...raw,
    items: raw.items.map((it: Record<string, unknown>) => {
      const src = typeof it?.src === 'string' ? it.src : '';
      if (it?.kind !== 'photo' || !src.startsWith(prefix)) return it;
      let storedId = '';
      try { storedId = decodeURIComponent(src.slice(prefix.length).split('?')[0]); } catch { /* invalid link is dropped */ }
      return { ...it, src: byId.get(storedId)?.src || '' };
    }),
  };
}

/** Auto pages also contain challenge-photo links. Resolve only a photo belonging to this date. */
export async function restoreEventPhotoLinks(
  dateId: string, input: unknown,
  load: (logId: string) => Promise<{ dateId: string; media: string } | null>
): Promise<unknown> {
  const raw = (input || {}) as { items?: unknown };
  if (!Array.isArray(raw.items)) return input;
  const cache = new Map<string, Promise<{ dateId: string; media: string } | null>>();
  const items = await Promise.all(raw.items.slice(0, 60).map(async (item: Record<string, unknown>) => {
    if (item?.kind !== 'photo' || typeof item.src !== 'string') return item;
    const match = /^\/api\/media\/log\/([^/?#]+)$/.exec(item.src);
    if (!match) return item;
    let id: string;
    try { id = decodeURIComponent(match[1]); } catch { return { ...item, src: '' }; }
    if (!cache.has(id)) cache.set(id, load(id));
    const photo = await cache.get(id);
    return { ...item, src: photo?.dateId === dateId ? photo.media : '' };
  }));
  return { ...raw, items };
}

/** Turns a stored data URL into an image response the browser can keep for good. */
export function imageResponse(dataUrl: string): Response {
  const m = /^data:(image\/(?:webp|jpeg|png|gif|heic|heif));base64,(.*)$/s.exec(dataUrl);
  if (!m) return new Response('Not found', { status: 404 });
  const bytes = Buffer.from(m[2], 'base64');
  return new Response(bytes, {
    headers: {
      'Content-Type': m[1],
      'Content-Length': String(bytes.length),
      // Links change whenever the photo does, so the browser never has to ask again.
      'Cache-Control': 'private, max-age=31536000, immutable',
    },
  });
}
