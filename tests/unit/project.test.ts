import { describe, expect, it } from 'vitest';
import { deriveDark, deriveLight } from '../../src/shared/derive';
import {
  addImageVariation,
  addVariation,
  applyPaletteToActive,
  applyPaletteToVariation,
  cleanThemeName,
  clonePalette,
  contrastAgainstBackground,
  createDefaultProject,
  DEFAULT_PREFS,
  deleteVariation,
  getLockedRoles,
  hasAutoKind,
  isRotationLocked,
  JUPITER_PALETTE,
  mergeLockedRoles,
  newId,
  palettesEqual,
  parsePalette,
  parsePrefs,
  parseProject,
  renameVariation,
  resolveVariation,
  resolveVariations,
  setActiveVariation,
  slugify,
  tagLabel,
  toggleRoleLock,
  toggleRotationLock,
  uniqueVariationName,
  variationNameError,
} from '../../src/shared/project';
import type { Palette, Project } from '../../src/shared/types';

function autoTabId(project: Project, kind: 'auto-light' | 'auto-dark'): string {
  const found = project.variations.find((variation) => variation.kind === kind);
  if (!found) throw new Error(`No ${kind} variation`);
  return found.id;
}

describe('defaults', () => {
  it('creates the Jupiter starter project with Base, Light and Dark tabs', () => {
    const project = createDefaultProject();
    expect(project.schemaVersion).toBe(1);
    expect(project.themeName).toBe('Jupiter');
    expect(project.base).toEqual(JUPITER_PALETTE);
    expect(project.activeVariationId).toBe('base');
    expect(project.baseLockedRoles).toEqual([]);
    expect(project.rotationLockedIds).toEqual([]);
    expect(project.variations.every((variation) => variation.lockedRoles.length === 0)).toBe(true);
    expect(project.variations.map((v) => [v.name, v.kind])).toEqual([
      ['Light', 'auto-light'],
      ['Dark', 'auto-dark'],
    ]);
  });

  it('defaults the app chrome to Jupiter Light', () => {
    expect(DEFAULT_PREFS.appTheme).toBe('light');
    expect(DEFAULT_PREFS.convention).toBe('analogous');
  });

  it('resolves Base and auto variations in tab order with live derived palettes', () => {
    const project = createDefaultProject();
    const resolved = resolveVariations(project);
    expect(resolved.map((v) => v.name)).toEqual(['Base', 'Light', 'Dark']);
    expect(resolved[0]!.palette).toEqual(JUPITER_PALETTE);
    expect(resolved[1]!.palette).toEqual(deriveLight(JUPITER_PALETTE));
    expect(resolved[2]!.palette).toEqual(deriveDark(JUPITER_PALETTE));
    expect(resolveVariation(project, 'missing').id).toBe('base');
    expect(tagLabel('base')).toBe('Master');
    expect(tagLabel('auto-light')).toBe('Auto');
    expect(tagLabel('custom')).toBe('Custom');
  });
});

describe('applying palettes', () => {
  it('updates the Base palette and refreshes auto Light/Dark live', () => {
    const project = createDefaultProject();
    const next: Palette = { ...project.base, primary: '#0057ff' };
    const updated = applyPaletteToActive(project, next);
    expect(updated.base).toEqual(next);
    expect(updated.variations[0]!.kind).toBe('auto-light');
    const resolved = resolveVariations(updated);
    expect(resolved[1]!.palette).toEqual(deriveLight(next));
    expect(resolved[2]!.palette).toEqual(deriveDark(next));
    expect(resolved[0]!.palette).toEqual(next);
  });

  it('detaches an auto tab into a custom snapshot when edited, after which Base no longer overwrites it', () => {
    let project = createDefaultProject();
    const lightId = autoTabId(project, 'auto-light');
    project = setActiveVariation(project, lightId);
    const originalLight = resolveVariation(project, lightId).palette;
    const edited: Palette = { ...originalLight, primary: '#112233' };

    const detached = applyPaletteToActive(project, edited);
    const light = detached.variations.find((v) => v.id === lightId)!;
    expect(light.kind).toBe('custom');
    expect(light.origin).toBe('detached');
    expect(light.name).toBe('Light');
    expect(light.palette).toEqual(edited);

    // Editing Base now must not alter the detached snapshot.
    const baseChanged = applyPaletteToActive(
      { ...detached, activeVariationId: 'base' },
      { ...detached.base, primary: '#ff00aa', background: '#000000' },
    );
    const snapshotAfter = baseChanged.variations.find((v) => v.id === lightId)!;
    expect(snapshotAfter.palette).toEqual(edited);
    // The remaining auto Dark tab still follows Base.
    const darkId = autoTabId(detached, 'auto-dark');
    expect(resolveVariation(baseChanged, darkId).palette).toEqual(deriveDark(baseChanged.base));
  });

  it('updates custom variation snapshots without touching Base', () => {
    let project = createDefaultProject();
    const added = addVariation(project, 'duplicate', 'analogous');
    project = added.project;
    const custom = resolveVariation(project, added.variationId).palette;
    const next: Palette = { ...custom, accent: '#abcdef' };
    const updated = applyPaletteToActive(project, next);
    expect(updated.base).toEqual(JUPITER_PALETTE);
    expect(updated.variations.find((v) => v.id === added.variationId)!.palette).toEqual(next);
  });
});

