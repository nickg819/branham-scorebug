import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { fitToCircle, type RGBAImage } from '../../src/setup/logo';
import type { Decoded } from '../../src/setup/page/image';
import type { LogoResult, TeamDraft } from '../../src/setup/page/model';

// no DOM in these tests: the panel only builds elements and sets fields on them
class FakeElement {
	append(): void {}
	replaceChildren(): void {}
	addEventListener(): void {}
	setAttribute(): void {}
	removeAttribute(): void {}
}

const decoding = new Map<string, (d: Decoded) => void>();
let saved: RGBAImage[] = []; // what toPng was given; a result's first byte is its place here

vi.mock('../../src/setup/page/image', () => ({
	decodeFile: (f: File) => new Promise<Decoded>((resolve) => decoding.set(f.name, resolve)),
	classify: () => ({ kind: 'transparent', color: null }),
	defaultRemove: () => false,
	cleanLogo: (img: RGBAImage) => fitToCircle(img, 32),
	revoke: () => undefined,
	toPng: async (img: RGBAImage): Promise<LogoResult> => {
		saved.push(img);
		return { bytes: new Uint8Array([saved.length - 1]), url: `blob:${saved.length}` };
	},
}));

const square = (v: number): RGBAImage => ({ width: 8, height: 8, data: new Uint8ClampedArray(256).fill(255).map((x, i) => (i % 4 === 3 ? x : v)) });
const decoded = (img: RGBAImage): Decoded => ({ img, svg: false, originalUrl: 'blob:original' });
const file = (name: string): File => new File([], name);
const settle = (): Promise<void> => new Promise((r) => setTimeout(r, 5));

const at = (img: RGBAImage, x: number, y: number): number[] => [...img.data.slice((y * 32 + x) * 4, (y * 32 + x) * 4 + 3)];
const circleOf = (r: LogoResult): number[] => at(saved[r.bytes[0]], 16, 1);
const markOf = (r: LogoResult): number[] => at(saved[r.bytes[0]], 16, 16);

async function panelWithWhiteLogo(): Promise<{ info: TeamDraft['info']; shown: LogoResult[]; panel: import('../../src/setup/page/logo-panel').LogoPanel }> {
	const { logoPanel } = await import('../../src/setup/page/logo-panel');
	const info = { name: 'X', short: 'X', color: '#b01018', dark: '#61090d', accent: '#003048', logo: null };
	const shown: LogoResult[] = [];
	const panel = logoPanel(info, { onMark: () => undefined, onLogo: (r) => { if (r) shown.push(r); } });
	void panel.load(file('old'));
	decoding.get('old')?.(decoded(square(255)));
	await settle();
	return { info, shown, panel };
}

describe('logo panel circle', () => {
	beforeAll(() => vi.stubGlobal('document', { createElement: () => new FakeElement() }));
	afterAll(() => vi.unstubAllGlobals());
	beforeEach(() => { saved = []; decoding.clear(); });

	it('paints a white logo again when the accent changes', async () => {
		const { info, shown, panel } = await panelWithWhiteLogo();
		expect(circleOf(shown[0])).toEqual([0, 48, 72]);
		info.accent = '#5a0a5a';
		panel.recolor();
		await settle();
		expect(circleOf(shown[shown.length - 1])).toEqual([90, 10, 90]);
	});

	it.each([['white', 250, [90, 10, 90]], ['dark', 20, [255, 255, 255]]])('keeps a new %s upload when the colors change while it is read', async (_n, v, circle) => {
		const { info, shown, panel } = await panelWithWhiteLogo();
		void panel.load(file('new'));
		info.accent = '#5a0a5a';
		panel.recolor();
		decoding.get('new')?.(decoded(square(v)));
		await settle();
		const last = shown[shown.length - 1];
		expect(markOf(last)).toEqual([v, v, v]);
		expect(circleOf(last)).toEqual(circle);
	});
});
