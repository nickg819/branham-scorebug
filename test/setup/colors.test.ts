import { describe, it, expect } from 'vitest';
import { suggestColors, contrastRatio, ensureWhiteText, darkShade, deltaE, clashes } from '../../src/setup/colors';
import type { RGBAImage } from '../../src/setup/logo';

type Fill = [string, number];

function hexToRgb(h: string): [number, number, number] {
  return [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)) as [number, number, number];
}

function makeImage(fills: Fill[]): RGBAImage {
  const total = fills.reduce((s, f) => s + f[1], 0);
  const data = new Uint8ClampedArray(total * 4);
  let p = 0;
  for (const [hex, n] of fills) {
    const [r, g, b] = hexToRgb(hex);
    for (let i = 0; i < n; i++, p += 4) data.set([r, g, b, 255], p);
  }
  return { width: total, height: 1, data };
}

function hue(hex: string): number {
  const [r, g, b] = hexToRgb(hex).map((v) => v / 255);
  const max = Math.max(r, g, b), d = max - Math.min(r, g, b);
  if (d === 0) return 0;
  const h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return (h * 60 + 360) % 360;
}

describe('suggestColors', () => {
  it('picks primary, dark and accent from a two-color logo', () => {
    const s = suggestColors(makeImage([['#c4122f', 60], ['#f5b41a', 25], ['#ffffff', 15]]));
    expect(s.color).toBe('#c4122f');
    expect(s.accent).toBe('#f5b41a');
    expect(s.dark).toBe(darkShade('#c4122f'));
    expect(s.swatches.slice(0, 2)).toEqual(['#c4122f', '#f5b41a']);
  });

  it('falls back for a black-and-white logo', () => {
    const s = suggestColors(makeImage([['#000000', 50], ['#ffffff', 50]]));
    expect(s.color).toBe('#1b1c20');
    expect(s.accent).toBe('#ffffff');
  });

  it('ignores transparent pixels', () => {
    const img = makeImage([['#c4122f', 10]]);
    img.data[3] = 0;
    expect(suggestColors(img).color).toBe('#c4122f');
  });

  it('uses white accent when only one color exists', () => {
    expect(suggestColors(makeImage([['#c4122f', 10]])).accent).toBe('#ffffff');
  });

  it('dedupes near-identical swatches', () => {
    const s = suggestColors(makeImage([['#c4122f', 50], ['#c4132f', 30], ['#1a8a3c', 20]]));
    expect(s.swatches.length).toBe(2);
  });
});

describe('contrastRatio', () => {
  it('is 21 for black on white', () => {
    expect(contrastRatio('#ffffff', '#000000')).toBeCloseTo(21, 5);
  });
});

describe('ensureWhiteText', () => {
  it('darkens a light color, keeping hue', () => {
    const out = ensureWhiteText('#f5c518');
    expect(contrastRatio(out, '#ffffff')).toBeGreaterThanOrEqual(4.5);
    expect(Math.abs(hue(out) - hue('#f5c518'))).toBeLessThan(2);
  });
  it('leaves a dark color unchanged', () => {
    expect(ensureWhiteText('#151d41')).toBe('#151d41');
  });
});

describe('darkShade and clashes', () => {
  it('darkens', () => {
    expect(contrastRatio(darkShade('#c4122f'), '#ffffff')).toBeGreaterThan(contrastRatio('#c4122f', '#ffffff'));
  });
  it('deltaE is 0 for equal colors', () => {
    expect(deltaE('#336699', '#336699')).toBe(0);
  });
  it('flags close navy', () => {
    expect(clashes('#1a2148', '#151d41')).toBe(true);
  });
  it('passes red against navy', () => {
    expect(clashes('#c4122f', '#151d41')).toBe(false);
  });
});
