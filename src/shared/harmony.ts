import {
  hexToHsl,
  hslToHex,
  normalizeHex,
  normalizeHue,
  relativeLuminance,
} from './colour';
import type { ConventionId, Palette, RoleKey } from './types';

export type ChromaticRole = 'primary' | 'secondary' | 'accent' | 'success' | 'warning' | 'danger' | 'info';
export type Scheme = 'dark' | 'light';

export const CHROMATIC_ROLES: readonly ChromaticRole[] = [
  'primary',
  'secondary',
  'accent',
  'success',
  'warning',
  'danger',
  'info',
];

/**
 * Hue offsets (degrees from the anchor hue) for each convention.
 * `free` draws an independent random offset per role instead.
 */
export const CONVENTION_OFFSETS: Record<
  Exclude<ConventionId, 'free'>,
  Record<ChromaticRole, number>
> = {
  monochromatic: {
    primary: 0,
    secondary: 0,
    accent: 0,
    success: 0,
    warning: 0,
    danger: 0,
    info: 0,
  },
  analogous: {
    primary: 0,
    secondary: 30,
    accent: -30,
    success: 45,
    warning: -45,
    danger: 60,
    info: -60,
  },
  complementary: {
    primary: 0,
    secondary: 180,
    accent: 180,
    success: 180,
    warning: 0,
    danger: 180,
    info: 0,
  },
  'split-complementary': {
    primary: 0,
    secondary: 150,
    accent: -150,
    success: 150,
    warning: -150,
    danger: 150,
    info: -150,
  },
  triadic: {
    primary: 0,
    secondary: 120,
    accent: -120,
    success: 120,
    warning: -120,
    danger: 0,
    info: -120,
  },
  tetradic: {
    primary: 0,
    secondary: 60,
    accent: 180,
    success: -120,
    warning: 60,
    danger: 0,
    info: 180,
  },
  square: {
    primary: 0,
    secondary: 90,
    accent: 180,
    success: -90,
    warning: 90,
    danger: 180,
    info: -90,
  },
};

interface Range {
  min: number;
  max: number;
}

interface ChromaticSpec {
  s: Range;
  darkL: Range;
  lightL: Range;
}

const CHROMATIC_SPECS: Record<ChromaticRole, ChromaticSpec> = {
  primary: { s: { min: 76, max: 88 }, darkL: { min: 49, max: 55 }, lightL: { min: 39, max: 45 } },
  secondary: { s: { min: 50, max: 66 }, darkL: { min: 46, max: 53 }, lightL: { min: 35, max: 42 } },
  accent: { s: { min: 72, max: 88 }, darkL: { min: 60, max: 69 }, lightL: { min: 43, max: 50 } },
  success: { s: { min: 38, max: 52 }, darkL: { min: 51, max: 58 }, lightL: { min: 35, max: 42 } },
  warning: { s: { min: 68, max: 84 }, darkL: { min: 61, max: 68 }, lightL: { min: 36, max: 43 } },
  danger: { s: { min: 62, max: 78 }, darkL: { min: 49, max: 55 }, lightL: { min: 39, max: 45 } },
  info: { s: { min: 48, max: 64 }, darkL: { min: 53, max: 60 }, lightL: { min: 35, max: 42 } },
};

type NeutralRole = Exclude<RoleKey, ChromaticRole>;

interface NeutralSpec {
  darkS: Range;
  darkL: Range;
  lightS: Range;
  lightL: Range;
}

const NEUTRAL_SPECS: Record<NeutralRole, NeutralSpec> = {
  background: {
    darkS: { min: 18, max: 26 },
    darkL: { min: 7, max: 10 },
    lightS: { min: 34, max: 44 },
    lightL: { min: 89, max: 92 },
  },
  surface: {
    darkS: { min: 16, max: 24 },
    darkL: { min: 13, max: 16 },
    lightS: { min: 38, max: 48 },
    lightL: { min: 94, max: 97 },
  },
  border: {
    darkS: { min: 16, max: 26 },
    darkL: { min: 26, max: 32 },
    lightS: { min: 24, max: 34 },
    lightL: { min: 66, max: 72 },
  },
  text: {
    darkS: { min: 22, max: 34 },
    darkL: { min: 91, max: 95 },
    lightS: { min: 22, max: 32 },
    lightL: { min: 12, max: 16 },
  },
  textMuted: {
    darkS: { min: 14, max: 22 },
    darkL: { min: 67, max: 73 },
    lightS: { min: 12, max: 20 },
    lightL: { min: 33, max: 38 },
  },
};

