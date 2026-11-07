import { Gender, PartnerId, PartnerProfile, ScrapItem, ScrapPage, ScrapPaper } from '@/types/domain';

export const MAX_AVATAR_BYTES = 200_000;
export const MAX_PAGE_BYTES = 2_500_000;
const GENDERS: Gender[] = ['female', 'male', 'other'];
const PAPERS: ScrapPaper[] = ['cream', 'blush', 'grid', 'kraft', 'night'];

export interface ProfilePatch {
  displayName?: string;
  catchphrase?: string;
  gender?: Gender;
  avatarUrl?: string;
  nicknames?: string[];
}

export type PatchResult = { ok: true; patch: ProfilePatch } | { ok: false; error: string };

const clean = (v: unknown, max: number) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, max);

/**
 * Validates a profile edit. Your own profile: everything. Your partner's: only their pet names,
 * because naming each other is part of the fun, but faces and identities stay with their owner.
 */
export function validateProfilePatch(body: Record<string, unknown>, viewer: PartnerId, target: PartnerId): PatchResult {
  const own = viewer === target;
  const patch: ProfilePatch = {};

  if (body.nicknames !== undefined) {
    if (!Array.isArray(body.nicknames)) return { ok: false, error: 'Danh sách biệt danh không hợp lệ.' };
    const names = [...new Set(body.nicknames.map((n) => clean(n, 24)).filter(Boolean))];
    if (names.length > 8) return { ok: false, error: 'Tối đa 8 biệt danh thôi nhé.' };
    patch.nicknames = names;
  }

  const ownOnly = ['displayName', 'catchphrase', 'gender', 'avatarUrl'].filter((k) => body[k] !== undefined);
  if (ownOnly.length && !own) return { ok: false, error: 'Chỉ chủ hồ sơ mới đổi được tên, ảnh và giới tính.' };

  if (body.displayName !== undefined) {
    const name = clean(body.displayName, 24);
    if (!name) return { ok: false, error: 'Tên gọi không được để trống.' };
    patch.displayName = name;
  }
  if (body.catchphrase !== undefined) patch.catchphrase = clean(body.catchphrase, 140);
  if (body.gender !== undefined) {
    if (!GENDERS.includes(body.gender as Gender)) return { ok: false, error: 'Giới tính không hợp lệ.' };
    patch.gender = body.gender as Gender;
  }
  if (body.avatarUrl !== undefined) {
    const url = String(body.avatarUrl);
    if (url && !/^data:image\/(webp|jpeg|png);base64,[A-Za-z0-9+/=]+$/.test(url)) {
      return { ok: false, error: 'Ảnh đại diện phải là ảnh JPG, PNG hoặc WebP.' };
    }
    if (url.length > MAX_AVATAR_BYTES) return { ok: false, error: 'Ảnh hơi nặng, thử ảnh khác nhé.' };
    patch.avatarUrl = url;
  }
  return { ok: true, patch };
}

export function applyProfilePatch(p: PartnerProfile, patch: ProfilePatch): PartnerProfile {
  return { ...p, ...patch };
}

/** What anyone may see before entering a PIN: enough to pick yourself on the gate, nothing more. */
export function publicPartner(p: PartnerProfile) {
  return { id: p.id, displayName: p.displayName, gender: p.gender, avatarUrl: p.avatarUrl, email: '', catchphrase: '' };
}

export function privatePartner(p: PartnerProfile) {
  return { ...p, pinHash: undefined };
}

const num = (v: unknown, lo: number, hi: number, d: number) => {
  const n = Number(v);
  return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : d;
};

/** Normalises a scrapbook page from the client: clamps geometry, drops unknown fields and kinds. */
export function sanitizeScrapPage(input: unknown): { ok: true; page: ScrapPage } | { ok: false; error: string } {
  const raw = (input || {}) as Record<string, unknown>;
  const paper = PAPERS.includes(raw.paper as ScrapPaper) ? (raw.paper as ScrapPaper) : 'cream';
  if (!Array.isArray(raw.items)) return { ok: false, error: 'Trang không hợp lệ.' };
  if (raw.items.length > 60) return { ok: false, error: 'Mỗi trang tối đa 60 món trang trí.' };
  const items: ScrapItem[] = [];
  for (const it of raw.items as Record<string, unknown>[]) {
    const kind = it.kind as ScrapItem['kind'];
    if (!['photo', 'sticker', 'text', 'doodle'].includes(kind)) continue;
    const item: ScrapItem = {
      id: clean(it.id, 40) || `i${items.length}`,
      kind,
      x: num(it.x, -10, 110, 50),
      y: num(it.y, -10, 110, 50),
      w: num(it.w, 4, 120, 30),
      rot: num(it.rot, -180, 180, 0),
      z: Math.round(num(it.z, 0, 999, items.length)),
    };
    if (kind === 'photo') {
      const src = String(it.src || '');
      if (!/^data:image\/(webp|jpeg|png);base64,/.test(src)) continue;
      item.src = src;
    } else if (kind === 'sticker' || kind === 'doodle') {
      item.src = clean(it.src, 40);
    } else {
      item.text = String(it.text ?? '').slice(0, 400);
      item.font = (['hand', 'serif', 'sans'] as const).includes(it.font as 'hand') ? (it.font as ScrapItem['font']) : 'hand';
    }
    if (it.color) item.color = clean(it.color, 20);
    items.push(item);
  }
  const page: ScrapPage = { paper, items };
  if (JSON.stringify(page).length > MAX_PAGE_BYTES) return { ok: false, error: 'Trang nặng quá, bớt vài ảnh nhé.' };
  return { ok: true, page };
}
