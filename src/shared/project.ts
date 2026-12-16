import { contrastRatio, hexToHsl, isCanonicalHex, normalizeHex, relativeLuminance } from './colour';
import { resolveVariationPalette } from './derive';
import { generatePalette, type Scheme } from './harmony';
import {
  BASE_ID,
  CONVENTION_IDS,
  ROLE_KEYS,
  VARIATION_KINDS,
  VARIATION_ORIGINS,
  type ConventionId,
  type Palette,
  type Prefs,
  type Project,
  type ResolvedKind,
  type ResolvedVariation,
  type RoleKey,
  type Variation,
  type VariationKind,
  type VariationOrigin,
} from './types';

export const DEFAULT_THEME_NAME = 'Jupiter';
export const UNTITLED_THEME_NAME = 'Untitled Theme';
export const MAX_THEME_NAME = 60;
export const MAX_VARIATION_NAME = 40;

/** Starter palette drawn from the supplied Jupiter house style. */
export const JUPITER_PALETTE: Palette = {
  primary: '#e85a1e',
  secondary: '#3a7a8a',
  accent: '#f0d09a',
  background: '#10171a',
  surface: '#18262b',
  text: '#f2ead6',
  textMuted: '#b8ad93',
  success: '#9c9b74',
  warning: '#f0d09a',
  danger: '#d94f1a',
  info: '#3a7a8a',
  border: '#2e4a52',
};

export const DEFAULT_PREFS: Prefs = {
  appTheme: 'light',
  convention: 'analogous',
  compareMode: false,
};

export function clonePalette(palette: Palette): Palette {
  return { ...palette };
}

export function createDefaultProject(): Project {
  return {
    schemaVersion: 1,
    themeName: DEFAULT_THEME_NAME,
    base: clonePalette(JUPITER_PALETTE),
    variations: [
      { id: 'auto-light', name: 'Light', kind: 'auto-light', palette: null, origin: 'auto', lockedRoles: [] },
      { id: 'auto-dark', name: 'Dark', kind: 'auto-dark', palette: null, origin: 'auto', lockedRoles: [] },
    ],
    activeVariationId: BASE_ID,
    baseLockedRoles: [],
    rotationLockedIds: [],
  };
}

let fallbackIdCounter = 0;

export function newId(prefix = 'var'): string {
  const c = globalThis.crypto;
  if (c && typeof c.randomUUID === 'function') return `${prefix}-${c.randomUUID()}`;
  fallbackIdCounter += 1;
  return `${prefix}-${Date.now().toString(36)}-${fallbackIdCounter.toString(36)}`;
}

// ---------------------------------------------------------------------------
// Resolution
// ---------------------------------------------------------------------------

export function resolveVariations(project: Project): ResolvedVariation[] {
  const list: ResolvedVariation[] = [
    {
      id: BASE_ID,
      name: 'Base',
      kind: 'base',
      origin: 'master',
      palette: project.base,
      lockedRoles: [...project.baseLockedRoles],
    },
  ];
  for (const variation of project.variations) {
    list.push({
      id: variation.id,
      name: variation.name,
      kind: variation.kind,
      origin: variation.origin,
      palette: resolveVariationPalette(project.base, variation),
      lockedRoles: [...variation.lockedRoles],
    });
  }
  return list;
}

// ---------------------------------------------------------------------------
// Individual swatch (role) locks
// ---------------------------------------------------------------------------

function orderedRoles(roles: Iterable<RoleKey>): RoleKey[] {
  const selected = new Set<RoleKey>(roles);
  return ROLE_KEYS.filter((role) => selected.has(role));
}

export function getLockedRoles(project: Project, variationId: string): RoleKey[] {
  if (variationId === BASE_ID) return [...project.baseLockedRoles];
  return [...(project.variations.find((variation) => variation.id === variationId)?.lockedRoles ?? [])];
}

/**
 * Toggles an individual role lock on Base or a variation. Locks are kept in ROLE_KEYS order.
 * Unknown variation ids/roles leave the project unchanged.
 */
