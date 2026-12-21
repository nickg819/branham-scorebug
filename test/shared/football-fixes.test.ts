import { describe, it, expect } from 'vitest';
import { reduce } from '../../src/shared/reducer';
import { parseAction } from '../../src/shared/actions';
import { freshFootball, mercyNow } from '../../src/shared/football/periods';
import { enforce, FIELDS } from '../../src/shared/football/field';
import { penaltyText } from '../../src/shared/football/text';
import { checkFootballShape } from '../../src/shared/football/pack';
import { validRule } from '../../src/shared/football/rulecheck';
import { FB_CIF } from '../../src/shared/football/constants';
import { BRANHAM } from '../../src/shared/constants';
import type { Ball, FbPeriod, FootballRules, FootballState } from '../../src/shared/football/types';
import type { Action, GameEvent, TeamInfo } from '../../src/shared/types';

const AWAY: TeamInfo = { name: 'WILLOW GLEN', short: 'WG', color: '#aa0000', dark: '#550000', accent: '#ffffff', logo: null };
const TEAMS = { home: BRANHAM, away: AWAY };
const game = (mode: 'football' | 'flag' = 'football', over: Partial<FootballRules> = {}): FootballState => freshFootball({ ...FB_CIF[mode], ...over }, TEAMS, 'c');
const withBall = (s: FootballState, b: Partial<Ball>, period: FbPeriod = s.period): FootballState => ({ ...s, period, ball: { ...s.ball, ...b } });
const run = (s: FootballState, a: Action, now = 0): { state: FootballState; events: GameEvent[] } => {
	const r = reduce(s, a, now);
	if (r.state.sport !== 'football') throw new Error('not football');
	return { state: r.state, events: r.events };
};
const same = (s: FootballState, a: Action, now = 0): void => expect(run(s, a, now).state).toBe(s);
const downs = (off: 'home' | 'away', p: number, ltg: number, d: 1 | 2 | 3 | 4 = 1): Partial<Ball> => ({ off, p, ltg, down: d, phase: 'downs' });

describe('1 nfhs and footballMode', () => {
	it('nfhs reloads the rules and clamps, keeping the ball and a pending try', () => {
		const s = { ...withBall(game('football', { qtrMin: 15, toPerHalf: 5 }), { phase: 'try1', p: 97, off: 'home' }), clock: { remainingMs: 900000, runningSince: null } };
		s.scores.home.to = 5;
		const r = run(s, { type: 'nfhs' }).state;
		expect(r.rules).toEqual(FB_CIF.football);
		expect(r.clock.remainingMs).toBe(720000);
		expect(r.scores.home.to).toBe(3);
		expect(r.ball).toEqual(s.ball);
	});
	it('nfhs with nothing to change, and footballMode to the loaded mode, return the same object', () => {
		same(game(), { type: 'nfhs' });
		same(game('flag'), { type: 'footballMode', mode: 'flag' });
	});
});

describe('2 overtime series are goal to go', () => {
	it.each([['football', 25, 75], ['flag', 25, 55], ['football', 10, 90], ['flag', 20, 60]] as const)('%s otSpot %i starts at %i with ltg = length', (mode, spot, p) => {
		const len = FIELDS[mode].len;
		const ot = withBall(game(mode, { otSpot: spot }), { off: 'home' }, 'OT1');
		expect(run(ot, { type: 'otSeries' }).state.ball).toEqual({ off: 'home', p, ltg: len, down: 1, phase: 'downs' });
		const q4 = { ...game(mode, { otSpot: spot }), scores: { home: { score: 7, to: 3 }, away: { score: 7, to: 3 } } };
		const entered = run({ ...q4, period: 'Q4' }, { type: 'period', step: 1 }).state;
		expect(entered.ball).toMatchObject({ p, ltg: len, down: 1 });
	});
	it('after a score in overtime the series is goal to go', () => {
		const s = withBall(game('football', { otSpot: 25 }), { off: 'home', phase: 'try1', p: 97 }, 'OT1');
		expect(run(s, { type: 'tryResult', good: false, player: '' }).state.ball).toMatchObject({ off: 'away', p: 75, ltg: 100 });
	});
	it('a first down, a gain past the line and an automatic first down keep ltg = length in overtime', () => {
		const s = withBall(game(), downs('home', 50, 60, 2), 'OT1');
		expect(run(s, { type: 'firstDown' }).state.ball.ltg).toBe(100);
		expect(run(s, { type: 'gain', yards: 12 }).state.ball.ltg).toBe(100);
		const pen: Action = { type: 'penalty', result: 'enforce', name: 'ROUGHING THE PASSER', yards: 15, team: 'away', effect: 'af' };
		expect(run(s, pen).state.ball).toMatchObject({ p: 65, ltg: 100, down: 1 });
		expect(run(s, { type: 'spot', side: 'home', yard: 55, first: true }).state.ball.ltg).toBe(100);
	});
	it('regulation first downs still go 10', () => {
		expect(run(withBall(game(), downs('home', 50, 60, 2)), { type: 'firstDown' }).state.ball.ltg).toBe(60);
	});
});

