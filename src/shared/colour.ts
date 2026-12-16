/** Pure colour conversions, contrast helpers and hue shifting. Hex values are canonical `#rrggbb`. */

import { ROLE_KEYS, type Palette, type RoleKey } from './types';

export interface RGB {
  r: number;
  g: number;
  b: number;
}

export interface HSL {
  /** Hue in degrees, 0–360. Achromatic colours report 0. */
  h: number;
  /** Saturation percentage, 0–100. */
  s: number;
  /** Lightness percentage, 0–100. */
  l: number;
}

const SHORT_HEX = /^#?([0-9a-fA-F]{3})$/;
const LONG_HEX = /^#?([0-9a-fA-F]{6})$/;

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function normalizeHue(degrees: number): number {
  const h = degrees % 360;
  return h < 0 ? h + 360 : h;
}

/**
 * Accepts `#rgb`, `rgb`, `#rrggbb` or `rrggbb` (any case) and returns canonical lowercase `#rrggbb`.
 * Returns null for anything invalid.
 */
export function normalizeHex(input: string): string | null {
  if (typeof input !== 'string') return null;
  const trimmed = input.trim();
  const long = LONG_HEX.exec(trimmed);
  if (long?.[1]) return `#${long[1].toLowerCase()}`;
  const short = SHORT_HEX.exec(trimmed);
  if (short?.[1]) {
    const s = short[1].toLowerCase();
    return `#${s[0]}${s[0]}${s[1]}${s[1]}${s[2]}${s[2]}`;
  }
  return null;
}

/** True only for an already-canonical stored hex colour. */
export function isCanonicalHex(value: unknown): value is string {
  return typeof value === 'string' && /^#[0-9a-f]{6}$/.test(value);
}

export function hexToRgb(hex: string): RGB {
  const normalized = normalizeHex(hex);
  if (!normalized) throw new Error(`Invalid hex colour: ${String(hex)}`);
  return {
    r: parseInt(normalized.slice(1, 3), 16),
    g: parseInt(normalized.slice(3, 5), 16),
    b: parseInt(normalized.slice(5, 7), 16),
  };
}

export function rgbToHex(rgb: RGB): string {
  const part = (n: number) =>
    Math.round(clamp(n, 0, 255))
      .toString(16)
      .padStart(2, '0');
  return `#${part(rgb.r)}${part(rgb.g)}${part(rgb.b)}`;
}

/**
 * Parses a user-entered or pasted CSS colour value into canonical lowercase hex.
 * Supports hex (`#rgb`, `#rrggbb`, with or without `#`), `rgb()` / `rgba()` (comma or space
 * separated, numbers or percentages) and `hsl()` / `hsla()` (hue number or `deg`).
 * Alpha components are ignored. Returns null for anything invalid.
 */
export function parseColourValue(input: string): string | null {
  if (typeof input !== 'string') return null;
  const raw = input.trim();
  if (!raw) return null;

  const hex = normalizeHex(raw);
  if (hex) return hex;

  const match = /^(rgba?|hsla?)\(([^)]+)\)$/i.exec(raw);
  if (!match?.[1] || !match[2]) return null;
  const kind = match[1].toLowerCase();
  const body = match[2].split('/')[0]?.trim() ?? '';
  const parts = body.split(/[\s,]+/).filter(Boolean);
  // Allow rgba()/hsla() with a fourth (alpha) argument; alpha is ignored for sampling.
  if (parts.length === 4 && (kind.startsWith('rgb') || kind.startsWith('hsl'))) parts.pop();
  if (parts.length !== 3) return null;

  const readNumber = (token: string, percentScale: number): number | null => {
    const m = /^([+-]?(?:\d+\.?\d*|\.\d+))(%?)$/.exec(token);
    if (!m?.[1]) return null;
    const value = Number.parseFloat(m[1]);
    if (!Number.isFinite(value)) return null;
    return m[2] === '%' ? (value / 100) * percentScale : value;
  };

  if (kind.startsWith('rgb')) {
    const channels = parts.map((part) => readNumber(part, 255));
    if (channels.some((channel) => channel === null)) return null;
    const [r, g, b] = channels as [number, number, number];
    return rgbToHex({ r: clamp(r, 0, 255), g: clamp(g, 0, 255), b: clamp(b, 0, 255) });
  }

  const hueMatch = /^([+-]?(?:\d+\.?\d*|\.\d+))(?:deg)?$/i.exec(parts[0] ?? '');
  if (!hueMatch?.[1]) return null;
  const hue = Number.parseFloat(hueMatch[1]);
  const saturation = readNumber(parts[1] ?? '', 100);
  const lightness = readNumber(parts[2] ?? '', 100);
  if (!Number.isFinite(hue) || saturation === null || lightness === null) return null;
  return hslToHex(normalizeHue(hue), clamp(saturation, 0, 100), clamp(lightness, 0, 100));
}

