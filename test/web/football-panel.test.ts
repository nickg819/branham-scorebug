import { describe, it, expect } from 'vitest';
import { hasFieldGoal, isTimed, playFacts, quarterOptions, rcLine, timeoutsLine, twoMinuteState } from '../../src/web/control/football/view';
import { freshFootball } from '../../src/shared/football/periods';
import { FB_CIF } from '../../src/shared/football/constants';
import { BRANHAM } from '../../src/shared/constants';
import type { Ball, FootballMode, FootballState } from '../../src/shared/football/types';
import type { TeamInfo } from '../../src/shared/types';

const AWAY: TeamInfo = { name: 'WILLOW GLEN', short: 'WG', color: '#aa0000', dark: '#550000', accent: '#ffffff', logo: null };
const NOW = 1_000_000;

// Branham ball, 3rd and 4 on the Willow Glen 35, 6:42 left in the 2nd
function sample(over: Partial<FootballState> = {}, ball: Partial<Ball> = {}, mode: FootballMode = 'football'): FootballState {
	const s = freshFootball(FB_CIF[mode], { home: BRANHAM, away: AWAY }, 'c');
	return { ...s, period: 'Q2', clock: { remainingMs: 402000, runningSince: null },
		ball: { off: 'home', p: 65, ltg: 69, down: 3, phase: 'downs', ...ball }, ...over };
}

const lead21 = { home: { score: 28, to: 3 }, away: { score: 7, to: 3 } };

describe('rcLine', () => {
	it('says when the football rule starts, with the lead now', () => {
		expect(rcLine(sample({ scores: lead21 }), NOW)).toBe('Starts at a 35-point lead from the 4th quarter (lead now 21)');
	});
	it('says when the flag rule starts', () => {
		expect(rcLine(sample({ scores: lead21 }, {}, 'flag'), NOW)).toBe('Starts at a 28-point lead in the final 2:00 (lead now 21)');
	});
	it('names the 2nd half start', () => {
		const s = sample({ scores: lead21 });
		expect(rcLine({ ...s, rules: { ...s.rules, mercyFrom: 'h2' } }, NOW)).toBe('Starts at a 35-point lead in the 2nd half (lead now 21)');
	});
	it('says the rule is in effect once latched in a play period', () => {
		expect(rcLine(sample({ rc: { mode: 'auto', latched: true } }), NOW)).toBe('Running clock in effect');
	});
	it('says it is in effect when the operator turns it on in a quarter', () => {
		expect(rcLine(sample({ rc: { mode: 'on', latched: false } }), NOW)).toBe('Running clock in effect');
	});
	it('says when the operator turned it off', () => {
		expect(rcLine(sample({ rc: { mode: 'off', latched: true } }), NOW)).toBe('Off by operator');
	});
	it('says there is no rule when the margin is 0', () => {
		const s = sample();
		expect(rcLine({ ...s, rules: { ...s.rules, mercyPts: 0 } }, NOW)).toBe('No running clock rule set (margin 0)');
	});
});

describe('quarterOptions', () => {
	it('lists the quarters and halftime, the overtime when allowed, and the final', () => {
		expect(quarterOptions(sample())).toEqual(['Q1', 'Q2', 'HT', 'Q3', 'Q4', 'OT1', 'FT']);
	});
	it('ends with every overtime reached, then the final', () => {
		expect(quarterOptions(sample({ period: 'OT2' })).slice(-3)).toEqual(['OT1', 'OT2', 'FT']);
	});
	it('has no overtime when the rules do not allow it', () => {
		const s = sample();
		expect(quarterOptions({ ...s, rules: { ...s.rules, overtime: false } })).toEqual(['Q1', 'Q2', 'HT', 'Q3', 'Q4', 'FT']);
	});
});

describe('timeoutsLine', () => {
	it('shows left of the half total', () => {
		expect(timeoutsLine(sample({ scores: { home: { score: 0, to: 2 }, away: { score: 0, to: 3 } } }), 'home')).toBe('2/3');
	});
	it('uses the overtime total in overtime', () => {
		expect(timeoutsLine(sample({ period: 'OT1', scores: { home: { score: 0, to: 1 }, away: { score: 0, to: 1 } } }), 'home')).toBe('1/1');
	});
});

describe('controls the hub would refuse', () => {
	it('has no clock in overtime or at the final, and times halftime', () => {
		expect([isTimed(sample()), isTimed(sample({ period: 'HT' })), isTimed(sample({ period: 'OT1' })), isTimed(sample({ period: 'FT' }))]).toEqual([true, true, false, false]);
	});
	it('offers the two-minute timeout in flag only, in the 2nd and 4th quarters', () => {
		expect(twoMinuteState(sample())).toEqual({ show: false, enabled: true });
		expect(twoMinuteState(sample({ period: 'Q1' }, {}, 'flag'))).toEqual({ show: true, enabled: false });
		expect(twoMinuteState(sample({ period: 'Q4' }, {}, 'flag'))).toEqual({ show: true, enabled: true });
	});
	it('offers the field goal in football only', () => {
		expect([hasFieldGoal(sample()), hasFieldGoal(sample({}, {}, 'flag'))]).toEqual([true, false]);
	});
	it('allows downs only in play, and nothing while a try is on or in a break', () => {
		expect(playFacts(sample())).toEqual({ downs: true, open: true });
		expect(playFacts(sample({}, { phase: 'try1' }))).toEqual({ downs: false, open: false });
		expect(playFacts(sample({}, { phase: 'kickoff' }))).toEqual({ downs: false, open: true });
		expect(playFacts(sample({ period: 'HT' }))).toEqual({ downs: false, open: false });
		expect(playFacts(sample({ period: 'OT1' }))).toEqual({ downs: true, open: true });
	});
});
