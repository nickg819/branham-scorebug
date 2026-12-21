// One-time local tool: builds site/opponents/logos/<id>.png and Branham's default logo from the originals.
// The opponent originals are not in the repo. Preset files are transparent marks sized for the circle (src/setup/logo.ts);
// the setup page paints the circle. Branham's file has its circle, because the hub serves it as is.
// Needs Node 24 (runs .ts by stripping types) and Python with Pillow.
// Run from the repo root: node scripts/prepare-opponent-logos.mjs [opponent-logos dir]
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { classifyBackground, fitToCircle, paintCircle, removeBackground } from '../src/setup/logo.ts';

const SRC = process.argv[2] ?? 'opponent-logos';
const OUT = 'site/opponents/logos';
const BRANHAM = { from: 'mockups/logos/branham-trim.png', to: 'com.branham.scorebug.sdPlugin/static/default/logos/home.png' };
const WHITE = [255, 255, 255];

// used as they are; a white background is found and removed
const WHOLE = {
	'yerba-buena': '_user-examples/3-headdress.jpg',
	soquel: 'soquel/3d7200_fc92f1e0c48d4e60a93191e7b901983e~mv2.png',
	sobrato: 'ann-sobrato/annsobratohs-logo.png',
	'live-oak': 'live-oak/liveoak-logo.png',
	independence: 'independence/indy.png',
	overfelt: 'overfelt/overfelt-logo.png',
	'del-mar': 'del-mar/delmarhs_mascot.png',
	westmont: 'westmont/215947-49a70b1c-c0b7-4111-9d71-5b69cd0af9d3.png',
	milpitas: 'milpitas/header_logo_img_uhg3jdjivqsjfalipek.png',
	'menlo-atherton': 'menlo-atherton/27d4c9e5-a3aa-4595-b9d4-c1c1a6706314.png',
	'piedmont-hills': 'piedmont-hills/piedmont-hills.png',
	'andrew-hill': 'andrew-hill/logo.png',
	watsonville: 'watsonville/nfhs-watsonville.png',
	presentation: 'presentation/maxpreps-presentation.gif',
	'los-altos': 'los-altos/nfhs-los-altos.png',
	'mountain-view': 'mountain-view/header_logo_img_fer16dvi67m09lapopp.png',
	fremont: 'fremont/maxpreps-fremont.gif',
	'los-gatos': 'los-gatos/maxpreps-los-gatos.gif',
};

// cut out by cut-opponent-marks.py
const CUT = ['palo-alto', 'leigh', 'king-city', 'silver-creek', 'pioneer', 'leland', 'willow-glen', 'san-jose', 'gilroy',
	'santa-teresa', 'lincoln', 'christopher', 'hollister', 'archbishop-mitty', 'cupertino', 'hillsdale', 'san-mateo', 'homestead',
	'james-lick', 'monterey', 'oak-grove', 'prospect', 'santa-clara', 'evergreen-valley', 'gunn'];

const DECODE = `import sys
from PIL import Image
im = Image.open(sys.argv[1]).convert('RGBA')
im.thumbnail((1024, 1024), Image.LANCZOS)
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

function wholeMark(file) {
	const src = decode(`${SRC}/${file}`);
	const bg = classifyBackground(src);
	return bg.kind === 'solid' && bg.color ? defringe(src, removeBackground(src, bg.color), bg.color) : src;
}

function writePreset(id, mark) {
	encode(fitToCircle(mark), `${OUT}/${id}.png`);
	console.log(id);
}

const tmp = mkdtempSync(join(tmpdir(), 'opponent-marks-'));
try {
	execFileSync('python', ['scripts/cut-opponent-marks.py', SRC, tmp], { stdio: 'inherit' });
	mkdirSync(OUT, { recursive: true });
	for (const [id, file] of Object.entries(WHOLE)) writePreset(id, wholeMark(file));
	for (const id of CUT) writePreset(id, decode(join(tmp, `${id}.png`)));
	encode(paintCircle(fitToCircle(decode(BRANHAM.from)), WHITE), BRANHAM.to);
} finally {
	rmSync(tmp, { recursive: true, force: true });
}
