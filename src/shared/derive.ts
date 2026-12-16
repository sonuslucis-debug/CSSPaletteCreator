import { clamp, contrastRatio, hexToHsl, hslToHex } from './colour';
import { CHROMATIC_ROLES, type ChromaticRole } from './harmony';
import type { Palette, Variation } from './types';

const LIGHT_TARGET_LIGHTNESS: Record<ChromaticRole, number> = {
  primary: 42,
  secondary: 38,
  accent: 45,
  success: 37,
  warning: 38,
  danger: 42,
  info: 38,
};

const DARK_TARGET_LIGHTNESS: Record<ChromaticRole, number> = {
  primary: 58,
  secondary: 59,
  accent: 65,
  success: 59,
  warning: 66,
  danger: 58,
  info: 59,
};

function tintedChromatic(
  baseHex: string,
  targetLightness: number,
  against: string,
  minContrast: number,
  direction: -1 | 1,
): string {
  const base = hexToHsl(baseHex);
  // Preserve near-greys; otherwise make sure the hue is clearly present.
  const saturation = base.s < 8 ? base.s : clamp(Math.max(base.s, 36), 0, 92);
  let lightness = targetLightness;
  let candidate = hslToHex(base.h, saturation, lightness);

  for (let i = 0; i < 40 && contrastRatio(candidate, against) < minContrast; i += 1) {
    if (direction < 0) {
      if (lightness <= 16) break;
      lightness = Math.max(16, lightness - 1.5);
    } else {
      if (lightness >= 86) break;
      lightness = Math.min(86, lightness + 1.5);
    }
    candidate = hslToHex(base.h, saturation, lightness);
  }
  return candidate;
}

/**
 * Derives a light house-style variation from any base palette:
 * a paper ground tinted with the primary hue, dark ink text, and darkened chromatic roles
 * that keep their hue relationships and stay visible against the light surface.
 */
export function deriveLight(base: Palette): Palette {
  const tint = hexToHsl(base.primary).h;
  const background = hslToHex(tint, 40, 91);
  const surface = hslToHex(tint, 44, 96);
  const text = hslToHex(tint, 24, 14);
  const border = hslToHex(tint, 26, 70);

  // Darken muted text until it clears AA against both the paper ground and raised surface.
  let mutedLightness = 38;
  let textMuted = hslToHex(tint, 14, mutedLightness);
  for (
    let i = 0;
    i < 24 &&
    (contrastRatio(textMuted, background) < 4.7 || contrastRatio(textMuted, surface) < 4.7);
    i += 1
  ) {
    mutedLightness = Math.max(16, mutedLightness - 1.5);
    textMuted = hslToHex(tint, 14, mutedLightness);
  }

  const result = {
    background,
    surface,
    text,
    textMuted,
    border,
  } as Palette;

  for (const role of CHROMATIC_ROLES) {
    result[role] = tintedChromatic(base[role], LIGHT_TARGET_LIGHTNESS[role], surface, 3.2, -1);
  }
  return result;
}

/**
 * Derives a dark house-style variation from any base palette:
 * an ink ground tinted with the primary hue, light text, and brightened chromatic roles
 * that keep their hue relationships and stay legible on the dark surface.
 */
export function deriveDark(base: Palette): Palette {
  const tint = hexToHsl(base.primary).h;
  const background = hslToHex(tint, 24, 8);
  const surface = hslToHex(tint, 24, 14);
  const text = hslToHex(tint, 30, 92);
  const textMuted = hslToHex(tint, 18, 71);
  const border = hslToHex(tint, 22, 30);

  const result = {
    background,
    surface,
    text,
    textMuted,
    border,
  } as Palette;

  for (const role of CHROMATIC_ROLES) {
    result[role] = tintedChromatic(base[role], DARK_TARGET_LIGHTNESS[role], surface, 4.5, 1);
  }
  return result;
}

/** Resolves the effective palette for a stored variation against the current Base palette. */
export function resolveVariationPalette(base: Palette, variation: Variation): Palette {
  if (variation.kind === 'auto-light') return deriveLight(base);
  if (variation.kind === 'auto-dark') return deriveDark(base);
  return variation.palette ?? base;
}
