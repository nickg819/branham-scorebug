import type { CardLayouts } from '../shared/layout';
import type { Action, GameState, HubMessage, Sport } from '../shared/types';
import { connect } from './client';
import { arrangeBar } from './control/arrangebar';
import { createBoard } from './control/board';
import { h } from './control/dom';
import { packBanner } from './control/pack';
import { panelsFor } from './control/panels';
import type { PanelSet } from './control/panelset';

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

let set: PanelSet | null = null;
let state: GameState | null = null;
let up = false;
let now: () => number = Date.now;

const board = createBoard((view, columns) => {
	if (!set) return;
	movedAt = Date.now();
	post({ type: 'layout', sport: set.sport, view, columns });
});
const tools = arrangeBar((on) => board.setArranging(on), () => board.reset());
app.append(h('header', 'bar', h('h1', '', 'Scorebug Control'), tools, status), banner.root, board.root);

// the hub sends the layout with every message. Only a changed one counts, and none right after a move made here: the
// messages on their way still have the layout from before it
const SETTLE_MS = 1000;
let movedAt = 0;
let seenLayout: string | null = null;
function showLayout(saved: CardLayouts | undefined): void {
	const text = JSON.stringify(saved ?? {});
	if (text === seenLayout || Date.now() - movedAt < SETTLE_MS) return;
	seenLayout = text;
	board.setSaved(saved);
}

function panelsForSport(sport: Sport, saved: CardLayouts | undefined): PanelSet {
	if (set?.sport === sport) return set;
	const next = panelsFor(sport, act);
	board.root.dataset.sport = sport;
	board.show(next.panels, saved);
	seenLayout = JSON.stringify(saved ?? {});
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
	const saved = m.meta.layouts[s.sport];
	const cards = panelsForSport(s.sport, saved);
	state = s;
	showLayout(saved);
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