describe('variation management', () => {
  it('adds duplicate, random, empty and auto variations with unique names', () => {
    const project = createDefaultProject();

    const dup = addVariation(project, 'duplicate', 'analogous');
    expect(dup.project.activeVariationId).toBe(dup.variationId);
    expect(dup.project.variations.map((v) => v.name)).toEqual(['Light', 'Dark', 'Base copy']);
    expect(resolveVariation(dup.project, dup.variationId).palette).toEqual(JUPITER_PALETTE);

    const dup2 = addVariation(dup.project, 'duplicate', 'analogous');
    expect(dup2.project.variations.map((v) => v.name)).toEqual(['Light', 'Dark', 'Base copy', 'Base copy 2']);

    const random = addVariation(project, 'random', 'triadic', { seed: 99 });
    const randomVar = random.project.variations.find((v) => v.id === random.variationId)!;
    expect(randomVar.name).toBe('Variation');
    expect(randomVar.origin).toBe('random');
    expect(randomVar.kind).toBe('custom');
    expect(randomVar.palette).not.toEqual(JUPITER_PALETTE);

    const random2 = addVariation(random.project, 'random', 'triadic', { seed: 100 });
    expect(random2.project.variations.at(-1)!.name).toBe('Variation 2');

    const empty = addVariation(project, 'empty', 'analogous');
    expect(resolveVariation(empty.project, empty.variationId).palette).toEqual(JUPITER_PALETTE);
    expect(empty.project.variations.find((v) => v.id === empty.variationId)!.origin).toBe('empty');
  });

  it('re-adds missing auto tabs ahead of custom tabs', () => {
    let project = createDefaultProject();
    const lightId = autoTabId(project, 'auto-light');
    project = setActiveVariation(project, lightId);
    project = applyPaletteToActive(project, { ...JUPITER_PALETTE, primary: '#123456' }); // detach Light
    const dup = addVariation(project, 'duplicate', 'analogous');
    project = dup.project;
    expect(hasAutoKind(project, 'auto-light')).toBe(false);
    expect(hasAutoKind(project, 'auto-dark')).toBe(true);

    const readded = addVariation(project, 'auto-light', 'analogous');
    expect(readded.project.variations.map((v) => v.kind)).toEqual([
      'auto-light',
      'auto-dark',
      'custom',
      'custom',
    ]);
    expect(hasAutoKind(readded.project, 'auto-light')).toBe(true);
    expect(resolveVariation(readded.project, readded.variationId).name).toBe('Light 2');
  });

  it('validates names: blank, too long, duplicate, reserved Base, and own name', () => {
    const project = createDefaultProject();
    const lightId = autoTabId(project, 'auto-light');
    expect(variationNameError(project, lightId, '')).toMatch(/blank/i);
    expect(variationNameError(project, lightId, '   ')).toMatch(/blank/i);
    expect(variationNameError(project, lightId, 'x'.repeat(41))).toMatch(/40/);
    expect(variationNameError(project, lightId, 'dark')).toMatch(/already exists/i);
    expect(variationNameError(project, lightId, 'base')).toMatch(/reserved/i);
    expect(variationNameError(project, lightId, 'Light')).toBeNull();
    expect(variationNameError(project, lightId, 'Ocean')).toBeNull();
  });

  it('renames variations, ignores invalid renames and never renames Base', () => {
    let project = createDefaultProject();
    const darkId = autoTabId(project, 'auto-dark');
    project = renameVariation(project, darkId, '  Midnight  ');
    expect(project.variations.find((v) => v.id === darkId)!.name).toBe('Midnight');
    expect(renameVariation(project, darkId, 'Light').variations.find((v) => v.id === darkId)!.name).toBe('Midnight');
    expect(renameVariation(project, 'base', 'Other').activeVariationId).toBe('base');
    expect(renameVariation(project, 'missing', 'Other')).toEqual(project);
  });

  it('generates unique variation names case-insensitively', () => {
    const project = createDefaultProject();
    expect(uniqueVariationName(project, 'Ocean')).toBe('Ocean');
    expect(uniqueVariationName(project, 'light')).toBe('light 2');
    expect(uniqueVariationName(project, 'Base')).toBe('Base 2');
    expect(uniqueVariationName(project, 'Light', autoTabId(project, 'auto-light'))).toBe('Light');
    expect(uniqueVariationName(project, '   ')).toBe('Variation');
  });

  it('deletes only custom variations and picks a sensible next active tab', () => {
    let project = createDefaultProject();
    const autoLight = autoTabId(project, 'auto-light');
    // Auto and Base cannot be deleted.
    expect(deleteVariation(project, 'base')).toEqual(project);
    expect(deleteVariation(project, autoLight)).toEqual(project);

    const first = addVariation(project, 'duplicate', 'analogous');
    const second = addVariation(first.project, 'empty', 'analogous');
    project = second.project;
    const firstId = first.variationId;
    const secondId = second.variationId;
    expect(project.activeVariationId).toBe(secondId);

    const deletedActive = deleteVariation(project, secondId);
    expect(deletedActive.variations.map((v) => v.id)).not.toContain(secondId);
    expect(deletedActive.activeVariationId).toBe(firstId);

    const inactiveDeleted = deleteVariation(project, firstId);
    expect(inactiveDeleted.activeVariationId).toBe(secondId);

    const allCustomDeleted = deleteVariation(deletedActive, firstId);
    expect(allCustomDeleted.activeVariationId).toBe(autoDarkOrBase(allCustomDeleted));
  });

  it('supports detaching auto tabs and deleting the detached custom tab', () => {
    let project = createDefaultProject();
    const lightId = autoTabId(project, 'auto-light');
    project = applyPaletteToActive(project, { ...JUPITER_PALETTE, primary: '#222222' }); // on Base? active is base here!
    // Ensure we detach Light explicitly.
    project = setActiveVariation(project, lightId);
    project = applyPaletteToActive(project, { ...resolveVariation(project, lightId).palette, primary: '#222222' });
    const afterDelete = deleteVariation(project, lightId);
    expect(afterDelete.variations.map((v) => v.id)).not.toContain(lightId);
    expect(afterDelete.activeVariationId).toBe(autoTabId(afterDelete, 'auto-dark'));
  });

  it('changes the active variation only when the id exists', () => {
    const project = createDefaultProject();
    expect(setActiveVariation(project, 'missing').activeVariationId).toBe('base');
    expect(setActiveVariation(project, autoTabId(project, 'auto-dark')).activeVariationId).toBe(
      autoTabId(project, 'auto-dark'),
    );
  });
});

