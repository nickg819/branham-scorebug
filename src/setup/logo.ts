// Pure RGBA logo cleanup for the setup page. No DOM, no Node APIs.
export interface RGBAImage { width: number; height: number; data: Uint8ClampedArray }
export type BackgroundKind = 'transparent' | 'solid' | 'busy';
export type RGB = [number, number, number];

const ALPHA_CONTENT = 16;
const SMALL_SIDE = 200;
const LOGO_SIDE = 512;
const FILL = 0.93; // the mark's farthest point, as a share of the circle's radius
const WIDE_FILL = 0.985; // horn tips and hat brims come right up to the edge
const WIDE = 1.3; // long side over short side
const LIGHT_LUMA = 215; // of 255; lighter than this is lost on white
const LIGHT_SHARE = 0.5;

const dist = (d: Uint8ClampedArray, i: number, c: RGB): number =>
  Math.hypot(d[i] - c[0], d[i + 1] - c[1], d[i + 2] - c[2]);

const clone = (img: RGBAImage): RGBAImage =>
  ({ width: img.width, height: img.height, data: new Uint8ClampedArray(img.data) });

const blank = (w: number, h: number): RGBAImage =>
  ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) });

function borderIndices(w: number, h: number): number[] {
  const out: number[] = [];
  for (let x = 0; x < w; x++) out.push(x, (h - 1) * w + x);
  for (let y = 1; y < h - 1; y++) out.push(y * w, y * w + w - 1);
  return out;
}

function median(v: number[]): number {
  const s = [...v].sort((a, b) => a - b);
  return s[Math.floor(s.length / 2)];
}

export function classifyBackground(img: RGBAImage): { kind: BackgroundKind; color: RGB | null } {
  const idx = borderIndices(img.width, img.height);
  const d = img.data;
  const clear = idx.filter((p) => d[p * 4 + 3] < ALPHA_CONTENT).length;
  if (clear >= idx.length * 0.5) return { kind: 'transparent', color: null };
  const color: RGB = [0, 1, 2].map((c) => median(idx.map((p) => d[p * 4 + c]))) as RGB;
  const near = idx.filter((p) => dist(d, p * 4, color) <= 40).length;
  // busy still carries the median, so the operator can try removing it by hand
  return { kind: near >= idx.length * 0.9 ? 'solid' : 'busy', color };
}

// Mark pixels reachable from the border through pixels within `reach` of color.
function floodFromBorder(img: RGBAImage, color: RGB, reach: number): Uint8Array {
  const { width: w, height: h, data } = img;
  const seen = new Uint8Array(w * h);
  const stack: number[] = [];
  const push = (p: number): void => {
    if (!seen[p] && dist(data, p * 4, color) <= reach) { seen[p] = 1; stack.push(p); }
  };
  borderIndices(w, h).forEach(push);
  while (stack.length) {
    const p = stack.pop() as number;
    const x = p % w;
    if (x > 0) push(p - 1);
    if (x < w - 1) push(p + 1);
    if (p >= w) push(p - w);
    if (p < w * (h - 1)) push(p + w);
  }
  return seen;
}

export function removeBackground(img: RGBAImage, color: RGB, tolerance = 40): RGBAImage {
  const out = clone(img);
  const seen = floodFromBorder(img, color, 2 * tolerance);
  for (let p = 0; p < seen.length; p++) {
    if (!seen[p]) continue;
    const dd = dist(img.data, p * 4, color);
    const f = dd <= tolerance ? 0 : (dd - tolerance) / tolerance;
    out.data[p * 4 + 3] = Math.round(img.data[p * 4 + 3] * Math.min(f, 1));
  }
  return out;
}

interface Box { x0: number; y0: number; x1: number; y1: number }

function contentBox(img: RGBAImage): Box | null {
  const { width: w, height: h, data } = img;
  const box: Box = { x0: w, y0: h, x1: -1, y1: -1 };
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (data[(y * w + x) * 4 + 3] < ALPHA_CONTENT) continue;
      box.x0 = Math.min(box.x0, x); box.x1 = Math.max(box.x1, x);
      box.y0 = Math.min(box.y0, y); box.y1 = Math.max(box.y1, y);
    }
  }
  return box.x1 < 0 ? null : box;
}

// Premultiplied sample accumulator -> RGBA at dst offset.
function writeAvg(dst: Uint8ClampedArray, o: number, acc: number[], wt: number): void {
  const a = acc[3] / wt;
  if (a <= 0) return;
  dst[o] = acc[0] / acc[3]; dst[o + 1] = acc[1] / acc[3]; dst[o + 2] = acc[2] / acc[3]; dst[o + 3] = a;
}

