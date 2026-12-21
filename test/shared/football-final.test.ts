import { describe, it, expect } from 'vitest';
import { reduce } from '../../src/shared/reducer';
import { canComeback, freshFootball, inPlay } from '../../src/shared/football/periods';
import { penaltyText } from '../../src/shared/football/text';
import { FB_CIF } from '../../src/shared/football/constants';
import { BRANHAM } from '../../src/shared/constants';
import type { Ball, FbPeriod, FootballState } from '../../src/shared/football/types';
import type { Action, GameEvent, TeamInfo } from '../../src/shared/types';

const AWAY: TeamInfo = { name: 'WILLOW GLEN', short: 'WG', color: '#aa0000', dark: '#550000', accent: '#ffffff', logo: null };
const game = (mode: 'football' | 'flag' = 'football'): FootballState => freshFootball(FB_CIF[mode], { home: BRANHAM, away: AWAY }, 'c');
const at = (s: FootballState, period: FbPeriod, ball: Partial<Ball> = {}): FootballState => ({ ...s, period, ball: { ...s.ball, ...ball } });
const run = (s: FootballState, a: Action): { state: FootballState; events: GameEvent[] } => {
	const r = reduce(s, a, 0);
	if (r.state.sport !== 'football') throw new Error('not football');
	return { state: r.state, events: r.events };
};
const spot = (side: 'home' | 'away', yard: number): Action => ({ type: 'spot', side, yard, first: false });

describe('spot starts a series where it should', () => {
	it('after a kickoff it gives 1st and 10 at the spot', () => {
		const s = at(game(), 'Q1', { off: 'home', phase: 'kickoff' });
		expect(run(s, spot('away', 25)).state.ball).toEqual({ off: 'home', p: 75, ltg: 85, down: 1, phase: 'downs' });
	});
	it('a spot past the line to gain starts a new series', () => {
		const s = at(game(), 'Q2', { off: 'home', p: 30, ltg: 37, down: 2, phase: 'downs' });
		expect(run(s, spot('home', 45)).state.ball).toEqual({ off: 'home', p: 45, ltg: 55, down: 1, phase: 'downs' });
	});
	it('a spot inside the series keeps the down and the line to gain', () => {
		const s = at(game(), 'Q2', { off: 'home', p: 30, ltg: 37, down: 2, phase: 'downs' });
		expect(run(s, spot('home', 33)).state.ball).toEqual({ off: 'home', p: 33, ltg: 37, down: 2, phase: 'downs' });
	});
	it('a try moves p only, and overtime stays goal to go', () => {
		const t = at(game(), 'Q2', { off: 'home', p: 97, phase: 'try1' });
		expect(run(t, spot('away', 5)).state.ball).toMatchObject({ p: 95, phase: 'try1', down: 1 });
		const ot = at(game(), 'OT1', { off: 'home', p: 90, ltg: 100, down: 2, phase: 'downs' });
		expect(run(ot, spot('away', 5)).state.ball).toMatchObject({ p: 95, ltg: 100, down: 2 });
		const ok = at(game(), 'OT1', { off: 'home', p: 90, ltg: 100, down: 2, phase: 'downs' });
		expect(run(ok, { type: 'spot', side: 'away', yard: 8, first: true }).state.ball).toMatchObject({ p: 92, ltg: 100, down: 1 });
	});
});

describe('going back to a regulation period', () => {
	const worn = (period: FbPeriod): FootballState => {
		const s = at(game(), period, { off: 'away', p: 61, ltg: 70, down: 3, phase: 'downs' });
		return { ...s, flag: true, scores: { home: { score: 3, to: 1 }, away: { score: 0, to: 0 } } };
	};
	it.each([['Q4', 'Q3'], ['Q2', 'Q1']] as const)('%s to %s keeps scores and ball, clears the flag', (from, to) => {
		const s = worn(from);
		const r = run(s, { type: 'setQuarter', id: to }).state;
		expect(r).toMatchObject({ period: to, flag: false, ball: s.ball, scores: s.scores });
		expect(r.clock).toEqual({ remainingMs: 720000, runningSince: null });
		expect(run(s, { type: 'period', step: -1 }).state).toMatchObject({ period: to, ball: s.ball, scores: s.scores });
	});
	it('overtime back to the 4th keeps overtime timeouts and the spot', () => {
		const s = at({ ...game(), scores: { home: { score: 7, to: 1 }, away: { score: 7, to: 0 } } }, 'OT1', { p: 90, ltg: 100 });
		expect(run(s, { type: 'setQuarter', id: 'Q4' }).state).toMatchObject({ period: 'Q4', ball: s.ball, scores: s.scores });
	});
	it('going forward into a half still resets', () => {
		const s = { ...worn('HT') };
		expect(run(s, { type: 'period', step: 1 }).state.scores.home.to).toBe(3);
	});
});

