import { describe, it, expect } from 'vitest';
import {
	periodLabel, periodMs, nextPeriod, enterPeriod, mercyNow, latchRunningClock, runningClockOn, tryPoints, canComeback,
	freshFootball, periodOrder,
} from '../../src/shared/football/periods';
import { FB_CIF } from '../../src/shared/football/constants';
import { BRANHAM } from '../../src/shared/constants';
import type { FbPeriod, FootballState } from '../../src/shared/football/types';
import type { Team, TeamInfo } from '../../src/shared/types';

const AWAY: TeamInfo = { name: 'WILLOW GLEN', short: 'WG', color: '#aa0000', dark: '#550000', accent: '#ffffff', logo: null };
const TEAMS = { home: BRANHAM, away: AWAY };
const game = (mode: 'football' | 'flag' = 'football'): FootballState => freshFootball(FB_CIF[mode], TEAMS, 'c');
function at(s: FootballState, period: FbPeriod, home = 0, away = 0, remainingMs = 720000): FootballState {
	return { ...s, period, clock: { remainingMs, runningSince: null }, scores: { home: { ...s.scores.home, score: home }, away: { ...s.scores.away, score: away } } };
}

describe('fresh game', () => {
	it('football starts at a kickoff with a stopped 12:00 clock', () => {
		const s = game();
		expect(s.period).toBe('Q1');
		expect(s.clock).toEqual({ remainingMs: 720000, runningSince: null });
		expect(s.ball).toMatchObject({ phase: 'kickoff', off: 'away' });
		expect(s.scores.home.to).toBe(3);
	});
	it('flag starts with a home series at the 14', () => {
		expect(game('flag').ball).toEqual({ off: 'home', p: 14, ltg: 20, down: 1, phase: 'downs' });
	});
});

describe('periods', () => {
	it('labels', () => {
		expect(['Q1', 'HT', 'OT1', 'OT2', 'FT'].map((p) => periodLabel(p as FbPeriod))).toEqual(['1ST QTR', 'HALFTIME', 'OT', '2OT', 'FINAL']);
	});
	it('lengths', () => {
		expect(periodMs(FB_CIF.football, 'Q2')).toBe(720000);
		expect(periodMs(FB_CIF.football, 'HT')).toBe(900000);
		expect(periodMs(FB_CIF.flag, 'HT')).toBe(300000);
		expect(periodMs(FB_CIF.football, 'OT1')).toBe(0);
		expect(periodMs(FB_CIF.football, 'FT')).toBe(0);
	});
	it('regulation runs in order', () => {
		const order = (['Q1', 'Q2', 'HT', 'Q3'] as const).map((p) => nextPeriod(at(game(), p, 7, 3)));
		expect(order).toEqual(['Q2', 'HT', 'Q3', 'Q4']);
	});
	it('a tie goes to overtime and a lead ends the game', () => {
		const s = game();
		expect(nextPeriod(at(s, 'Q4', 7, 7))).toBe('OT1');
		expect(nextPeriod(at(s, 'Q4', 7, 3))).toBe('FT');
		expect(nextPeriod(at(s, 'OT1', 7, 7))).toBe('OT2');
		expect(nextPeriod(at(s, 'OT2', 9, 7))).toBe('FT');
		expect(nextPeriod({ ...at(s, 'Q4', 7, 7), rules: { ...s.rules, overtime: false } })).toBe('FT');
	});
	it('overtime stops after OT20', () => {
		expect(nextPeriod(at(game(), 'OT19', 7, 7))).toBe('OT20');
		expect(nextPeriod(at(game(), 'OT20', 7, 7))).toBe('FT');
	});
	it('lists the periods reached', () => {
		expect(periodOrder(game())).toEqual(['Q1', 'Q2', 'HT', 'Q3', 'Q4', 'OT1', 'FT']);
		expect(periodOrder(at(game(), 'OT3'))).toEqual(['Q1', 'Q2', 'HT', 'Q3', 'Q4', 'OT1', 'OT2', 'OT3', 'FT']);
		expect(periodOrder({ ...game(), rules: { ...FB_CIF.football, overtime: false } })).not.toContain('OT1');
	});
});

