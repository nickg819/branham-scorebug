import { periodLabel, shownClock } from '../../shared/rules';
import type { BasketballState } from '../../shared/types';
import { button, card, h, label, nameBy, row, type Panel, type Post } from './dom';
import { field } from './field';
import { checkClock } from './validate';

export interface ClockPanel extends Panel {
	tick(now: number): void;
}

export function clockPanel(post: Post): ClockPanel {
	let state: BasketballState | null = null;
	const face = h('span', 'clockface', '0:00');
	const run = button('Start', () => post({ type: 'clockToggle' }), 'go');
	const set = field('8:00', checkClock, (ms) => post({ type: 'clockSet', ms }), 'text');
	const per = h('span', 'perface');
	const nudge = (ms: number, text: string): HTMLButtonElement => button(text, () => post({ type: 'clockNudge', ms }));
	const setLbl = label('Set clock');
	nameBy(set.input, setLbl);
	const root = card(
		'Clock and period',
		row(face, run, nudge(-1000, '-1s'), nudge(1000, '+1s')),
		row(setLbl, set.root),
		row(label('Period'), button('<', () => post({ type: 'period', step: -1 })), per, button('Next >', () => post({ type: 'period', step: 1 }))),
	);
	const tick = (now: number): void => {
		if (state) face.textContent = shownClock(state.clock, now);
	};
	return {
		root,
		tick,
		update(s) {
			state = s;
			const running = s.clock.runningSince !== null;
			run.textContent = running ? 'Stop' : 'Start';
			run.classList.toggle('stop', running);
			per.textContent = periodLabel(s.period, s.rules.periods, true);
		},
	};
}