describe('comeback is only offered right after the try', () => {
	const flagGame = (ball: Partial<Ball>, period: FbPeriod = 'Q2'): FootballState => ({
		...at(game('flag'), period, { off: 'away', p: 14, ltg: 20, down: 1, phase: 'downs', ...ball }),
		lastScorer: 'home', scores: { home: { score: 6, to: 3 }, away: { score: 12, to: 3 } },
	});
	it('is on at the first series start and off after the ball has moved', () => {
		expect(canComeback(flagGame({}))).toBe(true);
		expect(canComeback(flagGame({ p: 20 }))).toBe(false);
		expect(canComeback(flagGame({ down: 2 }))).toBe(false);
		expect(canComeback(flagGame({ off: 'home' }))).toBe(false);
		expect(canComeback(flagGame({ phase: 'kickoff' }))).toBe(false);
		expect(canComeback(flagGame({}, 'HT'))).toBe(false);
		expect(canComeback(flagGame({}, 'FT'))).toBe(false);
	});
});

describe('penalty text with no name', () => {
	const foul = { name: '', yards: 5, team: 'away' as const, effect: 'none' as const };
	it('does not repeat PENALTY', () => {
		expect(penaltyText('enforce', foul, 'WILLOW GLEN')).toBe('PENALTY \u00b7 WILLOW GLEN \u00b7 5 YARDS');
		expect(penaltyText('declined', foul, 'WILLOW GLEN')).toBe('PENALTY DECLINED \u00b7 WILLOW GLEN');
	});
	it('reaches the strip from the reducer', () => {
		const s = at(game(), 'Q2', { off: 'home', p: 40, ltg: 50, down: 2, phase: 'downs' });
		const r = run(s, { type: 'penalty', result: 'enforce', name: ' ', yards: 5, team: 'away', effect: 'none' });
		expect(r.events[0]).toMatchObject({ text: 'PENALTY \u00b7 WILLOW GLEN \u00b7 5 YARDS' });
	});
});

describe('firstDown and teamTimeout need a play period', () => {
	it('firstDown at a kickoff changes nothing', () => {
		const s = at(game(), 'Q1', { phase: 'kickoff' });
		expect(reduce(s, { type: 'firstDown' }, 0).state).toBe(s);
		const free = at(game(), 'Q1', { phase: 'freekick' });
		expect(reduce(free, { type: 'firstDown' }, 0).state).toBe(free);
	});
	it.each(['HT', 'FT'] as const)('a timeout in %s changes nothing', (period) => {
		const s = at(game(), period);
		const r = reduce(s, { type: 'teamTimeout', team: 'away' }, 0);
		expect(r.state).toBe(s);
		expect(r.events).toEqual([]);
	});
	it('a timeout in a quarter and in overtime still works', () => {
		expect(run(at(game(), 'Q3'), { type: 'teamTimeout', team: 'away' }).state.scores.away.to).toBe(2);
		expect(run(at(game(), 'OT1'), { type: 'teamTimeout', team: 'away' }).state.scores.away.to).toBe(2);
	});
	it('inPlay is a quarter or an overtime', () => {
		expect((['Q1', 'Q4', 'OT2'] as const).map((p) => inPlay(at(game(), p)))).toEqual([true, true, true]);
		expect((['HT', 'FT'] as const).map((p) => inPlay(at(game(), p)))).toEqual([false, false]);
	});
});
