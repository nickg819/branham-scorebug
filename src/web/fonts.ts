const WEIGHTS = [500, 600, 700, 800];

// every Barlow Condensed weight the pages use; a failure is logged, never thrown
export function loadFonts(tag: string): Promise<void> {
	return Promise.all(WEIGHTS.map((w) => document.fonts.load(`${w} 40px "Barlow Condensed"`)))
		.then(() => undefined, (err: unknown) => console.error(`${tag}: fonts failed to load`, err));
}
