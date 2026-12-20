import type { GameState, HubMessage } from '../shared/types';
import { must } from './bug/anim';
import { Bug, mountBug } from './bug/bug';
import { connect } from './client';
import { PageFlow, reconcile } from './bug/flow';

const SHINE_MS = 25000;
const CLOCK_MS = 100;
const WEIGHTS = [500, 600, 700, 800];

const stage = must('#stage');
const flow = new PageFlow();
let bug: Bug | null = null;
let state: GameState | null = null;
let frozenAt: number | null = null; // hub down: the clock holds its last frame
let now: () => number = Date.now; // hub-corrected once connected

// first state mounts the bug with its entrance; later ones only redraw (no entrance on reconnect)
function onState(s: GameState): void {
	const { first, events } = flow.state();
	state = s;
	frozenAt = null;
	if (!bug || bug.design !== s.design) {
		bug?.destroy();
		bug = mountBug(stage, s, { animate: first });
	}
	const b = bug;
	b.render(s, now());
	events.forEach((e) => b.play(e, s));
	const fix = first ? null : reconcile(s.visible, b.onScreen);
	if (fix === 'enter') b.enter();
	else if (fix === 'exit') b.exit();
}

function onMessage(m: HubMessage): void {
	if (m.kind === 'state') onState(m.state);
	else flow.event(m.event);
}

function onStatus(up: boolean): void {
	if (up) return;
	flow.drop();
	if (frozenAt === null && state) frozenAt = now();
}

function start(): void {
	now = connect(onMessage, onStatus).now;
	window.setInterval(() => bug?.tick(frozenAt ?? now()), CLOCK_MS);
	window.setInterval(() => {
		if (state?.visible) bug?.shine();
	}, SHINE_MS);
}

// OBS fires this when the source is shown in a scene
window.addEventListener('obsSourceVisibleChanged', (e) => {
	const detail = (e as CustomEvent<{ visible?: boolean } | undefined>).detail;
	if (detail?.visible && state?.visible) bug?.enter();
});

// fonts first, so names are fitted and the entrance never swaps fonts mid-play
Promise.all(WEIGHTS.map((w) => document.fonts.load(`${w} 40px "Barlow Condensed"`)))
	.catch((err: unknown) => console.error('scorebug: fonts failed to load', err))
	.finally(start);