export function toggleRoleLock(project: Project, variationId: string, role: RoleKey): Project {
  if (!(ROLE_KEYS as readonly string[]).includes(role)) return project;
  if (variationId === BASE_ID) {
    const selected = new Set(project.baseLockedRoles);
    if (selected.has(role)) selected.delete(role);
    else selected.add(role);
    return { ...project, baseLockedRoles: orderedRoles(selected) };
  }
  let changed = false;
  const variations = project.variations.map((variation) => {
    if (variation.id !== variationId) return variation;
    changed = true;
    const selected = new Set(variation.lockedRoles);
    if (selected.has(role)) selected.delete(role);
    else selected.add(role);
    return { ...variation, lockedRoles: orderedRoles(selected) };
  });
  if (!changed) return project;
  return { ...project, variations };
}

/** Copies locked role values from `current` over `next`; all other roles come from `next`. */
export function mergeLockedRoles(
  current: Palette,
  next: Palette,
  lockedRoles: readonly RoleKey[],
): Palette {
  const merged = clonePalette(next);
  const valid = new Set<string>(ROLE_KEYS);
  for (const role of lockedRoles) {
    if (valid.has(role)) merged[role] = current[role];
  }
  return merged;
}

export function palettesEqual(a: Palette, b: Palette): boolean {
  return ROLE_KEYS.every((role) => a[role] === b[role]);
}

export function resolveVariation(project: Project, id: string): ResolvedVariation {
  const all = resolveVariations(project);
  return all.find((v) => v.id === id) ?? all[0]!;
}

export function schemeForPalette(palette: Palette): Scheme {
  return relativeLuminance(palette.background) > 0.4 ? 'light' : 'dark';
}

export function tagLabel(kind: ResolvedKind): string {
  if (kind === 'base') return 'Master';
  if (kind === 'auto-light' || kind === 'auto-dark') return 'Auto';
  return 'Custom';
}

/** Contrast value shown in the Palette panel: each role against the background it sits on. */
export function contrastAgainstBackground(palette: Palette, role: RoleKey): number {
  if (role === 'background') return contrastRatio(palette.background, palette.text);
  return contrastRatio(palette[role], palette.background);
}

// ---------------------------------------------------------------------------
// Mutations (pure – return new Project objects)
// ---------------------------------------------------------------------------

/** Writes a palette into a specific variation (or Base). Unknown IDs are ignored. */
export function applyPaletteToVariation(project: Project, id: string, palette: Palette): Project {
  if (id === BASE_ID) {
    return { ...project, base: clonePalette(palette) };
  }
  let changed = false;
  const variations = project.variations.map((variation) => {
    if (variation.id !== id) return variation;
    changed = true;
    if (variation.kind === 'auto-light' || variation.kind === 'auto-dark') {
      return {
        ...variation,
        kind: 'custom' as const,
        palette: clonePalette(palette),
        origin: 'detached' as const,
      };
    }
    return { ...variation, palette: clonePalette(palette) };
  });
  if (!changed) return project;
  return { ...project, variations };
}

/**
 * Writes a palette into the active variation. Editing an auto-derived tab detaches it:
 * its derived palette becomes a custom snapshot so later Base edits no longer overwrite it.
 */
export function applyPaletteToActive(project: Project, palette: Palette): Project {
  return applyPaletteToVariation(project, project.activeVariationId, palette);
}

// ---------------------------------------------------------------------------
// Rotation locks
// ---------------------------------------------------------------------------

export function isRotationLocked(project: Project, id: string): boolean {
  return project.rotationLockedIds.includes(id);
}

/**
 * Toggles whether a Base/variation tab follows wheel shifts applied to the active palette.
 * The returned list is kept in tab order (Base first, then variations).
 */
export function toggleRotationLock(project: Project, id: string): Project {
  if (id !== BASE_ID && !project.variations.some((variation) => variation.id === id)) {
    return project;
  }
  const selected = new Set(project.rotationLockedIds);
  if (selected.has(id)) selected.delete(id);
  else selected.add(id);
  const ordered = resolveVariations(project)
    .map((variation) => variation.id)
    .filter((variationId) => selected.has(variationId));
  return { ...project, rotationLockedIds: ordered };
}

