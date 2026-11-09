import type { ThemeConfig } from '@/types/domain';
import { isRegisteredWorld } from '@/worlds';
import { resolveThemeVariables } from '@/lib/theme';
import { daysTogether } from '@/lib/relationship';

export type IntroMemory = { artStyle: string; startIso: string | null; vars: Record<string, string> };

export function parseIntroMemory(raw: string | null): IntroMemory | null {
  try {
    if (raw === null) return null;
    const value = JSON.parse(raw);
    if (!value || typeof value !== 'object' || Array.isArray(value) || !isRegisteredWorld(value.artStyle) ||
        (value.startIso !== null && typeof value.startIso !== 'string') ||
        !value.vars || typeof value.vars !== 'object' || Array.isArray(value.vars)) return null;
    const entries = Object.entries(value.vars);
    if (entries.length > 160 || entries.some(([key, val]) => !/^--[a-z0-9-]{1,40}$/.test(key) ||
      typeof val !== 'string' || val.length > 200 || /[;{}<]|url\(|expression/i.test(val))) return null;
    return { artStyle: value.artStyle, startIso: value.startIso, vars: value.vars };
  } catch { return null; }
}

export function serializeIntroMemory(theme: ThemeConfig, startIso: string | null): string {
  const vars = Object.fromEntries(Object.entries(resolveThemeVariables(theme)).filter(([key, val]) =>
    /^--[a-z0-9-]{1,40}$/.test(key) && typeof val === 'string' && val.length <= 200 && !/[;{}<]|url\(|expression/i.test(val)).slice(0, 160));
  return JSON.stringify({ artStyle: isRegisteredWorld(theme.artStyle) ? theme.artStyle : 'illustration', startIso, vars });
}

export function introDays(memory: IntroMemory | null, nowMs: number): number | null {
  if (!memory?.startIso) return null;
  return daysTogether(memory.startIso, nowMs) || null;
}

/** Kept standalone because its source is embedded in the document head. */
export function bootIntro(root: { setAttribute(n: string, v: string): void; style: { setProperty(n: string, v: string): void } }, raw: string | null, ids: readonly string[]): void {
  try {
    if (raw === null) return;
    const value = JSON.parse(raw);
    if (!value || typeof value !== 'object' || Array.isArray(value) || !ids.includes(value.artStyle) ||
        (value.startIso !== null && typeof value.startIso !== 'string') ||
        !value.vars || typeof value.vars !== 'object' || Array.isArray(value.vars)) return;
    const entries = Object.entries(value.vars);
    if (entries.length > 160 || entries.some(([key, val]) => !/^--[a-z0-9-]{1,40}$/.test(key) ||
      typeof val !== 'string' || val.length > 200 || /[;{}<]|url\(|expression/i.test(val))) return;
    root.setAttribute('data-art-style', value.artStyle);
    for (const [key, val] of entries) root.style.setProperty(key, val as string);
  } catch { /* Corrupt memory is ignored. */ }
}
