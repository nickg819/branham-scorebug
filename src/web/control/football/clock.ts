import { periodLabel } from '../../../shared/football/periods';
import { clockView } from '../../../shared/football/view';
import type { FootballState } from '../../../shared/football/types';
import { button, card, h, label, nameBy, row, segmented, type ClockPanel, type Post } from '../dom';
import { field, type Field } from '../field';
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

interface Controls {
	face: HTMLElement;
	run: HTMLButtonElement;
	nudges: HTMLButtonElement[];
	set: Field;
	per: ReturnType<typeof quarterSelect>;
	next: HTMLButtonElement;
	two: HTMLButtonElement;
	rc: ReturnType<typeof runningClockRow>;
}

function controls(post: Post): Controls {
	return {
		face: h('span', 'clockface', '0:00'),
		run: button('Start', () => post({ type: 'clockToggle' }), 'go'),
		nudges: NUDGES.map(([ms, text]) => button(text, () => post({ type: 'clockNudge', ms }))),
		set: field('6:42', checkCountdown, (ms) => post({ type: 'clockSet', ms }), 'text'),
		per: quarterSelect(post),
		next: button('Next period', () => post({ type: 'period', step: 1 })),
		two: button('Two-minute timeout', () => post({ type: 'twoMinute' })),
		rc: runningClockRow(post),
	};
}

function clockCard(c: Controls): HTMLElement {
	const setLbl = label('Set clock');
	const perLbl = label('Quarter');
	nameBy(c.set.input, setLbl);
	nameBy(c.per.root, perLbl);
	return card(
		'Clock and quarter',
		row(c.face, c.run, h('span', 'steps', ...c.nudges)),
		row(setLbl, c.set.root),
		row(perLbl, c.per.root, c.next),
		row(h('span', 'lbl'), c.two),
		...c.rc.rows,
	);
}

function showControls(c: Controls, s: FootballState): void {
	const running = s.clock.runningSince !== null;
	c.run.textContent = running ? 'Stop' : 'Start';
	c.run.classList.toggle('stop', running);
	[c.run, ...c.nudges].forEach((b) => { b.disabled = !isTimed(s); });
	c.set.enable(isTimed(s));
	const t = twoMinuteState(s);
	c.two.hidden = !t.show;
	c.two.disabled = !t.enabled;
	c.next.disabled = s.period === 'FT';
	c.per.update(s);
	c.rc.update(s, Date.now());
}

export function footballClockPanel(post: Post): ClockPanel<FootballState> {
	let state: FootballState | null = null;
	const c = controls(post);
	return {
		root: clockCard(c),
		tick(now) {
			if (!state) return;
			c.face.textContent = clockView(state, now).time;
			c.rc.update(state, now);
		},
		update(s) {
			state = s;
			showControls(c, s);
		},
	};
}
