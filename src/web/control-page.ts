import type { Action, GameState, HubMessage, Sport } from '../shared/types';
import { connect } from './client';
import { h } from './control/dom';
import { packBanner } from './control/pack';
import { panelsFor } from './control/panels';
import { ZONES, zoneOf, type PanelSet, type Zone } from './control/panelset';

const CLOCK_MS = 100;

const status = h('p', 'status', 'Reconnecting...');
const found = document.getElementById('app');
if (!found) throw new Error('scorebug: missing #app');
const app: HTMLElement = found;

// the cards are built once per sport; later state messages only update values
let post: (a: Action) => void = () => undefined;
const act = (a: Action): void => {
	if (a.type === 'resetGame' || a.type === 'loadPack') set?.panels.forEach((p) => p.newGame?.());
	post(a);
};
const banner = packBanner(act);
app.append(h('header', 'bar', h('h1', '', 'Scorebug Control'), status), banner.root);

let set: PanelSet | null = null;
let state: GameState | null = null;
let up = false;
let now: () => number = Date.now;

const board = h('div', 'board');
const zones = new Map<Zone, HTMLElement>(ZONES.map((z) => [z, h('div', `zone z-${z}`)]));
board.append(...zones.values());
app.append(board);

function panelsForSport(sport: Sport): PanelSet {
	if (set?.sport === sport) return set;
	set?.panels.forEach((p) => p.root.remove());
	const next = panelsFor(sport, act);
	for (const p of next.panels) zones.get(zoneOf(p.root))?.append(p.root);
	board.dataset.sport = sport;
	set = next;
	return next;
}

function showStatus(): void {
	status.textContent = up ? 'Connected' : 'Reconnecting...';
	status.classList.toggle('down', !up);
}

function onMessage(m: HubMessage): void {
	if (m.kind !== 'state') return;
	const s = m.state;
	const cards = panelsForSport(s.sport);
	state = s;
	cards.panels.forEach((p) => p.update(s));
	banner.update(m.meta, s.sport);
	cards.clock?.tick(now());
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
	if (state) set?.clock?.tick(now());
}, CLOCK_MS);