export function rgbToHsl(rgb: RGB): HSL {
  const r = clamp(rgb.r, 0, 255) / 255;
  const g = clamp(rgb.g, 0, 255) / 255;
  const b = clamp(rgb.b, 0, 255) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  const d = max - min;

  let h = 0;
  let s = 0;
  if (d !== 0) {
    s = d / (1 - Math.abs(2 * l - 1));
    switch (max) {
      case r:
        h = ((g - b) / d) % 6;
        break;
      case g:
        h = (b - r) / d + 2;
        break;
      default:
        h = (r - g) / d + 4;
        break;
    }
    h *= 60;
    if (h < 0) h += 360;
  }

  return { h: normalizeHue(h), s: clamp(s * 100, 0, 100), l: clamp(l * 100, 0, 100) };
}

export function hslToRgb(hsl: HSL): RGB {
  const h = normalizeHue(hsl.h);
  const s = clamp(hsl.s, 0, 100) / 100;
  const l = clamp(hsl.l, 0, 100) / 100;
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - c / 2;

  let rp = 0;
  let gp = 0;
  let bp = 0;
  if (h < 60) [rp, gp, bp] = [c, x, 0];
  else if (h < 120) [rp, gp, bp] = [x, c, 0];
  else if (h < 180) [rp, gp, bp] = [0, c, x];
  else if (h < 240) [rp, gp, bp] = [0, x, c];
  else if (h < 300) [rp, gp, bp] = [x, 0, c];
  else [rp, gp, bp] = [c, 0, x];

  return { r: (rp + m) * 255, g: (gp + m) * 255, b: (bp + m) * 255 };
}

export function hexToHsl(hex: string): HSL {
  return rgbToHsl(hexToRgb(hex));
}

export function hslToHex(h: number, s: number, l: number): string {
  return rgbToHex(hslToRgb({ h, s, l }));
}

/** Rotates a single colour's hue by `degrees`, preserving saturation and lightness. */
export function shiftHue(hex: string, degrees: number): string {
  const hsl = hexToHsl(hex);
  return hslToHex(normalizeHue(hsl.h + degrees), hsl.s, hsl.l);
}

/**
 * Rotates roles' hues by the same angle, preserving saturation and lightness.
 * Roles listed in `lockedRoles` are left exactly as they are.
 */
export function shiftPalette(
  palette: Palette,
  degrees: number,
  lockedRoles: readonly RoleKey[] = [],
): Palette {
  const locked = new Set<RoleKey>(lockedRoles);
  const shifted = {} as Palette;
  for (const role of ROLE_KEYS) {
    shifted[role] = locked.has(role) ? palette[role] : shiftHue(palette[role], degrees);
  }
  return shifted;
}

/** Smallest absolute distance between two hues on the 360° wheel (0–180). */
export function hueDistance(a: number, b: number): number {
  const diff = Math.abs(normalizeHue(a) - normalizeHue(b)) % 360;
  return Math.min(diff, 360 - diff);
}

/** Relative luminance per WCAG 2.x. */
export function relativeLuminance(hex: string): number {
  const { r, g, b } = hexToRgb(hex);
  const lin = (channel: number) => {
    const c = channel / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

/** WCAG contrast ratio between two colours (1–21). */
export function contrastRatio(a: string, b: string): number {
  const la = relativeLuminance(a);
  const lb = relativeLuminance(b);
  const lighter = Math.max(la, lb);
  const darker = Math.min(la, lb);
  return (lighter + 0.05) / (darker + 0.05);
}

const DARK_INK = '#10171a';
const LIGHT_INK = '#fffaf0';

/** Picks a light or dark foreground with the higher contrast against `background`. */
export function readableOn(background: string): string {
  return contrastRatio(LIGHT_INK, background) >= contrastRatio(DARK_INK, background) ? LIGHT_INK : DARK_INK;
}