function autoDarkOrBase(project: Project): string {
  const dark = project.variations.find((v) => v.kind === 'auto-dark');
  return dark ? dark.id : 'base';
}

describe('theme names and slugs', () => {
  it('cleans theme names and falls back when blank', () => {
    expect(cleanThemeName('  Ocean   Breeze  ')).toBe('Ocean Breeze');
    expect(cleanThemeName('   ')).toBe('Untitled Theme');
    expect(cleanThemeName('x'.repeat(100))).toHaveLength(60);
  });

  it('slugifies themes and variation names', () => {
    expect(slugify('Jupiter')).toBe('jupiter');
    expect(slugify('Café Crème!')).toBe('cafe-creme');
    expect(slugify('  My   Theme  ')).toBe('my-theme');
    expect(slugify('***', 'theme')).toBe('theme');
    expect(slugify('', 'variation')).toBe('variation');
  });
});

describe('parsePalette and parseProject', () => {
  it('normalises valid palettes and rejects invalid ones', () => {
    expect(parsePalette({ ...JUPITER_PALETTE, primary: '#ABC' }).primary).toBe('#aabbcc');
    expect(() => parsePalette({ ...JUPITER_PALETTE, primary: 'nope' })).toThrow(/primary/i);
    const missing = { ...JUPITER_PALETTE } as Record<string, unknown>;
    delete missing.border;
    expect(() => parsePalette(missing)).toThrow(/border/i);
    expect(() => parsePalette(null)).toThrow();
  });

  it('round-trips a project losslessly', () => {
    const added = addVariation(createDefaultProject(), 'duplicate', 'analogous');
    const parsed = parseProject(JSON.parse(JSON.stringify(added.project)));
    expect(parsed).toEqual(added.project);
  });

  it('normalises project fields and falls back invalid active ids', () => {
    const raw = {
      schemaVersion: 1,
      themeName: '  Nebula   Drift ',
      base: { ...JUPITER_PALETTE, primary: '#ABC' },
      variations: [
        { id: 'l1', name: '  My Light  ', kind: 'auto-light', palette: null, origin: 'auto' },
        { id: 'c1', name: 'Mine', kind: 'custom', palette: { ...JUPITER_PALETTE, accent: 'fff' } },
      ],
      activeVariationId: 'ghost',
    };
    const parsed = parseProject(raw);
    expect(parsed.themeName).toBe('Nebula Drift');
    expect(parsed.base.primary).toBe('#aabbcc');
    expect(parsed.variations[0]).toEqual({ id: 'l1', name: 'My Light', kind: 'auto-light', palette: null, origin: 'auto', lockedRoles: [] });
    expect(parsed.variations[1]).toMatchObject({ id: 'c1', name: 'Mine', kind: 'custom', origin: 'empty' });
    expect(parsed.variations[1]!.palette!.accent).toBe('#ffffff');
    expect(parsed.activeVariationId).toBe('base');
  });

  it('rejects corrupt or unsupported project documents', () => {
    const valid = createDefaultProject();
    expect(() => parseProject(null)).toThrow();
    expect(() => parseProject([])).toThrow();
    expect(() => parseProject({ ...valid, schemaVersion: 2 })).toThrow(/version/i);
    expect(() => parseProject({ ...valid, themeName: 42 })).toThrow(/theme name/i);
    expect(() => parseProject({ ...valid, variations: 'nope' })).toThrow(/variations/i);
    expect(() => parseProject({ ...valid, base: { ...valid.base, accent: 'not-a-colour' } })).toThrow(/accent/i);
    expect(() =>
      parseProject({
        ...valid,
        variations: [
          { id: 'dup', name: 'One', kind: 'custom', palette: JUPITER_PALETTE },
          { id: 'dup', name: 'Two', kind: 'custom', palette: JUPITER_PALETTE },
        ],
      }),
    ).toThrow(/duplicate/i);
    expect(() =>
      parseProject({
        ...valid,
        variations: [{ id: 'base', name: 'Reserved', kind: 'custom', palette: JUPITER_PALETTE }],
      }),
    ).toThrow(/reserved/i);
    expect(() =>
      parseProject({
        ...valid,
        variations: [{ id: 'x', name: 'Bad Kind', kind: 'weird', palette: null }],
      }),
    ).toThrow(/kind/i);
    expect(() =>
      parseProject({
        ...valid,
        variations: [{ id: 'x', name: 'Missing palette', kind: 'custom', palette: null }],
      }),
    ).toThrow();
    expect(() =>
      parseProject({
        ...valid,
        variations: [{ id: 'x', name: '', kind: 'custom', palette: JUPITER_PALETTE }],
      }),
    ).toThrow(/name/i);
    expect(() =>
      parseProject({
        ...valid,
        variations: [{ id: '', name: 'No id', kind: 'custom', palette: JUPITER_PALETTE }],
      }),
    ).toThrow(/id/i);
  });

  it('coerces prefs field by field', () => {
    expect(parsePrefs(null)).toEqual(DEFAULT_PREFS);
    expect(parsePrefs({ appTheme: 'dark', convention: 'triadic', compareMode: true })).toEqual({
      appTheme: 'dark',
      convention: 'triadic',
      compareMode: true,
    });
    expect(parsePrefs({ appTheme: 'neon', convention: 'bogus', compareMode: 'yes' })).toEqual(DEFAULT_PREFS);
  });
});