export function variationNameError(project: Project, id: string, rawName: string): string | null {
  const name = rawName.trim();
  if (!name) return 'Name cannot be blank.';
  if (name.length > MAX_VARIATION_NAME) return `Use ${MAX_VARIATION_NAME} characters or fewer.`;
  const lower = name.toLowerCase();
  if (id !== BASE_ID && lower === 'base') return '“Base” is reserved for the master palette.';
  const taken = [
    ...(id === BASE_ID ? [] : ['Base']),
    ...project.variations.filter((v) => v.id !== id).map((v) => v.name),
  ];
  if (taken.some((other) => other.trim().toLowerCase() === lower)) {
    return 'A variation with this name already exists.';
  }
  return null;
}

export function renameVariation(project: Project, id: string, rawName: string): Project {
  if (id === BASE_ID) return project;
  if (variationNameError(project, id, rawName) !== null) return project;
  const name = rawName.trim();
  return {
    ...project,
    variations: project.variations.map((variation) =>
      variation.id === id ? { ...variation, name } : variation,
    ),
  };
}

export function uniqueVariationName(project: Project, desired: string, excludeId?: string): string {
  const baseDesired =
    desired.replace(/\s+/g, ' ').trim().slice(0, MAX_VARIATION_NAME - 4) || 'Variation';
  const taken = new Set(
    project.variations.filter((v) => v.id !== excludeId).map((v) => v.name.trim().toLowerCase()),
  );
  // Base is always the master tab, so no variation may take its name.
  taken.add('base');
  if (!taken.has(baseDesired.toLowerCase())) return baseDesired;
  let suffix = 2;
  while (taken.has(`${baseDesired} ${suffix}`.toLowerCase())) suffix += 1;
  return `${baseDesired} ${suffix}`;
}

export function cleanThemeName(raw: string): string {
  const cleaned = raw.replace(/\s+/g, ' ').trim().slice(0, MAX_THEME_NAME);
  return cleaned || UNTITLED_THEME_NAME;
}

export type AddVariationKind = 'duplicate' | 'random' | 'empty' | 'auto-light' | 'auto-dark';

export interface AddVariationResult {
  project: Project;
  variationId: string;
}

/**
 * Adds a variation and makes it active.
 * - duplicate: copy of the active variation's current palette
 * - random: a new palette generated with the selected convention (same light/dark scheme)
 * - empty: a copy of the Base palette to edit from scratch
 * - auto-light / auto-dark: a fresh live auto-derived tab
 */
export function addVariation(
  project: Project,
  kind: AddVariationKind,
  convention: ConventionId,
  options: { seed?: number } = {},
): AddVariationResult {
  const active = resolveVariation(project, project.activeVariationId);
  const id = newId();
  let variation: Variation;

  if (kind === 'duplicate') {
    const copySource = active.name.replace(/ copy(?: \d+)?$/i, '').trim() || active.name;
    variation = {
      id,
      name: uniqueVariationName(project, `${copySource} copy`),
      kind: 'custom',
      palette: clonePalette(active.palette),
      origin: 'duplicate',
      lockedRoles: [],
    };
  } else if (kind === 'random') {
    variation = {
      id,
      name: uniqueVariationName(project, 'Variation'),
      kind: 'custom',
      palette: generatePalette(convention, {
        seed: options.seed,
        scheme: schemeForPalette(active.palette),
      }),
      origin: 'random',
      lockedRoles: [],
    };
  } else if (kind === 'empty') {
    variation = {
      id,
      name: uniqueVariationName(project, 'Variation'),
      kind: 'custom',
      palette: clonePalette(project.base),
      origin: 'empty',
      lockedRoles: [],
    };
  } else if (kind === 'auto-light') {
    variation = {
      id,
      name: uniqueVariationName(project, 'Light'),
      kind: 'auto-light',
      palette: null,
      origin: 'auto',
      lockedRoles: [],
    };
  } else {
    variation = {
      id,
      name: uniqueVariationName(project, 'Dark'),
      kind: 'auto-dark',
      palette: null,
      origin: 'auto',
      lockedRoles: [],
    };
  }

  let variations: Variation[];
  if (kind === 'auto-light' || kind === 'auto-dark') {
    // Keep auto tabs in fixed order right after Base (Light then Dark), ahead of custom tabs.
    const customs = project.variations.filter((v) => v.kind === 'custom');
    const autos = project.variations.filter((v) => v.kind !== 'custom');
    autos.push(variation);
    autos.sort((a, b) => {
      const rank = (k: VariationKind) => (k === 'auto-light' ? 0 : k === 'auto-dark' ? 1 : 2);
      return rank(a.kind) - rank(b.kind);
    });
    variations = [...autos, ...customs];
  } else {
    variations = [...project.variations, variation];
  }

  return {
    variationId: id,
    project: {
      ...project,
      variations,
      activeVariationId: id,
    },
  };
}

