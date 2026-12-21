import { describe, it, expect } from 'vitest';
import { clockView, isCorrection, pkSlotClasses } from '../../src/shared/soccer/view';
import { freshSoccerGame } from '../../src/shared/soccer/rules';
import { BRANHAM, SOCCER_NFHS } from '../../src/shared/constants';
import type { Kick, SoccerState, SoccerTeamState, TeamInfo } from '../../src/shared/types';

const AWAY: TeamInfo = { name: 'WILLOW GLEN', short: 'WG', color: '#aa0000', dark: '#550000', accent: '#ffffff', logo: null };
const PLAYOFF = { ...SOCCER_NFHS, gameType: 'playoff' as const };
const NOW = 1_000_000;

function at(period: string, ms = 0): SoccerState {
	const s = freshSoccerGame(PLAYOFF, { home: BRANHAM, away: AWAY }, 'c');
	return { ...s, period, clock: { remainingMs: ms, runningSince: null } };
}

function kicks(home: Kick[], away: Kick[]): SoccerState {
	const s = at('PK');
	return { ...s, pkFirst: 'away', scores: { home: { ...s.scores.home, pk: home }, away: { ...s.scores.away, pk: away } } };
}

const M: Kick = 'make';
const X: Kick = 'miss';

describe('clockView', () => {
	it('shows the countdown with the period label in timed periods', () => {
		expect(clockView(at('1H', 23 * 60000 + 41000), 'c', NOW)).toEqual({ per: '1ST HALF', time: '23:41', brk: false });
		expect(clockView(at('HT', 7 * 60000 + 30000), 'b', NOW)).toEqual({ per: 'HALFTIME', time: '7:30', brk: false });
	});

	it('counts a running clock down from the hub time', () => {
		const s = { ...at('2H'), clock: { remainingMs: 60000, runningSince: NOW - 5000 } };
		expect(clockView(s, 'c', NOW).time).toBe('0:55');
	});

	it('shows a break label in the time cell', () => {
		expect(clockView(at('ER'), 'c', NOW)).toEqual({ per: '', time: 'END OF REG', brk: true });
		expect(clockView(at('OTB2'), 'b', NOW)).toEqual({ per: '', time: 'OT BREAK', brk: true });
		expect(clockView(at('FT'), 'b', NOW)).toEqual({ per: '', time: 'FINAL', brk: true });
	});

	it('shows the shootout tally away first in C, and PKs alone in B', () => {
		const s = kicks([M, M, M, M], [M, X, M, M]);
		expect(clockView(s, 'c', NOW)).toEqual({ per: 'PKs', time: '3-4', brk: false });
		expect(clockView(s, 'b', NOW)).toEqual({ per: '', time: 'PKs', brk: true });
	});
});

describe('isCorrection', () => {
	const withAway = (patch: Partial<SoccerTeamState>, period = '2H'): SoccerState => {
		const s = at(period);
		return { ...s, scores: { ...s.scores, away: { ...s.scores.away, ...patch } } };
	};

	it('is true when a score, yellow or red count goes down', () => {
		expect(isCorrection(withAway({ score: 1 }), withAway({ score: 0 }))).toBe(true);
		expect(isCorrection(withAway({ yellows: 2 }), withAway({ yellows: 1 }))).toBe(true);
		expect(isCorrection(withAway({ reds: 1 }), withAway({ reds: 0 }))).toBe(true);
	});

	it('is true when the period leaves FINAL', () => {
		expect(isCorrection(at('FT'), at('2H'))).toBe(true);
	});

	it('is false for the first state, no change, counts going up and entering FINAL', () => {
		expect(isCorrection(null, at('2H'))).toBe(false);
		expect(isCorrection(withAway({ reds: 1 }), withAway({ reds: 1 }))).toBe(false);
		expect(isCorrection(at('2H'), withAway({ score: 1, yellows: 1, reds: 1 }))).toBe(false);
		expect(isCorrection(at('2H'), at('FT'))).toBe(false);
		expect(isCorrection(at('FT'), at('FT'))).toBe(false);
	});
});

describe('pkSlotClasses', () => {
	it('marks kicks and the next kicker\'s empty slot', () => {
		const s = kicks([M], [M, X]);
		expect(pkSlotClasses(s, 'home')).toEqual(['make', 'next', '', '', '']);
		expect(pkSlotClasses(s, 'away')).toEqual(['make', 'miss', '', '', '']);
	});

	it('marks no slot before the first kick', () => {
		const s = kicks([], []);
		expect(pkSlotClasses(s, 'away')).toEqual(['', '', '', '', '']);
	});

	it('follows the counts after an off-turn kick', () => {
		const s = kicks([M, M], [M]);
		expect(pkSlotClasses(s, 'away')).toEqual(['make', 'next', '', '', '']);
		expect(pkSlotClasses(s, 'home')).toEqual(['make', 'make', '', '', '']);
	});

	it('adds a slot for both teams in sudden victory', () => {
		const s = kicks([M, M, M, M, X], [M, M, M, M, X, M]);
		expect(pkSlotClasses(s, 'home')).toEqual(['make', 'make', 'make', 'make', 'miss', 'next']);
		expect(pkSlotClasses(s, 'away')).toHaveLength(6);
	});
});
