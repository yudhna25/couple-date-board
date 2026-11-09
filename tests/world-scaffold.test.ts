import { describe, expect, it } from 'vitest';
import {
  insertRegistryEntry, insertSkinImport, renderTemplate, validateWorldId,
} from '../scripts/world-scaffold.mjs';

const WORLD_FIXTURE = [
  "import { illustrationWorld } from './illustration/world';",
  '// @world-imports',
  'export const WORLD_PACKS = [',
  '  illustrationWorld,',
  '  // @world-list',
  '];',
].join('\n');

const UI_FIXTURE = [
  "import illustrationUi from './illustration/ui';",
  '// @world-imports',
  'export const WORLD_UI = {',
  '  illustration: illustrationUi,',
  '  // @world-list',
  '};',
].join('\n');

describe('validateWorldId', () => {
  it('rejects uppercase, duplicates and bad shapes with a Vietnamese message', () => {
    expect(validateWorldId('Neon', [])).toMatch(/không hợp lệ/);
    expect(validateWorldId('pixel', ['pixel'])).toMatch(/đã tồn tại/);
    expect(validateWorldId('a', [])).not.toBeNull();
    expect(validateWorldId('1neon', [])).not.toBeNull();
    expect(validateWorldId('neon--x', [])).toMatch(/gạch ngang/);
    expect(validateWorldId('neon-', [])).toMatch(/gạch ngang/);
    expect(validateWorldId('', [])).not.toBeNull();
  });
  it('accepts a kebab-case id', () => expect(validateWorldId('neon-noir', [])).toBeNull());
});

describe('insertRegistryEntry', () => {
  it('adds the data pack import and list entry above the markers', () => {
    const out = insertRegistryEntry(WORLD_FIXTURE, 'neon-noir', 'world');
    expect(out).toContain("import { neonNoirWorld } from './neon-noir/world';\n// @world-imports");
    expect(out).toContain('  neonNoirWorld,\n  // @world-list');
  });
  it('adds the UI import and a quoted key for dashed ids', () => {
    const out = insertRegistryEntry(UI_FIXTURE, 'neon-noir', 'ui');
    expect(out).toContain("import neonNoirUi from './neon-noir/ui';\n// @world-imports");
    expect(out).toContain("  'neon-noir': neonNoirUi,\n  // @world-list");
  });
  it('leaves the key unquoted without a dash', () => {
    expect(insertRegistryEntry(UI_FIXTURE, 'neon', 'ui')).toContain('  neon: neonUi,\n');
  });
  it('throws on a duplicate', () => {
    const once = insertRegistryEntry(WORLD_FIXTURE, 'neon-noir', 'world');
    expect(() => insertRegistryEntry(once, 'neon-noir', 'world')).toThrow(/đã có/);
    const ui = insertRegistryEntry(UI_FIXTURE, 'neon-noir', 'ui');
    expect(() => insertRegistryEntry(ui, 'neon-noir', 'ui')).toThrow(/đã có/);
  });
  it('throws when a marker is missing', () => {
    expect(() => insertRegistryEntry(WORLD_FIXTURE.replace('// @world-list', ''), 'neon', 'world')).toThrow(/@world-list/);
    expect(() => insertRegistryEntry(UI_FIXTURE.replace('// @world-imports', ''), 'neon', 'ui')).toThrow(/@world-imports/);
  });
});

describe('insertSkinImport', () => {
  it('adds exactly one @import above the marker', () => {
    const css = "@import './illustration/skin.css';\n/* @world-skins */\n";
    const out = insertSkinImport(css, 'neon-noir');
    expect(out).toBe("@import './illustration/skin.css';\n@import './neon-noir/skin.css';\n/* @world-skins */\n");
    expect(() => insertSkinImport(out, 'neon-noir')).toThrow(/đã có/);
    expect(() => insertSkinImport('', 'neon-noir')).toThrow(/@world-skins/);
  });
});

describe('renderTemplate', () => {
  it('fills id, label and camel-case placeholders', () => {
    expect(renderTemplate("__ID__|__LABEL__|__CAMEL__", 'neon-noir')).toBe('neon-noir|Neon Noir|neonNoir');
  });
});