export function hasAutoKind(project: Project, kind: 'auto-light' | 'auto-dark'): boolean {
  return project.variations.some((v) => v.kind === kind);
}

/**
 * Adds a custom variation populated from an image or flat colour swatch and makes it active.
 * It starts unlocked and is named "Image" or "Swatch" (uniquified against existing tabs).
 */
export function addImageVariation(
  project: Project,
  palette: Palette,
  sourceKind: 'image' | 'colour',
): AddVariationResult & { name: string } {
  const id = newId();
  const name = uniqueVariationName(project, sourceKind === 'image' ? 'Image' : 'Swatch');
  const variation: Variation = {
    id,
    name,
    kind: 'custom',
    palette: clonePalette(palette),
    origin: 'image',
    lockedRoles: [],
  };
  return {
    variationId: id,
    name,
    project: {
      ...project,
      variations: [...project.variations, variation],
      activeVariationId: id,
    },
  };
}

export function deleteVariation(project: Project, id: string): Project {
  if (id === BASE_ID) return project;
  const index = project.variations.findIndex((v) => v.id === id);
  if (index < 0) return project;
  const target = project.variations[index]!;
  if (target.kind !== 'custom') return project;

  const remaining = project.variations.filter((v) => v.id !== id);
  let activeVariationId = project.activeVariationId;
  if (activeVariationId === id) {
    const neighbour = remaining[Math.min(index, remaining.length - 1)];
    activeVariationId = neighbour ? neighbour.id : BASE_ID;
  }
  return {
    ...project,
    variations: remaining,
    activeVariationId,
    rotationLockedIds: project.rotationLockedIds.filter((lockedId) => lockedId !== id),
  };
}

export function setActiveVariation(project: Project, id: string): Project {
  if (id === BASE_ID) return { ...project, activeVariationId: BASE_ID };
  if (!project.variations.some((v) => v.id === id)) return project;
  return { ...project, activeVariationId: id };
}

// ---------------------------------------------------------------------------
// Validation / parsing
// ---------------------------------------------------------------------------

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function parsePalette(raw: unknown): Palette {
  if (!isRecord(raw)) throw new Error('Palette must be an object.');
  const palette = {} as Palette;
  for (const role of ROLE_KEYS) {
    const value = raw[role];
    const normalized = typeof value === 'string' ? normalizeHex(value) : null;
    if (!normalized) throw new Error(`Invalid colour for role “${role}”.`);
    palette[role] = normalized;
  }
  return palette;
}

function parseLockedRoles(raw: unknown): RoleKey[] {
  const requested = Array.isArray(raw)
    ? new Set(raw.filter((value): value is string => typeof value === 'string'))
    : new Set<string>();
  return ROLE_KEYS.filter((role) => requested.has(role));
}

