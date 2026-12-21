import { PLAYER_MAX } from '../../shared/limits';
import type { Team } from '../../shared/types';
import { boxText } from './soccer/view';
import { h, row, type Post } from './dom';
import { teamLabel } from './teamcard';

export interface PlayerBox {
	root: HTMLElement;
	input: HTMLInputElement;
	player(): string;
	show(pending: string): void;
}

// what is typed goes to the hub as the team's pending name; extra controls (soccer's Coach) sit beside the box
export function playerBox(team: Team, teamName: HTMLElement, post: Post, ...extra: HTMLElement[]): PlayerBox {
	const input = Object.assign(h('input', 'player-in'), { type: 'text', maxLength: PLAYER_MAX, placeholder: '8 J. SMITH (optional)' });
	input.addEventListener('input', () => post({ type: 'player', team, player: input.value }));
	let was = '';
	return {
		root: row(teamLabel('Player', teamName, input), input, ...extra),
		input,
		player: () => input.value,
		show(pending) {
			const text = boxText({ text: input.value, focused: document.activeElement === input, was, pending });
			if (text !== input.value) input.value = text;
			was = pending;
		},
	};
}
