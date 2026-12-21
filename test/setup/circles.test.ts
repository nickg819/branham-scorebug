import { describe, expect, it } from 'vitest';
import { circleFor, toRgb } from '../../src/setup/colors';
import { fitToCircle, isMostlyLight, isRoundBadge, paintCircle, type RGBAImage } from '../../src/setup/logo';
import { presetLogoPath, presetTeam, PRESETS, type Preset } from '../../src/setup/opponents';
import { readPng } from './png';

const HOME = 'com.branham.scorebug.sdPlugin/static/default/logos/home.png';
const marks = new Map(PRESETS.map((p) => [p.id, readPng(`site/${presetLogoPath(p)}`)]));

const markOf = (p: Preset): RGBAImage => {
	const m = marks.get(p.id);
	if (!m) throw new Error(p.id);
	return m;
};
const circleOf = (p: Preset): string => circleFor({ light: isMostlyLight(markOf(p)), fixed: p.circle }, presetTeam(p)).color;
const painted = (p: Preset): RGBAImage => paintCircle(markOf(p), toRgb(circleOf(p)));

// first and last solid pixel of the middle row and the middle column
function diameter(img: RGBAImage): [number, number] {
	const solid = (x: number, y: number): boolean => img.data[(y * img.width + x) * 4 + 3] >= 128;
	const all = Array.from({ length: img.width }, (_, i) => i);
	const mid = img.width / 2;
	return [all.filter((i) => solid(i, mid)).length, all.filter((i) => solid(mid, i)).length];
}

describe('preset logos', () => {
	it.each(PRESETS)('$id sits on a full circle, the same size for every school', (p) => {
		expect(diameter(painted(p))).toEqual([512, 512]);
		expect(isRoundBadge(painted(p))).toBe(true);
	});

	it.each(PRESETS)('$id stays inside the circle and is not scaled again by the page', (p) => {
		const m = markOf(p);
		let past = 0;
		for (let i = 0; i < 512 * 512; i++) {
			if (m.data[i * 4 + 3] >= 128 && Math.hypot((i % 512) - 255.5, Math.floor(i / 512) - 255.5) > 256) past++;
		}
		expect(past).toBe(0);
		expect(fitToCircle(m).data).toEqual(m.data);
	});

	it('uses a colored circle only for Overfelt (white logo) and Leigh (its own green)', () => {
		const colored = PRESETS.filter((p) => circleOf(p) !== '#ffffff').map((p) => [p.id, circleOf(p)]);
		expect(colored).toEqual([['leigh', '#002a18'], ['overfelt', '#003048']]);
	});

	it("Branham's default logo is on the same circle", () => {
		const home = readPng(HOME);
		expect(diameter(home)).toEqual([512, 512]);
		expect(isRoundBadge(home)).toBe(true);
	});
});

describe('circleFor', () => {
	const light = { light: true };
	const team = { accent: '#003048', dark: '#61090d', color: '#b01018' };

	it('is white for a logo that is not mostly white', () => {
		expect(circleFor({ light: false }, team)).toEqual({ color: '#ffffff', reads: true });
	});
	it('takes the accent, then the dark shade, then the main color, by what a white logo reads on', () => {
		expect(circleFor(light, team).color).toBe('#003048');
		expect(circleFor(light, { ...team, accent: '#ffffff' }).color).toBe('#61090d');
		expect(circleFor(light, { ...team, accent: '#ffffff', dark: '#f8d000' }).color).toBe('#b01018');
	});
	it('picks the darkest and says so when no color reads', () => {
		expect(circleFor(light, { accent: '#ffffff', dark: '#dddddd', color: '#eeeeee' })).toEqual({ color: '#dddddd', reads: false });
	});
	it('keeps a fixed color whatever the logo and the team colors are', () => {
		for (const l of [true, false]) expect(circleFor({ light: l, fixed: '#002a18' }, team)).toEqual({ color: '#002a18', reads: true });
	});
	it('follows an accent change, and the mark stays the same', () => {
		const mark = fitToCircle({ width: 2, height: 1, data: new Uint8ClampedArray(8).fill(255) }, 64);
		const at = (accent: string, y: number): number[] => {
			const img = paintCircle(mark, toRgb(circleFor({ light: isMostlyLight(mark) }, { ...team, accent }).color));
			return [...img.data.slice((y * 64 + 32) * 4, (y * 64 + 32) * 4 + 3)];
		};
		expect([at('#003048', 4), at('#5a0a5a', 4)]).toEqual([[0, 48, 72], [90, 10, 90]]);
		expect([at('#003048', 32), at('#5a0a5a', 32)]).toEqual([[255, 255, 255], [255, 255, 255]]);
	});
});
