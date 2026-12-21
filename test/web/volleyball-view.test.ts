import { describe, expect, it } from 'vitest';
import { BRANHAM } from '../../src/shared/constants';
import type { Team, TeamInfo } from '../../src/shared/types';
import { VB_NFHS } from '../../src/shared/volleyball/constants';
import { freshVolleyball, newSet } from '../../src/shared/volleyball/rules';
import type { VbSet, VolleyballRules, VolleyballState } from '../../src/shared/volleyball/types';
import { centerView, histCells, isCorrection, setCells } from '../../src/shared/volleyball/view';

const AWAY: TeamInfo = { name: 'WILLOW GLEN', short: 'WG', color: '#aa0000', dark: '#550000', accent: '#ffffff', logo: null };
const NOW = 1_000_000;

const set = (home: number, away: number): VbSet =>
	({ ...newSet('home'), log: [...Array<Team>(away).fill('away'), ...Array<Team>(home).fill('home')] });

const at = (sets: VbSet[], patch: Partial<VolleyballState> = {}, rules: VolleyballRules = VB_NFHS): VolleyballState =>
	({ ...freshVolleyball(rules, { home: BRANHAM, away: AWAY }, 'c'), sets, cur: sets.length - 1, ...patch });

const HOME = set(25, 19);
const VISITOR = set(21, 25);
const running = (ms: number) => ({ remainingMs: ms, runningSince: NOW });

describe('centerView', () => {
	it('shows the set number in play, and names the deciding set', () => {
		expect(centerView(at([HOME, VISITOR, set(19, 17)]), NOW, 'c')).toEqual({ per: '', time: 'SET 3', team: null });
		expect(centerView(at([HOME, VISITOR, HOME, VISITOR, set(0, 0)]), NOW, 'b')).toEqual({ per: 'DECIDING', time: 'SET 5', team: null });
		expect(centerView(at([HOME, VISITOR, set(0, 0)], {}, { ...VB_NFHS, bestOf: 3 }), NOW, 'c').per).toBe('DECIDING');
	});

	it('counts a timeout down for its team, labeled only in B', () => {
		const s = at([set(3, 4)], { timeout: 'away', clock: running(42_200) });
		expect(centerView(s, NOW, 'b')).toEqual({ per: 'TIMEOUT', time: '0:43', team: 'away' });
		expect(centerView(s, NOW, 'c')).toEqual({ per: '', time: '0:43', team: 'away' });
		expect(centerView(s, NOW + 10_000, 'b').time).toBe('0:33');
	});

	it('counts the break down, then names the next set', () => {
		const s = at([HOME, VISITOR, HOME], { clock: running(130_000) });
		expect(centerView(s, NOW, 'c')).toEqual({ per: 'SET 4 IN', time: '2:10', team: null });
		expect(centerView({ ...s, clock: { remainingMs: 0, runningSince: null } }, NOW, 'c')).toEqual({ per: 'NEXT', time: 'SET 4', team: null });
	});

	it('shows FINAL after the match', () => {
		expect(centerView(at([HOME, HOME, HOME]), NOW, 'b')).toEqual({ per: '', time: 'FINAL', team: null });
	});
});

describe('the last set won with sets skipped by hand', () => {
	const skipped = at([HOME, set(0, 0), set(0, 0), set(0, 0), set(15, 12)]);
	it('shows FINAL, not a next set', () => {
		expect(centerView(skipped, NOW, 'b')).toEqual({ per: '', time: 'FINAL', team: null });
		expect(centerView(skipped, NOW, 'c').time).toBe('FINAL');
	});
	it('turns off the sets never played', () => {
		expect(setCells(skipped)).toEqual(['won-home', 'off', 'off', 'off', 'won-home']);
	});
});

describe('setCells', () => {
	it('has one cell per possible set', () => {
		expect(setCells(at([HOME, VISITOR, set(19, 17)]))).toEqual(['won-home', 'won-away', 'cur', '', '']);
		expect(setCells(at([set(0, 0)], {}, { ...VB_NFHS, bestOf: 3 }))).toEqual(['cur', '', '']);
	});

	it('marks no current set in a break, and turns off the sets not needed', () => {
		expect(setCells(at([HOME, VISITOR]))).toEqual(['won-home', 'won-away', '', '', '']);
		expect(setCells(at([HOME, VISITOR, HOME, HOME]))).toEqual(['won-home', 'won-away', 'won-home', 'won-home', 'off']);
	});

	it('leaves out sets past the one on air', () => {
		expect(setCells(at([set(3, 2), HOME], { cur: 0 }))).toEqual(['cur', '', '', '', '']);
	});
});

describe('histCells', () => {
	const two = [{ home: 25, away: 19 }, { home: 21, away: 25 }];

	it('auto hides it during play and shows it in a break', () => {
		expect(histCells(at([HOME, VISITOR, set(19, 17)]))).toBeNull();
		expect(histCells(at([HOME, VISITOR]))).toEqual(two);
	});

	it('on shows the finished sets during play, and off always hides it', () => {
		expect(histCells(at([HOME, VISITOR, set(19, 17)], { hist: 'on' }))).toEqual(two);
		expect(histCells(at([set(3, 2)], { hist: 'on' }))).toEqual([]);
		expect(histCells(at([HOME, VISITOR], { hist: 'off' }))).toBeNull();
	});
});

describe('isCorrection', () => {
	const s = at([HOME, set(10, 8)]);
	const used = (patch: Partial<VbSet>): VolleyballState => at([HOME, { ...set(10, 8), ...patch }]);

	it('is true when a point, timeout or sub is taken back', () => {
		expect(isCorrection(s, at([HOME, set(9, 8)]))).toBe(true);
		expect(isCorrection(used({ to: { home: 0, away: 1 } }), s)).toBe(true);
		expect(isCorrection(used({ subs: { home: 3, away: 0 } }), s)).toBe(true);
	});

	it('is true when the match goes back a set or a won set reopens', () => {
		expect(isCorrection(s, at([HOME, set(10, 8)], { cur: 0 }))).toBe(true);
		expect(isCorrection(at([HOME]), at([HOME], {}, { ...VB_NFHS, setPts: 30 }))).toBe(true);
	});

	it('is false for a point, the next set or the first state', () => {
		expect(isCorrection(s, at([HOME, set(11, 8)]))).toBe(false);
		expect(isCorrection(at([HOME]), at([HOME, set(0, 0)]))).toBe(false);
		expect(isCorrection(null, s)).toBe(false);
	});
});
