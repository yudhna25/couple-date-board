import { describe, it, expect } from 'vitest';
import { resolveThemeVariables } from '@/lib/theme';

describe('Theme & Style Studio Resolver', () => {
  it('maps Warm Sun & Paper default preset and Playful font pair to exact Designathon CSS tokens', () => {
    const vars = resolveThemeVariables({
      palettePreset: 'warm_sun',
      mascotPack: 'elements',
      ribbonText: 'ANH ♥ EM  ✦  OUR DATE BOARD',
      fontPair: 'playful',
      applyScope: 'both',
      lowScoreThreshold: 6.0
    });
    expect(vars['--bg']).toBe('#F6F1E4');
    expect(vars['--sun']).toBe('#FFD366');
    expect(vars['--hot']).toBe('#FC322A');
    expect(vars['--violet']).toBe('#7F5BFD');
    expect(vars['--font-display']).toContain('Patrick Hand');
  });

  it('overrides preset colors when palettePreset is custom', () => {
    const vars = resolveThemeVariables({
      palettePreset: 'custom',
      customVars: { '--bg': '#FFF0F5', '--card': '#FFFFFF', '--sun': '#FFB6C1', '--hot': '#FF1493', '--violet': '#8A2BE2' },
      mascotPack: 'pets',
      ribbonText: 'CUSTOM RIBBON',
      fontPair: 'editorial',
      applyScope: 'self',
      lowScoreThreshold: 6.5
    });
    expect(vars['--bg']).toBe('#FFF0F5');
    expect(vars['--font-display']).toContain('Fraunces');
  });
});

describe('FONT_PAIRS stacks', () => {
  it('use self-hosted font variables', async () => {
    const { FONT_PAIRS } = await import('@/lib/theme');
    for (const pair of Object.values(FONT_PAIRS))
      for (const stack of [pair.display, pair.sans]) expect(/var\(--ff-|'Nunito'/.test(stack), stack).toBe(true);
  });
});