describe('3 to 7 guards', () => {
	it('firstDown and turnover do nothing during a try', () => {
		const t = withBall(game(), { phase: 'try1', off: 'home', p: 97 });
		same(t, { type: 'firstDown' });
		same(t, { type: 'turnover', kind: 'fumble' });
		same(t, { type: 'gain', yards: 3 });
		same(t, { type: 'nextDown' });
	});
	it('otSeries only in overtime, kickoff never in overtime', () => {
		same(game(), { type: 'otSeries' });
		same(withBall(game(), {}, 'OT1'), { type: 'kickoff' });
	});
	it('clockSet and clockNudge change nothing when a stopped clock keeps its time', () => {
		same(game(), { type: 'clockNudge', ms: 1000 });
		same(game(), { type: 'clockSet', ms: 720000 });
		const zero = { ...game(), clock: { remainingMs: 0, runningSince: null } };
		same(zero, { type: 'clockNudge', ms: -1000 });
		same(zero, { type: 'clockSet', ms: 0 });
		expect(run(game(), { type: 'clockNudge', ms: -1000 }).state.clock.remainingMs).toBe(719000);
	});
	it('no plays outside play periods and overtime', () => {
		for (const period of ['HT', 'FT'] as const) {
			const s = withBall(game(), downs('home', 65, 69, 3), period);
			for (const a of [{ type: 'gain', yards: 5 }, { type: 'nextDown' }, { type: 'firstDown' }, { type: 'turnover', kind: 'interception' }] as Action[]) same(s, a);
		}
	});
});

describe('6 overtime possession', () => {
	const ot = (): FootballState => withBall(game('football', { otSpot: 15 }), downs('home', 90, 100, 3), 'OT1');
	const series = { off: 'away', p: 85, ltg: 100, down: 1, phase: 'downs' };
	it('turnover, turnover on downs and possession give the other team its series at the spot', () => {
		expect(run(ot(), { type: 'turnover', kind: 'interception' }).state.ball).toEqual(series);
		expect(run(withBall(ot(), { down: 4 }), { type: 'nextDown' }).state.ball).toEqual(series);
		expect(run(withBall(ot(), { down: 4 }), { type: 'gain', yards: 1 }).state.ball).toEqual(series);
		expect(run(ot(), { type: 'possession', team: 'away' }).state.ball).toEqual(series);
	});
	it('the strip still names the new offense', () => {
		expect(run(ot(), { type: 'turnover', kind: 'fumble' }).events[1]).toMatchObject({ text: 'FUMBLE RECOVERED \u00b7 WILLOW GLEN BALL' });
	});
	it('a safety in overtime gives the scoring team the series', () => {
		const r = run(ot(), { type: 'safety', team: 'home', player: '' }).state;
		expect(r.ball).toEqual({ off: 'home', p: 85, ltg: 100, down: 1, phase: 'downs' });
	});
	it('a safety in regulation still gives a free kick', () => {
		expect(run(game(), { type: 'safety', team: 'home', player: '' }).state.ball.phase).toBe('freekick');
	});
});

describe('8 and 9 spot and tryKind', () => {
	it('spot clamps the yard to the half of the field', () => {
		const s = withBall(game('flag'), downs('home', 30, 40, 1));
		expect(run(s, { type: 'spot', side: 'home', yard: 60, first: false }).state.ball.p).toBe(40);
		expect(run(s, { type: 'spot', side: 'away', yard: 60, first: false }).state.ball.p).toBe(40);
	});
	it('tryKind 1 does nothing when the rules require 2', () => {
		const s = withBall(game('flag'), { phase: 'try2', off: 'home', p: 70 }, 'OT3');
		same(s, { type: 'tryKind', points: 1 });
	});
});

describe('10 runningClock', () => {
	it('the mode it already has changes nothing', () => {
		same(game(), { type: 'runningClock', mode: 'auto' });
		same({ ...game(), rc: { mode: 'auto', latched: true } }, { type: 'runningClock', mode: 'auto' });
		same({ ...game(), rc: { mode: 'on', latched: false } }, { type: 'runningClock', mode: 'on' });
	});
});

