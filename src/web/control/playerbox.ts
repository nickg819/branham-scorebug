import { PLAYER_MAX } from '../../shared/limits';
import type { RosterPlayer } from '../../shared/rosters';
import type { Team } from '../../shared/types';
import { h, row, type Post } from './dom';
import { teamLabel } from './teamcard';

export interface BoxView {
	text: string;
	focused: boolean;
	was: string;
	pending: string;
}

// the Player box follows the hub, but typing is left alone unless a goal or card just used that same name
export function boxText({ text, focused, was, pending }: BoxView): string {
	if (!focused) return pending;
	return pending === '' && text === was ? '' : text;
}

// a team, or a getter for a sport whose team changes (baseball's team at bat)
export type TeamSource = Team | (() => Team);
export const teamOf = (team: TeamSource): Team => (typeof team === 'function' ? team() : team);

export interface PlayerBox {
	root: HTMLElement;
	input: HTMLInputElement;
	player(): string;
	show(pending: string): void;
}

// what is typed goes to the hub as the team's pending name; extra controls (soccer's Coach) sit beside the box
export function playerBox(team: TeamSource, teamName: HTMLElement, post: Post, ...extra: HTMLElement[]): PlayerBox {
	const input = Object.assign(h('input', 'player-in'), { type: 'text', maxLength: PLAYER_MAX, placeholder: '8 J. SMITH (optional)' });
	input.addEventListener('input', () => post({ type: 'player', team: teamOf(team), player: input.value }));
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

// a team with a roster picks its player from a list; the pick goes to the hub as the team's pending name
export function rosterPick(team: Team, teamName: HTMLElement, post: Post, roster: readonly RosterPlayer[]) {
	const pick = h('select', 'player-in');
	pick.append(new Option('Player (optional)', ''), ...roster.map((p) => new Option(p.label, p.value)));
	pick.addEventListener('change', () => post({ type: 'player', team, player: pick.value }));
	return {
		root: row(teamLabel('Player', teamName, pick), pick),
		// a name not on the list (an old pick) shows as no pick
		show(pending: string): void {
			const v = roster.some((p) => p.value === pending) ? pending : '';
			if (pick.value !== v) pick.value = v;
		},
	};
}
