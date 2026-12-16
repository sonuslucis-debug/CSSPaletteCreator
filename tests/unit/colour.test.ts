import { describe, expect, it } from 'vitest';
import {
  contrastRatio,
  hexToHsl,
  hexToRgb,
  hslToHex,
  hslToRgb,
  hueDistance,
  normalizeHex,
  normalizeHue,
  parseColourValue,
  readableOn,
  relativeLuminance,
  rgbToHex,
  rgbToHsl,
  shiftHue,
  shiftPalette,
} from '../../src/shared/colour';
import { JUPITER_PALETTE } from '../../src/shared/project';
import { ROLE_KEYS } from '../../src/shared/types';

describe('normalizeHex', () => {
  it('accepts 3 and 6 digit hex with or without a hash, any case', () => {
    expect(normalizeHex('#ABC')).toBe('#aabbcc');
    expect(normalizeHex('abc')).toBe('#aabbcc');
    expect(normalizeHex('  #E85A1E ')).toBe('#e85a1e');
    expect(normalizeHex('e85a1e')).toBe('#e85a1e');
  });

  it('rejects invalid values', () => {
    for (const bad of ['', '#12', '#1234', '#12345g', 'red', '#1234567', 'rgb(1,2,3)', '##fff']) {
      expect(normalizeHex(bad), bad).toBeNull();
    }
  });
});

describe('conversions', () => {
  it('converts primary colours between hex and RGB', () => {
    expect(hexToRgb('#ff0000')).toEqual({ r: 255, g: 0, b: 0 });
    expect(hexToRgb('#00ff00')).toEqual({ r: 0, g: 255, b: 0 });
    expect(hexToRgb('#0000ff')).toEqual({ r: 0, g: 0, b: 255 });
    expect(rgbToHex({ r: 232, g: 90, b: 30 })).toBe('#e85a1e');
    expect(rgbToHex({ r: 300, g: -5, b: 15.6 })).toBe('#ff0010');
  });

  it('converts primary colours between RGB and HSL', () => {
    expect(rgbToHsl({ r: 255, g: 0, b: 0 })).toEqual({ h: 0, s: 100, l: 50 });
    expect(rgbToHsl({ r: 0, g: 255, b: 0 })).toEqual({ h: 120, s: 100, l: 50 });
    expect(rgbToHsl({ r: 0, g: 0, b: 255 })).toEqual({ h: 240, s: 100, l: 50 });
    expect(hslToRgb({ h: 0, s: 100, l: 50 })).toEqual({ r: 255, g: 0, b: 0 });
    expect(hslToHex(120, 100, 50)).toBe('#00ff00');
  });

  it('round-trips arbitrary hex colours through HSL within rounding tolerance', () => {
    for (const hex of ['#e85a1e', '#3a7a8a', '#f0d09a', '#10171a', '#7f7f7f', '#ffffff', '#000000', '#b8ad93']) {
      const hsl = hexToHsl(hex);
      expect(hslToHex(hsl.h, hsl.s, hsl.l), hex).toBe(hex);
      expect(hsl.h).toBeGreaterThanOrEqual(0);
      expect(hsl.h).toBeLessThan(360);
    }
  });
});

