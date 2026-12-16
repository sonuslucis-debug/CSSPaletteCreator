import { describe, expect, it } from 'vitest';
import {
  extractDominantColour,
  sampleImagePixel,
  type RgbaImageData,
} from '../../src/shared/image';

type Pixel = [number, number, number, number];

function makeImage(width: number, height: number, pixelAt: (x: number, y: number) => Pixel): RgbaImageData {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const [r, g, b, a] = pixelAt(x, y);
      const offset = (y * width + x) * 4;
      data[offset] = r;
      data[offset + 1] = g;
      data[offset + 2] = b;
      data[offset + 3] = a;
    }
  }
  return { data, width, height };
}

describe('sampleImagePixel', () => {
  const image = makeImage(2, 2, (x, y) => {
    if (x === 0 && y === 0) return [232, 90, 30, 255];
    if (x === 1 && y === 0) return [0, 128, 255, 255];
    if (x === 0 && y === 1) return [255, 255, 255, 0];
    return [255, 0, 0, 128];
  });

  it('returns exact canonical hex for opaque pixels', () => {
    expect(sampleImagePixel(image, 0, 0)).toBe('#e85a1e');
    expect(sampleImagePixel(image, 1, 0)).toBe('#0080ff');
  });

  it('treats effectively transparent pixels as unsampleable', () => {
    expect(sampleImagePixel(image, 0, 1)).toBeNull();
  });

  it('composites semi-transparent pixels over white', () => {
    // Red at alpha 128 over white: r stays 255, g/b = round(255 * 127/255) = 127.
    expect(sampleImagePixel(image, 1, 1)).toBe('#ff7f7f');
  });

  it('returns null for out-of-bounds or non-integer/truncated coordinates', () => {
    expect(sampleImagePixel(image, -1, 0)).toBeNull();
    expect(sampleImagePixel(image, 2, 0)).toBeNull();
    expect(sampleImagePixel(image, 0, 5)).toBeNull();
    expect(sampleImagePixel(image, 0.9, 0.9)).toBe('#e85a1e');
  });
});

describe('extractDominantColour', () => {
  it('returns the exact colour of a flat swatch', () => {
    const image = makeImage(10, 10, () => [232, 30, 30, 255]);
    const result = extractDominantColour(image);
    expect(result).not.toBeNull();
    expect(result!.hex).toBe('#e81e1e');
    expect(result!.share).toBe(1);
    expect(result!.opaqueSamples).toBe(100);
    expect(result!.x).toBeGreaterThanOrEqual(0);
    expect(result!.x).toBeLessThan(10);
    expect(result!.y).toBeGreaterThanOrEqual(0);
    expect(result!.y).toBeLessThan(10);
    expect(sampleImagePixel(image, result!.x, result!.y)).toBe(result!.hex);
  });

  it('picks the most frequent colour bucket and a representative pixel inside it', () => {
    const image = makeImage(100, 10, (x) => (x < 70 ? [255, 0, 0, 255] : [0, 0, 255, 255]));
    const result = extractDominantColour(image);
    expect(result).not.toBeNull();
    expect(result!.hex).toBe('#ff0000');
    expect(result!.share).toBeCloseTo(0.7, 5);
    expect(result!.x).toBeLessThan(70);
    expect(sampleImagePixel(image, result!.x, result!.y)).toBe('#ff0000');
  });

  it('ignores transparent pixels and averages actual colours within the winning bucket', () => {
    // Alternating r=240 (3 columns) and r=248 (4 columns) share one 4-bit bin; mean = 244.57 -> 245 (#f50000).
    const image = makeImage(10, 10, (x) => {
      if (x < 3) return [0, 0, 0, 0]; // transparent border strip (30% ignored)
      return [x % 2 === 0 ? 240 : 248, 0, 0, 255];
    });
    const result = extractDominantColour(image);
    expect(result).not.toBeNull();
    expect(result!.hex).toBe('#f50000');
    expect(result!.share).toBe(1);
    expect(result!.opaqueSamples).toBe(70);
    expect(result!.x).toBeGreaterThanOrEqual(3);
    expect(result!.y).toBeGreaterThanOrEqual(0);
  });

  it('ignores low-alpha pixels and flattens semi-opaque pixels over white', () => {
    const image = makeImage(10, 10, (x) => {
      if (x < 2) return [0, 0, 0, 10]; // below threshold -> ignored
      if (x < 5) return [0, 0, 0, 128]; // flattened over white -> #7f7f7f-ish
      return [255, 0, 0, 255];
    });
    const result = extractDominantColour(image);
    expect(result).not.toBeNull();
    expect(result!.hex).toBe('#ff0000');
    expect(result!.opaqueSamples).toBe(80);
    expect(result!.share).toBeCloseTo(0.625, 5);
  });

  it('returns null for fully transparent or empty images', () => {
    const transparent = makeImage(8, 8, () => [255, 255, 255, 0]);
    expect(extractDominantColour(transparent)).toBeNull();
    expect(
      extractDominantColour({ data: new Uint8ClampedArray(0), width: 0, height: 0 }),
    ).toBeNull();
  });

  it('strides large images while still finding the dominant flat colour', () => {
    const image = makeImage(300, 300, (x, y) =>
      x > 10 && x < 290 && y > 10 && y < 290 ? [18, 52, 86, 255] : [240, 240, 240, 255],
    );
    const result = extractDominantColour(image, { maxSamples: 1000 });
    expect(result).not.toBeNull();
    expect(result!.hex).toBe('#123456');
    expect(result!.opaqueSamples).toBeLessThan(300 * 300);
    expect(result!.share).toBeGreaterThan(0.7);
    expect(result!.x).toBeGreaterThan(10);
    expect(result!.x).toBeLessThan(290);
    expect(result!.y).toBeGreaterThan(10);
    expect(result!.y).toBeLessThan(290);
    expect(sampleImagePixel(image, result!.x, result!.y)).toBe('#123456');
  });
});
