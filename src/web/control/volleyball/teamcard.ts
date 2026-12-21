import type { Team } from '../../../shared/types';
import { CARD_SPEC, phaseOf, points, setsWon } from '../../../shared/volleyball/rules';
import type { VbCall, VbCardKind, VolleyballState } from '../../../shared/volleyball/types';
import { button, card, h, label, row, type Panel, type Post } from '../dom';
import { type PlayerBox, playerBox } from '../playerbox';
import { canTimeout, subLine, teamLine, timeoutLine } from './view';

const CALLS: [VbCall, string][] = [['ace', 'Ace'], ['kill', 'Kill'], ['block', 'Block']];
const CARDS: [VbCardKind, string][] = [['yellow', 'Yellow'], ['red', 'Red'], ['dq', 'Disqualify']];
const DELAYS: [VbCardKind, string][] = [['delayW', 'Warning'], ['delayP', 'Penalty']];

interface Coach {
	root: HTMLElement;
	take(): boolean;
	clear(): void;
}

// stays here, not at the hub: clears after one card or a new game
function coachBox(): Coach {
	const box = Object.assign(h('input', ''), { type: 'checkbox' });
	const clear = (): void => { box.checked = false; };
	return {
		root: h('label', 'chk', box, 'Coach'),
		take() {
			const on = box.checked;
			clear();
			return on;
		},
		clear,
	};
}

function cardButton(kind: VbCardKind, text: string, onClick: () => void): HTMLButtonElement {
	const b = button('', onClick, 'cardbtn');
	b.append(...CARD_SPEC[kind].glyphs.map((g) => h('i', `card-g ${g}`)), text);
	return b;
}

interface Rows {
	roots: HTMLElement[];
	update(s: VolleyballState): void;
}

// points and calls: all of them work only in play
function scoreRows(team: Team, box: PlayerBox, post: Post): Rows {
	const big = h('span', 'big', '0');
	const line = h('span', 'state');
	const plus = button('Point +1', () => post({ type: 'point', team }), 'go');
	const minus = button('-1', () => post({ type: 'unpoint', team }));
	const calls = CALLS.map(([call, text]) => button(`${text} +1`, () => post({ type: 'vbCall', team, call, player: box.player() })));
	return {
		roots: [row(label('Points'), big, plus, minus), row(h('span', 'lbl'), line), row(label('Call'), h('span', 'steps', ...calls))],
		update(s) {
			big.textContent = String(points(s.sets[s.cur], team));
			line.textContent = teamLine(s, team);
			[plus, ...calls].forEach((b) => { b.disabled = phaseOf(s) !== 'play'; });
		},
	};
}

// timeouts and substitutions, each with the count it works on
function countRows(team: Team, post: Post): Rows {
	const use = button('Timeout', () => post({ type: 'teamTimeout', team }));
	const give = button('Give back', () => post({ type: 'teamTimeoutBack', team }), 'sub');
	const plus = button('Sub +1', () => post({ type: 'sub', team, step: 1 }));
	const minus = button('-1', () => post({ type: 'sub', team, step: -1 }), 'sub');
	const wonPlus = button('Set +1', () => post({ type: 'setsWon', team, step: 1 }));
	const wonMinus = button('-1', () => post({ type: 'setsWon', team, step: -1 }), 'sub');
	const wonLine = h('span', 'state');
	const toLine = h('span', 'state');
	const subLn = h('span', 'state');
	return {
		roots: [row(label('Timeouts'), use, give, toLine), row(label('Subs'), plus, minus, subLn), row(label('Sets won'), wonPlus, wonMinus, wonLine)],
		update(s) {
			const set = s.sets[s.cur];
			toLine.textContent = timeoutLine(s, team);
			subLn.textContent = subLine(s, team);
			use.disabled = !canTimeout(s, team);
			give.disabled = set.to[team] === 0;
			plus.disabled = set.subs[team] >= s.rules.subsPerSet;
			minus.disabled = set.subs[team] === 0;
			wonLine.textContent = String(setsWon(s, team));
			wonMinus.disabled = setsWon(s, team) === 0;
		},
	};
}

function cardRows(team: Team, box: PlayerBox, coach: Coach, post: Post): HTMLElement[] {
	const give = (kind: VbCardKind) => (): void => post({ type: 'vbCard', team, kind, player: box.player(), coach: coach.take() });
	const group = (list: [VbCardKind, string][]): HTMLElement => h('span', 'steps', ...list.map(([kind, text]) => cardButton(kind, text, give(kind))));
	return [row(label('Cards'), group(CARDS)), row(label('Delay'), group(DELAYS))];
}

export function volleyballTeamCard(team: Team, post: Post): Panel<VolleyballState> {
	const swatch = h('span', 'sw');
	const name = h('span', 'tname');
	const coach = coachBox();
	const box = playerBox(team, name, post, coach.root);
	const score = scoreRows(team, box, post);
	const counts = countRows(team, post);
	const root = card(h('span', 'team-h', swatch, name), ...score.roots, box.root, ...counts.roots, ...cardRows(team, box, coach, post));
	root.classList.add('team', 'vb-team');
	return {
		root,
		newGame: coach.clear,
		update(s) {
			swatch.style.background = s.teams[team].color;
			name.textContent = s.teams[team].name;
			box.show(s.pending[team]);
			score.update(s);
			counts.update(s);
		},
	};
}