/** Deterministic 32-bit PRNG returning floats in [0, 1). */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function randomSeed(): number {
  const buf = new Uint32Array(1);
  globalThis.crypto.getRandomValues(buf);
  return buf[0] ?? Math.floor(Math.random() * 0xffffffff);
}

function inRange(rand: () => number, range: Range): number {
  return range.min + rand() * (range.max - range.min);
}

export interface GeneratePaletteOptions {
  /** Seed for repeatable results (tests). A random seed is used when omitted. */
  seed?: number;
  /** Whether the generated palette is a dark-ground or light-ground scheme. */
  scheme?: Scheme;
  /** Anchor hue in degrees; chosen randomly from the seed when omitted. */
  anchorHue?: number;
}

/**
 * Generates a complete 12-role palette following a colour convention.
 * All chromatic roles (including status roles) participate in the convention; neutrals
 * are tinted with the anchor hue. Results are deterministic for a given seed/options.
 */
export function generatePalette(convention: ConventionId, options: GeneratePaletteOptions = {}): Palette {
  const rand = mulberry32(options.seed ?? randomSeed());
  const scheme = options.scheme ?? 'dark';
  const anchorHue = options.anchorHue !== undefined ? normalizeHue(options.anchorHue) : rand() * 360;

  const palette = {} as Palette;

  for (const role of CHROMATIC_ROLES) {
    const offset = convention === 'free' ? rand() * 360 : CONVENTION_OFFSETS[convention][role];
    const hue = normalizeHue(anchorHue + offset);
    const spec = CHROMATIC_SPECS[role];
    const saturation = inRange(rand, spec.s);
    const lightness = inRange(rand, scheme === 'dark' ? spec.darkL : spec.lightL);
    palette[role] = hslToHex(hue, saturation, lightness);
  }

  for (const role of Object.keys(NEUTRAL_SPECS) as NeutralRole[]) {
    const spec = NEUTRAL_SPECS[role];
    const saturation = inRange(rand, scheme === 'dark' ? spec.darkS : spec.lightS);
    const lightness = inRange(rand, scheme === 'dark' ? spec.darkL : spec.lightL);
    // Slight deterministic hue drift keeps text/grounds interesting without breaking harmony.
    const drift = (rand() - 0.5) * 10;
    palette[role] = hslToHex(normalizeHue(anchorHue + drift), saturation, lightness);
  }

  return palette;
}

export interface GenerateFromAnchorOptions {
  /** Seed for repeatable supporting-role choices (tests, stable previews). */
  seed?: number;
  /** Ground scheme; defaults to light for bright anchors and dark otherwise. */
  scheme?: Scheme;
}

/**
 * Generates a 12-role palette around a supplied anchor colour while keeping the anchor
 * EXACT as `primary` (no hue/saturation/lightness tuning is applied to it).
 *
 * The anchor's hue becomes the anchor hue for the convention: every other chromatic role
 * takes the convention's hue offset from the anchor hue (or a random hue for `free`) and the
 * usual saturation/lightness template; neutrals are tinted from the anchor hue. Results are
 * deterministic for a given seed, scheme and anchor. Invalid anchor hex throws.
 */
export function generatePaletteFromAnchor(
  convention: ConventionId,
  anchorHex: string,
  options: GenerateFromAnchorOptions = {},
): Palette {
  const primaryHex = normalizeHex(anchorHex);
  if (!primaryHex) throw new Error(`Invalid anchor colour: ${String(anchorHex)}`);

  const rand = mulberry32(options.seed ?? randomSeed());
  const anchorHue = hexToHsl(primaryHex).h;
  const scheme =
    options.scheme ?? (relativeLuminance(primaryHex) > 0.4 ? 'light' : 'dark');

  const palette = { primary: primaryHex } as Palette;

  for (const role of CHROMATIC_ROLES) {
    if (role === 'primary') continue;
    const offset = convention === 'free' ? rand() * 360 : CONVENTION_OFFSETS[convention][role];
    const hue = normalizeHue(anchorHue + offset);
    const spec = CHROMATIC_SPECS[role];
    const saturation = inRange(rand, spec.s);
    const lightness = inRange(rand, scheme === 'dark' ? spec.darkL : spec.lightL);
    palette[role] = hslToHex(hue, saturation, lightness);
  }

  for (const role of Object.keys(NEUTRAL_SPECS) as NeutralRole[]) {
    const spec = NEUTRAL_SPECS[role];
    const saturation = inRange(rand, scheme === 'dark' ? spec.darkS : spec.lightS);
    const lightness = inRange(rand, scheme === 'dark' ? spec.darkL : spec.lightL);
    const drift = (rand() - 0.5) * 10;
    palette[role] = hslToHex(normalizeHue(anchorHue + drift), saturation, lightness);
  }

  return palette;
}
