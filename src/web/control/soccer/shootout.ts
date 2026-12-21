import { shootoutStatus } from '../../../shared/soccer/text';
import type { SoccerState } from '../../../shared/types';
import { card, h, type Panel } from '../dom';

const HINT = 'Player is used by the next goal or card, from here or the Stream Deck, then cleared. '
	+ "Coach marks the next card as the bench's (not counted). Shootout kicks show on the bug during PKs.";

// the line under the team cards; it never depends on state
export function soccerHint(): Panel<SoccerState> {
	return { root: h('p', 'hint team-hint', HINT), update: () => undefined };
}

// during PKs: who is up, or who has won; hidden otherwise
export function shootoutPanel(): Panel<SoccerState> {
	const text = h('p', 'shootout-status');
	text.setAttribute('role', 'status');
	const root = card('Shootout', text);
	return {
		root,
		update(s) {
			const line = shootoutStatus(s);
			root.hidden = line === '';
			text.textContent = line;
		},
	};
}
