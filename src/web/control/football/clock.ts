import { periodLabel } from '../../../shared/football/periods';
import { clockView } from '../../../shared/football/view';
import type { FootballState } from '../../../shared/football/types';
import { button, card, h, label, nameBy, row, segmented, type ClockPanel, type Post } from '../dom';
import { field } from '../field';
import { checkCountdown } from '../validate';
import { isTimed, quarterOptions, RC_MODES, rcLine, twoMinuteState } from './view';

const NUDGES: [number, string][] = [[-60000, '-1m'], [-1000, '-1s'], [1000, '+1s'], [60000, '+1m']];

// rebuilt only when the list changes, so an open list is left alone
function quarterSelect(post: Post): { root: HTMLSelectElement; update(s: FootballState): void } {
	const root = h('select', 'persel');
	let key = '';
	let last: FootballState | null = null;
	const show = (s: FootballState): void => {
		const ids = quarterOptions(s);
		if (ids.join(' ') !== key) root.replaceChildren(...ids.map((id) => new Option(periodLabel(id), id)));
		key = ids.join(' ');
		root.value = s.period;
	};
	root.addEventListener('change', () => post({ type: 'setQuarter', id: root.value as FootballState['period'] }));
	root.addEventListener('blur', () => { if (last) show(last); });
	return {
		root,
		update(s) {
			last = s;
			if (document.activeElement !== root) show(s);
		},
	};
}

function runningClockRow(post: Post): { rows: HTMLElement[]; update(s: FootballState, now: number): void } {
	const seg = segmented(RC_MODES, (mode) => post({ type: 'runningClock', mode }));
	const lbl = label('Running clock');
	nameBy(seg.root, lbl);
	const line = h('p', 'hint rc-line');
	line.setAttribute('role', 'status');
	return { rows: [row(lbl, seg.root), line], update(s, now) {
			seg.set(s.rc.mode);
			const text = rcLine(s, now);
			if (line.textContent !== text) line.textContent = text;
		},
	};
}

export function footballClockPanel(post: Post): ClockPanel<FootballState> {
	let state: FootballState | null = null;
	const face = h('span', 'clockface', '0:00');
	const run = button('Start', () => post({ type: 'clockToggle' }), 'go');
	const nudges = NUDGES.map(([ms, text]) => button(text, () => post({ type: 'clockNudge', ms })));
	const set = field('6:42', checkCountdown, (ms) => post({ type: 'clockSet', ms }), 'text');
	const per = quarterSelect(post);
	const next = button('Next period', () => post({ type: 'period', step: 1 }));
	const two = button('Two-minute timeout', () => post({ type: 'twoMinute' }));
	const rc = runningClockRow(post);
	const setLbl = label('Set clock');
	const perLbl = label('Quarter');
	nameBy(set.input, setLbl);
	nameBy(per.root, perLbl);
	const root = card(
		'Clock and quarter',
		row(face, run, h('span', 'steps', ...nudges)),
		row(setLbl, set.root),
		row(perLbl, per.root, next),
		row(h('span', 'lbl'), two),
		...rc.rows,
	);
	const tick = (now: number): void => {
		if (!state) return;
		face.textContent = clockView(state, now).time;
		rc.update(state, now);
	};
	return {
		root,
		tick,
		update(s) {
			state = s;
			const running = s.clock.runningSince !== null;
			run.textContent = running ? 'Stop' : 'Start';
			run.classList.toggle('stop', running);
			[run, ...nudges].forEach((b) => { b.disabled = !isTimed(s); });
			set.enable(isTimed(s));
			const t = twoMinuteState(s);
			two.hidden = !t.show;
			two.disabled = !t.enabled;
			next.disabled = s.period === 'FT';
			per.update(s);
			rc.update(s, Date.now());
		},
	};
}
