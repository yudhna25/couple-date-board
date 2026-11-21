import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { getPalettePresets, resolveThemeVariables, themesEqual, validateThemePatch } from '@/lib/theme';
import { rebaseThemeEdit } from '@/lib/theme-edit';
import { ART_STYLES, getArtWorld, resolveArtAsset } from '@/lib/art-worlds';
import { CoupleArt } from '@/components/CoupleArt';
import { ArtWorldProvider } from '@/components/ArtWorldProvider';
import { PartnerAvatar } from '@/components/PartnerAvatar';
import { ThemeStudioView } from '@/components/tab5-theme/ThemeStudioView';
import type { ThemeConfig } from '@/types/domain';

const legacy: ThemeConfig = {
  palettePreset: 'warm_sun',
  mascotPack: 'elements',
  ribbonText: 'OUR DATE BOARD',
  fontPair: 'playful',
  applyScope: 'both',
  lowScoreThreshold: 6,
};

function theme(artStyle: unknown, changes: Partial<ThemeConfig> = {}): ThemeConfig {
  return { ...legacy, artStyle, ...changes } as ThemeConfig;
}

// WCAG contrast checked independently of the resolver's color selection.
function contrast(a: string, b: string): number {
  const luminance = (hex: string) => {
    const rgb = hex.slice(1).match(/../g)!.map((part) => parseInt(part, 16) / 255);
    const linear = rgb.map((v) => v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
    return linear[0] * 0.2126 + linear[1] * 0.7152 + linear[2] * 0.0722;
  };
  const values = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (values[0] + 0.05) / (values[1] + 0.05);
}

describe('world theme resolution', () => {
  it('keeps a legacy saved palette when artStyle is absent', () => {
    const vars = resolveThemeVariables({ ...legacy, palettePreset: 'romantic_rose' });
    expect(vars['--bg']).toBe('#FFF5F6');
    expect(vars['--hot']).toBe('#C92A42');
  });

  it('uses the selected world instead of Illustration for a partial custom palette', () => {
    const vars = resolveThemeVariables(theme('cyberpunk', {
      palettePreset: 'custom', customVars: { '--sun': '#FFD166' },
    }));
    expect(vars['--bg']).toBe('#111827');
    expect(vars['--card']).toBe('#1B263B');
    expect(vars['--sun']).toBe('#FFD166');
    expect(vars['--world-card-radius']).toBe('0');
  });

  it('applies the world default palette when a world is selected', () => {
    const vars = resolveThemeVariables(theme('anime'));
    expect(vars['--bg']).toBe('#FCFBF8');
    expect(vars['--hot']).toBe('#B3243A');
  });

  const animePresets = getPalettePresets('anime');
  const customVars = {
    '--bg': '#000', '--card': '#fff', '--sun': '#abc', '--violet': '#234',
  } as const;

  it.each([
    ['warm_sun', '#B3243A'], ['romantic_rose', '#D9547A'],
    ['midnight_cocktail', '#2E7D5B'], ['ocean_breeze', '#2F5DA8'],
  ] as const)('keeps the anime world tokens with the %s spot color', (palettePreset, hot) => {
    const world = getArtWorld('anime');
    expect(resolveThemeVariables(theme('anime', { palettePreset, fontPair: world.fontPair })))
      .toMatchObject({ ...world.vars, '--hot': hot });
  });

  it.each([
    // Spots too pale for paper are deepened; tests/theme-studio-manga.test.ts covers those.
    ['#a13', '#AA1133'], ['#000', '#000000'],
    ['#2f5da8', '#2F5DA8'], ['red', '#B3243A'], [undefined, '#B3243A'],
  ] as const)('only accepts a valid custom anime spot color (%s)', (spot, hot) => {
    const world = getArtWorld('anime');
    const vars = resolveThemeVariables(theme('anime', {
      palettePreset: 'custom', fontPair: world.fontPair, customVars: { ...customVars, '--hot': spot },
    }));
    expect(vars).toMatchObject({ ...world.vars, '--hot': hot });
    expect(contrast(vars['--hot-ink'], hot)).toBeGreaterThanOrEqual(4.5);
  });

  it('preserves the full resolved variables of every non-anime world', () => {
    const presets = [...Object.keys(animePresets), 'custom'] as ThemeConfig['palettePreset'][];
    const signatures = Object.fromEntries(ART_STYLES.filter((style) => style !== 'anime').map((style) => {
      const cases = presets.flatMap((palettePreset) => (['playful', 'editorial', 'rounded'] as const).map((fontPair) => {
        const vars = resolveThemeVariables(theme(style, { palettePreset, fontPair, customVars: { ...customVars, '--hot': '#abc' } }));
        return Object.entries(vars).sort(([a], [b]) => a.localeCompare(b, 'en'));
      }));
      return [style, createHash('sha256').update(JSON.stringify(cases)).digest('hex')];
    }));
    expect(signatures).toMatchInlineSnapshot(`
      {
        "cyberpunk": "f359e9aba166ff73e7c2c5ba471617e5a6b0dcd7f31a0a290d110ca1a1a2ac0d",
        "gothic": "3360dae08798f63c00b9a33d9c8a0f60e24541d6c4703e38b0713f41177c28ca",
        "illustration": "8fb4f2a775b75a40076940ac7dc4c2843d55bc5435bb5d057a41cac2093d6eb7",
        "lollipop": "30d028936866d3e071ab61dd48036c9b095ce5142016b7bff2d640b8ca70e4d3",
        "pixel": "75de448c64c7eb9179579f9b5128bafcf820de7551f23506c8ff0592e6552c96",
        "retro": "1bb363cad455ce699e06db1d517c1dca79d3c3a8c07df8f30dbda959d3ba8ad6",
      }
    `);
  });

  it.each(['../../outside', '__proto__', 'constructor', '', 42, null, { toString: () => 'pixel' }])(
    'contains malformed style %j within the Illustration fallback', (value) => {
      const vars = resolveThemeVariables(theme(value));
      expect(vars['--bg']).toBe('#F6F1E4');
      expect(vars['--hot']).toBe('#FC322A');
    },
  );

  it('accepts only opaque hex colors from the five editable color variables', () => {
    const vars = resolveThemeVariables(theme('retro', {
      palettePreset: 'custom',
      customVars: {
        '--sun': '#abc', '--bg': 'url(https://example.com/tracker)',
        '--card': '#ffffff00', '--hot': 'red; background: url(/x)',
        '--font-display': 'untrusted', '--shadow-sm': '0 9px 0 black',
        '--unexpected': '#000000',
      } as ThemeConfig['customVars'],
    }));
    expect(vars['--sun']).toBe('#AABBCC');
    expect(vars['--bg']).toBe('#FFF0D9');
    expect(vars['--card']).toBe('#FFFAED');
    expect(vars['--hot']).toBe('#B94224');
    expect(vars['--font-display']).not.toBe('untrusted');
    expect(vars['--shadow-sm']).not.toBe('0 9px 0 black');
    expect(vars).not.toHaveProperty('--unexpected');
  });

  it('keeps body, muted and action text readable even across conflicting custom surfaces', () => {
    const vars = resolveThemeVariables(theme('pixel', {
      palettePreset: 'custom',
      customVars: { '--bg': '#000000', '--card': '#FFFFFF', '--sun': '#222222', '--hot': '#FFFFEE' },
    }));
    for (const surface of ['--bg', '--card']) {
      for (const text of ['--ink', '--muted', '--danger-ink']) {
        expect(contrast(vars[text], vars[surface])).toBeGreaterThanOrEqual(4.5);
      }
    }
    expect(contrast(vars['--sun-ink'], vars['--sun'])).toBeGreaterThanOrEqual(4.5);
    expect(contrast(vars['--hot-ink'], vars['--hot'])).toBeGreaterThanOrEqual(4.5);
  });

  it('preserves world materials when another palette is selected', () => {
    const vars = resolveThemeVariables(theme('pixel', { palettePreset: 'ocean_breeze' }));
    expect(vars['--bg']).toBe('#F0F8FF');
    expect(vars['--world-card-radius']).toBe('0');
    expect(vars['--world-border-style']).toBe('solid');
  });
});

describe('world art consumers', () => {
  it('follows the provider while an explicit thumbnail uses its own world', () => {
    const html = renderToStaticMarkup(React.createElement(ArtWorldProvider, { artStyle: 'retro', children: [
      React.createElement(CoupleArt, { key: 'current', art: 'hug' }),
      React.createElement(CoupleArt, { key: 'preview', art: 'hug', artStyle: 'pixel' }),
    ] }));
    expect(html).toContain('src="/chars/worlds/retro/hug.webp"');
    expect(html).toContain('src="/chars/worlds/pixel/hug.webp"');
  });

  it('resolves an explicit preview without changing the original Illustration default', () => {
    const preview = renderToStaticMarkup(React.createElement(CoupleArt, { art: 'love', artStyle: 'anime' }));
    const original = renderToStaticMarkup(React.createElement(CoupleArt, { art: 'love' }));
    expect(preview).toContain('src="/chars/worlds/anime/love.webp?v=2"');
    expect(original).toContain('src="/chars/love.webp"');
  });

  it('adds a distinct welcome pose to Illustration', () => {
    const html = renderToStaticMarkup(React.createElement(CoupleArt, { art: 'greet', decorative: true }));
    expect(html).toContain('src="/chars/greet.webp"');
    expect(html).toContain('alt=""');
    expect(html).toContain('aria-hidden="true"');
  });

  it('changes a fallback portrait to the selected world while keeping an uploaded photo', () => {
    const partner = { id: 'partner_a', displayName: 'Bé', gender: 'female', avatarUrl: '' } as const;
    const mascot = renderToStaticMarkup(React.createElement(PartnerAvatar, { partner, artStyle: 'pixel' }));
    const photo = 'data:image/webp;base64,UklGRg==';
    const uploaded = renderToStaticMarkup(React.createElement(PartnerAvatar, {
      partner: { ...partner, avatarUrl: photo }, artStyle: 'pixel',
    }));
    expect(mascot).toContain('src="/chars/worlds/pixel/girlFace.webp"');
    expect(uploaded).toContain(`src="${photo}"`);
    expect(uploaded).not.toContain('/chars/worlds/');
  });
});

describe('manifest boundaries', () => {
  const keys = ['greet', 'love', 'shy', 'sulk', 'hug', 'selfie', 'cheers', 'adventure', 'boy', 'girl', 'boyFace', 'girlFace'] as const;
  it.each(ART_STYLES.filter((style) => style !== 'illustration'))('maps every %s scene and portrait to its exact local contract', (style) => {
    for (const key of keys) {
      const asset = resolveArtAsset(style, key);
      // A redrawn world appends ?v=<mascotVersion> so week-long caches fetch the new art.
      const [path, query] = asset.src.split('?');
      expect(path).toBe(`/chars/worlds/${style}/${key}.webp`);
      if (query !== undefined) expect(query).toMatch(/^v=\d+$/);
      expect(asset.w).toBeGreaterThan(0);
      expect(asset.h).toBeGreaterThan(0);
    }
  });

  it.each(['__proto__', 'constructor', '../anime', null])('contains malformed manifest style %j', (style) => {
    expect(resolveArtAsset(style, 'boyFace').src).toBe('/chars/boy-face.webp');
    expect(getArtWorld(style).id).toBe('illustration');
  });

  it.each(ART_STYLES)('keeps %s default text readable and provides complete material/type tokens', (style) => {
    const vars = resolveThemeVariables(theme(style, { fontPair: getArtWorld(style).fontPair }));
    for (const surface of ['--bg', '--card']) {
      for (const text of ['--ink', '--muted', '--danger-ink']) {
        expect(contrast(vars[text], vars[surface])).toBeGreaterThanOrEqual(4.5);
      }
    }
    for (const fill of ['sun', 'hot', 'violet', 'danger']) {
      const on = fill === 'danger' ? '--danger-on' : `--${fill}-ink`;
      expect(contrast(vars[on], vars[`--${fill}`])).toBeGreaterThanOrEqual(4.5);
    }
    for (const token of ['--world-pattern', '--world-card-radius', '--world-sign-radius', '--world-button-radius', '--font-display', '--font-sans']) {
      expect(vars[token]).toEqual(expect.any(String));
      expect(vars[token].length).toBeGreaterThan(0);
    }
  });

  it('keeps Illustration’s card radius irregular while leaving its sign radius intact', () => {
    const vars = resolveThemeVariables(theme('illustration'));
    expect(vars['--world-card-radius']).toBe('24px 26px 23px 25px');
    expect(vars['--world-sign-radius']).toBe('28px');
  });
});

describe('Studio drafts', () => {
  it('adopts parent updates when the editor is clean', () => {
    const incoming = { ...legacy, ribbonText: 'NEW SAVED RIBBON' };
    expect(rebaseThemeEdit({ ...legacy }, legacy, incoming).draft).toEqual(incoming);
  });

  it('keeps dirty edits when a newer saved theme arrives', () => {
    const edited = { ...legacy, ribbonText: 'MY UNSAVED WORDS' };
    const incoming = theme('pixel');
    expect(rebaseThemeEdit(edited, legacy, incoming).draft).toEqual({ ...incoming, ribbonText: edited.ribbonText });
  });

  it('compares actual custom colors rather than object property order', () => {
    const saved = { ...legacy, palettePreset: 'custom' as const, customVars: { '--bg': '#FFFAED', '--sun': '#FFD366' } };
    const reordered = { ...saved, customVars: { '--sun': '#FFD366', '--bg': '#FFFAED' } };
    expect(rebaseThemeEdit(reordered, saved, theme('anime')).draft).toEqual(theme('anime'));
  });

  it('recognizes a server-normalized color as the same saved edit', () => {
    const submitted = { ...legacy, palettePreset: 'custom' as const, customVars: { '--bg': '#fff', '--hot': '#a63748' } };
    const incoming = { ...submitted, customVars: { '--bg': '#FFFFFF', '--hot': '#A63748' } };
    expect(themesEqual(submitted, incoming)).toBe(true);
  });

  it('renders seven named radio previews, a live scene, and optional intro replay', () => {
    const html = renderToStaticMarkup(React.createElement(ThemeStudioView, {
      theme: legacy, onSaveTheme: async () => {}, onPreviewTheme: () => {}, onReplayIntro: () => {},
    }));
    expect(html.match(/name="art-world"/g)).toHaveLength(7);
    expect(html).toContain('data-art-style="gothic"');
    expect(html).toContain('Anime / Manga');
    expect(html).toContain('Minthư × Jue');
    expect(html).toContain('Xem lại intro');
    expect(html).toContain('theme-live-preview');
  });

  it('uses resolved anime paper, ink and custom spot in the Studio preview', () => {
    const draft = theme('anime', {
      palettePreset: 'custom', customVars: { '--bg': '#000', '--card': '#fff', '--hot': '#a13' },
    });
    const html = renderToStaticMarkup(React.createElement(ThemeStudioView, {
      theme: draft, onSaveTheme: async () => {}, onPreviewTheme: () => {},
    }));
    const preview = html.match(/class="theme-live-preview"[^>]+style="([^"]+)"/)?.[1];
    expect(preview).toContain('--bg:#FCFBF8');
    expect(preview).toContain('--card:#FCFBF8');
    expect(preview).toContain('--ink:#121012');
    expect(preview).toContain('--hot:#AA1133');
    for (const [key, value] of Object.entries(resolveThemeVariables(draft))) {
      expect(preview).toContain(`${key}:${value.replaceAll("'", '&#x27;')}`);
    }
    expect(html.match(/type="color"/g)).toHaveLength(1);
  });

  it('puts the world font first in the font picker, and shows the readable toggle for Pixel only', () => {
    const render = (artStyle: string, fontPair: ThemeConfig['fontPair']) => renderToStaticMarkup(React.createElement(ThemeStudioView, {
      theme: theme(artStyle, { fontPair }), onSaveTheme: async () => {}, onPreviewTheme: () => {},
    }));
    const pixel = render('pixel', getArtWorld('pixel').fontPair);
    const firstCard = pixel.split('class="font-card')[1];
    expect(firstCard).toContain('Font của style');
    expect(firstCard).toContain('Tiny5');
    expect(pixel).toContain('Chữ nội dung dễ đọc');
    expect(render('illustration', 'playful')).not.toContain('Chữ nội dung dễ đọc');
  });
});

