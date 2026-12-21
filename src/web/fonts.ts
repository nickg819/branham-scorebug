const WEIGHTS = [500, 600, 700, 800];
const TRIES = 4;
const RETRY_MS = 400;

const wait = (ms: number): Promise<void> => new Promise((done) => { setTimeout(done, ms); });

const loadAll = async (): Promise<void> => {
	await Promise.all(WEIGHTS.map((w) => document.fonts.load(`${w} 40px "Barlow Condensed"`)));
};

// a font face that failed stays failed, so a retry swaps in a fresh copy of the stylesheet
function relink(n: number): Promise<void> {
	const old = document.querySelector<HTMLLinkElement>('link[href*="fonts.css"]');
	if (!old) return Promise.resolve();
	const next = old.cloneNode() as HTMLLinkElement;
	next.href = `${old.href.split('?')[0]}?retry=${n}`;
	return new Promise((done) => {
		next.onload = () => { old.remove(); done(); };
		next.onerror = () => { next.remove(); done(); };
		old.after(next);
	});
}

// every Barlow Condensed weight the pages use; a failure is retried, then logged, never thrown
export async function loadFonts(tag: string): Promise<void> {
	for (let n = 1; ; n++) {
		try {
			return await loadAll();
		} catch (err) {
			if (n === TRIES) return console.error(`${tag}: fonts failed to load`, err);
			await wait(RETRY_MS);
			await relink(n);
		}
	}
}
