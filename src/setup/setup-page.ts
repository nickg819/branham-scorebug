import { must } from '../web/bug/anim';
import { h } from '../web/control/dom';
import { loadFonts } from '../web/fonts';
import { rememberedBroadcast } from './broadcast';
import { broadcastCard } from './page/broadcast-card';
import { downloadCard } from './page/download';
import { gameCards } from './page/game-card';
import { pngResult } from './page/image';
import { initialModel } from './page/model';
import { fetchImage, logoJobs } from './page/pending';
import { bugPreview } from './page/preview';
import { teamCard } from './page/team-card';

// Game setup page: everything stays in this browser; the only output is the downloaded game pack.
const PREVIEW_MS = 100;
const BRANHAM_LOGO = 'js/branham.png'; // copied from the plugin's default pack by the build

const model = { ...initialModel(), broadcast: rememberedBroadcast() };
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

async function loadBranhamLogo(): Promise<boolean> {
	try {
		const res = await fetchImage(BRANHAM_LOGO);
		home.setLogo(pngResult(new Uint8Array(await res.arrayBuffer())));
		return true;
	} catch (err) {
		console.warn('setup: Branham logo not loaded', err);
		return false;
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
const { game, rules } = gameCards(model.game, changed);
form.append(game, away.root, home.root, rules, broadcastCard(model.broadcast, changed));
side.append(preview.root, h('div', 's-below', download.root, preview.keysRoot));

// fonts first, so names in the preview are fitted with the real font
void logoJobs.track(loadFonts('setup').then(loadBranhamLogo)).finally(redraw);