describe('individual swatch (role) locks', () => {
  it('toggles role locks on Base and variations in canonical role order, ignoring unknown targets', () => {
    let project = createDefaultProject();
    const lightId = autoTabId(project, 'auto-light');
    project = toggleRoleLock(project, 'base', 'primary');
    project = toggleRoleLock(project, 'base', 'border');
    project = toggleRoleLock(project, lightId, 'accent');
    project = toggleRoleLock(project, lightId, 'primary');
    // Canonical ROLE_KEYS order: primary before accent before border.
    expect(project.baseLockedRoles).toEqual(['primary', 'border']);
    expect(getLockedRoles(project, 'base')).toEqual(['primary', 'border']);
    expect(getLockedRoles(project, lightId)).toEqual(['primary', 'accent']);
    // Other variation/rotation lock state is untouched.
    expect(project.variations.find((v) => v.id === lightId)!.kind).toBe('auto-light');
    expect(project.rotationLockedIds).toEqual([]);

    // Unknown variation id leaves the project unchanged.
    expect(toggleRoleLock(project, 'missing', 'text')).toBe(project);
    expect(getLockedRoles(project, 'missing')).toEqual([]);

    // Toggling again unlocks just that role.
    project = toggleRoleLock(project, 'base', 'primary');
    expect(project.baseLockedRoles).toEqual(['border']);
    project = toggleRoleLock(project, lightId, 'accent');
    expect(getLockedRoles(project, lightId)).toEqual(['primary']);
  });

  it('exposes locked roles on resolved tabs and preserves them when auto tabs detach', () => {
    let project = createDefaultProject();
    const lightId = autoTabId(project, 'auto-light');
    project = toggleRoleLock(project, 'base', 'info');
    project = toggleRoleLock(project, lightId, 'primary');
    const resolved = resolveVariations(project);
    expect(resolved[0]!.lockedRoles).toEqual(['info']);
    expect(resolved[1]!.lockedRoles).toEqual(['primary']);
    expect(resolved[2]!.lockedRoles).toEqual([]);

    const detached = applyPaletteToVariation(
      project,
      lightId,
      { ...resolveVariation(project, lightId).palette, accent: '#112233' },
    );
    const variation = detached.variations.find((v) => v.id === lightId)!;
    expect(variation.kind).toBe('custom');
    expect(variation.origin).toBe('detached');
    expect(variation.lockedRoles).toEqual(['primary']);
    expect(detached.baseLockedRoles).toEqual(['info']);
  });

  it('merges locked roles and compares palettes', () => {
    const current: Palette = { ...JUPITER_PALETTE, primary: '#111111', accent: '#222222' };
    const next: Palette = { ...JUPITER_PALETTE, primary: '#aaaaaa', accent: '#bbbbbb', text: '#cccccc' };
    const merged = mergeLockedRoles(current, next, ['accent', 'primary']);
    expect(merged.primary).toBe('#111111');
    expect(merged.accent).toBe('#222222');
    expect(merged.text).toBe('#cccccc');
    expect(merged).not.toBe(next);
    expect(current.primary).toBe('#111111');
    // Invalid role names are ignored at runtime.
    expect(mergeLockedRoles(current, next, ['not-a-role' as 'primary']).primary).toBe('#aaaaaa');
    expect(palettesEqual(current, { ...current })).toBe(true);
    expect(palettesEqual(current, next)).toBe(false);
  });

  it('starts new / duplicated / image variations unlocked and keeps locks through rename', () => {
    let project = createDefaultProject();
    project = toggleRoleLock(project, 'base', 'primary');
    const dup = addVariation(project, 'duplicate', 'analogous');
    expect(dup.project.variations.find((v) => v.id === dup.variationId)!.lockedRoles).toEqual([]);
    const imageAdded = addImageVariation(dup.project, JUPITER_PALETTE, 'image');
    expect(imageAdded.project.variations.find((v) => v.id === imageAdded.variationId)!.lockedRoles).toEqual([]);
    expect(imageAdded.project.baseLockedRoles).toEqual(['primary']);

    project = toggleRoleLock(project, autoTabId(project, 'auto-dark'), 'danger');
    const renamed = renameVariation(project, autoTabId(project, 'auto-dark'), 'Midnight');
    expect(renamed.variations.find((v) => v.name === 'Midnight')!.lockedRoles).toEqual(['danger']);
  });

  it('round-trips role locks and defaults/filters them when loading project JSON', () => {
    let project = createDefaultProject();
    const lightId = autoTabId(project, 'auto-light');
    project = toggleRoleLock(project, 'base', 'text');
    project = toggleRoleLock(project, 'base', 'primary');
    project = toggleRoleLock(project, lightId, 'accent');
    project = toggleRotationLock(project, 'auto-dark');
    const parsed = parseProject(JSON.parse(JSON.stringify(project)));
    expect(parsed.baseLockedRoles).toEqual(['primary', 'text']);
    expect(parsed.variations.find((v) => v.id === lightId)!.lockedRoles).toEqual(['accent']);
    expect(parsed.rotationLockedIds).toEqual(['auto-dark']);

    // Legacy files without role-lock fields load with no locks.
    const legacy = JSON.parse(JSON.stringify(project)) as Record<string, unknown> & {
      variations: Record<string, unknown>[];
    };
    delete legacy.baseLockedRoles;
    for (const variation of legacy.variations) delete variation.lockedRoles;
    const legacyParsed = parseProject(legacy);
    expect(legacyParsed.baseLockedRoles).toEqual([]);
    expect(legacyParsed.variations.every((v) => v.lockedRoles.length === 0)).toBe(true);

    // Invalid / duplicate lock entries are filtered and kept in canonical role order.
    const raw = JSON.parse(JSON.stringify(project)) as Record<string, unknown> & {
      variations: Record<string, unknown>[];
    };
    raw.baseLockedRoles = ['border', 'ghost', 42, 'primary', 'border', null];
    raw.variations[0]!.lockedRoles = 'text';
    raw.variations[1]!.lockedRoles = ['warning', 'nope', 'accent', 'warning'];
    const filtered = parseProject(raw);
    expect(filtered.baseLockedRoles).toEqual(['primary', 'border']);
    expect(filtered.variations[0]!.lockedRoles).toEqual([]);
    expect(filtered.variations[1]!.lockedRoles).toEqual(['accent', 'warning']);
  });
});

