/** Shared types and constant metadata used by the main process, preload and renderer. */

export const ROLE_KEYS = [
  'primary',
  'secondary',
  'accent',
  'background',
  'surface',
  'text',
  'textMuted',
  'success',
  'warning',
  'danger',
  'info',
  'border',
] as const;

export type RoleKey = (typeof ROLE_KEYS)[number];

export type Palette = Record<RoleKey, string>;

export interface RoleMeta {
  label: string;
  cssVar: string;
}

export const ROLE_META: Record<RoleKey, RoleMeta> = {
  primary: { label: 'Primary', cssVar: '--color-primary' },
  secondary: { label: 'Secondary', cssVar: '--color-secondary' },
  accent: { label: 'Accent', cssVar: '--color-accent' },
  background: { label: 'Background', cssVar: '--color-background' },
  surface: { label: 'Surface', cssVar: '--color-surface' },
  text: { label: 'Text', cssVar: '--color-text' },
  textMuted: { label: 'Text muted', cssVar: '--color-text-muted' },
  success: { label: 'Success', cssVar: '--color-success' },
  warning: { label: 'Warning', cssVar: '--color-warning' },
  danger: { label: 'Danger', cssVar: '--color-danger' },
  info: { label: 'Info', cssVar: '--color-info' },
  border: { label: 'Border', cssVar: '--color-border' },
};

export const ROLE_KEYS_TEXT = ['text', 'textMuted'] as const;

export const CONVENTION_IDS = [
  'monochromatic',
  'analogous',
  'complementary',
  'split-complementary',
  'triadic',
  'tetradic',
  'square',
  'free',
] as const;

export type ConventionId = (typeof CONVENTION_IDS)[number];

export const CONVENTION_META: Record<ConventionId, { label: string; description: string }> = {
  monochromatic: {
    label: 'Monochromatic',
    description: 'One hue, varied through saturation and lightness across every role.',
  },
  analogous: {
    label: 'Analogous',
    description: 'Neighbouring hues within about ±60° of the anchor for a calm, related palette.',
  },
  complementary: {
    label: 'Complementary',
    description: 'An anchor hue paired with the opposite side of the colour wheel (+180°).',
  },
  'split-complementary': {
    label: 'Split-Complementary',
    description: 'The anchor hue plus the two hues either side of its opposite (+150° / +210°).',
  },
  triadic: {
    label: 'Triadic',
    description: 'Three hues spaced evenly around the wheel (+120° / +240°).',
  },
  tetradic: {
    label: 'Tetradic',
    description: 'A rectangle of four hues (two complementary pairs).',
  },
  square: {
    label: 'Square',
    description: 'Four hues spaced evenly around the wheel (+90° steps).',
  },
  free: {
    label: 'Free',
    description: 'Unconstrained random hues — no fixed relationship between roles.',
  },
};

export const VARIATION_KINDS = ['auto-light', 'auto-dark', 'custom'] as const;
export type VariationKind = (typeof VARIATION_KINDS)[number];

export const VARIATION_ORIGINS = ['auto', 'duplicate', 'random', 'empty', 'detached', 'image'] as const;
export type VariationOrigin = (typeof VARIATION_ORIGINS)[number];

export interface Variation {
  id: string;
  name: string;
  kind: VariationKind;
  /** Null for auto tabs (derived live from Base); a snapshot for custom tabs. */
  palette: Palette | null;
  origin: VariationOrigin;
  /** Roles protected from edits, randomise, wheel shift and image applies on this tab. */
  lockedRoles: RoleKey[];
}

export interface Project {
  schemaVersion: 1;
  themeName: string;
  base: Palette;
  variations: Variation[];
  activeVariationId: string;
  /** Roles protected on the master Base palette. */
  baseLockedRoles: RoleKey[];
  /**
   * IDs of variations (or `base`) whose palettes follow wheel shifts applied to the active tab.
   * Optional when reading older project files; normalised to an array by `parseProject`.
   */
  rotationLockedIds: string[];
}

export const BASE_ID = 'base';
export type ResolvedKind = 'base' | VariationKind;

export interface ResolvedVariation {
  id: string;
  name: string;
  kind: ResolvedKind;
  origin: VariationOrigin | 'master';
  palette: Palette;
  /** Roles protected on this resolved tab (from Base or from the stored variation). */
  lockedRoles: RoleKey[];
}

export type AppTheme = 'dark' | 'light';

export interface Prefs {
  appTheme: AppTheme;
  convention: ConventionId;
  compareMode: boolean;
}

export type ImageThemeSource = 'image' | 'colour';

/** Payload returned by the image/swatch modal when the user applies an extracted theme. */
export interface ImageThemeResult {
  palette: Palette;
  mode: 'new' | 'active';
  convention: ConventionId;
  sourceKind: ImageThemeSource;
  anchorHex: string;
}

export interface ExportFile {
  filename: string;
  content: string;
}

export interface AppInfo {
  name: string;
  version: string;
  platform: string;
  isPackaged: boolean;
}

export interface WorkspaceLoadResult {
  project: Project | null;
  prefs: Prefs | null;
  warning: string | null;
}

export type SaveProjectResult =
  | { canceled: true }
  | { canceled: false; filePath: string }
  | { error: string };

export type OpenProjectResult =
  | { canceled: true }
  | { canceled: false; filePath: string; project: Project }
  | { error: string };

export type ChooseFolderResult =
  | { canceled: true }
  | { canceled: false; folder: string }
  | { error: string };

export type ExportCssResult =
  | { ok: true; written: string[] }
  | { needsConfirm: true; existing: string[] }
  | { ok: false; error: string };

export interface AutosaveResult {
  ok: boolean;
  savedAt?: string;
  error?: string;
}

/** API exposed to the renderer by the preload script as `window.paletteApi`. */
export interface PaletteApi {
  loadWorkspace(): Promise<WorkspaceLoadResult>;
  writeAutosave(project: Project): Promise<AutosaveResult>;
  writePrefs(prefs: Prefs): Promise<{ ok: boolean }>;
  saveProject(project: Project, suggestedName: string): Promise<SaveProjectResult>;
  openProject(): Promise<OpenProjectResult>;
  chooseExportFolder(): Promise<ChooseFolderResult>;
  exportCss(folder: string, files: ExportFile[], overwrite: boolean): Promise<ExportCssResult>;
  openFolder(folder: string): Promise<{ ok: boolean; error?: string }>;
  getAppInfo(): Promise<AppInfo>;
  setWindowTitle(title: string): Promise<void>;
}

declare global {
  interface Window {
    paletteApi?: PaletteApi;
  }
}
