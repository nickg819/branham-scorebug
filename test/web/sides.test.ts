import { describe, it, expect } from 'vitest';
import { SIDES, TEAM_ORDER, noteSide, sideOf } from '../../src/web/bug/sides';

describe('bug sides', () => {
	it('puts home on the right in C and the bottom in B', () => {
		expect(sideOf('c', 'home')).toBe('right');
		expect(sideOf('c', 'away')).toBe('left');
		expect(sideOf('b', 'home')).toBe('bottom');
		expect(sideOf('b', 'away')).toBe('top');
	});

	it('orders the DOM with the left or top team first', () => {
		expect(TEAM_ORDER.map((t) => SIDES.c[t])).toEqual(['left', 'right']);
		expect(TEAM_ORDER.map((t) => SIDES.b[t])).toEqual(['top', 'bottom']);
	});

	it('sweeps the note bar from the team side, or the center for none', () => {
		expect(noteSide('c', 'home')).toBe('right');
		expect(noteSide('c', 'away')).toBe('left');
		expect(noteSide('c', null)).toBe('none');
	});
});
