export type Row = Record<string, unknown>;
export interface RowChange {
  table: string;
  key: string;
  id: string;
  before: Row | null;
  after: Row | null;
}

export class StoreConflictError extends Error {
  constructor(readonly table?: string, readonly field?: string) { super('Dữ liệu vừa được người kia cập nhật. Tải lại rồi thử lại nhé.'); }
}

const same = (a: unknown, b: unknown) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

/** Field patches preserve concurrent edits to unrelated profile, theme and date fields. */
export function rowChanges(table: string, key: string, before: Row[], after: Row[]): RowChange[] {
  const previous = new Map(before.map((r) => [String(r[key]), r]));
  const next = new Map(after.map((r) => [String(r[key]), r]));
  const changes: RowChange[] = [];
  for (const [id, row] of next) {
    const old = previous.get(id);
    if (!old) { changes.push({ table, key, id, before: null, after: row }); continue; }
    const fields = Object.keys(row).filter((k) => k !== key && k !== 'updated_at' && !same(old[k], row[k]));
    if (!fields.length) continue;
    changes.push({ table, key, id,
      before: Object.fromEntries(fields.map((k) => [k, old[k] ?? null])),
      after: Object.fromEntries([[key, id], ...fields.map((k) => [k, row[k] ?? null])]),
    });
  }
  for (const [id, row] of previous) if (!next.has(id)) {
    const { updated_at, ...expected } = row;
    changes.push({ table, key, id, before: expected, after: null });
  }
  return changes;
}

/** Same conflict semantics as the SQL transaction; used by local storage and integration fixtures. */
export function applyRowChanges(tables: Record<string, Row[]>, changes: RowChange[]): Record<string, Row[]> {
  const copy = structuredClone(tables);
  for (const c of changes) {
    const rows = copy[c.table] ||= [];
    const index = rows.findIndex((r) => String(r[c.key]) === c.id);
    const current = rows[index];
    if (c.before === null) {
      if (current) throw new StoreConflictError(c.table, c.key);
    } else if (!current || Object.entries(c.before).some(([k, v]) => !same(current[k], v))) {
      throw new StoreConflictError(c.table, current ? Object.entries(c.before).find(([k, v]) => !same(current[k], v))?.[0] : c.key);
    }
    if (c.after === null) { if (index >= 0) rows.splice(index, 1); }
    else if (index >= 0) rows[index] = { ...current, ...c.after };
    else rows.push({ ...c.after });
  }
  return copy;
}
