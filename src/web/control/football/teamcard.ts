import type { FootballState } from '../../../shared/football/types';
import type { Team } from '../../../shared/types';
import { button, card, h, label, row, type Panel, type Post } from '../dom';
import { type PlayerBox, playerBox } from '../playerbox';
import { hasFieldGoal, timeoutsLine } from './view';
import { inPlay, timeoutsFor } from '../../../shared/football/periods';

export interface FootballTeamCard extends Panel<FootballState> {
	player(): string;
}

function scoreRows(team: Team, box: PlayerBox, post: Post): { rows: HTMLElement[]; big: HTMLElement; fg: HTMLButtonElement; minus: HTMLButtonElement } {
	const big = h('span', 'big', '0');
	const score = (type: 'touchdown' | 'fieldGoal' | 'safety') => (): void => post({ type, team, player: box.player() });
	const fg = button('Field goal +3', score('fieldGoal'));
	const minus = button('-1', () => post({ type: 'score', team, delta: -1 }));
	const rows = [
		row(label('Score'), big, h('span', 'steps', button('+1', () => post({ type: 'score', team, delta: 1 })), minus)),
		row(button('Touchdown +6', score('touchdown'), 'go'), fg, button('Safety +2', score('safety'))),
	];
	return { rows, big, fg, minus };
}

function timeoutRow(team: Team, post: Post): { root: HTMLElement; count: HTMLElement; use: HTMLButtonElement; back: HTMLButtonElement } {
	const count = h('span', 'count');
	const use = button('Timeout', () => post({ type: 'teamTimeout', team }));
	const back = button('Give back', () => post({ type: 'teamTimeoutBack', team }), 'sub');
	return { root: row(label('Timeouts'), count, use, back), count, use, back };
}

export function footballTeamCard(team: Team, post: Post): FootballTeamCard {
	const swatch = h('span', 'sw');
	const name = h('span', 'tname');
	const box = playerBox(team, name, post);
	const score = scoreRows(team, box, post);
	const to = timeoutRow(team, post);
	const root = card(h('span', 'team-h', swatch, name), ...score.rows, box.root, to.root);
	root.classList.add('team', 'football-team');
	return {
		root,
		player: box.player,
		update(s) {
			const info = s.teams[team];
			swatch.style.background = info.color;
			name.textContent = info.name;
			score.big.textContent = String(s.scores[team].score);
			score.minus.disabled = s.scores[team].score <= 0;
			score.fg.hidden = !hasFieldGoal(s);
			box.show(s.pending[team]);
			to.count.textContent = timeoutsLine(s, team);
			to.use.disabled = s.scores[team].to <= 0 || !inPlay(s);
			to.back.disabled = s.scores[team].to >= timeoutsFor(s.rules, s.period);
		},
	};
}
