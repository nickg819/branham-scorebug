import { describe, it, expect } from 'vitest';
import { BB_DEFAULTS } from '../../src/shared/baseball/constants';
import { atBat, batting, endReason, fielding, forceAdvance, freshBaseball, lineCell, presetFor, runs, startsWithRunner } from '../../src/shared/baseball/rules';
import { finalText } from '../../src/shared/baseball/text';
import type { BaseballRules, BaseballState, BbPhase, Half } from '../../src/shared/baseball/types';
import { BRANHAM } from '../../src/shared/constants';
import type { TeamInfo } from '../../src/shared/types';

const AWAY: TeamInfo = { name: 'WILLOW GLEN', short: 'WG', color: '#aa0000', dark: '#550000', accent: '#ffffff', logo: null };

function game(inning: number, half: Half, phase: BbPhase, home: number, away: number, rules: BaseballRules = BB_DEFAULTS): BaseballState {
	const s = freshBaseball(rules, { home: BRANHAM, away: AWAY }, 'c');
	const line = (n: number): number[] => Array.from({ length: inning }, (_, i) => (i === inning - 1 ? n : 0));
	return { ...s, inning, half, phase, scores: { home: { ...s.scores.home, line: line(home) }, away: { ...s.scores.away, line: line(away) } } };
}

const softball: BaseballRules = { ...BB_DEFAULTS, mode: 'softball', ...presetFor('softball', 'regular') };

describe('forceAdvance', () => {
	it('moves forced runners up one', () => {
		expect(forceAdvance([false, false, false])).toEqual({ bases: [true, false, false], scored: 0 });
		expect(forceAdvance([true, false, true])).toEqual({ bases: [true, true, true], scored: 0 });
		expect(forceAdvance([true, true, true])).toEqual({ bases: [true, true, true], scored: 1 });
		expect(forceAdvance([false, true, false])).toEqual({ bases: [true, true, false], scored: 0 });
	});
});

describe('sides', () => {
	it('the away team bats in the top', () => {
		expect(batting(game(1, 'top', 'play', 0, 0))).toBe('away');
		expect(batting(game(1, 'bottom', 'play', 0, 0))).toBe('home');
		expect(fielding(game(1, 'top', 'play', 0, 0))).toBe('home');
	});
	it('atBat is the team coming up during a break', () => {
		expect(atBat(game(3, 'top', 'play', 0, 0))).toBe('away');
		expect(atBat(game(3, 'top', 'break', 0, 0))).toBe('home');
		expect(atBat(game(3, 'bottom', 'break', 0, 0))).toBe('away');
		expect(atBat(game(3, 'bottom', 'play', 0, 0))).toBe('home');
	});
});

