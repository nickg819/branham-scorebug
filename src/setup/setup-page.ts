import { must } from '../web/bug/anim';
import { downloadCard } from './page/download';
import { gameCard } from './page/game-card';
import { pngResult } from './page/image';
import { initialModel } from './page/model';
import { bugPreview } from './page/preview';
import { teamCard } from './page/team-card';

// Game setup page: everything stays in this browser; the only output is the downloaded game pack.
const PREVIEW_MS = 100;
const WEIGHTS = [500, 600, 700, 800];
const BRANHAM_LOGO = 'js/branham.png'; // copied from the plugin's default pack by the build

const model = initialModel();
const form = must<HTMLFormElement>('#setup');
const side = must('#side');
const preview = bugPreview();
let timer = 0;

function redraw(): void {
	preview.update(model);
	download.update(model);
}

// notes update at once; the preview waits until typing pauses
function changed(): void {
	cards.forEach((c) => c.refresh());
	window.clearTimeout(timer);
	timer = window.setTimeout(redraw, PREVIEW_MS);
}

const home = teamCard('home', model.teams.home, null, changed);
const away = teamCard('away', model.teams.away, { color: () => model.teams.home.info.color, name: "Branham's color" }, changed);
const cards = [away, home];
const download = downloadCard(form, () => away.reloadRemembered());

async function loadBranhamLogo(): Promise<void> {
	try {
		const res = await fetch(BRANHAM_LOGO);
		if (!res.ok) throw new Error(`${res.status}`);
		home.setLogo(pngResult(new Uint8Array(await res.arrayBuffer())));
	} catch (err) {
		console.warn('setup: Branham logo not loaded', err);
	}
}

form.addEventListener('submit', (e) => e.preventDefault());

// a file dropped outside a logo panel must not open in the tab and lose the setup
for (const type of ['dragover', 'drop'] as const) {
	window.addEventListener(type, (e) => {
		if (e.defaultPrevented) return; // a logo panel took it
		e.preventDefault();
		if (e.dataTransfer) e.dataTransfer.dropEffect = 'none';
	});
}
form.append(away.root, home.root, gameCard(model.game, changed));
side.append(preview.root, download.root, preview.keysRoot);

// fonts first, so names in the preview are fitted with the real font
Promise.all(WEIGHTS.map((w) => document.fonts.load(`${w} 40px "Barlow Condensed"`)))
	.catch((err: unknown) => console.error('setup: fonts failed to load', err))
	.then(loadBranhamLogo)
	.finally(redraw);
