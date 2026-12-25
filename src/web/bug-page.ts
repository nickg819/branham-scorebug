import type { GameState, HubMessage } from '../shared/types';
import { must } from './bug/anim';
import { type ScoreBug, mountBug } from './bug/bug';
import { connect } from './client';
import { PageFlow, reconcile } from './bug/flow';
import { playHorn } from './bug/horn';
import { loadFonts } from './fonts';
import { ShowLayer } from './show/layer';
import { WinterTheme } from './bug/winter';

const SHINE_MS = 25000;
const CLOCK_MS = 100;

const stage = must('#stage');
const flow = new PageFlow();
const show = new ShowLayer(stage);
const winter = new WinterTheme();
let bug: ScoreBug | null = null;
let state: GameState | null = null;
let frozenAt: number | null = null; // hub down: the clock holds its last frame
let now: () => number = Date.now; // hub-corrected once connected

// first state mounts the bug with its entrance; later ones only redraw (no entrance on reconnect).
// Every state drains the pending events, so none replay after a sport switch.
function onState(s: GameState): void {
	const { first, events } = flow.state();
	state = s;
	frozenAt = null;
	if (!bug || bug.sport !== s.sport || bug.design !== s.design) {
		bug?.destroy();
		bug = mountBug(stage, s, { animate: first });
	}
	const b = bug;
	b.render(s, now());
	winter.apply(s.show.winter ? b.root : null);
	show.render(s, now());
	events.forEach((e) => b.play(e, s));
	const fix = first ? null : reconcile(s.visible, b.onScreen);
	if (fix === 'enter') b.enter();
	else if (fix === 'exit') b.exit();
}

function onMessage(m: HubMessage): void {
	if (m.kind === 'event' && m.event.type === 'horn') void playHorn();
	else if (m.kind === 'event') flow.event(m.event);
	else onState(m.state);
}

function onStatus(up: boolean): void {
	if (up) return;
	flow.drop();
	if (frozenAt === null && state) frozenAt = now();
}

function start(): void {
	now = connect(onMessage, onStatus).now;
	window.setInterval(() => {
		bug?.tick(frozenAt ?? now());
		show.tick(frozenAt ?? now());
	}, CLOCK_MS);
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
void loadFonts('scorebug').then(start);