describe('endReason', () => {
	it('regulation: home ahead after the top of the last inning', () => {
		expect(endReason(game(7, 'top', 'break', 3, 1))).toEqual({ kind: 'reg' });
	});
	it('a tie after the bottom of the last inning goes on', () => {
		expect(endReason(game(7, 'bottom', 'break', 3, 3))).toBeNull();
	});
	it('a walk-off ends it while the home team bats', () => {
		expect(endReason(game(7, 'bottom', 'play', 4, 3))).toEqual({ kind: 'walkoff' });
		expect(endReason(game(8, 'bottom', 'play', 4, 3))).toEqual({ kind: 'walkoff' });
	});
	it('away ahead after an extra inning is regulation', () => {
		expect(endReason(game(8, 'bottom', 'break', 3, 4))).toEqual({ kind: 'reg' });
	});
	it('a tie in play never ends it', () => {
		expect(endReason(game(7, 'bottom', 'play', 3, 3))).toBeNull();
	});
	it('run rule waits for the home half when away leads', () => {
		expect(endReason(game(5, 'top', 'break', 0, 11 + 0))).toBeNull();
		expect(endReason(game(5, 'bottom', 'break', 1, 11))).toEqual({ kind: 'run', margin: 10, inning: 5 });
	});
	it('run rule: home leads after the top of the 5th', () => {
		expect(endReason(game(5, 'top', 'break', 10, 0))).toEqual({ kind: 'run', margin: 10, inning: 5 });
		expect(endReason(game(4, 'bottom', 'break', 10, 0))).toBeNull();
	});
	it('run rule: home reaching the margin while batting ends it at once (R3)', () => {
		expect(endReason(game(5, 'bottom', 'play', 10, 0))).toEqual({ kind: 'run', margin: 10, inning: 5 });
	});
	it('softball 15-run rule from the 3rd', () => {
		expect(endReason(game(3, 'bottom', 'break', 0, 15, softball))).toEqual({ kind: 'run', margin: 15, inning: 3 });
	});
	it('a margin of 0 never fires', () => {
		const off = { ...BB_DEFAULTS, rr1Runs: 0 };
		expect(endReason(game(7, 'bottom', 'break', 0, 30, off))).toEqual({ kind: 'reg' });
		expect(endReason(game(5, 'bottom', 'break', 0, 30, off))).toBeNull();
	});
	it('the top of the last inning in play is not over, however big the lead', () => {
		expect(endReason(game(7, 'top', 'play', 2, 0))).toBeNull();
		expect(endReason(game(5, 'top', 'play', 10, 0))).toBeNull();
	});
	it('a game played to its last inning is regulation, not a run rule', () => {
		expect(endReason(game(7, 'bottom', 'break', 0, 11))).toEqual({ kind: 'reg' });
		expect(finalText({ ...game(7, 'bottom', 'break', 0, 11), endedBy: 'reg' }, { home: 'BRANHAM', away: 'WILLOW GLEN' })).not.toContain('RUN RULE');
	});
	it('a finished game has no reason', () => {
		expect(endReason(game(7, 'top', 'final', 3, 1))).toBeNull();
	});
});

describe('presets', () => {
	it('softball playoff has the tiebreaker and no pitch limit', () => {
		expect(presetFor('softball', 'playoff').tbInn).toBe(10);
		expect(presetFor('softball', 'playoff').pitchLimit).toBe(0);
	});
	it('regular baseball has a pitch limit and one run rule', () => {
		expect(presetFor('baseball', 'regular').pitchLimit).toBe(110);
		expect(presetFor('baseball', 'regular').rr2Runs).toBe(0);
	});
	it('returns a copy', () => {
		presetFor('baseball', 'regular').rr1Runs = 99;
		expect(presetFor('baseball', 'regular').rr1Runs).toBe(10);
	});
	it('startsWithRunner from the tiebreaker inning', () => {
		const r: BaseballRules = { ...BB_DEFAULTS, mode: 'softball', ...presetFor('softball', 'playoff') };
		expect([startsWithRunner(r, 9), startsWithRunner(r, 10), startsWithRunner(r, 11)]).toEqual([false, true, true]);
		expect(startsWithRunner(BB_DEFAULTS, 12)).toBe(false);
	});
});

describe('lineCell', () => {
	it('X for the home half not played after a final', () => {
		const s = game(7, 'top', 'final', 0, 1);
		expect(lineCell({ ...s, scores: { ...s.scores, home: { ...s.scores.home, line: [3, 0, 0, 0, 0, 0] } } }, 'home', 7)).toBe('X');
	});
	it('empty for an inning not reached, the count for a played half', () => {
		const s = game(4, 'top', 'play', 0, 2);
		expect(lineCell(s, 'away', 6)).toBe('');
		expect(lineCell(s, 'away', 4)).toBe('2');
		expect(lineCell(s, 'home', 4)).toBe('');
		expect(lineCell(s, 'home', 3)).toBe('0');
	});
	it('shows runs held by a half not played yet (R7)', () => {
		const s = game(4, 'top', 'play', 2, 0);
		expect(lineCell(s, 'home', 4)).toBe('2');
		const f = game(7, 'top', 'final', 2, 1);
		expect(lineCell(f, 'home', 7)).toBe('2');
		expect(runs(f, 'home')).toBe(2);
	});
});
