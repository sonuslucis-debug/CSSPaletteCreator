import { describe, expect, it } from 'vitest';
import { contrastRatio, hexToHsl, hueDistance, isCanonicalHex, relativeLuminance } from '../../src/shared/colour';
import {
  CHROMATIC_ROLES,
  CONVENTION_OFFSETS,
  generatePalette,
  generatePaletteFromAnchor,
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

describe('generatePaletteFromAnchor', () => {
  const ANCHOR_HEX = '#e85a1e';

  it('keeps the anchor colour EXACT as primary (normalising shorthand/case)', () => {
    for (const convention of CONVENTION_IDS) {
      const palette = generatePaletteFromAnchor(convention, ANCHOR_HEX, { seed: 3, scheme: 'dark' });
      expect(palette.primary, convention).toBe(ANCHOR_HEX);
    }
    expect(generatePaletteFromAnchor('analogous', '#ABC', { seed: 1 }).primary).toBe('#aabbcc');
    expect(generatePaletteFromAnchor('analogous', '#E85A1E', { seed: 1 }).primary).toBe('#e85a1e');
    expect(generatePaletteFromAnchor('free', '#000000', { seed: 1 }).primary).toBe('#000000');
  });

  it('throws for invalid anchor colours', () => {
    expect(() => generatePaletteFromAnchor('analogous', 'not-a-colour')).toThrow(/anchor/i);
    expect(() => generatePaletteFromAnchor('analogous', '')).toThrow(/anchor/i);
  });

  it.each(CONVENTION_IDS.filter((id) => id !== 'free') as Exclude<ConventionId, 'free'>[])(
    '%s places supporting chromatic roles at convention offsets from the anchor hue',
    (convention) => {
      const anchorHue = hexToHsl(ANCHOR_HEX).h;
      const palette = generatePaletteFromAnchor(convention, ANCHOR_HEX, { seed: 7, scheme: 'dark' });
      const offsets = CONVENTION_OFFSETS[convention];
      for (const role of CHROMATIC_ROLES) {
        const expected = (((anchorHue + offsets[role]) % 360) + 360) % 360;
        const actual = hexToHsl(palette[role]).h;
        expect(
          hueDistance(actual, expected),
          `${convention} role=${role} expected≈${expected} got=${actual}`,
        ).toBeLessThanOrEqual(3.5);
      }
      for (const role of ROLE_KEYS) expect(isCanonicalHex(palette[role]), role).toBe(true);
    },
  );

  it('is deterministic per seed and keeps primary exact when the seed changes', () => {
    const a = generatePaletteFromAnchor('triadic', ANCHOR_HEX, { seed: 42, scheme: 'dark' });
    const b = generatePaletteFromAnchor('triadic', ANCHOR_HEX, { seed: 42, scheme: 'dark' });
    const c = generatePaletteFromAnchor('triadic', ANCHOR_HEX, { seed: 43, scheme: 'dark' });
    expect(a).toEqual(b);
    expect(c.primary).toBe(ANCHOR_HEX);
    expect(c).not.toEqual(a);
  });

  it('supports both ground schemes and defaults from anchor brightness', () => {
    const explicitLight = generatePaletteFromAnchor('analogous', ANCHOR_HEX, { seed: 4, scheme: 'light' });
    expect(relativeLuminance(explicitLight.background)).toBeGreaterThan(0.6);
    expect(explicitLight.primary).toBe(ANCHOR_HEX);
    const explicitDark = generatePaletteFromAnchor('analogous', ANCHOR_HEX, { seed: 4, scheme: 'dark' });
    expect(relativeLuminance(explicitDark.background)).toBeLessThan(0.06);

    const darkDefault = generatePaletteFromAnchor('analogous', '#10171a', { seed: 5 });
    const lightDefault = generatePaletteFromAnchor('analogous', '#ffe9a8', { seed: 5 });
    expect(relativeLuminance(darkDefault.background)).toBeLessThan(0.06);
    expect(relativeLuminance(lightDefault.background)).toBeGreaterThan(0.6);
    expect(darkDefault.primary).toBe('#10171a');
    expect(lightDefault.primary).toBe('#ffe9a8');
  });

  it('free convention keeps primary exact while other roles vary; grey anchors are allowed', () => {
    const free = generatePaletteFromAnchor('free', ANCHOR_HEX, { seed: 9, scheme: 'dark' });
    expect(free.primary).toBe(ANCHOR_HEX);
    expect(new Set(ROLE_KEYS.map((role) => free[role])).size).toBeGreaterThanOrEqual(8);
    for (const role of ROLE_KEYS) expect(isCanonicalHex(free[role])).toBe(true);

    const grey = generatePaletteFromAnchor('complementary', '#808080', { seed: 2, scheme: 'light' });
    expect(grey.primary).toBe('#808080');
    for (const role of ROLE_KEYS) expect(isCanonicalHex(grey[role])).toBe(true);
  });
});
