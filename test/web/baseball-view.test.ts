import { describe, expect, it } from 'vitest';
import { BB_DEFAULTS } from '../../src/shared/baseball/constants';
import { freshBaseball } from '../../src/shared/baseball/rules';
import type { BaseballState } from '../../src/shared/baseball/types';
import { lineRows, stateBlock } from '../../src/shared/baseball/view';
import { BRANHAM } from '../../src/shared/constants';
import type { TeamInfo } from '../../src/shared/types';

const AWAY: TeamInfo = { name: 'WILLOW GLEN', short: 'WG', color: '#aa0000', dark: '#550000', accent: '#ffffff', logo: null };

const at = (patch: Partial<BaseballState>): BaseballState => ({ ...freshBaseball(BB_DEFAULTS, { home: BRANHAM, away: AWAY }, 'c'), ...patch });

function withLines(s: BaseballState, away: number[], home: number[]): BaseballState {
	return { ...s, scores: { away: { ...s.scores.away, line: away }, home: { ...s.scores.home, line: home } } };
}

describe('stateBlock', () => {
	it('shows the inning, count, outs and runners in play', () => {
		const s = at({ inning: 4, half: 'bottom', balls: 2, strikes: 1, outs: 1, bases: [true, false, true] });
		expect(stateBlock(s)).toEqual({ inn: '4', arrow: 'down', count: '2-1', outs: [true, false, false], bases: [true, false, true], final: false });
	});

	it('points up in the top half', () => {
		expect(stateBlock(at({ inning: 1, outs: 2 }))).toMatchObject({ inn: '1', arrow: 'up', count: '0-0', outs: [true, true, false] });
	});

	it('says MID or END with no arrow in a break', () => {
		expect(stateBlock(at({ inning: 4, half: 'top', phase: 'break' }))).toMatchObject({ inn: 'MID 4', arrow: null, final: false });
		expect(stateBlock(at({ inning: 4, half: 'bottom', phase: 'break' }))).toMatchObject({ inn: 'END 4', arrow: null });
	});

	it('says FINAL, with the inning when it was not the last scheduled one', () => {
		expect(stateBlock(at({ inning: 7, phase: 'final' }))).toMatchObject({ inn: 'FINAL', arrow: null, final: true });
		expect(stateBlock(at({ inning: 9, phase: 'final' }))).toMatchObject({ inn: 'F/9', arrow: null, final: true });
	});
});

describe('lineRows', () => {
	it('has a cell for every scheduled inning, blank until a team has batted', () => {
		const s = withLines(at({ inning: 2, half: 'top' }), [1, 2], [3]);
		expect(lineRows(s).away).toEqual({ cells: ['1', '2', '', '', '', '', ''], r: 3, h: 0, e: 0 });
		expect(lineRows(s).home).toEqual({ cells: ['3', '', '', '', '', '', ''], r: 3, h: 0, e: 0 });
	});

	it('grows for extra innings', () => {
		const rows = lineRows(at({ inning: 9 }));
		expect(rows.away.cells).toHaveLength(9);
		expect(rows.home.cells).toHaveLength(9);
	});

	it('marks the home half that was not needed with an X', () => {
		const s = withLines(at({ inning: 7, half: 'top', phase: 'final' }), [0, 0, 0, 0, 0, 0, 1], [2]);
		expect(lineRows(s).home).toMatchObject({ cells: ['2', '0', '0', '0', '0', '0', 'X'], r: 2 });
		expect(lineRows(s).away.cells[6]).toBe('1');
	});

	it('carries hits and errors', () => {
		const s = at({});
		const home = { ...s.scores.home, hits: 6, errors: 2 };
		expect(lineRows({ ...s, scores: { ...s.scores, home } }).home).toMatchObject({ h: 6, e: 2 });
	});
});
