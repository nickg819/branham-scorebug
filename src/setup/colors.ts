import { contrastRatio, linear, toRgb } from '../shared/contrast';
import type { RGB, RGBAImage } from './logo';

export { contrastRatio, toRgb };

type HSL = [number, number, number];
export interface CircleColor { color: string; reads: boolean }
export interface ColorSuggestion { color: string; dark: string; accent: string; swatches: string[] }

const FALLBACK = '#1b1c20';
const WHITE = '#ffffff';
const WHITE_MIN = 4.5; // contrast that white text or a white logo needs
const ACCENT_MIN_DE = 25;
const SWATCH_MIN_DE = 10;
const CLASH_DE = 20;
const MAX_SWATCHES = 6;

function toHex(rgb: RGB): string {
  return '#' + rgb.map((v) => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, '0')).join('');
}

function rgbToHsl([r8, g8, b8]: RGB): HSL {
  const [r, g, b] = [r8 / 255, g8 / 255, b8 / 255];
  const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
  const l = (max + min) / 2;
  if (d === 0) return [0, 0, l];
  const s = d / (1 - Math.abs(2 * l - 1));
  const h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [(h * 60 + 360) % 360, s, l];
}

function hslToRgb([h, s, l]: HSL): RGB {
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - c / 2;
  const sector: RGB[] = [[c, x, 0], [x, c, 0], [0, c, x], [0, x, c], [x, 0, c], [c, 0, x]];
  const [r, g, b] = sector[Math.floor(h / 60) % 6];
  return [(r + m) * 255, (g + m) * 255, (b + m) * 255];
}

export function ensureWhiteText(hex: string, min = WHITE_MIN): string {
  if (contrastRatio(hex, WHITE) >= min) return hex;
  const [h, s, l0] = rgbToHsl(toRgb(hex));
  for (let l = l0 - 0.01; l >= 0; l -= 0.01) {
    const out = toHex(hslToRgb([h, s, l]));
    if (contrastRatio(out, WHITE) >= min) return out;
  }
  return '#000000';
}

// The circle behind a logo: a preset's own color, else white. A primarily white logo gets the first team color it reads on:
// accent, dark shade, main.
export function circleFor(logo: { light: boolean; fixed?: string }, t: { accent: string; dark: string; color: string }): CircleColor {
  if (logo.fixed || !logo.light) return { color: logo.fixed ?? WHITE, reads: true };
  const order = [t.accent, t.dark, t.color];
  const hit = order.find((c) => contrastRatio(c, WHITE) >= WHITE_MIN);
  if (hit) return { color: hit, reads: true };
  return { color: order.reduce((a, b) => (contrastRatio(b, WHITE) > contrastRatio(a, WHITE) ? b : a)), reads: false };
}

export function darkShade(hex: string): string {
  const [h, s, l] = rgbToHsl(toRgb(hex));
  return toHex(hslToRgb([h, s, l * 0.55]));
}

function toLab(hex: string): RGB {
  const [r, g, b] = toRgb(hex).map(linear);
  const xyz = [
    (0.4124564 * r + 0.3575761 * g + 0.1804375 * b) / 0.95047,
    0.2126729 * r + 0.7151522 * g + 0.072175 * b,
    (0.0193339 * r + 0.119192 * g + 0.9503041 * b) / 1.08883,
  ];
  const f = (t: number): number => (t > 216 / 24389 ? Math.cbrt(t) : (24389 / 27 * t + 16) / 116);
  const [fx, fy, fz] = xyz.map(f);
  return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)];
}

export function deltaE(a: string, b: string): number {
  const [la, lb] = [toLab(a), toLab(b)];
  return Math.hypot(la[0] - lb[0], la[1] - lb[1], la[2] - lb[2]);
}

export const clashes = (a: string, b: string): boolean => deltaE(a, b) < CLASH_DE;

const isColored = (r: number, g: number, b: number): boolean => {
  if (r > 230 && g > 230 && b > 230) return false;
  if (r < 25 && g < 25 && b < 25) return false;
  return rgbToHsl([r, g, b])[1] >= 0.18;
};

// Bucket colored pixels by top 4 bits per channel; return bucket averages, largest first.
function bucketAverages(img: RGBAImage): string[] {
  const buckets = new Map<number, { n: number; sum: RGB }>();
  const d = img.data;
  for (let i = 0; i + 3 < d.length; i += 4) {
    if (d[i + 3] < 128 || !isColored(d[i], d[i + 1], d[i + 2])) continue;
    const key = ((d[i] >> 4) << 8) | ((d[i + 1] >> 4) << 4) | (d[i + 2] >> 4);
    const b = buckets.get(key) ?? { n: 0, sum: [0, 0, 0] as RGB };
    b.n++;
    for (let c = 0; c < 3; c++) b.sum[c] += d[i + c];
    buckets.set(key, b);
  }
  return [...buckets.values()].sort((a, b) => b.n - a.n).map((b) => toHex(b.sum.map((v) => v / b.n) as RGB));
}

function pickSwatches(avgs: string[]): string[] {
  const out: string[] = [];
  for (const c of avgs) {
    if (out.length >= MAX_SWATCHES) break;
    if (out.every((s) => deltaE(s, c) > SWATCH_MIN_DE)) out.push(c);
  }
  return out;
}

export function suggestColors(img: RGBAImage): ColorSuggestion {
  const avgs = bucketAverages(img);
  if (avgs.length === 0) return { color: FALLBACK, dark: darkShade(FALLBACK), accent: WHITE, swatches: [] };
  const color = ensureWhiteText(avgs[0]);
  const accent = avgs.slice(1).find((c) => deltaE(c, avgs[0]) > ACCENT_MIN_DE) ?? WHITE;
  return { color, dark: darkShade(color), accent, swatches: pickSwatches(avgs) };
}
