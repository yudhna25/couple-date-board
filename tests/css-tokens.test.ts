import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const files = ['src/app/globals.css', 'src/styles/art-worlds.css', 'src/styles/couple-details.css', 'src/styles/notifications.css'];

describe('world CSS tokens', () => {
  it('uses tokens for radii, fonts, shadows and custom easing', () => {
    const offenders: string[] = [];
    for (const file of files) {
      const css = readFileSync(file, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
      for (const match of css.matchAll(/(?:^|[;{}])\s*(border-radius|font-family|box-shadow|transition|animation)\s*:\s*([^;{}]+)/gm)) {
        const [, property, raw] = match;
        const value = raw.trim();
        const valid = property === 'border-radius' ? /^(?:var\(--[^;]+\)|50%|0|inherit)$/.test(value)
          : property === 'font-family' ? value.startsWith('var(--font-')
          : property === 'box-shadow' ? /^(?:none|inherit)$/.test(value) || /var\(--(?:shadow|world-press-shadow)/.test(value)
          : !value.includes('cubic-bezier(');
        if (!valid) offenders.push(`${file}: ${property}: ${value}`);
      }
    }
    expect(offenders).toEqual([]);
  });
});

describe('world motion', () => {
  it('provides the world motion table and reduced motion', async () => {
    const { worldMotion } = await import('../src/worlds/motion');
    expect(worldMotion('pixel')).toEqual({ ease: 'steps(4)', popEase: 'steps(4)', fast: 0.12, base: 0.2, slow: 0.4, steps: 4 });
    expect(worldMotion('lollipop').popEase).toBe('elastic.out(1,0.45)');
    expect(worldMotion('x', true)).toEqual({ ease: 'none', popEase: 'none', fast: 0, base: 0.2, slow: 0.4, steps: 0 });
    expect(worldMotion('unknown')).toEqual(worldMotion('illustration'));
    expect(worldMotion('illustration')).toEqual({ ease: 'power2.out', popEase: 'back.out(1.6)', fast: 0.14, base: 0.22, slow: 0.42, steps: 0 });
    expect(worldMotion('anime')).toEqual({ ease: 'expo.out', popEase: 'power4.inOut', fast: 0.09, base: 0.16, slow: 0.32, steps: 0 });
    expect(worldMotion('cyberpunk')).toEqual({ ease: 'power3.out', popEase: 'power3.out', fast: 0.1, base: 0.18, slow: 0.36, steps: 0 });
    expect(worldMotion('retro')).toEqual({ ease: 'sine.inOut', popEase: 'back.out(1.2)', fast: 0.18, base: 0.3, slow: 0.52, steps: 0 });
    expect(worldMotion('lollipop')).toEqual({ ease: 'power2.out', popEase: 'elastic.out(1,0.45)', fast: 0.16, base: 0.26, slow: 0.48, steps: 0 });
  });
});
