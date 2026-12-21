import type { CardKind, Kick, SoccerState, Team } from '../../../shared/types';
import { button, card, h, label, row, type Panel, type Post } from '../dom';
import { type PlayerBox, playerBox } from '../playerbox';
import { cardsLine, pkControls, pkLine } from './view';

const CARDS: [CardKind, string][] = [['yellow', 'Yellow'], ['second', '2nd yellow'], ['red', 'Red']];
const KICKS: [Kick, string][] = [['make', 'Make'], ['miss', 'Miss']];

const spacer = (): HTMLElement => h('span', 'lbl');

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

function cardButton(kind: CardKind, text: string, onClick: () => void): HTMLButtonElement {
	const b = button('', onClick, 'cardbtn');
	b.append(h('i', `card-g ${kind}`), text);
	return b;
}

interface PkRow {
	root: HTMLElement;
	update(s: SoccerState): void;
}

function pkRow(team: Team, post: Post): PkRow {
	const kicks = KICKS.map(([result, text]) => button(text, () => post({ type: 'pk', team, result })));
	const undo = button('Undo', () => post({ type: 'pkUndo', team }));
	const line = h('span', 'state');
	const up = h('span', 'up-tag', 'Up');
	const root = row(label('PKs'), ...kicks, undo, line, up);
	return {
		root,
		update(s) {
			const c = pkControls(s, team);
			root.hidden = !c.show;
			kicks.forEach((b) => { b.disabled = !c.enabled; });
			undo.disabled = s.scores[team].pk.length === 0;
			line.textContent = pkLine(s.scores[team]);
			up.hidden = !c.up;
		},
	};
}

function scoreRow(team: Team, box: PlayerBox, post: Post): { root: HTMLElement; big: HTMLElement } {
	const big = h('span', 'big', '0');
	const goal = button('Goal +1', () => post({ type: 'goal', team, player: box.player() }), 'go');
	const minus = button('-1', () => post({ type: 'score', team, delta: -1 }));
	return { root: row(label('Score'), big, goal, minus), big };
}

function cardRows(team: Team, box: PlayerBox, coach: Coach, post: Post): { rows: HTMLElement[]; line: HTMLElement } {
	const give = (kind: CardKind) => (): void => post({ type: 'card', team, kind, player: box.player(), coach: coach.take() });
	const line = h('span', 'state');
	const rows = [
		row(label('Cards'), h('span', 'steps', ...CARDS.map(([kind, text]) => cardButton(kind, text, give(kind))))),
		row(spacer(), line),
		row(spacer(), ...(['yellow', 'red'] as const).map((kind) => button(`Remove ${kind}`, () => post({ type: 'uncard', team, kind }), 'sub'))),
	];
	return { rows, line };
}

export function soccerTeamCard(team: Team, post: Post): Panel<SoccerState> {
	const swatch = h('span', 'sw');
	const name = h('span', 'tname');
	const coach = coachBox();
	const box = playerBox(team, name, post, coach.root);
	const score = scoreRow(team, box, post);
	const cards = cardRows(team, box, coach, post);
	const pk = pkRow(team, post);
	const root = card(h('span', 'team-h', swatch, name), score.root, box.root, ...cards.rows, pk.root);
	root.classList.add('team', 'soccer-team');
	return {
		root,
		newGame: coach.clear,
		update(s) {
			const info = s.teams[team];
			swatch.style.background = info.color;
			name.textContent = info.name;
			score.big.textContent = String(s.scores[team].score);
			box.show(s.pending[team]);
			cards.line.textContent = cardsLine(s.scores[team]);
			pk.update(s);
		},
	};
}