describe('enterPeriod', () => {
	const used = (s: FootballState): FootballState => ({ ...s, flag: true, scores: { home: { score: 0, to: 0 }, away: { score: 0, to: 1 } } });
	it('a second half resets timeouts and kicks off (football)', () => {
		const s = enterPeriod(used(at(game(), 'HT')), 'Q3');
		expect(s.scores.home.to).toBe(3);
		expect(s.scores.away.to).toBe(3);
		expect(s.ball.phase).toBe('kickoff');
		expect(s.flag).toBe(false);
		expect(s.clock).toEqual({ remainingMs: 720000, runningSince: null });
	});
	it('a second half starts a series at the 14 (flag)', () => {
		expect(enterPeriod(at(game('flag'), 'HT'), 'Q3').ball).toMatchObject({ p: 14, ltg: 20, down: 1, phase: 'downs' });
	});
	it('the 2nd quarter and halftime keep timeouts and the ball', () => {
		const s = used(at(game(), 'Q1'));
		expect(enterPeriod(s, 'Q2').scores).toEqual(s.scores);
		expect(enterPeriod(s, 'HT').clock.remainingMs).toBe(900000);
	});
	it('overtime starts goal to go at the spot', () => {
		const fb = enterPeriod(used(at(game(), 'OT1', 7, 7)), 'OT2');
		expect(fb.scores.home.to).toBe(1);
		expect(fb.ball).toMatchObject({ p: 90, ltg: 100, phase: 'downs' });
		expect(fb.clock).toEqual({ remainingMs: 0, runningSince: null });
		expect(enterPeriod(at(game('flag'), 'Q4'), 'OT1').ball).toMatchObject({ p: 60, ltg: 80 });
	});
});

describe('running clock', () => {
	it('football 35 from the 4th quarter', () => {
		expect(mercyNow(at(game(), 'Q3', 35, 0), 0)).toBe(false);
		expect(mercyNow(at(game(), 'Q4', 35, 0), 0)).toBe(true);
		expect(mercyNow(at(game(), 'Q4', 34, 0), 0)).toBe(false);
	});
	it('latches once and stays on', () => {
		const first = latchRunningClock(at(game(), 'Q4', 35, 0), 0);
		expect(first.latched).toBe(true);
		expect(first.state.rc.latched).toBe(true);
		expect(latchRunningClock(first.state, 0).latched).toBe(false);
		const cut = at(first.state, 'Q4', 35, 7);
		expect(runningClockOn(cut)).toBe(true);
	});
	it('flag 28 in the final 2:00', () => {
		const flag = (period: FbPeriod, ms: number): boolean => mercyNow(at(game('flag'), period, 28, 0, ms), 0);
		expect(flag('Q4', 121000)).toBe(false);
		expect(flag('Q4', 120000)).toBe(true);
		expect(flag('Q3', 60000)).toBe(false);
	});
	it('reads a running clock at now', () => {
		const s = { ...at(game('flag'), 'Q4', 28, 0, 125000), clock: { remainingMs: 125000, runningSince: 1000 } };
		expect(mercyNow(s, 1000)).toBe(false);
		expect(mercyNow(s, 6000)).toBe(true);
	});
	it('second half counts Q3', () => {
		const s = { ...at(game(), 'Q3', 35, 0), rules: { ...FB_CIF.football, mercyFrom: 'h2' as const } };
		expect(mercyNow(s, 0)).toBe(true);
	});
	it('a lead of 0 points never counts and 0 means off', () => {
		const s = { ...at(game(), 'Q4', 40, 0), rules: { ...FB_CIF.football, mercyPts: 0 } };
		expect(mercyNow(s, 0)).toBe(false);
	});
	it('off, on and break periods', () => {
		const latched = { ...at(game(), 'Q2'), rc: { mode: 'off' as const, latched: true } };
		expect(runningClockOn(latched)).toBe(false);
		expect(runningClockOn({ ...at(game(), 'Q2'), rc: { mode: 'on', latched: false } })).toBe(true);
		expect(runningClockOn({ ...at(game(), 'HT'), rc: { mode: 'on', latched: true } })).toBe(false);
		expect(runningClockOn({ ...at(game(), 'FT'), rc: { mode: 'on', latched: true } })).toBe(false);
	});
});

describe('tryPoints and comeback', () => {
	it('flag requires 2 from the third overtime', () => {
		expect(tryPoints(at(game('flag'), 'OT2'))).toBe(1);
		expect(tryPoints(at(game('flag'), 'OT3'))).toBe(2);
		expect(tryPoints(at(game('flag'), 'Q4'))).toBe(1);
		expect(tryPoints(at(game(), 'OT5'))).toBe(1);
	});
	it('comeback only in flag, after the try, for a trailing scorer', () => {
		const scored = (mode: 'football' | 'flag', who: Team | null, home: number, away: number): FootballState => ({
			...at(game(mode), 'Q2', home, away), lastScorer: who, ball: { off: who === 'home' ? 'away' : 'home', p: 14, ltg: 20, down: 1, phase: 'downs' },
		});
		expect(canComeback(scored('flag', 'home', 6, 12))).toBe(true);
		expect(canComeback(scored('football', 'home', 6, 12))).toBe(false);
		expect(canComeback(scored('flag', 'home', 12, 6))).toBe(false);
		expect(canComeback(scored('flag', null, 6, 12))).toBe(false);
		const pending = scored('flag', 'home', 6, 12);
		expect(canComeback({ ...pending, ball: { ...pending.ball, phase: 'try1' } })).toBe(false);
	});
});
