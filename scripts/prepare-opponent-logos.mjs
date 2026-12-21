// One-time local tool: builds site/opponents/logos/<id>.png from the originals in opponent-logos/ (not in the repo).
// Cleanup is src/setup/logo.ts, the same code the setup page runs. Pillow only decodes and encodes.
// Needs Node 24 (runs .ts by stripping types) and Python with Pillow.
// Run from the repo root: node scripts/prepare-opponent-logos.mjs
import { execFileSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { classifyBackground, removeBackground, trimAndSquare } from '../src/setup/logo.ts';

const SRC = 'opponent-logos';
const OUT = 'site/opponents/logos';
const SIZE = 512;

// id -> original file; white backgrounds are found and removed by classifyBackground
const SOURCES = {
	'palo-alto': 'palo-alto/a7f11dea-e56c-42b7-9a30-d4f41249cb3f.png',
	leigh: 'leigh/header_logo.png',
	'san-jose': 'san-jose/sjh-logo.png',
	'yerba-buena': '_user-examples/3-headdress.jpg',
	soquel: 'soquel/3d7200_fc92f1e0c48d4e60a93191e7b901983e~mv2.png',
	'silver-creek': 'silver-creek/logo.png',
	sobrato: 'ann-sobrato/annsobratohs-logo.png',
	'live-oak': 'live-oak/liveoak-logo.png',
	independence: 'independence/indy.png',
	leland: 'leland/lh-logo.png',
	'king-city': 'king-city/maxpreps-king-city.png',
	overfelt: 'overfelt/overfelt-logo.png',
	pioneer: 'pioneer/ph-logo.png',
	'del-mar': 'del-mar/delmarhs_mascot.png',
	westmont: 'westmont/215947-49a70b1c-c0b7-4111-9d71-5b69cd0af9d3.png',
	milpitas: 'milpitas/header_logo_img_uhg3jdjivqsjfalipek.png',
	hollister: 'hollister/sanbenitohs_h_whollister_ver1.png',
	gilroy: 'gilroy/maxpreps-gilroy.png',
	'santa-teresa': 'santa-teresa/maxpreps-santa-teresa.png',
	christopher: 'christopher/christopher.png',
	lincoln: 'lincoln/alh-logo.png',
	'menlo-atherton': 'menlo-atherton/27d4c9e5-a3aa-4595-b9d4-c1c1a6706314.png',
	'willow-glen': 'willow-glen/wgh-logo.png',
	'piedmont-hills': 'piedmont-hills/piedmont-hills.png',
};

const DECODE = `import sys
from PIL import Image
im = Image.open(sys.argv[1]).convert('RGBA')
sys.stdout.buffer.write(im.width.to_bytes(4, 'big') + im.height.to_bytes(4, 'big') + im.tobytes())`;

const ENCODE = `import sys
from PIL import Image
raw = sys.stdin.buffer.read()
Image.frombytes('RGBA', (int(sys.argv[2]), int(sys.argv[3])), raw).save(sys.argv[1], optimize=True)`;

function decode(path) {
	const buf = execFileSync('python', ['-c', DECODE, path], { maxBuffer: 1 << 28 });
	return { width: buf.readUInt32BE(0), height: buf.readUInt32BE(4), data: new Uint8ClampedArray(buf.subarray(8)) };
}

function encode(img, path) {
	execFileSync('python', ['-c', ENCODE, path, String(img.width), String(img.height)], { input: Buffer.from(img.data.buffer) });
}

// edge pixels the removal made partly clear still carry the background's tint: unmix it so no white halo shows
function defringe(src, cut, bg) {
	const d = cut.data;
	for (let i = 0; i < d.length; i += 4) {
		const a = d[i + 3] / 255;
		if (a <= 0 || d[i + 3] === src.data[i + 3]) continue;
		for (let c = 0; c < 3; c++) d[i + c] = (src.data[i + c] - bg[c] * (1 - a)) / a;
	}
	return cut;
}

// one-color marks in the plate's own color vanish on it: keep them on a white disc, like the district circle badges
const ON_DISC = new Set(['king-city', 'gilroy', 'santa-teresa']);
const DISC_MARGIN = 1.04;

function contentCenter(cut) {
	let n = 0, x0 = Infinity, x1 = -1, y0 = Infinity, y1 = -1;
	for (let p = 0; p < cut.width * cut.height; p++) {
		if (cut.data[p * 4 + 3] < 16) continue;
		const x = p % cut.width, y = Math.floor(p / cut.width);
		x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
		n++;
	}
	return n ? [(x0 + x1) / 2, (y0 + y1) / 2] : [cut.width / 2, cut.height / 2];
}

function discRadius(cut, cx, cy) {
	let r = 0;
	for (let p = 0; p < cut.width * cut.height; p++) {
		if (cut.data[p * 4 + 3] >= 16) r = Math.max(r, Math.hypot(p % cut.width + 0.5 - cx, Math.floor(p / cut.width) + 0.5 - cy));
	}
	return r * DISC_MARGIN;
}

// the original pixels (white parts kept) on the smallest white circle that holds the cut-out mark
function whiteDisc(src, cut) {
	const [cx, cy] = contentCenter(cut);
	const r = discRadius(cut, cx, cy);
	const side = Math.ceil(2 * r) + 2, ox = side / 2 - cx, oy = side / 2 - cy;
	const out = { width: side, height: side, data: new Uint8ClampedArray(side * side * 4) };
	for (let p = 0; p < side * side; p++) {
		const x = p % side, y = Math.floor(p / side);
		const sx = Math.floor(x - ox), sy = Math.floor(y - oy);
		const inside = sx >= 0 && sy >= 0 && sx < src.width && sy < src.height;
		for (let c = 0; c < 3; c++) out.data[p * 4 + c] = inside ? src.data[(sy * src.width + sx) * 4 + c] : 255;
		out.data[p * 4 + 3] = Math.round(255 * Math.min(1, Math.max(0, r - Math.hypot(x + 0.5 - side / 2, y + 0.5 - side / 2) + 0.5)));
	}
	return out;
}

function prepare(id, file) {
	const src = decode(`${SRC}/${file}`);
	const bg = classifyBackground(src);
	let cut = bg.kind === 'solid' && bg.color ? defringe(src, removeBackground(src, bg.color), bg.color) : src;
	if (ON_DISC.has(id)) cut = whiteDisc(src, cut);
	encode(trimAndSquare(cut, SIZE), `${OUT}/${id}.png`);
	console.log(`${id}: ${src.width}x${src.height}, background ${bg.kind}${ON_DISC.has(id) ? ', on a white disc' : ''}`);
}

mkdirSync(OUT, { recursive: true });
for (const [id, file] of Object.entries(SOURCES)) prepare(id, file);