describe('hue rotation', () => {
  it('normalises hue values around the wheel', () => {
    expect(normalizeHue(-30)).toBe(330);
    expect(normalizeHue(360)).toBe(0);
    expect(normalizeHue(725)).toBe(5);
  });

  it('shifts single colours by exact primary-colour steps', () => {
    expect(shiftHue('#ff0000', 120)).toBe('#00ff00');
    expect(shiftHue('#ff0000', 240)).toBe('#0000ff');
    expect(shiftHue('#ff0000', -120)).toBe('#0000ff');
    expect(shiftHue('#ff0000', 360)).toBe('#ff0000');
  });

  it('computes circular hue distance', () => {
    expect(hueDistance(350, 10)).toBe(20);
    expect(hueDistance(10, 350)).toBe(20);
    expect(hueDistance(0, 180)).toBe(180);
    expect(hueDistance(90, 90)).toBe(0);
  });

  it('rotates every role of a palette by the same angle and preserves saturation/lightness', () => {
    const shifted = shiftPalette(JUPITER_PALETTE, 90);
    expect(Object.keys(shifted).sort()).toEqual([...ROLE_KEYS].sort());
    for (const role of ROLE_KEYS) {
      const before = hexToHsl(JUPITER_PALETTE[role]);
      const after = hexToHsl(shifted[role]);
      expect(hueDistance(before.h + 90, after.h), role).toBeLessThanOrEqual(2);
      expect(Math.abs(before.s - after.s), role).toBeLessThanOrEqual(1.5);
      expect(Math.abs(before.l - after.l), role).toBeLessThanOrEqual(1.5);
    }
  });

  it('leaves locked roles exactly unchanged during a selective shift', () => {
    const before = JUPITER_PALETTE;
    const shifted = shiftPalette(before, 90, ['primary', 'text', 'border']);
    for (const role of ['primary', 'text', 'border'] as const) {
      expect(shifted[role], `${role} locked`).toBe(before[role]);
    }
    for (const role of ['secondary', 'accent', 'background', 'danger'] as const) {
      const a = hexToHsl(before[role]);
      const b = hexToHsl(shifted[role]);
      expect(hueDistance(a.h + 90, b.h), `${role} shifted`).toBeLessThanOrEqual(4);
    }
    // Shifting with no locks behaves like the original function.
    expect(shiftPalette(before, 90, [])).toEqual(shiftPalette(before, 90));
    // Shifting with every role locked is the identity.
    expect(shiftPalette(before, 137, [...ROLE_KEYS])).toEqual(before);
  });

  it('accumulates shifts and returns identity at 360 degrees', () => {
    const once = shiftPalette(JUPITER_PALETTE, 90);
    const twice = shiftPalette(once, 90);
    const direct = shiftPalette(JUPITER_PALETTE, 180);
    for (const role of ROLE_KEYS) {
      const a = hexToHsl(twice[role]);
      const b = hexToHsl(direct[role]);
      expect(hueDistance(a.h, b.h), role).toBeLessThanOrEqual(2);
    }
    const full = shiftPalette(JUPITER_PALETTE, 360);
    for (const role of ROLE_KEYS) {
      const a = hexToHsl(full[role]);
      const b = hexToHsl(JUPITER_PALETTE[role]);
      expect(hueDistance(a.h, b.h), role).toBeLessThanOrEqual(1);
    }
  });
});

describe('parseColourValue', () => {
  it('parses hex values with or without hash, 3 or 6 digits', () => {
    expect(parseColourValue('#e85a1e')).toBe('#e85a1e');
    expect(parseColourValue('  E85A1E ')).toBe('#e85a1e');
    expect(parseColourValue('#abc')).toBe('#aabbcc');
    expect(parseColourValue('abc')).toBe('#aabbcc');
  });

  it('parses rgb() and rgba() with commas, spaces, numbers or percentages', () => {
    expect(parseColourValue('rgb(232, 90, 30)')).toBe('#e85a1e');
    expect(parseColourValue('rgb(232 90 30)')).toBe('#e85a1e');
    expect(parseColourValue('RGBA(232, 90, 30, 0.5)')).toBe('#e85a1e');
    expect(parseColourValue('rgb(100%, 50%, 0%)')).toBe('#ff8000');
    expect(parseColourValue('rgb(300, -20, 128)')).toBe('#ff0080');
  });

  it('parses hsl() and hsla() including deg units and alpha', () => {
    expect(parseColourValue('hsl(0, 100%, 50%)')).toBe('#ff0000');
    expect(parseColourValue('hsl(120deg 100% 50%)')).toBe('#00ff00');
    expect(parseColourValue('hsla(240, 100%, 50%, 0.4)')).toBe('#0000ff');
    expect(parseColourValue('hsl(24, 82%, 51%)')).toBe('#e96e1c');
  });

  it('returns null for invalid values', () => {
    for (const bad of [
      '',
      '   ',
      'not a colour',
      '#12',
      'rgb(1,2)',
      'rgb(1,2,3,4,5)',
      'rgb(a,b,c)',
      'hsl(10, 20%)',
      'hsl(x, 10%, 10%)',
      'color(display-p3 1 0 0)',
      'red',
    ]) {
      expect(parseColourValue(bad), bad).toBeNull();
    }
  });
});

describe('contrast helpers', () => {
  it('computes WCAG relative luminance and contrast ratios', () => {
    expect(relativeLuminance('#000000')).toBe(0);
    expect(relativeLuminance('#ffffff')).toBeCloseTo(1, 5);
    expect(contrastRatio('#000000', '#ffffff')).toBeCloseTo(21, 5);
    expect(contrastRatio('#e85a1e', '#e85a1e')).toBe(1);
    expect(contrastRatio('#ffffff', '#000000')).toBeCloseTo(21, 5);
  });

  it('chooses a readable foreground for backgrounds', () => {
    expect(readableOn('#10171a')).toBe('#fffaf0');
    expect(readableOn('#fff6dd')).toBe('#10171a');
    expect(contrastRatio(readableOn('#e85a1e'), '#e85a1e')).toBeGreaterThan(3);
  });
});
