import { describe, expect, it } from 'vitest';
import {
  classifyBackground,
  isSmall,
  removeBackground,
  roundedBadge,
  trimAndSquare,
  type RGBAImage,
} from '../../src/setup/logo';

type RGB = [number, number, number];

function make(w: number, h: number, c: RGB, a = 255): RGBAImage {
  const data = new Uint8ClampedArray(w * h * 4);
  for (let i = 0; i < w * h; i++) data.set([c[0], c[1], c[2], a], i * 4);
  return { width: w, height: h, data };
}

function fillRect(img: RGBAImage, x0: number, y0: number, w: number, h: number, c: RGB, a = 255): void {
  for (let y = y0; y < y0 + h; y++) {
    for (let x = x0; x < x0 + w; x++) img.data.set([c[0], c[1], c[2], a], (y * img.width + x) * 4);
  }
}

const alphaAt = (img: RGBAImage, x: number, y: number): number => img.data[(y * img.width + x) * 4 + 3];

const WHITE: RGB = [255, 255, 255];
const RED: RGB = [220, 20, 20];
const BLUE: RGB = [20, 40, 200];

function logoOn(bg: RGB): RGBAImage {
  const img = make(100, 100, bg);
  fillRect(img, 30, 30, 40, 40, RED);
  fillRect(img, 45, 45, 10, 10, bg);
  return img;
}

describe('classifyBackground', () => {
  it('finds a solid white background', () => {
    expect(classifyBackground(logoOn(WHITE))).toEqual({ kind: 'solid', color: WHITE });
  });
  it('finds a transparent border', () => {
    expect(classifyBackground(make(50, 50, WHITE, 0))).toEqual({ kind: 'transparent', color: null });
  });
  it('calls a gradient border busy', () => {
    const img = make(100, 100, WHITE);
    for (let y = 0; y < 100; y++) {
      for (let x = 0; x < 100; x++) img.data.set([x * 2, 255 - x * 2, 128, 255], (y * 100 + x) * 4);
    }
    const r = classifyBackground(img);
    expect(r.kind).toBe('busy');
    // the border median, so the operator can still try removing it by hand
    expect(r.color).toEqual([100, 157, 128]);
  });
});

describe('removeBackground', () => {
  for (const [name, bg] of [['white', WHITE], ['blue', BLUE]] as const) {
    it(`clears a ${name} background and keeps the enclosed center`, () => {
      const out = removeBackground(logoOn(bg), bg);
      expect(alphaAt(out, 0, 0)).toBe(0);
      expect(alphaAt(out, 35, 35)).toBe(255);
      expect(alphaAt(out, 50, 50)).toBe(255);
    });
  }
  it('gives partial alpha to a pixel between tolerance and 2x tolerance', () => {
    const img = make(20, 20, WHITE);
    fillRect(img, 5, 5, 10, 10, [195, 255, 255]); // distance 60
    const a = alphaAt(removeBackground(img, WHITE), 8, 8);
    expect(a).toBeGreaterThan(0);
    expect(a).toBeLessThan(255);
  });
  it('does not make a semi-transparent pixel more opaque', () => {
    const img = make(20, 20, WHITE);
    fillRect(img, 5, 5, 10, 10, [195, 255, 255], 100);
    expect(alphaAt(removeBackground(img, WHITE), 8, 8)).toBeLessThanOrEqual(100);
  });
  it('does not mutate the input', () => {
    const img = logoOn(WHITE);
    const copy = new Uint8ClampedArray(img.data);
    removeBackground(img, WHITE);
    expect(img.data).toEqual(copy);
  });
  it('handles a large image without recursion limits', () => {
    const out = removeBackground(make(1500, 1500, WHITE), WHITE);
    expect(alphaAt(out, 700, 700)).toBe(0);
  });
});

describe('trimAndSquare', () => {
  it('centers a 300x100 logo in 512x512 with padding', () => {
    const img = make(300, 100, RED);
    const out = trimAndSquare(img);
    expect([out.width, out.height]).toEqual([512, 512]);
    expect(alphaAt(out, 256, 256)).toBe(255);
    expect(alphaAt(out, 256, 10)).toBe(0);
    expect(alphaAt(out, 256, 500)).toBe(0);
    expect(alphaAt(out, 20, 256)).toBe(0);
    expect(alphaAt(out, 40, 256)).toBe(255);
  });
  it('crops transparent margins first', () => {
    const img = make(200, 200, RED, 0);
    fillRect(img, 80, 80, 40, 40, RED);
    const out = trimAndSquare(img, 100);
    expect(alphaAt(out, 10, 10)).toBe(255);
  });
  it('returns a transparent square for an empty image', () => {
    const out = trimAndSquare(make(30, 30, RED, 0), 64);
    expect([out.width, out.height]).toEqual([64, 64]);
    expect(out.data.every((v, i) => i % 4 !== 3 || v === 0)).toBe(true);
  });
});

describe('roundedBadge', () => {
  it('clears corners and keeps the center', () => {
    const out = roundedBadge(make(100, 100, RED));
    expect(alphaAt(out, 0, 0)).toBe(0);
    expect(alphaAt(out, 50, 50)).toBe(255);
    expect(alphaAt(out, 50, 0)).toBeGreaterThan(200);
  });
});

describe('isSmall', () => {
  it('is true when the short side is under 200', () => {
    expect(isSmall(make(150, 400, RED))).toBe(true);
    expect(isSmall(make(200, 200, RED))).toBe(false);
  });
});