function parseVariation(raw: unknown, index: number): Variation {
  if (!isRecord(raw)) throw new Error(`Variation ${index + 1} must be an object.`);
  if (typeof raw.id !== 'string' || !raw.id.trim()) {
    throw new Error(`Variation ${index + 1} is missing an id.`);
  }
  if (typeof raw.name !== 'string' || !raw.name.trim()) {
    throw new Error(`Variation ${index + 1} is missing a name.`);
  }
  const kind = raw.kind;
  if (typeof kind !== 'string' || !(VARIATION_KINDS as readonly string[]).includes(kind)) {
    throw new Error(`Variation “${raw.name}” has an unsupported kind.`);
  }
  const originRaw = raw.origin;
  const origin: VariationOrigin =
    typeof originRaw === 'string' && (VARIATION_ORIGINS as readonly string[]).includes(originRaw)
      ? (originRaw as VariationOrigin)
      : kind === 'custom'
        ? 'empty'
        : 'auto';

  const name = raw.name.replace(/\s+/g, ' ').trim().slice(0, MAX_VARIATION_NAME);
  if (!name) throw new Error(`Variation ${index + 1} has a blank name.`);
  const lockedRoles = parseLockedRoles(raw.lockedRoles);

  if (kind === 'custom') {
    return {
      id: raw.id,
      name,
      kind,
      palette: parsePalette(raw.palette),
      origin,
      lockedRoles,
    };
  }
  return {
    id: raw.id,
    name,
    kind: kind as VariationKind,
    palette: null,
    origin,
    lockedRoles,
  };
}

/** Validates and normalises untrusted project JSON (autosave or opened project file). */
export function parseProject(raw: unknown): Project {
  if (!isRecord(raw)) throw new Error('Project file must contain a JSON object.');
  if (raw.schemaVersion !== 1) throw new Error('Unsupported project version.');
  if (typeof raw.themeName !== 'string') throw new Error('Theme name is missing.');
  if (!Array.isArray(raw.variations)) throw new Error('Variations list is missing.');

  const base = parsePalette(raw.base);
  const seenIds = new Set<string>();
  const variations = raw.variations.map((entry, index) => {
    const variation = parseVariation(entry, index);
    if (variation.id === BASE_ID || seenIds.has(variation.id)) {
      throw new Error(`Duplicate or reserved variation id “${variation.id}”.`);
    }
    seenIds.add(variation.id);
    return variation;
  });

  const requestedActive = typeof raw.activeVariationId === 'string' ? raw.activeVariationId : BASE_ID;
  const activeVariationId =
    requestedActive === BASE_ID || seenIds.has(requestedActive) ? requestedActive : BASE_ID;

  // Older files have no rotationLockedIds; ignore unknown/duplicate entries and keep tab order.
  const requestedLocks = Array.isArray(raw.rotationLockedIds)
    ? new Set(raw.rotationLockedIds.filter((id): id is string => typeof id === 'string'))
    : new Set<string>();
  const rotationLockedIds = [BASE_ID, ...variations.map((variation) => variation.id)].filter((id) =>
    requestedLocks.has(id),
  );

  return {
    schemaVersion: 1,
    themeName: cleanThemeName(raw.themeName),
    base,
    variations,
    activeVariationId,
    baseLockedRoles: parseLockedRoles(raw.baseLockedRoles),
    rotationLockedIds,
  };
}

/** Coerces untrusted preference data to valid Prefs, falling back per field. */
export function parsePrefs(raw: unknown): Prefs {
  if (!isRecord(raw)) return { ...DEFAULT_PREFS };
  const appTheme = raw.appTheme === 'light' || raw.appTheme === 'dark' ? raw.appTheme : DEFAULT_PREFS.appTheme;
  const convention =
    typeof raw.convention === 'string' && (CONVENTION_IDS as readonly string[]).includes(raw.convention)
      ? (raw.convention as ConventionId)
      : DEFAULT_PREFS.convention;
  const compareMode = typeof raw.compareMode === 'boolean' ? raw.compareMode : DEFAULT_PREFS.compareMode;
  return { appTheme, convention, compareMode };
}

// ---------------------------------------------------------------------------
// Slugs / names
// ---------------------------------------------------------------------------

/** Lower-case ASCII kebab-case slug for export filenames. */
export function slugify(input: string, fallback = 'theme'): string {
  const slug = input
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48)
    .replace(/-+$/g, '');
  return slug || fallback;
}

export function paletteHueSummary(palette: Palette): { role: RoleKey; hue: number; hex: string }[] {
  return ROLE_KEYS.map((role) => ({
    role,
    hue: hexToHsl(palette[role]).h,
    hex: palette[role],
  }));
}

/** Used by tests to ensure stored palettes stay canonical. */
export function isPalette(palette: unknown): palette is Palette {
  if (!isRecord(palette)) return false;
  return ROLE_KEYS.every((role) => isCanonicalHex(palette[role]));
}
