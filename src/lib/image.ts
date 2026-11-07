'use client';

/**
 * Shrinks a picked photo in the browser before it is stored, so avatars and scrapbook photos stay
 * small enough to live in the database. Returns a WebP data URL, or JPEG where WebP encoding is missing.
 */
export async function fileToDataUrl(
  file: File,
  opts: { maxSide: number; square?: boolean; quality?: number }
): Promise<string> {
  if (!file.type.startsWith('image/')) throw new Error('Chọn một tấm ảnh nhé.');
  const bitmap = await loadImage(file);
  const q = opts.quality ?? 0.82;

  let sx = 0;
  let sy = 0;
  let sw = bitmap.width;
  let sh = bitmap.height;
  if (opts.square) {
    const side = Math.min(sw, sh);
    sx = (sw - side) / 2;
    sy = (sh - side) / 2;
    sw = side;
    sh = side;
  }
  const scale = Math.min(1, opts.maxSide / Math.max(sw, sh));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(sw * scale);
  canvas.height = Math.round(sh * scale);
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Trình duyệt không xử lý được ảnh này.');
  ctx.drawImage(bitmap, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);

  const webp = canvas.toDataURL('image/webp', q);
  return webp.startsWith('data:image/webp') ? webp : canvas.toDataURL('image/jpeg', q);
}

function loadImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Không đọc được ảnh này.'));
    };
    img.src = url;
  });
}