function pxAt(img: RGBAImage, x: number, y: number): number[] {
  const cx = Math.min(img.width - 1, Math.max(0, x));
  const cy = Math.min(img.height - 1, Math.max(0, y));
  const i = (cy * img.width + cx) * 4;
  const a = img.data[i + 3];
  return [img.data[i] * a, img.data[i + 1] * a, img.data[i + 2] * a, a];
}

// Area-average over the source span covered by dest pixel (dx, dy).
function boxSample(src: RGBAImage, b: Box, sx: number, sy: number, dx: number, dy: number): number[] {
  const acc = [0, 0, 0, 0];
  let wt = 0;
  const xa = b.x0 + dx / sx, xb = b.x0 + (dx + 1) / sx, ya = b.y0 + dy / sy, yb = b.y0 + (dy + 1) / sy;
  for (let y = Math.floor(ya); y < yb; y++) {
    for (let x = Math.floor(xa); x < xb; x++) {
      const w = (Math.min(x + 1, xb) - Math.max(x, xa)) * (Math.min(y + 1, yb) - Math.max(y, ya));
      pxAt(src, x, y).forEach((v, k) => { acc[k] += v * w; });
      wt += w;
    }
  }
  return [...acc, wt];
}

function bilinearSample(src: RGBAImage, b: Box, sx: number, sy: number, dx: number, dy: number): number[] {
  const fx = b.x0 + (dx + 0.5) / sx - 0.5, fy = b.y0 + (dy + 0.5) / sy - 0.5;
  const x0 = Math.floor(fx), y0 = Math.floor(fy), tx = fx - x0, ty = fy - y0;
  const acc = [0, 0, 0, 0];
  for (const [ox, oy, w] of [[0, 0, (1 - tx) * (1 - ty)], [1, 0, tx * (1 - ty)], [0, 1, (1 - tx) * ty], [1, 1, tx * ty]]) {
    pxAt(src, x0 + ox, y0 + oy).forEach((v, k) => { acc[k] += v * w; });
  }
  return [...acc, 1];
}

function drawScaled(out: RGBAImage, src: RGBAImage, b: Box, dw: number, dh: number, ox: number, oy: number): void {
  const sx = dw / (b.x1 - b.x0 + 1), sy = dh / (b.y1 - b.y0 + 1);
  const sample = sx < 1 ? boxSample : bilinearSample;
  for (let y = Math.max(0, -oy); y < Math.min(dh, out.height - oy); y++) {
    for (let x = Math.max(0, -ox); x < Math.min(dw, out.width - ox); x++) {
      const s = sample(src, b, sx, sy, x, y);
      writeAvg(out.data, ((oy + y) * out.width + ox + x) * 4, s, s[4]);
    }
  }
}

interface Circle { cx: number; cy: number; r: number }
type Point = [number, number];

// the outer corners of each row's first and last visible pixel
function outline(img: RGBAImage, b: Box): Point[] {
  const seen = (x: number, y: number): boolean => img.data[(y * img.width + x) * 4 + 3] >= ALPHA_CONTENT;
  const pts: Point[] = [];
  for (let y = b.y0; y <= b.y1; y++) {
    let x0 = b.x0, x1 = b.x1;
    while (x0 <= x1 && !seen(x0, y)) x0++;
    while (x1 > x0 && !seen(x1, y)) x1--;
    if (x0 <= x1) pts.push([x0, y], [x1 + 1, y], [x0, y + 1], [x1 + 1, y + 1]);
  }
  return pts;
}

function farthest(pts: Point[], cx: number, cy: number): { p: Point; r: number } {
  let p = pts[0], r = 0;
  for (const q of pts) {
    const d = Math.hypot(q[0] - cx, q[1] - cy);
    if (d > r) { p = q; r = d; }
  }
  return { p, r };
}

// Near the smallest circle around the mark. Its center is moved halfway to the box center, so a top-heavy mark does not sit low.
function markCircle(img: RGBAImage, b: Box): Circle {
  const pts = outline(img, b);
  const bx = (b.x0 + b.x1 + 1) / 2, by = (b.y0 + b.y1 + 1) / 2;
  let cx = bx, cy = by;
  for (let i = 1; i <= 500; i++) {
    const { p } = farthest(pts, cx, cy);
    cx += (p[0] - cx) / (i + 1);
    cy += (p[1] - cy) / (i + 1);
  }
  cx = (cx + bx) / 2;
  cy = (cy + by) / 2;
  return { cx, cy, r: farthest(pts, cx, cy).r };
}

