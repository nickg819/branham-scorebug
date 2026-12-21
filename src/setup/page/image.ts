import { classifyBackground, fitToCircle, removeBackground, roundedBadge, type BackgroundKind, type RGBAImage } from '../logo';
import type { LogoResult } from './model';

const MAX_SIDE = 1024;

export interface Decoded {
	img: RGBAImage;
	svg: boolean;
	originalUrl: string; // object URL of the file as picked; the caller revokes it
}

export interface CleanOptions {
	remove: boolean;
	tolerance: number;
	badge: boolean;
}

export type Background = ReturnType<typeof classifyBackground>;

function canvas(w: number, h: number): { c: HTMLCanvasElement; g: CanvasRenderingContext2D } {
	const c = document.createElement('canvas');
	c.width = w;
	c.height = h;
	const g = c.getContext('2d', { willReadFrequently: true });
	if (!g) throw new Error('This browser cannot draw images.');
	return { c, g };
}

// raster files are only scaled down; SVG has no fixed size, so it is drawn at the full working size
function drawSize(el: HTMLImageElement, svg: boolean): [number, number] {
	const w = el.naturalWidth || MAX_SIDE, h = el.naturalHeight || MAX_SIDE;
	const k = svg ? MAX_SIDE / Math.max(w, h) : Math.min(1, MAX_SIDE / Math.max(w, h));
	return [Math.max(1, Math.round(w * k)), Math.max(1, Math.round(h * k))];
}

export async function decodeFile(file: File): Promise<Decoded> {
	const svg = file.type === 'image/svg+xml' || /\.svg$/i.test(file.name);
	const originalUrl = URL.createObjectURL(file);
	try {
		const el = new Image();
		el.src = originalUrl;
		await el.decode();
		const [w, h] = drawSize(el, svg);
		const { g } = canvas(w, h);
		g.drawImage(el, 0, 0, w, h);
		return { img: { width: w, height: h, data: g.getImageData(0, 0, w, h).data }, svg, originalUrl };
	} catch (err) {
		URL.revokeObjectURL(originalUrl);
		throw err;
	}
}

export const classify = (img: RGBAImage): Background => classifyBackground(img);

export const defaultRemove = (kind: BackgroundKind): boolean => kind === 'solid';

// the mark sized for the circle; the circle itself is painted later, in the team's current colors
export function cleanLogo(src: RGBAImage, bg: Background, o: CleanOptions): RGBAImage {
	const cut = o.remove && bg.color ? removeBackground(src, bg.color, o.tolerance) : src;
	return fitToCircle(o.badge ? roundedBadge(cut) : cut);
}

export function toPng(img: RGBAImage): Promise<LogoResult> {
	const { c, g } = canvas(img.width, img.height);
	g.putImageData(new ImageData(new Uint8ClampedArray(img.data), img.width, img.height), 0, 0);
	return new Promise((resolve, reject) => {
		c.toBlob((blob) => {
			if (!blob) return reject(new Error('The logo could not be saved as PNG.'));
			blob.arrayBuffer().then((buf) => resolve({ bytes: new Uint8Array(buf), url: URL.createObjectURL(blob) }), reject);
		}, 'image/png');
	});
}

// slice() copies into a plain ArrayBuffer, which Blob requires
export const blobOf = (bytes: Uint8Array, type: string): Blob => new Blob([bytes.slice()], { type });

// a PNG already prepared (Branham's logo, a remembered opponent)
export function pngResult(bytes: Uint8Array): LogoResult {
	return { bytes, url: URL.createObjectURL(blobOf(bytes, 'image/png')) };
}

export function revoke(r: { url: string } | null): void {
	if (r) URL.revokeObjectURL(r.url);
}

export function bytesToDataUrl(bytes: Uint8Array): string {
	let bin = '';
	for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
	return `data:image/png;base64,${btoa(bin)}`;
}

export function dataUrlToBytes(url: string): Uint8Array {
	const bin = atob(url.slice(url.indexOf(',') + 1));
	return Uint8Array.from(bin, (ch) => ch.charCodeAt(0));
}

const SPONSOR_SIDE = 480;

// a sponsor's logo as picked, scaled to fit SPONSOR_SIDE; no background is removed, since it sits on white
export async function sponsorPng(file: File): Promise<Uint8Array> {
	const { img, originalUrl } = await decodeFile(file);
	URL.revokeObjectURL(originalUrl);
	const k = Math.min(1, SPONSOR_SIDE / Math.max(img.width, img.height));
	const full = canvas(img.width, img.height);
	full.g.putImageData(new ImageData(new Uint8ClampedArray(img.data), img.width, img.height), 0, 0);
	const small = canvas(Math.max(1, Math.round(img.width * k)), Math.max(1, Math.round(img.height * k)));
	small.g.drawImage(full.c, 0, 0, small.c.width, small.c.height);
	const res = await toPng(rgba(small.g, small.c.width, small.c.height));
	URL.revokeObjectURL(res.url);
	return res.bytes;
}

const rgba = (g: CanvasRenderingContext2D, w: number, h: number): RGBAImage => ({ width: w, height: h, data: g.getImageData(0, 0, w, h).data });