describe('theme write validation', () => {
  it('accepts a partial patch and keeps unrelated legacy fields without changing the input', () => {
    const current = { ...legacy, customVars: { '--bg': '#FFFAED' } };
    const result = validateThemePatch({ ribbonText: 'TWO OF US', applyScope: 'self' }, current);
    expect(result).toEqual({ ok: true, theme: { ...current, ribbonText: 'TWO OF US', applyScope: 'self' } });
    expect(current.ribbonText).toBe('OUR DATE BOARD');
    expect(current).not.toHaveProperty('artStyle');
  });

  it('accepts a complete world patch, normalizes short hex and retains the existing palette enum', () => {
    const result = validateThemePatch({
      artStyle: 'anime', palettePreset: 'custom', customVars: { '--bg': '#abc', '--hot': '#a63748' },
      fontPair: 'editorial', applyScope: 'self', mascotPack: 'pets', ribbonText: 'x'.repeat(48), lowScoreThreshold: 9.5,
    }, legacy);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.theme.customVars).toEqual({ '--bg': '#AABBCC', '--hot': '#A63748' });
      expect(result.theme.artStyle).toBe('anime');
      expect(result.theme.lowScoreThreshold).toBe(9.5);
    }
  });

  it('allows an empty custom object to clear colors from a previous world', () => {
    const result = validateThemePatch({ artStyle: 'pixel', customVars: {} }, { ...legacy, customVars: { '--bg': '#FFF5F6' } });
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.theme.customVars).toEqual({});
  });

  it.each([null, undefined, [], 'theme', 7, new Date()])('rejects a non-object patch %j', (input) => {
    expect(validateThemePatch(input, legacy).ok).toBe(false);
  });

  it.each([
    { artStyle: '../pixel' }, { artStyle: '__proto__' }, { artStyle: null },
    { palettePreset: 'anime' }, { palettePreset: 'constructor' }, { fontPair: '__proto__' },
    { mascotPack: 'unlisted' }, { applyScope: 'everyone' }, { fontPair: 4 },
    { ribbonText: 'x'.repeat(49) }, { ribbonText: 42 },
    { lowScoreThreshold: 0.99 }, { lowScoreThreshold: 9.51 }, { lowScoreThreshold: NaN },
    { lowScoreThreshold: Infinity }, { lowScoreThreshold: '6' },
    { '--bg': '#123456' }, { unexpected: true }, JSON.parse('{"__proto__":{"polluted":true}}'),
    { customVars: { '--font-display': 'evil' } }, { customVars: { '--ink': '#FFFFFF' } },
    { customVars: { '--bg': 'var(--ink)' } }, { customVars: { '--bg': 'url(/tracker)' } },
    { customVars: { '--bg': '#FFFFFF00' } }, { customVars: { '--bg': 'red' } },
    { customVars: { '--hot': '#123; color: red' } }, { customVars: null }, { customVars: [] },
  ])('rejects malformed or non-whitelisted theme patch %j', (input) => {
    const result = validateThemePatch(input, legacy);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.length).toBeGreaterThan(0);
  });

  it('accepts the existing lower threshold boundary', () => {
    expect(validateThemePatch({ lowScoreThreshold: 1 }, legacy).ok).toBe(true);
  });
});
