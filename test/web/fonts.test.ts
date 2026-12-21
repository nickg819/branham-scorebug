import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { loadFonts } from '../../src/web/fonts';

interface FakeLink { href: string; onload?: () => void; cloneNode(): FakeLink; remove(): void; after(n: FakeLink): void }

// a page with one fonts.css link, whose fonts fail for the first `failures` attempts
function page(failures: number) {
	const links: FakeLink[] = [];
	let attempts = 0;
	const link = (href: string): FakeLink => ({
		href,
		cloneNode: () => link(href),
		remove() { links.splice(links.indexOf(this), 1); },
		after(n) { links.push(n); n.onload?.(); },
	});
	links.push(link('http://x/static/fonts/fonts.css'));
	const load = vi.fn(async (font: string) => {
		if (font.startsWith('500')) attempts++;
		if (font.startsWith('700') && attempts <= failures) throw new Error('reset');
	});
	vi.stubGlobal('document', { fonts: { load }, querySelector: () => links[0] ?? null });
	return { links, attempts: () => attempts };
}

describe('loadFonts', () => {
	const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
	beforeEach(() => { vi.useFakeTimers(); error.mockClear(); });
	afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

	const run = async (): Promise<void> => {
		const done = loadFonts('bug');
		await vi.runAllTimersAsync();
		await done;
	};

	it('leaves the stylesheet alone when every weight loads', async () => {
		const p = page(0);
		await run();
		expect(p.links.map((l) => l.href)).toEqual(['http://x/static/fonts/fonts.css']);
		expect(p.attempts()).toBe(1);
	});

	it('swaps in a fresh stylesheet after a failure and stops once the fonts load', async () => {
		const p = page(2);
		await run();
		expect(p.links.map((l) => l.href)).toEqual(['http://x/static/fonts/fonts.css?retry=2']);
		expect(error).not.toHaveBeenCalled();
	});

	it('gives up after four tries, logs it and still resolves', async () => {
		const p = page(99);
		await run();
		expect(p.attempts()).toBe(4);
		expect(error).toHaveBeenCalledOnce();
	});
});