describe('image/swatch variations', () => {
  it('adds an unlocked custom "Image" or "Swatch" variation from a palette and makes it active', () => {
    let project = createDefaultProject();
    const palette: Palette = { ...JUPITER_PALETTE, primary: '#0080ff' };
    const first = addImageVariation(project, palette, 'image');
    expect(first.name).toBe('Image');
    expect(first.project.activeVariationId).toBe(first.variationId);
    expect(first.project.rotationLockedIds).toEqual([]);
    const variation = first.project.variations.find((v) => v.id === first.variationId)!;
    expect(variation).toMatchObject({ name: 'Image', kind: 'custom', origin: 'image', palette });
    expect(variation.palette).not.toBe(palette);
    expect(first.project.base).toEqual(JUPITER_PALETTE);

    project = first.project;
    const second = addImageVariation(project, palette, 'image');
    expect(second.name).toBe('Image 2');
    project = second.project;
    const swatch = addImageVariation(project, palette, 'colour');
    expect(swatch.name).toBe('Swatch');
    expect(swatch.project.variations.map((v) => v.name)).toEqual([
      'Light',
      'Dark',
      'Image',
      'Image 2',
      'Swatch',
    ]);
    expect(swatch.project.variations.every((v) => v.origin === 'image' || v.kind !== 'custom')).toBe(true);
  });

  it('round-trips image-origin variations and rejects unsupported origins by defaulting', () => {
    const added = addImageVariation(createDefaultProject(), { ...JUPITER_PALETTE, primary: '#112233' }, 'image');
    const parsed = parseProject(JSON.parse(JSON.stringify(added.project)));
    expect(parsed).toEqual(added.project);
    expect(parsed.variations.find((v) => v.id === added.variationId)!.origin).toBe('image');

    const raw = JSON.parse(JSON.stringify(added.project)) as {
      variations: { origin: string }[];
    };
    raw.variations.at(-1)!.origin = 'mystery';
    const fallback = parseProject(raw);
    expect(fallback.variations.at(-1)!.origin).toBe('empty');
  });
});