describe('11 and 12 rule values', () => {
	it('validRule checks ranges, booleans and mercyFrom', () => {
		expect(validRule('qtrMin', 15)).toBe(true);
		expect(validRule('qtrMin', 16)).toBe(false);
		expect(validRule('qtrMin', Number.NaN)).toBe(false);
		expect(validRule('qtrMin', Infinity)).toBe(false);
		expect(validRule('qtrMin', 1.5)).toBe(false);
		expect(validRule('overtime', false)).toBe(true);
		expect(validRule('overtime', 0)).toBe(false);
		expect(validRule('mercyFrom', 'h2')).toBe(true);
		expect(validRule('mercyFrom', 'x')).toBe(false);
		expect(validRule('mode', 'flag')).toBe(true);
		for (const key of ['__proto__', 'constructor', 'toString', 'nope']) expect(validRule(key, 1)).toBe(false);
	});
	it('the parser refuses NaN, Infinity and odd keys', () => {
		for (const value of [Number.NaN, Infinity, -Infinity, null]) expect(parseAction({ type: 'footballSetting', key: 'qtrMin', value })).toBeNull();
		expect(parseAction({ type: 'footballSetting', key: '__proto__', value: 1 })).toBeNull();
		expect(parseAction({ type: 'footballSetting', key: 'constructor', value: 1 })).toBeNull();
		expect(parseAction({ type: 'footballSetting', key: 'mode', value: 'flag' })).toBeNull();
	});
	it('the reducer refuses them too', () => {
		const s = game();
		for (const a of [{ key: 'qtrMin', value: Number.NaN }, { key: 'mode', value: 'flag' }, { key: '__proto__', value: 1 }] as unknown as Array<{ key: keyof FootballRules; value: number }>) {
			same(s, { type: 'footballSetting', ...a });
		}
	});
});

describe('13 saved state checks', () => {
	const shape = (fn: (o: Record<string, unknown>) => void): (() => void) => () => {
		const o = JSON.parse(JSON.stringify(game())) as Record<string, unknown>;
		fn(o);
		checkFootballShape(o as unknown as FootballState);
	};
	it('a good state passes', () => expect(shape(() => undefined)).not.toThrow());
	it('period must be a real period', () => {
		expect(shape((o) => { o.period = 'Q5'; })).toThrow('state.json has no period');
		expect(shape((o) => { o.period = 'OT21'; })).toThrow('state.json has no period');
		expect(shape((o) => { o.period = 'OT20'; })).not.toThrow();
		expect(shape((o) => { o.period = 'HT'; })).not.toThrow();
	});
	it('every rule must be valid', () => {
		expect(shape((o) => { (o.rules as Record<string, unknown>).qtrMin = 99; })).toThrow('state.json has no rules');
		expect(shape((o) => { (o.rules as Record<string, unknown>).overtime = 'yes'; })).toThrow('state.json has no rules');
		expect(shape((o) => { (o.rules as Record<string, unknown>).mercyFrom = 'x'; })).toThrow('state.json has no rules');
		expect(shape((o) => { delete (o.rules as Record<string, unknown>).otSpot; })).toThrow('state.json has no rules');
	});
	it('ball.down and rc.mode must be valid', () => {
		expect(shape((o) => { (o.ball as Record<string, unknown>).down = 9; })).toThrow('state.json has no ball');
		expect(shape((o) => { (o.rc as Record<string, unknown>).mode = 'maybe'; })).toThrow('state.json has no rc');
	});
});

describe('tasks 1 and 2 follow-ups', () => {
	it('one yard reads 1 YARD', () => {
		expect(penaltyText('enforce', { name: 'HOLDING', yards: 1, team: 'home', effect: 'none' }, 'BRANHAM')).toBe('PENALTY \u00b7 HOLDING \u00b7 BRANHAM \u00b7 1 YARD');
		expect(penaltyText('enforce', { name: 'HOLDING', yards: 5, team: 'home', effect: 'none' }, 'BRANHAM')).toMatch(/5 YARDS$/);
	});
	it('mercyPts 0 never starts the running clock', () => {
		const s = { ...game('football', { mercyPts: 0 }), period: 'Q4' as const, scores: { home: { score: 35, to: 3 }, away: { score: 0, to: 3 } } };
		expect(mercyNow(s, 0)).toBe(false);
	});
	it('loss of down on 4th down stays 4th', () => {
		const b: Ball = { off: 'home', p: 40, ltg: 50, down: 4, phase: 'downs' };
		expect(enforce(FIELDS.football, b, { name: 'INTENTIONAL GROUNDING', yards: 5, team: 'home', effect: 'lod' }).ball.down).toBe(4);
	});
});
