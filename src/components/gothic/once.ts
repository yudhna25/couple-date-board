const STORAGE_KEY = 'gothic-once';

function readRuns(value: string | null): string[] {
  try {
    const keys: unknown = JSON.parse(value ?? 'null');
    return Array.isArray(keys) ? keys.filter((key): key is string => typeof key === 'string') : [];
  } catch {
    return [];
  }
}

// This page load's runs, so an effect never replays in a loop when storage is unavailable.
const sessionRuns = new Set<string>();

export function hasRun(key: string): boolean {
  if (sessionRuns.has(key)) return true;
  try {
    return readRuns(localStorage.getItem(STORAGE_KEY)).includes(key);
  } catch {
    return false;
  }
}

export function markRun(key: string): void {
  sessionRuns.add(key);
  try {
    const keys = readRuns(localStorage.getItem(STORAGE_KEY));
    if (!keys.includes(key)) localStorage.setItem(STORAGE_KEY, JSON.stringify([...keys, key]));
  } catch { /* Play the effect even when it cannot be remembered. */ }
}
