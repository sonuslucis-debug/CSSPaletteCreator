import { clamp, rgbToHex } from './colour';

/** Minimal RGBA pixel buffer (matches the shape of DOM ImageData). */
export interface RgbaImageData {
  data: Uint8ClampedArray;
  width: number;
  height: number;
}

export const TRANSPARENT_ALPHA_THRESHOLD = 16;

function flattenOverWhite(r: number, g: number, b: number, a: number): { r: number; g: number; b: number } {
  if (a >= 255) return { r: Math.round(r), g: Math.round(g), b: Math.round(b) };
  const alpha = clamp(a, 0, 255) / 255;
  return {
    r: Math.round(r * alpha + 255 * (1 - alpha)),
    g: Math.round(g * alpha + 255 * (1 - alpha)),
    b: Math.round(b * alpha + 255 * (1 - alpha)),
  };
}

/**
 * Samples the colour at integer image coordinates.
 * Returns canonical hex, or null for out-of-bounds or effectively transparent pixels.
 * Semi-transparent pixels are composited over white so the result is always opaque.
 */
export function sampleImagePixel(image: RgbaImageData, x: number, y: number): string | null {
  const px = Math.trunc(x);
  const py = Math.trunc(y);
  if (px < 0 || py < 0 || px >= image.width || py >= image.height) return null;
  const offset = (py * image.width + px) * 4;
  const data = image.data;
  if (offset + 3 >= data.length) return null;
  const alpha = data[offset + 3] ?? 0;
  if (alpha < TRANSPARENT_ALPHA_THRESHOLD) return null;
  const flat = flattenOverWhite(
    data[offset] ?? 0,
    data[offset + 1] ?? 0,
    data[offset + 2] ?? 0,
    alpha,
  );
  return rgbToHex(flat);
}

export interface DominantColourResult {
  /** Canonical lowercase hex of the most frequent colour bucket. */
  hex: string;
  /** Representative pixel coordinates (closest sampled pixel to the bucket mean). */
  x: number;
  y: number;
  /** Fraction of opaque sampled pixels in the winning bucket (0–1). */
  share: number;
  /** Number of opaque pixels inspected after striding. */
  opaqueSamples: number;
}

interface Bucket {
  count: number;
  r: number;
  g: number;
  b: number;
}

const BIN_SHIFT = 4; // 4 bits per channel = 16 × 16 × 16 = 4096 colour bins

function binKey(r: number, g: number, b: number): number {
  return ((r >> BIN_SHIFT) << 8) | ((g >> BIN_SHIFT) << 4) | (b >> BIN_SHIFT);
}

/**
 * Automatic dominant-colour extraction.
 * Opaque pixels are sampled on a stride, bucketed in a 12-bit sRGB histogram (4 bits per
 * channel) and the most populated bucket wins; the result is the average of its actual
 * pixels (so a flat swatch yields its exact colour). Transparent pixels are ignored and
 * semi-transparent pixels are composited over white. Returns null when no opaque pixels exist.
 */
export function extractDominantColour(
  image: RgbaImageData,
  options: { maxSamples?: number } = {},
): DominantColourResult | null {
  const { width, height, data } = image;
  if (width <= 0 || height <= 0) return null;
  const maxSamples = Math.max(1, options.maxSamples ?? 120_000);
  const stride = Math.max(1, Math.ceil(Math.sqrt((width * height) / maxSamples)));

  const buckets = new Map<number, Bucket>();
  let opaqueSamples = 0;

  for (let y = 0; y < height; y += stride) {
    for (let x = 0; x < width; x += stride) {
      const offset = (y * width + x) * 4;
      if (offset + 3 >= data.length) continue;
      const alpha = data[offset + 3] ?? 0;
      if (alpha < TRANSPARENT_ALPHA_THRESHOLD) continue;
      const flat = flattenOverWhite(
        data[offset] ?? 0,
        data[offset + 1] ?? 0,
        data[offset + 2] ?? 0,
        alpha,
      );
      opaqueSamples += 1;
      const key = binKey(flat.r, flat.g, flat.b);
      const bucket = buckets.get(key);
      if (bucket) {
        bucket.count += 1;
        bucket.r += flat.r;
        bucket.g += flat.g;
        bucket.b += flat.b;
      } else {
        buckets.set(key, { count: 1, r: flat.r, g: flat.g, b: flat.b });
      }
    }
  }

  if (opaqueSamples === 0) return null;

  let bestKey = -1;
  let bestBucket: Bucket | null = null;
  for (const [key, bucket] of buckets) {
    if (
      bestBucket === null ||
      bucket.count > bestBucket.count ||
      (bucket.count === bestBucket.count && key < bestKey)
    ) {
      bestKey = key;
      bestBucket = bucket;
    }
  }
  if (!bestBucket) return null;

  const mean = {
    r: Math.round(bestBucket.r / bestBucket.count),
    g: Math.round(bestBucket.g / bestBucket.count),
    b: Math.round(bestBucket.b / bestBucket.count),
  };

  // Find the sampled pixel in the winning bucket closest to the bucket mean. When several
  // pixels tie (e.g. a flat colour region, where every pixel matches the mean), prefer the
  // one nearest the image centre so the initial crosshair lands comfortably inside the area.
  let bestX = 0;
  let bestY = 0;
  let bestDistance = Number.POSITIVE_INFINITY;
  let bestCentreDistance = Number.POSITIVE_INFINITY;
  for (let y = 0; y < height; y += stride) {
    for (let x = 0; x < width; x += stride) {
      const offset = (y * width + x) * 4;
      if (offset + 3 >= data.length) continue;
      const alpha = data[offset + 3] ?? 0;
      if (alpha < TRANSPARENT_ALPHA_THRESHOLD) continue;
      const flat = flattenOverWhite(
        data[offset] ?? 0,
        data[offset + 1] ?? 0,
        data[offset + 2] ?? 0,
        alpha,
      );
      if (binKey(flat.r, flat.g, flat.b) !== bestKey) continue;
      const dr = flat.r - mean.r;
      const dg = flat.g - mean.g;
      const db = flat.b - mean.b;
      const distance = dr * dr + dg * dg + db * db;
      const cx = x * 2 - (width - 1);
      const cy = y * 2 - (height - 1);
      const centreDistance = cx * cx + cy * cy;
      if (
        distance < bestDistance ||
        (distance === bestDistance && centreDistance < bestCentreDistance)
      ) {
        bestDistance = distance;
        bestCentreDistance = centreDistance;
        bestX = x;
        bestY = y;
      }
    }
  }

  return {
    hex: rgbToHex(mean),
    x: bestX,
    y: bestY,
    share: bestBucket.count / opaqueSamples,
    opaqueSamples,
  };
}
