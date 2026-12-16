import { describe, expect, it } from 'vitest';
import { contrastRatio, hexToHsl, hueDistance, isCanonicalHex, relativeLuminance } from '../../src/shared/colour';
import {
  CHROMATIC_ROLES,
  CONVENTION_OFFSETS,
  generatePalette,
  mulberry32,
} from '../../src/shared/harmony';
import { ROLE_KEYS } from '../../src/shared/types';
import { CONVENTION_IDS, type ConventionId } from '../../src/shared/types';

const ANCHOR = 200;

describe('mulberry32', () => {
  it('is deterministic for a seed and produces values in [0, 1)', () => {
    const a = mulberry32(12345);
    const b = mulberry32(12345);
    const valuesA = Array.from({ length: 10 }, () => a());
    const valuesB = Array.from({ length: 10 }, () => b());
    expect(valuesA).toEqual(valuesB);
    expect(valuesA.every((v) => v >= 0 && v < 1)).toBe(true);
    expect(mulberry32(54321)()).not.toBe(valuesA[0]);
  });
});

describe('generatePalette', () => {
  it('covers every convention with offsets', () => {
    expect(CONVENTION_IDS).toHaveLength(8);
    expect(Object.keys(CONVENTION_OFFSETS).sort()).toEqual(
      CONVENTION_IDS.filter((id) => id !== 'free').sort(),
    );
  });

  it.each(CONVENTION_IDS)('%s returns a valid, deterministic palette for a seed', (convention) => {
    const a = generatePalette(convention, { seed: 42, anchorHue: ANCHOR, scheme: 'dark' });
    const b = generatePalette(convention, { seed: 42, anchorHue: ANCHOR, scheme: 'dark' });
    expect(a).toEqual(b);
    expect(Object.keys(a).sort()).toEqual([...ROLE_KEYS].sort());
    for (const role of ROLE_KEYS) {
      expect(isCanonicalHex(a[role]), `${convention}.${role}`).toBe(true);
    }
    // Enough distinct colours that no two roles are trivially identical.
    expect(new Set(ROLE_KEYS.map((role) => a[role])).size).toBeGreaterThanOrEqual(9);

    const c = generatePalette(convention, { seed: 43, anchorHue: ANCHOR + 70, scheme: 'dark' });
    expect(c).not.toEqual(a);
  });

  it.each(CONVENTION_IDS.filter((id) => id !== 'free') as Exclude<ConventionId, 'free'>[])(
    '%s keeps chromatic hues at the declared offsets (including around 0°)',
    (convention) => {
      for (const anchor of [0, 200, 359]) {
        const palette = generatePalette(convention, { seed: 7, anchorHue: anchor, scheme: 'dark' });
        const offsets = CONVENTION_OFFSETS[convention];
        for (const role of CHROMATIC_ROLES) {
          const expected = (((anchor + offsets[role]) % 360) + 360) % 360;
          const actual = hexToHsl(palette[role]).h;
          expect(
            hueDistance(actual, expected),
            `${convention} anchor=${anchor} role=${role} expected≈${expected} got=${actual}`,
          ).toBeLessThanOrEqual(3.5);
        }
      }
    },
  );

  it('monochromatic keeps every chromatic role on one hue', () => {
    const palette = generatePalette('monochromatic', { seed: 11, anchorHue: 140, scheme: 'light' });
    const hues = CHROMATIC_ROLES.map((role) => hexToHsl(palette[role]).h);
    for (const hue of hues) expect(hueDistance(hue, 140)).toBeLessThanOrEqual(3.5);
  });

  it('complementary uses opposite hues for the supporting roles', () => {
    const palette = generatePalette('complementary', { seed: 5, anchorHue: 30, scheme: 'dark' });
    const primaryHue = hexToHsl(palette.primary).h;
    expect(hueDistance(hexToHsl(palette.secondary).h, primaryHue + 180)).toBeLessThanOrEqual(3.5);
    expect(hueDistance(hexToHsl(palette.accent).h, primaryHue + 180)).toBeLessThanOrEqual(3.5);
  });

  it('triadic and square spread the accent hues around the wheel', () => {
    const tri = generatePalette('triadic', { seed: 9, anchorHue: 10, scheme: 'dark' });
    const h = hexToHsl(tri.primary).h;
    expect(hueDistance(hexToHsl(tri.secondary).h, h + 120)).toBeLessThanOrEqual(3.5);
    expect(hueDistance(hexToHsl(tri.accent).h, h + 240)).toBeLessThanOrEqual(3.5);

    const square = generatePalette('square', { seed: 9, anchorHue: 10, scheme: 'dark' });
    expect(hueDistance(hexToHsl(square.secondary).h, h + 90)).toBeLessThanOrEqual(3.5);
    expect(hueDistance(hexToHsl(square.accent).h, h + 180)).toBeLessThanOrEqual(3.5);
  });

  it('free does not constrain hues to the anchor', () => {
    const palette = generatePalette('free', { seed: 21, anchorHue: ANCHOR, scheme: 'dark' });
    const distances = CHROMATIC_ROLES.slice(1).map((role) =>
      hueDistance(hexToHsl(palette[role]).h, ANCHOR),
    );
    expect(Math.max(...distances)).toBeGreaterThan(10);
  });

  it('supports light and dark schemes with readable neutrals', () => {
    const dark = generatePalette('analogous', { seed: 3, anchorHue: 160, scheme: 'dark' });
    const light = generatePalette('analogous', { seed: 3, anchorHue: 160, scheme: 'light' });

    expect(relativeLuminance(dark.background)).toBeLessThan(0.06);
    expect(relativeLuminance(light.background)).toBeGreaterThan(0.6);
    expect(contrastRatio(dark.text, dark.background)).toBeGreaterThan(10);
    expect(contrastRatio(light.text, light.background)).toBeGreaterThan(10);
    expect(contrastRatio(dark.textMuted, dark.surface)).toBeGreaterThan(5);
    expect(contrastRatio(light.textMuted, light.surface)).toBeGreaterThan(4.5);
  });

  it('uses a random anchor when none is supplied', () => {
    const a = generatePalette('analogous', { seed: 1 });
    const b = generatePalette('analogous', { seed: 2 });
    expect(a).not.toEqual(b);
  });
});
