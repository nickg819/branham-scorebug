import type { Action, BasketballState, HubMessage } from '../shared/types';
import { connect } from './client';
import { clockPanel } from './control/clock';
import { h, type Panel } from './control/dom';
import { foulsPanel, resetPanel } from './control/game';
import { notePanel } from './control/note';
import { packBanner } from './control/pack';
import { settingsPanel } from './control/settings';
import { teamCard } from './control/teamcard';
import { topPanel } from './control/top';

const CLOCK_MS = 100;

const status = h('p', 'status', 'Reconnecting...');
const app = document.getElementById('app');
if (!app) throw new Error('scorebug: missing #app');

// the page is built once; later state messages only update values
let post: (a: Action) => void = () => undefined;
const act = (a: Action): void => post(a);
const banner = packBanner(act);
const clock = clockPanel(act);
const panels: Panel[] = [
	topPanel(act), clock, teamCard('away', act), teamCard('home', act),
	foulsPanel(act), notePanel(act), settingsPanel(act), resetPanel(act),
];
app.append(h('h1', '', 'Scorebug Control'), status, banner.root, ...panels.map((p) => p.root));

let state: BasketballState | null = null;
let up = false;
let now: () => number = Date.now;

function showStatus(): void {
	status.textContent = up ? 'Connected' : 'Reconnecting...';
	status.classList.toggle('down', !up);
}

function onMessage(m: HubMessage): void {
	if (m.kind !== 'state' || m.state.sport !== 'basketball') return; // the soccer panel comes later
	const s = m.state;
	state = s;
	panels.forEach((p) => p.update(s));
	banner.update(m.meta);
	clock.tick(now());
	up = true;
	showStatus();
}

function onStatus(ok: boolean): void {
	up = ok;
	showStatus();
}

const client = connect(onMessage, onStatus);
post = (a) => void client.post(a);
now = client.now;
window.setInterval(() => {
	if (state) clock.tick(now());
}, CLOCK_MS);
