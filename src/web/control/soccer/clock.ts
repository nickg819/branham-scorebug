import { isTimed, periodOf, shownSoccerClock } from '../../../shared/soccer/rules';
import type { SoccerState } from '../../../shared/types';
import { button, card, h, label, nameBy, row, type ClockPanel, type Post } from '../dom';
import { field } from '../field';
import { checkSoccerClock } from '../validate';
import { periodOptions } from './view';

const NUDGES: [number, string][] = [[-60000, '-1m'], [-1000, '-1s'], [1000, '+1s'], [60000, '+1m']];

// the dropdown is rebuilt only when the period list changes, so an open list is left alone otherwise
function periodSelect(post: Post): { root: HTMLSelectElement; update(s: SoccerState): void } {
	const root = h('select', 'persel');
	let key = '';
	root.addEventListener('change', () => post({ type: 'setPeriod', id: root.value }));
	return {
		root,
		update(s) {
			const opts = periodOptions(s.rules);
			const next = opts.map(([id]) => id).join(' ');
			if (next !== key) root.replaceChildren(...opts.map(([id, text]) => new Option(text, id)));
			key = next;
			root.value = s.period;
		},
	};
}

interface ClockParts { face: HTMLElement; run: HTMLButtonElement; per: HTMLSelectElement }

// the card's rows; enable switches the controls that only work in timed periods
function clockCard(post: Post, { face, run, per }: ClockParts): { root: HTMLElement; enable(on: boolean): void } {
	const nudges = NUDGES.map(([ms, text]) => button(text, () => post({ type: 'clockNudge', ms })));
	const set = field('23:41', checkSoccerClock, (ms) => post({ type: 'clockSet', ms }), 'text');
	const setLbl = label('Set clock');
	const perLbl = label('Period');
	nameBy(set.input, setLbl);
	nameBy(per, perLbl);
	const root = card(
		'Clock and period',
		row(face, run, h('span', 'steps', ...nudges)),
		row(setLbl, set.root),
		row(perLbl, per),
		row(h('span', 'lbl'), button('Next period', () => post({ type: 'period', step: 1 })), button('Final', () => post({ type: 'final' }))),
	);
	return {
		root,
		enable(on) {
			[run, ...nudges].forEach((b) => { b.disabled = !on; });
			set.enable(on);
		},
	};
}

export function soccerClockPanel(post: Post): ClockPanel<SoccerState> {
	let state: SoccerState | null = null;
	const face = h('span', 'clockface', '0:00');
	const run = button('Start', () => post({ type: 'clockToggle' }), 'go');
	const per = periodSelect(post);
	const controls = clockCard(post, { face, run, per: per.root });
	const tick = (now: number): void => {
		if (!state) return;
		const p = periodOf(state);
		face.textContent = isTimed(p) ? shownSoccerClock(state.clock, now) : p.label;
	};
	return {
		root: controls.root,
		tick,
		update(s) {
			state = s;
			const running = s.clock.runningSince !== null;
			run.textContent = running ? 'Stop' : 'Start';
			run.classList.toggle('stop', running);
			controls.enable(isTimed(periodOf(s)));
			per.update(s);
		},
	};
}
