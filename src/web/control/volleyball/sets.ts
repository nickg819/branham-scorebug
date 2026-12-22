import type { Team } from '../../../shared/types';
import { phaseOf } from '../../../shared/volleyball/rules';
import type { VolleyballState } from '../../../shared/volleyball/types';
import { button, card, h, label, nameBy, row, segmented, type ClockPanel, type Post } from '../dom';
import { field } from '../field';
import { checkCountdown } from '../validate';
import { needsToss, serveHint, serving, setLine, timerText } from './view';

const HISTS: ['auto' | 'on' | 'off', string][] = [['auto', 'Auto'], ['on', 'On'], ['off', 'Off']];
const AUTO: ['on' | 'off', string][] = [['on', 'Auto'], ['off', 'By hand']];
const SIDES: [Team, string][] = [['away', 'Away'], ['home', 'Home']];

// the dropdown is rebuilt only when the format changes, so an open list is left alone otherwise
function setSelect(post: Post): { root: HTMLSelectElement; update(s: VolleyballState): void } {
	const root = h('select', 'persel');
	root.addEventListener('change', () => post({ type: 'setSet', index: Number(root.value) }));
	return {
		root,
		update(s) {
			if (root.options.length !== s.rules.bestOf) {
				root.replaceChildren(...Array.from({ length: s.rules.bestOf }, (_, i) => new Option(`Set ${i + 1}`, String(i))));
			}
			if (document.activeElement !== root) root.value = String(s.cur);
		},
	};
}

interface TimerRow {
	roots: HTMLElement[];
	face: HTMLElement;
	update(s: VolleyballState): void;
}

function timerRow(post: Post): TimerRow {
	const face = h('span', 'big vb-timer', '-');
	const toggle = button('Start break', () => post({ type: 'clockToggle' }));
	const end = button('End timeout', () => post({ type: 'endTimeout' }));
	return {
		roots: [row(label('Timer'), face, toggle), row(h('span', 'lbl'), end)],
		face,
		update(s) {
			const running = phaseOf(s) === 'break' && s.clock.runningSince !== null;
			toggle.textContent = running ? 'Pause break' : 'Start break';
			toggle.disabled = phaseOf(s) !== 'break' || (!running && s.clock.remainingMs <= 0);
			end.disabled = !s.timeout;
		},
	};
}

function breakRow(post: Post): { root: HTMLElement; enable(on: boolean): void } {
	const set = field('5:00', checkCountdown, (ms) => post({ type: 'clockSet', ms }), 'text');
	const lbl = label('Set break');
	nameBy(set.input, lbl);
	return { root: row(lbl, set.root), enable: set.enable };
}

// serve and score-mode switches; the serve buttons carry the team names
function switches(post: Post): { serve: HTMLElement; hist: HTMLElement; cards: HTMLElement; update(s: VolleyballState): void } {
	const pick = segmented(SIDES, (team) => post({ type: 'serve', team }));
	const modes = segmented(HISTS, (mode) => post({ type: 'hist', mode }));
	const cards = segmented(AUTO, (v) => post({ type: 'autoCards', value: v === 'on' }));
	const cardsLbl = label('Set cards');
	const serveLbl = label('Serving');
	const histLbl = label('Set scores');
	pick.root.classList.add('vb-serve');
	nameBy(pick.root, serveLbl);
	nameBy(modes.root, histLbl);
	nameBy(cards.root, cardsLbl);
	const sides = Array.from(pick.root.querySelectorAll('button'));
	return {
		serve: row(serveLbl, pick.root),
		hist: row(histLbl, modes.root),
		cards: row(cardsLbl, cards.root),
		update(s) {
			SIDES.forEach(([team], i) => { sides[i].textContent = s.teams[team].name; sides[i].disabled = phaseOf(s) !== 'play'; });
			pick.set(serving(s));
			modes.set(s.hist);
			cards.set(s.show.autoCards ? 'on' : 'off');
		},
	};
}

// the Set dropdown and the button that starts the next one
function nextRow(post: Post): { root: HTMLElement; update(s: VolleyballState): void } {
	const sel = setSelect(post);
	const next = button('Next set', () => post({ type: 'period', step: 1 }), 'go');
	const lbl = label('Set');
	nameBy(sel.root, lbl);
	return {
		root: row(lbl, sel.root, next),
		update(s) {
			const between = phaseOf(s) === 'break';
			sel.update(s);
			next.disabled = !between;
			next.textContent = between ? `Start set ${s.cur + 2}` : 'Next set';
		},
	};
}

export function setPanel(post: Post): ClockPanel<VolleyballState> {
	let state: VolleyballState | null = null;
	const face = h('span', 'clockface', 'SET 1');
	const line = h('span', 'state');
	const next = nextRow(post);
	const timer = timerRow(post);
	const brk = breakRow(post);
	const sw = switches(post);
	const hint = h('p', 'hint');
	const root = card('Set and serve', row(face, line), next.root, sw.serve, ...timer.roots, brk.root, sw.hist, sw.cards, hint);
	return {
		root,
		tick(now) {
			if (state) timer.face.textContent = timerText(state, now);
		},
		update(s) {
			state = s;
			face.textContent = `SET ${s.cur + 1}`;
			line.textContent = setLine(s);
			next.update(s);
			timer.update(s);
			brk.enable(phaseOf(s) === 'break');
			sw.update(s);
			hint.textContent = serveHint(s);
			hint.classList.toggle('alert', needsToss(s));
		},
	};
}
