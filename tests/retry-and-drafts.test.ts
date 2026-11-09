import { afterEach, describe, expect, it, vi } from 'vitest';
import { requestMutation, setMutationViewer, readMutationData } from '@/lib/request';
import { rebaseThemeEdit, themeEditPatch, themeExpectationsMatch } from '@/lib/theme-edit';
import { SEED_THEME } from '@/lib/seed-data';

describe('uncertain saves and two-person drafts', () => {
  afterEach(() => { vi.unstubAllGlobals(); setMutationViewer('test-reset-' + Math.random()); });
  it('reuses a submission key after a lost response, then starts a new successful action', async () => {
    const keys: string[] = [];
    vi.stubGlobal('fetch', vi.fn(async (_url: string, init: RequestInit) => {
      keys.push(new Headers(init.headers).get('x-cdb-request-id')!);
      if (keys.length === 1) throw new TypeError('Response lost');
      return new Response('{}', { status: 200 });
    }));
    const payload = { method: 'POST', body: JSON.stringify({ title: 'Same date' }) };
    await expect(requestMutation('/api/dates', payload)).rejects.toThrow('Response lost');
    await requestMutation('/api/dates', { ...payload });
    await requestMutation('/api/dates', { ...payload });
    expect(keys[1]).toBe(keys[0]); expect(keys[2]).not.toBe(keys[1]);
  });
  it('retains the key when headers arrive but the response body is lost', async () => {
    const keys: string[] = [];
    vi.stubGlobal('fetch', vi.fn(async (_url: string, init: RequestInit) => {
      keys.push(new Headers(init.headers).get('x-cdb-request-id')!);
      return keys.length === 1 ? new Response(new ReadableStream({ start(c) { c.error(new TypeError('Body lost')); } })) : new Response('{}');
    }));
    await expect(requestMutation('/api/dates/d/events', { method: 'POST', body: '{"action":"complete"}' })).rejects.toThrow();
    await requestMutation('/api/dates/d/events', { method: 'POST', body: '{"action":"complete"}' });
    expect(keys[1]).toBe(keys[0]);
  });
  it('rejects a temporary restore response so undo remains retryable', async () => {
    await expect(readMutationData(new Response('{"error":"Try again"}', { status: 500 }), 'Could not restore')).rejects.toThrow('Try again');
  });
  it('rebases untouched fields and only submits the actual ribbon edit', () => {
    const base = { ...SEED_THEME, lowScoreThreshold: 6 };
    const edit = rebaseThemeEdit({ ...base, ribbonText: 'New ribbon' }, base, { ...base, lowScoreThreshold: 7 });
    expect(edit.draft.lowScoreThreshold).toBe(7);
    expect(themeEditPatch(edit.baseline, edit.draft)).toEqual({ patch: { ribbonText: 'New ribbon' }, expected: { ribbonText: base.ribbonText } });
  });
  it('keeps the original expectation for a field both people changed', () => {
    const base = { ...SEED_THEME };
    const edit = rebaseThemeEdit({ ...base, ribbonText: 'Mine' }, base, { ...base, ribbonText: 'Theirs' });
    const change = themeEditPatch(edit.baseline, edit.draft);
    expect(themeExpectationsMatch({ ...base, ribbonText: 'Theirs' }, change.patch, change.expected)).toBe(false);
  });
});
