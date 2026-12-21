import { describe, expect, it } from 'vitest';
import { mascotLine } from '../../src/web/bug/volleyball/won-line';

const EV = { name: 'EVERGREEN VALLEY', mascot: 'COUGARS' };

describe('mascotLine', () => {
	it('puts the mascot in place of the school name, with WIN for a plural', () => {
		expect(mascotLine('EVERGREEN VALLEY WINS 25-21', EV)).toBe('COUGARS WIN 25-21');
		expect(mascotLine('MENLO-ATHERTON WINS 3-1', { name: 'MENLO-ATHERTON', mascot: 'BEARS' })).toBe('BEARS WIN 3-1');
		expect(mascotLine('WATSONVILLE WINS 3-0', { name: 'WATSONVILLE', mascot: 'WILDCATZ' })).toBe('WILDCATZ WIN 3-0');
	});

	it('keeps WINS for a singular mascot', () => {
		expect(mascotLine('STANFORD PREP WINS 25-21', { name: 'STANFORD PREP', mascot: 'CARDINAL' })).toBe('CARDINAL WINS 25-21');
		expect(mascotLine('SEA PINES WINS 25-21', { name: 'SEA PINES', mascot: 'ALBATROSS' })).toBe('ALBATROSS WINS 25-21');
	});

	it('reads a name or mascot typed in mixed case', () => {
		expect(mascotLine('EVERGREEN VALLEY WINS 3-1', { name: 'Evergreen Valley', mascot: 'Cougars' })).toBe('COUGARS WIN 3-1');
	});

	it('is null with no mascot, or when the line does not start with the name', () => {
		expect(mascotLine('EVERGREEN VALLEY WINS 25-21', { name: 'EVERGREEN VALLEY' })).toBeNull();
		expect(mascotLine('BRANHAM WINS 25-21', EV)).toBeNull();
	});
});
