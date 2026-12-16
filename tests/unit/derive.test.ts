import { describe, expect, it } from 'vitest';
import { contrastRatio, hexToHsl, hueDistance, isCanonicalHex, relativeLuminance } from '../../src/shared/colour';
import { deriveDark, deriveLight, resolveVariationPalette } from '../../src/shared/derive';
import { CHROMATIC_ROLES, generatePalette } from '../../src/shared/harmony';
import { JUPITER_PALETTE } from '../../src/shared/project';
import { ROLE_KEYS, type Palette } from '../../src/shared/types';

function expectValidPalette(palette: Palette) {
  for (const role of ROLE_KEYS) expect(isCanonicalHex(palette[role]), role).toBe(true);
}

const SAMPLE_PALETTES: [string, Palette][] = [
  ['Jupiter', JUPITER_PALETTE],
  ['analogous dark', generatePalette('analogous', { seed: 10, anchorHue: 12, scheme: 'dark' })],
  ['triadic light', generatePalette('triadic', { seed: 20, anchorHue: 120, scheme: 'light' })],
  ['square dark', generatePalette('square', { seed: 30, anchorHue: 250, scheme: 'dark' })],
  ['complementary light', generatePalette('complementary', { seed: 40, anchorHue: 300, scheme: 'light' })],
  [
    'achromatic primary',
    { ...JUPITER_PALETTE, primary: '#808080', secondary: '#777777', accent: '#999999' },
  ],
];

describe('deriveLight', () => {
  it('is deterministic and produces valid canonical hex values', () => {
    const a = deriveLight(JUPITER_PALETTE);
    const b = deriveLight(JUPITER_PALETTE);
    expect(a).toEqual(b);
    expectValidPalette(a);
  });

  it('builds a light ground with dark text and readable key pairs', () => {
    for (const [name, base] of SAMPLE_PALETTES) {
      const light = deriveLight(base);
      expect(relativeLuminance(light.background), name).toBeGreaterThan(0.6);
      expect(relativeLuminance(light.surface), name).toBeGreaterThan(relativeLuminance(light.background));
      expect(relativeLuminance(light.text), name).toBeLessThan(0.1);
      expect(contrastRatio(light.text, light.background), name).toBeGreaterThan(7);
      expect(contrastRatio(light.text, light.surface), name).toBeGreaterThan(7);
      expect(contrastRatio(light.textMuted, light.surface), name).toBeGreaterThan(4.5);
      expect(contrastRatio(light.textMuted, light.background), name).toBeGreaterThan(4.5);
      for (const role of CHROMATIC_ROLES) {
        expect(contrastRatio(light[role], light.surface), `${name}.${role}`).toBeGreaterThanOrEqual(3.1);
      }
    }
  });

  it('keeps chromatic hue relationships from the base palette', () => {
    const base = JUPITER_PALETTE;
    const light = deriveLight(base);
    for (const role of CHROMATIC_ROLES) {
      const before = hexToHsl(base[role]).h;
      const after = hexToHsl(light[role]).h;
      expect(hueDistance(before, after), role).toBeLessThanOrEqual(3);
    }
    // Relative hue differences survive the derivation (primary vs secondary).
    const baseDiff = hueDistance(hexToHsl(base.primary).h, hexToHsl(base.secondary).h);
    const lightDiff = hueDistance(hexToHsl(light.primary).h, hexToHsl(light.secondary).h);
    expect(Math.abs(baseDiff - lightDiff)).toBeLessThanOrEqual(3);
  });
});

describe('deriveDark', () => {
  it('is deterministic and produces valid canonical hex values', () => {
    const a = deriveDark(JUPITER_PALETTE);
    const b = deriveDark(JUPITER_PALETTE);
    expect(a).toEqual(b);
    expectValidPalette(a);
  });

  it('builds a dark ground with light text and readable key pairs', () => {
    for (const [name, base] of SAMPLE_PALETTES) {
      const dark = deriveDark(base);
      expect(relativeLuminance(dark.background), name).toBeLessThan(0.06);
      expect(relativeLuminance(dark.text), name).toBeGreaterThan(0.6);
      expect(contrastRatio(dark.text, dark.background), name).toBeGreaterThan(10);
      expect(contrastRatio(dark.text, dark.surface), name).toBeGreaterThan(10);
      expect(contrastRatio(dark.textMuted, dark.surface), name).toBeGreaterThan(5);
      for (const role of CHROMATIC_ROLES) {
        expect(contrastRatio(dark[role], dark.surface), `${name}.${role}`).toBeGreaterThanOrEqual(4.4);
      }
    }
  });

  it('produces a lighter ground for Light than Dark and preserves hue relationships', () => {
    const light = deriveLight(JUPITER_PALETTE);
    const dark = deriveDark(JUPITER_PALETTE);
    expect(relativeLuminance(light.background)).toBeGreaterThan(relativeLuminance(dark.background) + 0.6);
    for (const role of CHROMATIC_ROLES) {
      const baseHue = hexToHsl(JUPITER_PALETTE[role]).h;
      expect(hueDistance(hexToHsl(dark[role]).h, baseHue), role).toBeLessThanOrEqual(3);
    }
  });
});

describe('resolveVariationPalette', () => {
  it('resolves auto tabs live from Base and returns custom snapshots', () => {
    const base = JUPITER_PALETTE;
    const custom: Palette = { ...base, primary: '#123456' };
    expect(resolveVariationPalette(base, { id: 'a', name: 'Light', kind: 'auto-light', palette: null, origin: 'auto', lockedRoles: [] })).toEqual(deriveLight(base));
    expect(resolveVariationPalette(base, { id: 'b', name: 'Dark', kind: 'auto-dark', palette: null, origin: 'auto', lockedRoles: [] })).toEqual(deriveDark(base));
    expect(resolveVariationPalette(base, { id: 'c', name: 'Mine', kind: 'custom', palette: custom, origin: 'duplicate', lockedRoles: [] })).toEqual(custom);
  });
});
