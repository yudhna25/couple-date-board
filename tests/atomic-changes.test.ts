import { describe, expect, it } from 'vitest';
import { applyRowChanges, rowChanges, StoreConflictError } from '@/lib/store-changes';

describe('atomic board changes', () => {
  it('writes only changed fields and preserves an unrelated concurrent edit', () => {
    const before = [{ id: 'a', display_name: 'Anh', catchphrase: 'hi', avatar_url: '' }];
    const change = rowChanges('partners', 'id', before, [{ ...before[0], display_name: 'A' }]);
    const live = { partners: [{ ...before[0], catchphrase: 'new' }] };
    const next = applyRowChanges(live, change);
    expect(next.partners[0]).toMatchObject({ display_name: 'A', catchphrase: 'new' });
    expect(live.partners[0].display_name).toBe('Anh');
  });
  it('rejects a stale field and rolls back every change together', () => {
    const first = { id: '1', title: 'Old' };
    const changes = rowChanges('dates', 'id', [first], [{ ...first, title: 'Mine' }]);
    changes.unshift(...rowChanges('partners', 'id', [{ id: 'a', display_name: 'A' }], [{ id: 'a', display_name: 'B' }]));
    const live = { dates: [{ ...first, title: 'Theirs' }], partners: [{ id: 'a', display_name: 'A' }] };
    expect(() => applyRowChanges(live, changes)).toThrow(StoreConflictError);
    expect(live.partners[0].display_name).toBe('A');
    expect(live.dates[0].title).toBe('Theirs');
  });
  it('does not delete a newly edited row using a stale snapshot', () => {
    const changes = rowChanges('dates', 'id', [{ id: '1', title: 'Old' }], []);
    expect(() => applyRowChanges({ dates: [{ id: '1', title: 'New' }] }, changes)).toThrow(StoreConflictError);
  });
});
