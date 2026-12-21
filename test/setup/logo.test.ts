import { describe, expect, it } from 'vitest';
import {
  classifyBackground,
  isSmall,
  removeBackground,
  fitToCircle,
  isMostlyLight,
  isRoundBadge,
  paintCircle,
  roundedBadge,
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

// farthest visible pixel from the center, and the count of visible pixels past the circle's edge
function reach(img: RGBAImage): { r: number; past: number } {
  const half = img.width / 2;
  let r = 0, past = 0;
  for (let y = 0; y < img.height; y++) {
    for (let x = 0; x < img.width; x++) {
      if (alphaAt(img, x, y) < 128) continue;
      const d = Math.hypot(x + 0.5 - half, y + 0.5 - half);
      r = Math.max(r, d);
      if (d > half) past++;
    }
  }
  return { r, past };
}

function disc(side: number, rgb: RGB): RGBAImage {
  const img = make(side, side, rgb, 0);
  for (let y = 0; y < side; y++) {
    for (let x = 0; x < side; x++) {
      if (Math.hypot(x + 0.5 - side / 2, y + 0.5 - side / 2) <= side / 2) img.data[(y * side + x) * 4 + 3] = 255;
    }
  }
  return img;
}

describe('fitToCircle', () => {
  it.each([['square', 100, 100], ['wide', 300, 100], ['tall', 80, 200]])('puts a %s mark inside the circle, close to its edge', (_n, w, h) => {
    const out = fitToCircle(make(w, h, RED));
    const { r, past } = reach(out);
    expect([out.width, out.height, past]).toEqual([512, 512, 0]);
    expect(r).toBeGreaterThan(256 * 0.91);
    expect(alphaAt(out, 256, 256)).toBe(255);
  });
  it('crops transparent margins first', () => {
    const img = make(200, 200, RED, 0);
    fillRect(img, 10, 80, 40, 40, RED);
    expect(reach(fitToCircle(img)).r).toBeGreaterThan(256 * 0.91);
  });
  it('leaves a mark that is already fitted as it is', () => {
    const once = fitToCircle(make(300, 100, RED));
    expect(fitToCircle(once).data).toEqual(once.data);
  });
  it('returns a transparent square for an empty image', () => {
    const out = fitToCircle(make(30, 30, RED, 0), 64);
    expect([out.width, out.height]).toEqual([64, 64]);
    expect(reach(out).r).toBe(0);
  });
  it('lets a round badge fill the circle, with no second ring', () => {
    const out = paintCircle(fitToCircle(disc(150, BLUE)), WHITE);
    for (const x of [2, 256, 509]) expect([...out.data.slice((256 * 512 + x) * 4, (256 * 512 + x) * 4 + 3)]).toEqual(BLUE);
    expect(alphaAt(out, 5, 5)).toBe(0);
  });
});

describe('isRoundBadge', () => {
  it('tells a filled circle from a square, a ring and a wide oval', () => {
    const ring = disc(200, BLUE);
    fillRect(ring, 70, 70, 60, 60, BLUE, 0);
    expect(isRoundBadge(disc(200, BLUE))).toBe(true);
    expect(isRoundBadge(make(200, 200, BLUE))).toBe(false);
    expect(isRoundBadge(ring)).toBe(false);
    expect(isRoundBadge(fitToCircle(make(300, 100, RED)))).toBe(false);
  });
  it('finds the badge once a white background is removed', () => {
    expect(isRoundBadge(removeBackground(paintOnWhite(disc(200, BLUE)), WHITE))).toBe(true);
  });
});

function paintOnWhite(img: RGBAImage): RGBAImage {
  const out = make(img.width + 40, img.height + 40, WHITE);
  for (let y = 0; y < img.height; y++) {
    for (let x = 0; x < img.width; x++) if (alphaAt(img, x, y)) fillRect(out, x + 20, y + 20, 1, 1, BLUE);
  }
  return out;
}

describe('paintCircle', () => {
  it('fills the square edge to edge in the given color, under the mark', () => {
    const out = paintCircle(fitToCircle(make(100, 100, RED)), BLUE);
    expect(alphaAt(out, 256, 1)).toBe(255);
    expect(alphaAt(out, 1, 256)).toBe(255);
    expect(alphaAt(out, 60, 60)).toBe(0);
    expect([...out.data.slice((256 * 512 + 256) * 4, (256 * 512 + 256) * 4 + 3)]).toEqual(RED);
    expect([...out.data.slice((256 * 512 + 3) * 4, (256 * 512 + 3) * 4 + 3)]).toEqual(BLUE);
  });
});

describe('isMostlyLight', () => {
  const half = (left: number): RGBAImage => {
    const img = make(100, 100, RED);
    fillRect(img, 0, 0, left, 100, [250, 250, 245]);
    return img;
  };
  it('is true from half white up, and ignores clear pixels', () => {
    expect(isMostlyLight(half(60))).toBe(true);
    expect(isMostlyLight(half(40))).toBe(false);
    const img = make(100, 100, WHITE, 0);
    fillRect(img, 0, 0, 20, 20, RED);
    expect(isMostlyLight(img)).toBe(false);
    expect(isMostlyLight(make(10, 10, WHITE, 0))).toBe(false);
  });
  it('is false for a round badge, which brings its own background', () => {
    expect(isMostlyLight(disc(200, WHITE))).toBe(false);
  });
});

describe('roundedBadge', () => {
  it('rounds all four corners of a wide image', () => {
    const out = roundedBadge(make(300, 100, RED));
    expect([alphaAt(out, 0, 0), alphaAt(out, 299, 99), alphaAt(out, 299, 50)]).toEqual([0, 0, 255]);
  });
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