// A round badge covers its box's inner circle and leaves the corners clear.
function isRound(img: RGBAImage, b: Box): boolean {
  const w = b.x1 - b.x0 + 1, h = b.y1 - b.y0 + 1;
  if (Math.abs(w - h) > 0.04 * Math.max(w, h)) return false;
  let inside = 0, filled = 0, outside = 0, stray = 0;
  for (let y = b.y0; y <= b.y1; y++) {
    for (let x = b.x0; x <= b.x1; x++) {
      const d = Math.hypot((x - b.x0 + 0.5) / w - 0.5, (y - b.y0 + 0.5) / h - 0.5) * 2;
      const on = img.data[(y * img.width + x) * 4 + 3] >= 128;
      if (d < 0.97) { inside++; if (on) filled++; }
      if (d > 1.03) { outside++; if (on) stray++; }
    }
  }
  return filled >= 0.98 * inside && stray <= 0.02 * outside;
}

export function isRoundBadge(img: RGBAImage): boolean {
  const b = contentBox(img);
  return b !== null && isRound(img, b);
}

// How much of pixel p the circle that fills the square covers, 0 to 1.
function circleCover(p: number, size: number): number {
  const d = Math.hypot((p % size) + 0.5 - size / 2, Math.floor(p / size) + 0.5 - size / 2);
  return Math.min(1, Math.max(0, size / 2 - d + 0.5));
}

// a pixel over on each side, so no circle shows at the rim
function drawBadge(out: RGBAImage, img: RGBAImage, b: Box): void {
  if (img.width === out.width && img.height === out.height && b.x1 - b.x0 + 1 >= out.width - 2) return out.data.set(img.data); // fills it already
  drawScaled(out, img, b, out.width + 2, out.height + 2, -1, -1);
  for (let p = 0; p < out.width * out.height; p++) if (circleCover(p, out.width) === 0) out.data[p * 4 + 3] = 0;
}

function drawMark(out: RGBAImage, img: RGBAImage, b: Box): void {
  const cw = b.x1 - b.x0 + 1, ch = b.y1 - b.y0 + 1;
  const { cx, cy, r } = markCircle(img, b);
  const fill = Math.max(cw, ch) > WIDE * Math.min(cw, ch) ? WIDE_FILL : FILL;
  const k = (fill * out.width) / 2 / r;
  const x = Math.round(out.width / 2 - (cx - b.x0) * k), y = Math.round(out.height / 2 - (cy - b.y0) * k);
  const fits = img.width === out.width && img.height === out.height && Math.abs(k - 1) < 0.02 && Math.hypot(x - b.x0, y - b.y0) < 6;
  if (fits) out.data.set(img.data); // a preset or a saved mark: scaling it again would only soften it
  else drawScaled(out, img, b, Math.max(1, Math.round(cw * k)), Math.max(1, Math.round(ch * k)), x, y);
}

// The mark sized for a circle that fills the square, still transparent. A round badge fills the circle itself.
export function fitToCircle(img: RGBAImage, size = LOGO_SIDE): RGBAImage {
  const out = blank(size, size);
  const b = contentBox(img);
  if (b) (isRound(img, b) ? drawBadge : drawMark)(out, img, b);
  return out;
}

// A fitted mark on its circle: the same diameter for every team.
export function paintCircle(mark: RGBAImage, color: RGB): RGBAImage {
  const out = blank(mark.width, mark.height);
  for (let p = 0; p < mark.width * mark.height; p++) {
    const a = mark.data[p * 4 + 3] / 255;
    for (let c = 0; c < 3; c++) out.data[p * 4 + c] = mark.data[p * 4 + c] * a + color[c] * (1 - a);
    out.data[p * 4 + 3] = 255 * circleCover(p, mark.width);
  }
  return out;
}

// Primarily white: little of the mark would show on a white circle. A round badge brings its own background.
export function isMostlyLight(img: RGBAImage): boolean {
  const d = img.data;
  let all = 0, light = 0;
  for (let i = 0; i < d.length; i += 4) {
    all += d[i + 3];
    if (0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2] > LIGHT_LUMA) light += d[i + 3];
  }
  return all > 0 && light >= all * LIGHT_SHARE && !isRoundBadge(img);
}

// Signed distance (negative inside) to a rounded w x h box.
function roundedDist(x: number, y: number, w: number, h: number, r: number): number {
  const qx = Math.abs(x - w / 2) - (w / 2 - r), qy = Math.abs(y - h / 2) - (h / 2 - r);
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r;
}

export function roundedBadge(img: RGBAImage, radiusFrac = 0.12): RGBAImage {
  const out = clone(img);
  const r = radiusFrac * Math.min(img.width, img.height);
  for (let y = 0; y < img.height; y++) {
    for (let x = 0; x < img.width; x++) {
      const cover = Math.min(1, Math.max(0, 0.5 - roundedDist(x + 0.5, y + 0.5, img.width, img.height, r)));
      out.data[(y * img.width + x) * 4 + 3] = Math.round(img.data[(y * img.width + x) * 4 + 3] * cover);
    }
  }
  return out;
}

export function isSmall(img: RGBAImage): boolean {
  return Math.min(img.width, img.height) < SMALL_SIDE;
}
