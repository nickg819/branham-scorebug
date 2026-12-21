import { endReason } from '../../../shared/baseball/rules';
import { innText } from '../../../shared/baseball/text';
import type { BaseballState } from '../../../shared/baseball/types';
import { button, card, h, row, type Panel, type Post } from '../dom';
import { endNote, namesOf } from './view';

// the half, Next half, Back a half and Final; Final turns gold when the game is over
export function inningPanel(post: Post): Panel<BaseballState> {
	const face = h('span', 'count', 'TOP 1');
	const next = button('Next half', () => post({ type: 'period', step: 1 }), 'go');
	const back = button('Back a half', () => post({ type: 'period', step: -1 }), 'sub');
	const final = button('Final', () => post({ type: 'final' }));
	const note = h('span', 'state');
	note.setAttribute('role', 'status');
	const root = card('Inning', row(face, next, back, final), row(note));
	return {
		root,
		update(s) {
			const over = endReason(s) !== null;
			face.textContent = innText(s);
			final.textContent = s.phase === 'final' ? 'Undo final' : 'Final';
			final.classList.toggle('hot', over);
			note.textContent = endNote(s, namesOf(s));
			note.classList.toggle('alert', over);
			next.disabled = s.phase === 'final';
		},
	};
}

// Show or Hide, and whether each half brings it up
export function linePanel(post: Post): Panel<BaseballState> {
	const toggle = button('Show line score', () => post({ type: 'lineScore', on: null }));
	const state = h('span', 'state');
	const root = card('Line score', row(toggle, state));
	return {
		root,
		update(s) {
			toggle.textContent = s.line.on ? 'Hide line score' : 'Show line score';
			state.textContent = s.rules.autoLine ? 'also shows after each half' : '';
		},
	};
}
