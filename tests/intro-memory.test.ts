import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { bootIntro, introDays, parseIntroMemory, serializeIntroMemory } from '@/lib/intro-memory';
import { ART_STYLES } from '@/lib/art-worlds';
import { SEED_THEME } from '@/lib/seed-data';
import { ArtWorldProvider, useArtStyle } from '@/components/ArtWorldProvider';

const valid = JSON.stringify({ artStyle: 'pixel', startIso: '2026-11-09', vars: { '--bg': '#123456', '--ink': 'white' } });
const invalid = [null, '{', '[]', JSON.stringify({ artStyle: 'vaporwave', startIso: null, vars: {} }),
  JSON.stringify({ artStyle: 'pixel', startIso: null, vars: { color: 'red' } }),
  JSON.stringify({ artStyle: 'pixel', startIso: null, vars: { '--bg': 'red;}body{x:y' } }),
  ...['URL(x)', '<x', 'expression(x)', 'x'.repeat(201)].map(value => JSON.stringify({ artStyle: 'pixel', startIso: null, vars: { '--bg': value } })),
  JSON.stringify({ artStyle: 'pixel', startIso: null, vars: Object.fromEntries(Array.from({ length: 161 }, (_, i) => [`--v${i}`, 'x'])) }),
  JSON.stringify({ artStyle: 'pixel', startIso: 42, vars: {} }),
];
function runBoot(raw: string | null) {
  const attrs: Record<string, string> = {}; const vars: Record<string, string> = {};
  const root = { setAttribute: (k: string, v: string) => { attrs[k] = v; }, style: { setProperty: (k: string, v: string) => { vars[k] = v; } } };
  // Execute the exact standalone function representation used by the inline script.
  const standalone: typeof bootIntro = new Function(`return (${bootIntro.toString()})`)();
  standalone(root, raw, ART_STYLES);
  return { attrs, vars };
}
describe('intro memory', () => {
  it.each(invalid)('rejects invalid memory and does not boot it: %s', raw => {
    expect(parseIntroMemory(raw)).toBeNull();
    expect(runBoot(raw)).toEqual({ attrs: {}, vars: {} });
  });
  it('parses and boots a valid memory', () => {
    expect(parseIntroMemory(valid)).toEqual({ artStyle: 'pixel', startIso: '2026-11-09', vars: { '--bg': '#123456', '--ink': 'white' } });
    expect(runBoot(valid)).toEqual({ attrs: { 'data-art-style': 'pixel' }, vars: { '--bg': '#123456', '--ink': 'white' } });
  });
  it.each(ART_STYLES)('round-trips the effective %s world', artStyle => {
    expect(parseIntroMemory(serializeIntroMemory({ ...SEED_THEME, artStyle }, '2026-11-09'))?.artStyle).toBe(artStyle);
  });
  it('falls back to illustration when the saved world is unknown', () => {
    expect(parseIntroMemory(serializeIntroMemory({ ...SEED_THEME, artStyle: 'removed-world' }, null))?.artStyle).toBe('illustration');
  });
  it.each([
    ['2026-11-09', '2026-11-09T10:00:00+07:00', 1],
    ['2026-11-10', '2026-11-09T10:00:00+07:00', null],
    ['2025-11-09', '2026-11-09T10:00:00+07:00', 366],
    ['2026-11-09', '2026-11-09T23:59:00+07:00', 1],
    ['2026-11-09', '2026-11-10T00:00:00+07:00', 2],
    ['invalid', '2026-11-09T10:00:00+07:00', null],
  ])('counts days from %s at %s', (startIso, now, expected) => {
    expect(introDays({ artStyle: 'pixel', startIso, vars: {} }, Date.parse(now))).toBe(expected);
  });
  it('has no day count without memory or a start date', () => {
    expect(introDays(null, Date.now())).toBeNull();
    expect(introDays({ artStyle: 'pixel', startIso: null, vars: {} }, Date.now())).toBeNull();
  });
  it('provides illustration when no provider style is supplied', () => {
    function Consumer() { return React.createElement('span', null, useArtStyle()); }
    expect(renderToStaticMarkup(React.createElement(ArtWorldProvider, null, React.createElement(Consumer)))).toBe('<span>illustration</span>');
  });
});
