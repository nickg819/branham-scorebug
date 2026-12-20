// Pure RGBA logo cleanup for the setup page. No DOM, no Node APIs.
export interface RGBAImage { width: number; height: number; data: Uint8ClampedArray }
export type BackgroundKind = 'transparent' | 'solid' | 'busy';
type RGB = [number, number, number];

const ALPHA_CONTENT = 16;
const PAD_FRAC = 0.06;
const SMALL_SIDE = 200;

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
  for (let y = 0; y < dh; y++) {
    for (let x = 0; x < dw; x++) {
      const s = sample(src, b, sx, sy, x, y);
      writeAvg(out.data, ((oy + y) * out.width + ox + x) * 4, s, s[4]);
    }
  }
}

export function trimAndSquare(img: RGBAImage, size = 512): RGBAImage {
  const out = blank(size, size);
  const b = contentBox(img);
  if (!b) return out;
  const cw = b.x1 - b.x0 + 1, ch = b.y1 - b.y0 + 1;
  const scale = (size * (1 - 2 * PAD_FRAC)) / Math.max(cw, ch);
  const dw = Math.max(1, Math.round(cw * scale)), dh = Math.max(1, Math.round(ch * scale));
  drawScaled(out, img, b, dw, dh, Math.floor((size - dw) / 2), Math.floor((size - dh) / 2));
  return out;
}

// Signed distance (negative inside) to a rounded square of side `s`.
function roundedDist(x: number, y: number, s: number, r: number): number {
  const half = s / 2;
  const qx = Math.abs(x - half) - (half - r), qy = Math.abs(y - half) - (half - r);
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r;
}

export function roundedBadge(img: RGBAImage, radiusFrac = 0.12): RGBAImage {
  const out = clone(img);
  const side = Math.min(img.width, img.height);
  const r = radiusFrac * side;
  for (let y = 0; y < img.height; y++) {
    for (let x = 0; x < img.width; x++) {
      const cover = Math.min(1, Math.max(0, 0.5 - roundedDist(x + 0.5, y + 0.5, side, r)));
      out.data[(y * img.width + x) * 4 + 3] = Math.round(img.data[(y * img.width + x) * 4 + 3] * cover);
    }
  }
  return out;
}

export function isSmall(img: RGBAImage): boolean {
  return Math.min(img.width, img.height) < SMALL_SIDE;
}
