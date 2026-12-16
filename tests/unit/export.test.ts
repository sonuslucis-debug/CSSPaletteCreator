import { describe, expect, it } from 'vitest';
import { deriveDark, deriveLight } from '../../src/shared/derive';
import {
  buildCssForVariation,
  buildExportFiles,
  buildExportPlan,
  cssColorScheme,
  isSafeExportFilename,
} from '../../src/shared/export';
import { addVariation, createDefaultProject, JUPITER_PALETTE, renameVariation } from '../../src/shared/project';
import { ROLE_KEYS, ROLE_META } from '../../src/shared/types';

const GENERATED_AT = '2026-12-16T12:00:00.000Z';

describe('cssColorScheme', () => {
  it('chooses light or dark from background luminance', () => {
    expect(cssColorScheme(JUPITER_PALETTE)).toBe('dark');
    expect(cssColorScheme(deriveLight(JUPITER_PALETTE))).toBe('light');
    expect(cssColorScheme(deriveDark(JUPITER_PALETTE))).toBe('dark');
    expect(cssColorScheme({ ...JUPITER_PALETTE, background: '#fff6dd' })).toBe('light');
  });
});

describe('buildCssForVariation', () => {
  it('formats a complete :root custom-property file with header', () => {
    const css = buildCssForVariation('Jupiter', 'Base', JUPITER_PALETTE, GENERATED_AT);
    expect(css).toBe(
      [
        '/* CSS Palette Creator — Jupiter / Base',
        ' * Generated 2026-12-16T12:00:00.000Z',
        ' */',
        '',
        ':root {',
        '  color-scheme: dark;',
        '  --color-primary: #e85a1e;',
        '  --color-secondary: #3a7a8a;',
        '  --color-accent: #f0d09a;',
        '  --color-background: #10171a;',
        '  --color-surface: #18262b;',
        '  --color-text: #f2ead6;',
        '  --color-text-muted: #b8ad93;',
        '  --color-success: #9c9b74;',
        '  --color-warning: #f0d09a;',
        '  --color-danger: #d94f1a;',
        '  --color-info: #3a7a8a;',
        '  --color-border: #2e4a52;',
        '}',
        '',
      ].join('\n'),
    );
    for (const role of ROLE_KEYS) {
      expect(css).toContain(`${ROLE_META[role].cssVar}: ${JUPITER_PALETTE[role]};`);
    }
  });

  it('uses color-scheme light for derived light palettes', () => {
    const css = buildCssForVariation('Jupiter', 'Light', deriveLight(JUPITER_PALETTE), GENERATED_AT);
    expect(css).toContain('color-scheme: light;');
  });

  it('escapes comment-breaking names and keeps file newlines clean', () => {
    const css = buildCssForVariation('Evil */ Theme', 'Line\nBreak', JUPITER_PALETTE, GENERATED_AT);
    expect(css).toContain('Evil * / Theme / Line Break');
    expect(css.split('\n')[0]).toBe('/* CSS Palette Creator — Evil * / Theme / Line Break');
    expect(css.endsWith('}\n')).toBe(true);
  });
});

describe('export plan and filenames', () => {
  it('includes Base, auto Light and auto Dark in tab order with expected names', () => {
    const project = createDefaultProject();
    const plan = buildExportPlan(project, ['base', 'auto-light', 'auto-dark'], GENERATED_AT);
    expect(plan.map((item) => item.filename)).toEqual([
      'jupiter--base.css',
      'jupiter--light.css',
      'jupiter--dark.css',
    ]);
    expect(plan[1]!.content).toContain(ROLE_KEYS.map((role) => `--color-${role === 'textMuted' ? 'text-muted' : role}:`)[0]!);
    for (const role of ROLE_KEYS) {
      expect(plan[1]!.content).toContain(`${ROLE_META[role].cssVar}: ${deriveLight(project.base)[role]};`);
      expect(plan[2]!.content).toContain(`${ROLE_META[role].cssVar}: ${deriveDark(project.base)[role]};`);
    }
  });

  it('exports only selected ids and respects selection order via tab order', () => {
    const project = createDefaultProject();
    const plan = buildExportPlan(project, ['auto-dark', 'base'], GENERATED_AT);
    expect(plan.map((item) => item.variation.id)).toEqual(['base', 'auto-dark']);
    expect(buildExportPlan(project, [], GENERATED_AT)).toEqual([]);
    expect(buildExportPlan(project, ['missing'], GENERATED_AT)).toEqual([]);
  });

  it('makes filenames unique when variation names collide or become blank', () => {
    let project = createDefaultProject();
    const first = addVariation(project, 'duplicate', 'analogous', { seed: 1 });
    project = first.project;
    const second = addVariation(project, 'duplicate', 'analogous', { seed: 1 });
    project = second.project;
    // Rename both to generate the same slug via symbol-only names.
    project = renameVariation(project, first.variationId, '★★★');
    project = renameVariation(project, second.variationId, '???');
    const plan = buildExportPlan(project, project.variations.map((v) => v.id).concat('base'), GENERATED_AT);
    const names = plan.map((item) => item.filename);
    expect(new Set(names).size).toBe(names.length);
    expect(names.filter((name) => name.startsWith('jupiter--variation'))).toEqual([
      'jupiter--variation.css',
      'jupiter--variation-2.css',
    ]);
  });

  it('builds ExportFile entries with theme and variation slugs', () => {
    const project = createDefaultProject();
    const files = buildExportFiles(project, ['base'], GENERATED_AT);
    expect(files).toHaveLength(1);
    expect(files[0]!.filename).toBe('jupiter--base.css');
    expect(Object.keys(files[0]!).sort()).toEqual(['content', 'filename']);
  });

  it('validates safe export filenames', () => {
    for (const good of ['jupiter--base.css', 'theme--light-2.css', 'a.css', 'x_y-z.1.css']) {
      expect(isSafeExportFilename(good), good).toBe(true);
    }
    for (const bad of [
      '',
      '.css',
      '../evil.css',
      'sub/dir.css',
      'sub\\dir.css',
      'Upper.css',
      'with space.css',
      'no-extension',
      'double..dot.css',
      'semi;colon.css',
      'a'.repeat(130) + '.css',
    ]) {
      expect(isSafeExportFilename(bad), bad).toBe(false);
    }
  });
});