describe('rotation locks and per-variation palette updates', () => {
  it('toggles rotation locks in tab order and rejects unknown ids', () => {
    let project = createDefaultProject();
    const dup = addVariation(project, 'duplicate', 'analogous');
    project = dup.project;
    const customId = dup.variationId;

    expect(isRotationLocked(project, 'base')).toBe(false);
    project = toggleRotationLock(project, customId);
    project = toggleRotationLock(project, 'auto-dark');
    project = toggleRotationLock(project, 'base');
    expect(project.rotationLockedIds).toEqual(['base', 'auto-dark', customId]);
    expect(isRotationLocked(project, 'auto-dark')).toBe(true);
    expect(isRotationLocked(project, 'auto-light')).toBe(false);

    project = toggleRotationLock(project, 'auto-dark');
    expect(project.rotationLockedIds).toEqual(['base', customId]);

    const unchanged = toggleRotationLock(project, 'missing-id');
    expect(unchanged).toBe(project);
    expect(unchanged.rotationLockedIds).toEqual(['base', customId]);
  });

  it('removes a deleted variation from rotation locks', () => {
    let project = createDefaultProject();
    const dup = addVariation(project, 'duplicate', 'analogous');
    project = dup.project;
    project = toggleRotationLock(project, dup.variationId);
    project = toggleRotationLock(project, 'auto-light');
    expect(project.rotationLockedIds).toEqual(['auto-light', dup.variationId]);

    const deleted = deleteVariation(project, dup.variationId);
    expect(deleted.rotationLockedIds).toEqual(['auto-light']);
    // Deleting non-custom tabs keeps locks untouched.
    expect(deleteVariation(project, 'auto-light').rotationLockedIds).toEqual(['auto-light', dup.variationId]);
  });

  it('writes palettes to an explicit variation id: custom, Base, auto detach and unknown', () => {
    let project = createDefaultProject();
    const dup = addVariation(project, 'duplicate', 'analogous');
    project = dup.project;
    const customId = dup.variationId;
    const next: Palette = { ...JUPITER_PALETTE, primary: '#123456' };

    const baseUpdated = applyPaletteToVariation(project, 'base', next);
    expect(baseUpdated.base).toEqual(next);
    expect(baseUpdated.variations.find((v) => v.id === customId)!.palette).toEqual(JUPITER_PALETTE);

    const customUpdated = applyPaletteToVariation(project, customId, next);
    expect(customUpdated.base).toEqual(JUPITER_PALETTE);
    expect(customUpdated.variations.find((v) => v.id === customId)!.palette).toEqual(next);

    const autoBefore = project.variations.find((v) => v.kind === 'auto-light')!;
    const autoUpdated = applyPaletteToVariation(project, autoBefore.id, next);
    const detached = autoUpdated.variations.find((v) => v.id === autoBefore.id)!;
    expect(detached.kind).toBe('custom');
    expect(detached.origin).toBe('detached');
    expect(detached.palette).toEqual(next);

    expect(applyPaletteToVariation(project, 'missing', next)).toBe(project);
  });

  it('round-trips rotation locks through project JSON', () => {
    let project = createDefaultProject();
    const dup = addVariation(project, 'duplicate', 'analogous');
    project = dup.project;
    project = toggleRotationLock(project, 'auto-light');
    project = toggleRotationLock(project, 'base');
    project = toggleRotationLock(project, dup.variationId);
    const parsed = parseProject(JSON.parse(JSON.stringify(project)));
    expect(parsed.rotationLockedIds).toEqual(['base', 'auto-light', dup.variationId]);
  });

  it('loads project files without rotation lock data and filters invalid lock entries', () => {
    const project = createDefaultProject();
    const legacy = { ...project } as Record<string, unknown>;
    delete legacy.rotationLockedIds;
    expect(parseProject(legacy).rotationLockedIds).toEqual([]);

    expect(
      parseProject({ ...project, rotationLockedIds: 'base' }).rotationLockedIds,
    ).toEqual([]);
    expect(
      parseProject({
        ...project,
        rotationLockedIds: ['ghost', 'auto-dark', 42, null, 'auto-dark', 'auto-light', 'base'],
      }).rotationLockedIds,
    ).toEqual(['base', 'auto-light', 'auto-dark']);
  });
});

describe('helpers', () => {
  it('reports contrast values against the background', () => {
    expect(contrastAgainstBackground(JUPITER_PALETTE, 'text')).toBeGreaterThan(10);
    expect(contrastAgainstBackground(JUPITER_PALETTE, 'background')).toBe(
      contrastAgainstBackground(JUPITER_PALETTE, 'text'),
    );
    expect(contrastAgainstBackground(JUPITER_PALETTE, 'border')).toBeLessThan(3);
  });

  it('generates unique ids and clones palettes', () => {
    const a = newId();
    const b = newId();
    expect(a).not.toBe(b);
    const clone = clonePalette(JUPITER_PALETTE);
    expect(clone).not.toBe(JUPITER_PALETTE);
    expect(clone).toEqual(JUPITER_PALETTE);
  });
});
