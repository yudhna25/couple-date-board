const DAY_MS = 86_400_000;
const GMT7_MS = 7 * 60 * 60 * 1000;
const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;
const ZONED_ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?(?:Z|[+-]\d{2}:\d{2})$/;

/** Calendar index, deliberately independent of the machine's timezone and DST. */
function dateDay(value: string): number | null {
  if (!DATE_ONLY.test(value) || value.startsWith('0000-')) return null;
  const ms = Date.parse(`${value}T00:00:00.000Z`);
  // Date.parse normalizes e.g. February 30, so round-trip before accepting it.
  if (!Number.isFinite(ms) || new Date(ms).toISOString().slice(0, 10) !== value) return null;
  return ms / DAY_MS;
}

export function validateRelationshipDate(
  input: unknown,
  nowMs: number
): { ok: true; startDate: string } | { ok: false; error: string } {
  const day = typeof input === 'string' ? dateDay(input) : null;
  if (day === null) {
    return { ok: false, error: 'Chọn ngày bắt đầu hợp lệ theo định dạng YYYY-MM-DD.' };
  }
  if (!Number.isFinite(nowMs)) {
    return { ok: false, error: 'Chưa xác định được ngày hiện tại. Tải lại rồi thử nhé.' };
  }
  if (day > Math.floor((nowMs + GMT7_MS) / DAY_MS)) {
    return { ok: false, error: 'Ngày bắt đầu không được nằm trong tương lai.' };
  }
  return { ok: true, startDate: input as string };
}

/** Inclusive GMT+7 days, also accepting the explicitly zoned timestamps saved by older boards. */
export function daysTogether(start: string, nowMs: number): number {
  if (!Number.isFinite(nowMs)) return 0;
  let startDay = dateDay(start);
  if (startDay === null && ZONED_ISO.test(start) && dateDay(start.slice(0, 10)) !== null) {
    const ms = Date.parse(start);
    if (Number.isFinite(ms)) startDay = Math.floor((ms + GMT7_MS) / DAY_MS);
  }
  if (startDay === null) return 0;
  return Math.max(0, Math.floor((nowMs + GMT7_MS) / DAY_MS) - startDay + 1);
}
