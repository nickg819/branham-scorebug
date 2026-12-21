import { readFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import type { RGBAImage } from '../../src/setup/logo';

function paeth(a: number, b: number, c: number): number {
	const p = a + b - c;
	const [pa, pb, pc] = [Math.abs(p - a), Math.abs(p - b), Math.abs(p - c)];
	if (pa <= pb && pa <= pc) return a;
	return pb <= pc ? b : c;
}

function unfilter(raw: Uint8Array, width: number, height: number): Uint8ClampedArray {
	const row = width * 4;
	const out = new Uint8ClampedArray(row * height);
	for (let y = 0; y < height; y++) {
		const type = raw[y * (row + 1)];
		for (let i = 0; i < row; i++) {
			const a = i >= 4 ? out[y * row + i - 4] : 0;
			const b = y ? out[(y - 1) * row + i] : 0;
			const c = y && i >= 4 ? out[(y - 1) * row + i - 4] : 0;
			const guess = [0, a, b, (a + b) >> 1, paeth(a, b, c)][type];
			out[y * row + i] = (raw[y * (row + 1) + 1 + i] + guess) & 255;
		}
	}
	return out;
}

// the repo's logos only: 8-bit RGBA, not interlaced
export function readPng(path: string): RGBAImage {
	const file = readFileSync(path);
	const [width, height] = [file.readUInt32BE(16), file.readUInt32BE(20)];
	if (file[24] !== 8 || file[25] !== 6 || file[28] !== 0) throw new Error(`${path} is not a plain RGBA PNG`);
	const parts: Buffer[] = [];
	for (let at = 8; at < file.length; at += file.readUInt32BE(at) + 12) {
		if (file.toString('latin1', at + 4, at + 8) === 'IDAT') parts.push(file.subarray(at + 8, at + 8 + file.readUInt32BE(at)));
	}
	return { width, height, data: unfilter(inflateSync(Buffer.concat(parts)), width, height) };
}
