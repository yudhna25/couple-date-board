import type { ThemeConfig } from '@/types/domain';
import { normalizeCustomColor, CUSTOM_COLOR_KEYS } from '@/lib/theme';

const fields: Array<keyof ThemeConfig> = ['artStyle','palettePreset','customVars','mascotPack','ribbonText','fontPair','applyScope','lowScoreThreshold'];
const value = (theme: Partial<ThemeConfig>, key: keyof ThemeConfig): unknown => {
  if (key === 'artStyle') return theme.artStyle || 'illustration';
  if (key === 'customVars') return Object.fromEntries(CUSTOM_COLOR_KEYS.filter((k) => theme.customVars?.[k] !== undefined)
    .map((k) => [k, normalizeCustomColor(theme.customVars?.[k]) || theme.customVars?.[k]]));
  return theme[key];
};
const equalField = (a: Partial<ThemeConfig>, b: Partial<ThemeConfig>, key: keyof ThemeConfig) => JSON.stringify(value(a,key)) === JSON.stringify(value(b,key));

export function themeEditPatch(baseline: ThemeConfig, draft: ThemeConfig): { patch: Partial<ThemeConfig>; expected: Partial<ThemeConfig> } {
  const patch: Partial<ThemeConfig> = {}, expected: Partial<ThemeConfig> = {};
  for (const key of fields) if (!equalField(baseline, draft, key)) {
    Object.assign(patch, { [key]: value(draft, key) });
    Object.assign(expected, { [key]: value(baseline, key) });
  }
  return { patch, expected };
}

/** Keep original expectations only for fields still dirty, adopting unrelated remote edits. */
export function rebaseThemeEdit(draft: ThemeConfig, baseline: ThemeConfig, incoming: ThemeConfig) {
  const next = { ...incoming }, nextBase = { ...incoming };
  for (const key of fields) if (!equalField(draft, baseline, key) && !equalField(draft, incoming, key)) {
    Object.assign(next, { [key]: draft[key] });
    Object.assign(nextBase, { [key]: baseline[key] });
  }
  return { draft: next, baseline: nextBase };
}

export function themeExpectationsMatch(current: ThemeConfig, patch: Partial<ThemeConfig>, expected: Partial<ThemeConfig>): boolean {
  return (Object.keys(patch) as Array<keyof ThemeConfig>).every((key) => Object.hasOwn(expected,key) && equalField(current,expected,key));
}
