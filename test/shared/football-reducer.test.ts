import { describe, it, expect } from 'vitest';
import { reduce } from '../../src/shared/reducer';
import { parseAction } from '../../src/shared/actions';
import { freshFootball } from '../../src/shared/football/periods';
import { FB_CIF } from '../../src/shared/football/constants';
import { BRANHAM } from '../../src/shared/constants';
import type { Ball, FbPeriod, FootballState } from '../../src/shared/football/types';
import type { Action, GameEvent, GameState, Team, TeamInfo } from '../../src/shared/types';

const AWAY: TeamInfo = { name: 'WILLOW GLEN', short: 'WG', color: '#aa0000', dark: '#550000', accent: '#ffffff', logo: null };
const TEAMS = { home: BRANHAM, away: AWAY };
const game = (mode: 'football' | 'flag' = 'football'): FootballState => freshFootball(FB_CIF[mode], TEAMS, 'c');
const fb = (s: GameState): FootballState => {
	if (s.sport !== 'football') throw new Error('not football');
	return s;
};
const run = (s: FootballState, a: Action, now = 0): { state: FootballState; events: GameEvent[] } => {
	const r = reduce(s, a, now);
	return { state: fb(r.state), events: r.events };
};
function at(s: FootballState, o: { period?: FbPeriod; home?: number; away?: number; ms?: number; ball?: Partial<Ball> }): FootballState {
	return {
		...s,
		period: o.period ?? s.period,
		clock: { remainingMs: o.ms ?? s.clock.remainingMs, runningSince: null },
		scores: { home: { ...s.scores.home, score: o.home ?? s.scores.home.score }, away: { ...s.scores.away, score: o.away ?? s.scores.away.score } },
		ball: { ...s.ball, ...o.ball },
	};
}
const down = (off: Team, p: number, ltg: number, d: 1 | 2 | 3 | 4): Partial<Ball> => ({ off, p, ltg, down: d, phase: 'downs' });
const td = (team: Team, player = ''): Action => ({ type: 'touchdown', team, player });
const strips = (events: GameEvent[]) => events.filter((e) => e.type === 'strip');

describe('touchdown and tries', () => {
	it('touchdown scores 6, starts the try at the 3 and uses the pending name once', () => {
		const s = { ...game(), flag: true, pending: { home: '8 J. SMITH', away: '' } };
		const r = run(s, td('home'));
		expect(r.state.scores.home.score).toBe(6);
		expect(r.state.ball).toMatchObject({ phase: 'try1', p: 97, off: 'home' });
		expect(r.state.flag).toBe(false);
		expect(r.state.lastScorer).toBe('home');
		expect(r.state.pending.home).toBe('');
		expect(r.events).toEqual([{ type: 'fbScore', team: 'home', from: 0, to: 6, word: 'TOUCHDOWN', strip: { text: 'TOUCHDOWN \u00b7 8 J. SMITH', team: 'home', glyphs: [] } }]);
	});
	it('a typed name wins and falls back to the team name', () => {
		const e = run(game(), td('away', 'jones')).events[0];
		expect(e).toMatchObject({ strip: { text: 'TOUCHDOWN \u00b7 JONES' } });
		expect(run(game(), td('away')).events[0]).toMatchObject({ strip: { text: 'TOUCHDOWN \u00b7 WILLOW GLEN' } });
	});
	it('a good PAT adds 1 with no word and sets a kickoff in football', () => {
		const s = run(game(), td('home')).state;
		const r = run(s, { type: 'tryResult', good: true, player: '' });
		expect(r.state.scores.home.score).toBe(7);
		expect(r.state.ball).toMatchObject({ phase: 'kickoff', off: 'home' });
		expect(r.events).toEqual([{ type: 'fbScore', team: 'home', from: 6, to: 7, word: null, strip: { text: 'PAT GOOD \u00b7 BRANHAM', team: 'home', glyphs: [] } }]);
	});
	it('a good try in flag gives the other team a series at its 14', () => {
		const s = run(game('flag'), td('home')).state;
		const r = run(s, { type: 'tryResult', good: true, player: '' });
		expect(r.state.ball).toEqual({ off: 'away', p: 14, ltg: 20, down: 1, phase: 'downs' });
	});
	it('a failed try posts a strip with no score', () => {
		const s = run(game(), td('home')).state;
		const r = run(s, { type: 'tryResult', good: false, player: '' });
		expect(r.state.scores.home.score).toBe(6);
		expect(r.events).toEqual([{ type: 'strip', text: 'PAT NO GOOD \u00b7 BRANHAM', team: 'home', glyphs: [] }]);
		expect(r.state.ball.phase).toBe('kickoff');
	});
	it('tryResult outside a try changes nothing', () => {
		const s = game();
		const r = reduce(s, { type: 'tryResult', good: true, player: '' }, 0);
		expect(r.state).toBe(s);
		expect(r.events).toEqual([]);
	});
	it('tryKind 2 moves the ball to the 3 in football and the 10 in flag', () => {
		expect(run(run(game(), td('home')).state, { type: 'tryKind', points: 2 }).state.ball).toMatchObject({ phase: 'try2', p: 97 });
		expect(run(run(game('flag'), td('home')).state, { type: 'tryKind', points: 2 }).state.ball).toMatchObject({ phase: 'try2', p: 70 });
	});
	it('tryKind outside a try, or to the same kind, changes nothing', () => {
		const s = game();
		expect(reduce(s, { type: 'tryKind', points: 2 }, 0).state).toBe(s);
		const t = run(s, td('home')).state;
		expect(reduce(t, { type: 'tryKind', points: 1 }, 0).state).toBe(t);
	});
	it('a required 2-point try in a late overtime', () => {
		const s = at(game('flag'), { period: 'OT3', home: 6, away: 6 });
		expect(run(s, td('home')).state.ball.phase).toBe('try2');
	});
});

describe('overtime has no kickoffs', () => {
	const ot = (mode: 'football' | 'flag') => at(game(mode), { period: 'OT1', ball: down('home', 90, 100, 1) });
	it('a good try hands the other team a series at the overtime spot, football', () => {
		const s = run(ot('football'), td('home')).state;
		const r = run(s, { type: 'tryResult', good: true, player: '' });
		expect(r.state.ball).toMatchObject({ off: 'away', p: 90, ltg: 100, down: 1, phase: 'downs' });
	});
	it('a good try hands the other team a series at the overtime spot, flag', () => {
		const s = run(ot('flag'), td('home')).state;
		const r = run(s, { type: 'tryResult', good: true, player: '' });
		expect(r.state.ball).toMatchObject({ off: 'away', p: 60, ltg: 80, phase: 'downs' });
	});
	it('a failed try does the same', () => {
		const s = run(ot('football'), td('home')).state;
		expect(run(s, { type: 'tryResult', good: false, player: '' }).state.ball).toMatchObject({ off: 'away', p: 90, phase: 'downs' });
	});
	it('a field goal in overtime gives the other team the series', () => {
		const r = run(ot('football'), { type: 'fieldGoal', team: 'home', player: '' });
		expect(r.state.scores.home.score).toBe(3);
		expect(r.state.ball).toMatchObject({ off: 'away', p: 90, phase: 'downs' });
	});
	it('regulation still kicks off after a field goal', () => {
		const r = run(game(), { type: 'fieldGoal', team: 'home', player: '' });
		expect(r.state.ball).toMatchObject({ off: 'home', phase: 'kickoff' });
	});
});

describe('other scores', () => {
	it('safety gives the defense 2 and a free kick from the scored-on team 20', () => {
		const r = run(game(), { type: 'safety', team: 'away', player: '' });
		expect(r.state.scores.away.score).toBe(2);
		expect(r.state.ball).toEqual({ off: 'home', p: 20, ltg: 30, down: 1, phase: 'freekick' });
		expect(r.events[0]).toMatchObject({ type: 'fbScore', word: 'SAFETY', team: 'away' });
	});
	it('field goal does not exist in flag', () => {
		const s = game('flag');
		const r = reduce(s, { type: 'fieldGoal', team: 'home', player: '' }, 0);
		expect(r.state).toBe(s);
		expect(r.events).toEqual([]);
	});
	it('field goal in football gives 3 and a kickoff by the scorer', () => {
		const r = run(game(), { type: 'fieldGoal', team: 'away', player: '' });
		expect(r.state.scores.away.score).toBe(3);
		expect(r.state.ball).toMatchObject({ off: 'away', phase: 'kickoff' });
		expect(r.events[0]).toMatchObject({ word: 'FIELD GOAL' });
	});
	it('score adjusts by 1 with no event and ignores other deltas', () => {
		const r = run(game(), { type: 'score', team: 'home', delta: 1 });
		expect(r.state.scores.home.score).toBe(1);
		expect(r.events).toEqual([]);
		expect(run(r.state, { type: 'score', team: 'home', delta: -1 }).state.scores.home.score).toBe(0);
		const s = game();
		expect(reduce(s, { type: 'score', team: 'home', delta: 6 }, 0).state).toBe(s);
		expect(reduce(s, { type: 'score', team: 'home', delta: -1 }, 0).state).toBe(s);
	});
	it('player sets the pending name', () => {
		const s = run(game(), { type: 'player', team: 'home', player: '7 X' }).state;
		expect(s.pending.home).toBe('7 X');
		expect(reduce(s, { type: 'player', team: 'home', player: '7 X' }, 0).state).toBe(s);
	});
});

describe('the ball', () => {
	const third = (): FootballState => at(game(), { ball: down('home', 65, 69, 3) });
	it('a gain past the line to gain is a first down with a hero', () => {
		const r = run(third(), { type: 'gain', yards: 5 });
		expect(r.state.ball).toMatchObject({ p: 70, ltg: 80, down: 1 });
		expect(r.events).toEqual([{ type: 'hero', text: '1ST DOWN', team: 'home', ms: 1600 }]);
	});
	it('a short gain is the next down, no event', () => {
		const r = run(third(), { type: 'gain', yards: 2 });
		expect(r.state.ball).toMatchObject({ p: 67, down: 4 });
		expect(r.events).toEqual([]);
	});
	it('a gain outside a down changes nothing', () => {
		const s = game();
		expect(reduce(s, { type: 'gain', yards: 5 }, 0).state).toBe(s);
	});
	it('nextDown at 4th is a turnover on downs with a pop and a strip', () => {
		const s = at(game(), { ball: down('home', 65, 69, 4) });
		const r = run(s, { type: 'nextDown' });
		expect(r.state.ball).toMatchObject({ off: 'away', p: 35, down: 1 });
		expect(r.events).toEqual([
			{ type: 'possessionPop' },
			{ type: 'strip', text: 'TURNOVER ON DOWNS \u00b7 WILLOW GLEN BALL', team: 'away', glyphs: [] },
		]);
	});
	it('a stuffed 4th down gain turns the ball over', () => {
		const s = at(game(), { ball: down('home', 65, 69, 4) });
		expect(run(s, { type: 'gain', yards: 1 }).state.ball.off).toBe('away');
	});
	it('nextDown before 4th adds a down', () => {
		const r = run(third(), { type: 'nextDown' });
		expect(r.state.ball.down).toBe(4);
		expect(r.events).toEqual([]);
	});
	it('interception and fumble name the new offense', () => {
		const r = run(third(), { type: 'turnover', kind: 'interception' });
		expect(strips(r.events)[0]).toMatchObject({ text: 'INTERCEPTION \u00b7 WILLOW GLEN BALL', team: 'away' });
		expect(r.state.ball).toMatchObject({ off: 'away', p: 35 });
		const f = run(third(), { type: 'turnover', kind: 'fumble' });
		expect(strips(f.events)[0]).toMatchObject({ text: 'FUMBLE RECOVERED \u00b7 WILLOW GLEN BALL' });
	});
	it('possession flips the field with a pop and no strip', () => {
		const r = run(third(), { type: 'possession', team: 'away' });
		expect(r.state.ball).toMatchObject({ off: 'away', p: 35, down: 1, phase: 'downs' });
		expect(r.events).toEqual([{ type: 'possessionPop' }]);
		const s = third();
		expect(reduce(s, { type: 'possession', team: 'home' }, 0).state).toBe(s);
	});
	it('spot reads the side from the offense', () => {
		expect(run(third(), { type: 'spot', side: 'away', yard: 35, first: false }).state.ball.p).toBe(65);
		expect(run(third(), { type: 'spot', side: 'home', yard: 22, first: false }).state.ball.p).toBe(22);
		expect(run(third(), { type: 'spot', side: 'away', yard: 35, first: true }).state.ball).toMatchObject({ p: 65, ltg: 75, down: 1 });
	});
	it('down and toGo set the series', () => {
		expect(run(third(), { type: 'down', down: 2 }).state.ball.down).toBe(2);
		expect(run(third(), { type: 'toGo', yards: 7 }).state.ball.ltg).toBe(72);
		const s = third();
		expect(reduce(s, { type: 'down', down: 3 }, 0).state).toBe(s);
	});
	it('firstDown starts a series where the ball is', () => {
		const r = run(third(), { type: 'firstDown' });
		expect(r.state.ball).toMatchObject({ p: 65, ltg: 75, down: 1 });
		expect(r.events[0]).toMatchObject({ type: 'hero', text: '1ST DOWN' });
	});
	it('kickoff sets the phase in football and does nothing in flag', () => {
		expect(run(third(), { type: 'kickoff' }).state.ball.phase).toBe('kickoff');
		const f = game('flag');
		expect(reduce(f, { type: 'kickoff' }, 0).state).toBe(f);
	});
	it('otSeries starts goal to go at the overtime spot', () => {
		expect(run({ ...third(), period: 'OT1' }, { type: 'otSeries' }).state.ball).toMatchObject({ p: 90, ltg: 100, down: 1 });
	});
});

describe('penalties and the flag', () => {
	const pen = (result: 'enforce' | 'declined' | 'offsetting' | 'pickedUp', team: Team = 'away', yards = 15): Extract<Action, { type: 'penalty' }> => ({
		type: 'penalty', result, name: 'HOLDING', yards, team, effect: 'none',
	});
	const s = { ...at(game(), { ball: down('home', 65, 69, 3) }), flag: true };
	it('enforce moves the ball, clears the flag and puts the flag glyph on the strip', () => {
		const r = run(s, pen('enforce', 'away', 10));
		expect(r.state.flag).toBe(false);
		expect(r.state.ball.p).toBe(75);
		expect(r.state.ball.down).toBe(1);
		expect(r.events).toEqual([{ type: 'strip', text: 'PENALTY \u00b7 HOLDING \u00b7 WILLOW GLEN \u00b7 10 YARDS', team: 'away', glyphs: ['flag'] }]);
	});
	it('the other results leave the ball alone', () => {
		const r = run(s, pen('declined'));
		expect(r.state.ball).toEqual(s.ball);
		expect(r.state.flag).toBe(false);
		expect(r.events).toEqual([{ type: 'strip', text: 'PENALTY DECLINED \u00b7 HOLDING \u00b7 WILLOW GLEN', team: 'away', glyphs: ['flag'] }]);
		expect(run(s, pen('offsetting')).events).toEqual([{ type: 'strip', text: 'OFFSETTING PENALTIES \u00b7 REPLAY THE DOWN', team: null, glyphs: ['flag'] }]);
		expect(run(s, pen('pickedUp')).events).toEqual([{ type: 'strip', text: 'FLAG PICKED UP', team: null, glyphs: ['flag'] }]);
	});
	it('a blank name leaves the name out', () => {
		const r = run(s, { ...pen('declined'), name: '' });
		expect(strips(r.events)[0]).toMatchObject({ text: 'PENALTY DECLINED \u00b7 WILLOW GLEN' });
	});
	it('flag null throws the flag and stops the clock', () => {
		const running = { ...game(), clock: { remainingMs: 600000, runningSince: 1000 } };
		const r = run(running, { type: 'flag', on: null }, 6000);
		expect(r.state.flag).toBe(true);
		expect(r.state.clock).toEqual({ remainingMs: 595000, runningSince: null });
		expect(run(r.state, { type: 'flag', on: null }).state.flag).toBe(false);
		expect(reduce(r.state, { type: 'flag', on: true }, 0).state).toBe(r.state);
	});
});

describe('clock, timeouts and periods', () => {
	it('clockToggle runs and stops a quarter clock, and does nothing in overtime', () => {
		const r = run(game(), { type: 'clockToggle' }, 1000);
		expect(r.state.clock).toEqual({ remainingMs: 720000, runningSince: 1000 });
		const ot = at(game(), { period: 'OT1', ms: 0 });
		expect(reduce(ot, { type: 'clockToggle' }, 0).state).toBe(ot);
	});
	it('tick holds a finished clock at 0 with no events', () => {
		const s = { ...game(), clock: { remainingMs: 5000, runningSince: 1000 } };
		const r = run(s, { type: 'tick' }, 9000);
		expect(r.state.clock).toEqual({ remainingMs: 0, runningSince: null });
		expect(r.events).toEqual([]);
		const idle = game();
		expect(reduce(idle, { type: 'tick' }, 9000).state).toBe(idle);
	});
	it('clockSet and clockNudge clamp to the quarter', () => {
		expect(run(game(), { type: 'clockSet', ms: 9999999 }).state.clock.remainingMs).toBe(720000);
		expect(run(game(), { type: 'clockNudge', ms: -20000 }).state.clock.remainingMs).toBe(700000);
	});
	it('a team timeout stops the clock, takes one and names how many are left', () => {
		const s = { ...game(), clock: { remainingMs: 600000, runningSince: 1000 } };
		const r = run(s, { type: 'teamTimeout', team: 'away' }, 4000);
		expect(r.state.scores.away.to).toBe(2);
		expect(r.state.clock.runningSince).toBeNull();
		expect(r.events).toEqual([
			{ type: 'teamTimeout', team: 'away', left: 2 },
			{ type: 'strip', text: 'WILLOW GLEN \u00b7 2 TIMEOUTS LEFT', team: 'away', glyphs: [] },
		]);
	});
	it('no timeouts left changes nothing, and giving back never passes the total', () => {
		const s = { ...game(), scores: { ...game().scores, away: { score: 0, to: 0 } } };
		expect(reduce(s, { type: 'teamTimeout', team: 'away' }, 0).state).toBe(s);
		const back = run(s, { type: 'teamTimeoutBack', team: 'away' }).state;
		expect(back.scores.away.to).toBe(1);
		const full = game();
		expect(reduce(full, { type: 'teamTimeoutBack', team: 'home' }, 0).state).toBe(full);
	});
	it('a tied Q4 goes to OT1 with no clock and one timeout each', () => {
		const r = run(at(game(), { period: 'Q4', home: 7, away: 7 }), { type: 'period', step: 1 });
		expect(r.state.period).toBe('OT1');
		expect(r.state.clock).toEqual({ remainingMs: 0, runningSince: null });
		expect([r.state.scores.home.to, r.state.scores.away.to]).toEqual([1, 1]);
		expect(r.state.ball).toMatchObject({ phase: 'downs', p: 90 });
	});
	it('a decided overtime ends the game with a final event', () => {
		const r = run(at(game(), { period: 'OT1', home: 13, away: 7 }), { type: 'period', step: 1 });
		expect(r.state.period).toBe('FT');
		expect(r.events).toEqual([{ type: 'final' }]);
	});
	it('period -1 walks back and stops at Q1', () => {
		expect(run(at(game(), { period: 'HT' }), { type: 'period', step: -1 }).state.period).toBe('Q2');
		const s = game();
		expect(reduce(s, { type: 'period', step: -1 }, 0).state).toBe(s);
	});
	it('setQuarter jumps, stops the clock and sets its length; FT emits final', () => {
		const s = { ...game(), clock: { remainingMs: 100000, runningSince: 1000 } };
		const r = run(s, { type: 'setQuarter', id: 'Q3' }, 5000);
		expect(r.state.period).toBe('Q3');
		expect(r.state.clock).toEqual({ remainingMs: 720000, runningSince: null });
		expect(run(s, { type: 'setQuarter', id: 'FT' }).events).toEqual([{ type: 'final' }]);
		expect(reduce(s, { type: 'setQuarter', id: 'Q1' }, 0).state).toBe(s);
		expect(reduce(s, { type: 'setQuarter', id: 'OT30' as FbPeriod }, 0).state).toBe(s);
	});
	it('the shared final action ends the game', () => {
		expect(run(game(), { type: 'final' }).state.period).toBe('FT');
	});
});

describe('running clock', () => {
	const RC = 'RUNNING CLOCK \u00b7 35-POINT RULE';
	it('a 35-point lead in Q4 latches once and says so once', () => {
		const s = at(game(), { period: 'Q4', home: 29, away: 0 });
		const r = run(s, td('home'));
		expect(r.state.rc.latched).toBe(true);
		expect(r.events).toEqual([{ type: 'fbScore', team: 'home', from: 29, to: 35, word: 'TOUCHDOWN',
			strip: { text: 'TOUCHDOWN \u00b7 BRANHAM', team: 'home', glyphs: [] }, then: { text: RC, team: 'home', glyphs: [] } }]);
		const again = run(r.state, { type: 'safety', team: 'home', player: '' });
		expect(strips(again.events)).toEqual([]);
		expect(again.events[0]).not.toHaveProperty('then');
	});
	it('a try that latches carries the message too; a +1 that latches sends a strip', () => {
		const s = at(game(), { period: 'Q4', home: 28, away: 0 });
		const pat = run(run(s, td('home')).state, { type: 'tryResult', good: true, player: '' });
		expect(pat.events).toHaveLength(1);
		expect(pat.events[0]).toMatchObject({ type: 'fbScore', word: null, then: { text: RC, team: 'home' } });
		const plus = run({ ...s, scores: { ...s.scores, home: { ...s.scores.home, score: 34 } } }, { type: 'score', team: 'home', delta: 1 });
		expect(plus.events).toEqual([{ type: 'strip', text: RC, team: 'home', glyphs: [] }]);
	});
	it('a smaller lead does not latch', () => {
		expect(run(at(game(), { period: 'Q4', home: 20, away: 0 }), td('home')).state.rc.latched).toBe(false);
	});
	it('flag latches on the tick that crosses 2:00 with a 28-point lead', () => {
		const s = { ...at(game('flag'), { period: 'Q4', home: 28, away: 0 }), clock: { remainingMs: 125000, runningSince: 0 } };
		expect(run(s, { type: 'tick' }, 2000).state.rc.latched).toBe(false);
		const r = run(s, { type: 'tick' }, 6000);
		expect(r.state.rc.latched).toBe(true);
		expect(r.events).toEqual([{ type: 'strip', text: 'RUNNING CLOCK \u00b7 28-POINT RULE', team: 'home', glyphs: [] }]);
	});
	it('off then auto checks again at once', () => {
		const s = at(game(), { period: 'Q4', home: 35, away: 0 });
		const off = run(s, { type: 'runningClock', mode: 'off' }).state;
		expect(off.rc).toEqual({ mode: 'off', latched: false });
		const back = run(off, { type: 'runningClock', mode: 'auto' });
		expect(back.state.rc).toEqual({ mode: 'auto', latched: true });
		expect(strips(back.events)).toHaveLength(1);
	});
	it('on in a play period shows a neutral strip; auto clears the latch', () => {
		const r = run(game(), { type: 'runningClock', mode: 'on' });
		expect(r.events).toEqual([{ type: 'strip', text: 'RUNNING CLOCK', team: null, glyphs: [] }]);
		const latched = { ...game(), rc: { mode: 'on' as const, latched: true } };
		expect(run(latched, { type: 'runningClock', mode: 'auto' }).state.rc.latched).toBe(false);
		const ht = at(game(), { period: 'HT' });
		expect(run(ht, { type: 'runningClock', mode: 'on' }).events).toEqual([]);
		const same = game();
		expect(reduce(same, { type: 'runningClock', mode: 'auto' }, 0).state).toBe(same);
	});
});

describe('flag football extras', () => {
	it('twoMinute in flag Q2 stops the clock with a hero and a strip', () => {
		const s = { ...at(game('flag'), { period: 'Q2' }), clock: { remainingMs: 120000, runningSince: 0 } };
		const r = run(s, { type: 'twoMinute' }, 1000);
		expect(r.state.clock.runningSince).toBeNull();
		expect(r.events).toEqual([
			{ type: 'hero', text: '2:00 TIMEOUT', team: null, ms: 4000 },
			{ type: 'strip', text: 'TWO-MINUTE TIMEOUT', team: null, glyphs: [] },
		]);
	});
	it('twoMinute does nothing in football or in Q3', () => {
		const f = at(game(), { period: 'Q2' });
		expect(reduce(f, { type: 'twoMinute' }, 0).state).toBe(f);
		const q3 = at(game('flag'), { period: 'Q3' });
		expect(reduce(q3, { type: 'twoMinute' }, 0).state).toBe(q3);
	});
	it('the trailing team keeps the ball, 4th down at its own 20', () => {
		const s = at(game('flag'), { home: 0, away: 14 });
		const scored = run(run(s, td('home')).state, { type: 'tryResult', good: true, player: '' }).state;
		const r = run(scored, { type: 'comeback' });
		expect(r.state.ball).toEqual({ off: 'home', p: 20, ltg: 40, down: 4, phase: 'downs' });
		expect(r.events).toEqual([
			{ type: 'possessionPop' },
			{ type: 'strip', text: 'COMEBACK POSSESSION \u00b7 BRANHAM KEEPS THE BALL', team: 'home', glyphs: [] },
		]);
	});
	it('comeback needs a trailing scorer in flag', () => {
		const s = game('flag');
		expect(reduce(s, { type: 'comeback' }, 0).state).toBe(s);
	});
	it('the opposing scorer wording matches the team name', () => {
		const s = { ...at(game('flag'), { home: 7, away: 1 }), lastScorer: 'away' as Team };
		expect(strips(run(s, { type: 'comeback' }).events)[0]).toMatchObject({ text: 'COMEBACK POSSESSION \u00b7 WILLOW GLEN KEEPS THE BALL' });
	});
});

describe('settings and modes', () => {
	it('footballMode flag loads the flag rules and keeps the ball legal', () => {
		const s = at(game(), { ball: down('home', 95, 100, 1) });
		const r = run(s, { type: 'footballMode', mode: 'flag' });
		expect(r.state.rules).toEqual(FB_CIF.flag);
		expect(r.state.ball).toMatchObject({ p: 14, phase: 'downs' });
		const back = run({ ...r.state, ball: { ...r.state.ball, p: 79 } }, { type: 'footballMode', mode: 'football' });
		expect(back.state.rules).toEqual(FB_CIF.football);
		expect(back.state.ball.p).toBe(79);
	});
	it('nfhs reloads the current mode defaults', () => {
		const s = { ...game('flag'), rules: { ...FB_CIF.flag, qtrMin: 8 } };
		expect(run(s, { type: 'nfhs' }).state.rules).toEqual(FB_CIF.flag);
	});
	it('footballSetting changes one rule, and refuses bad values and mode', () => {
		const s = game();
		expect(run(s, { type: 'footballSetting', key: 'htMin', value: 10 }).state.rules.htMin).toBe(10);
		expect(run(s, { type: 'footballSetting', key: 'overtime', value: false }).state.rules.overtime).toBe(false);
		expect(run(s, { type: 'footballSetting', key: 'mercyFrom', value: 'h2' }).state.rules.mercyFrom).toBe('h2');
		for (const a of [
			{ key: 'qtrMin', value: 99 }, { key: 'qtrMin', value: 'x' }, { key: 'overtime', value: 1 }, { key: 'mercyFrom', value: 'never' },
			{ key: 'mode', value: 'flag' }, { key: 'qtrMin', value: 12 },
		] as const) {
			expect(reduce(s, { type: 'footballSetting', ...a }, 0).state).toBe(s);
		}
	});
	it('a shorter quarter clamps a stopped or running clock, and timeouts cap at the new total', () => {
		const stopped = run(game(), { type: 'footballSetting', key: 'qtrMin', value: 8 }).state;
		expect(stopped.clock.remainingMs).toBe(480000);
		const running = { ...game(), clock: { remainingMs: 600000, runningSince: 1000 } };
		const r = run(running, { type: 'footballSetting', key: 'qtrMin', value: 8 }, 3000).state;
		expect(r.clock).toEqual({ remainingMs: 480000, runningSince: 3000 });
		expect(run(game(), { type: 'footballSetting', key: 'toPerHalf', value: 2 }).state.scores.home.to).toBe(2);
	});
	it('a longer quarter leaves the clock where it is', () => {
		const s = at(game(), { ms: 300000 });
		expect(run(s, { type: 'footballSetting', key: 'qtrMin', value: 15 }).state.clock.remainingMs).toBe(300000);
	});
	it('resetGame keeps rules, design, teams and the down bar, and clears names', () => {
		const rules = { ...FB_CIF.flag, qtrMin: 10 };
		const s = { ...freshFootball(rules, TEAMS, 'b'), downBar: false, pending: { home: 'X', away: 'Y' }, visible: true };
		s.scores.home.score = 14;
		const r = run(s, { type: 'resetGame' });
		expect(r.state).toMatchObject({ rules, design: 'b', downBar: false, pending: { home: '', away: '' }, teams: TEAMS });
		expect(r.state.scores.home.score).toBe(0);
		expect(r.events).toEqual([{ type: 'enter' }]);
	});
});

describe('down bar', () => {
	it('starts on, toggles with null, and an equal set changes nothing', () => {
		const s = game();
		expect(s.downBar).toBe(true);
		const off = run(s, { type: 'downBar', on: null });
		expect(off.state.downBar).toBe(false);
		expect(off.events).toEqual([]);
		expect(run(off.state, { type: 'downBar', on: null }).state.downBar).toBe(true);
		expect(reduce(off.state, { type: 'downBar', on: false }, 0).state).toBe(off.state);
		expect(run(off.state, { type: 'resetGame' }).state.downBar).toBe(false);
	});
});

describe('parseAction', () => {
	it('accepts setQuarter ids with overtimes 1 to 20 only', () => {
		expect(parseAction({ type: 'setQuarter', id: 'OT3' })).toEqual({ type: 'setQuarter', id: 'OT3' });
		expect(parseAction({ type: 'setQuarter', id: 'OT20' })).not.toBeNull();
		expect(parseAction({ type: 'setQuarter', id: 'OT21' })).toBeNull();
		expect(parseAction({ type: 'setQuarter', id: 'OT0' })).toBeNull();
		expect(parseAction({ type: 'setQuarter', id: 'HT' })).not.toBeNull();
		expect(parseAction({ type: 'setPeriod', id: 'OT9' })).toBeNull();
	});
	it('parses scores with an optional name', () => {
		expect(parseAction({ type: 'touchdown', team: 'home', player: ' 8 J ' })).toEqual({ type: 'touchdown', team: 'home', player: '8 J' });
		expect(parseAction({ type: 'safety', team: 'away' })).toEqual({ type: 'safety', team: 'away', player: '' });
		expect(parseAction({ type: 'fieldGoal', team: 'x' })).toBeNull();
		expect(parseAction({ type: 'touchdown', team: 'home', player: 'x'.repeat(30) })).toBeNull();
	});
	it('parses tries and ball actions', () => {
		expect(parseAction({ type: 'tryKind', points: 2 })).toEqual({ type: 'tryKind', points: 2 });
		expect(parseAction({ type: 'tryKind', points: 3 })).toBeNull();
		expect(parseAction({ type: 'tryResult', good: true })).toEqual({ type: 'tryResult', good: true, player: '' });
		expect(parseAction({ type: 'tryResult', good: 'y' })).toBeNull();
		expect(parseAction({ type: 'tryResult', good: true, points: 2 })).toEqual({ type: 'tryResult', good: true, player: '', points: 2 });
		expect(parseAction({ type: 'tryResult', good: true, points: 3 })).toBeNull();
		expect(parseAction({ type: 'receive', team: 'home', yard: 20 })).toEqual({ type: 'receive', team: 'home', yard: 20 });
		expect(parseAction({ type: 'receive', team: 'home', yard: 0 })).toBeNull();
		expect(parseAction({ type: 'down', down: 4 })).toEqual({ type: 'down', down: 4 });
		expect(parseAction({ type: 'down', down: 5 })).toBeNull();
		expect(parseAction({ type: 'toGo', yards: 0 })).toBeNull();
		expect(parseAction({ type: 'spot', side: 'away', yard: 35, first: false })).toEqual({ type: 'spot', side: 'away', yard: 35, first: false });
		expect(parseAction({ type: 'spot', side: 'away', yard: 35 })).toBeNull();
		expect(parseAction({ type: 'gain', yards: -3 })).toEqual({ type: 'gain', yards: -3 });
		expect(parseAction({ type: 'gain', yards: 1.5 })).toBeNull();
		expect(parseAction({ type: 'turnover', kind: 'fumble' })).toEqual({ type: 'turnover', kind: 'fumble' });
		expect(parseAction({ type: 'turnover', kind: 'punt' })).toBeNull();
		for (const t of ['firstDown', 'nextDown', 'kickoff', 'otSeries', 'comeback', 'twoMinute']) expect(parseAction({ type: t })).toEqual({ type: t });
	});
	it('parses the flag, penalty, running clock and mode actions', () => {
		expect(parseAction({ type: 'flag', on: null })).toEqual({ type: 'flag', on: null });
		expect(parseAction({ type: 'flag' })).toEqual({ type: 'flag', on: null });
		expect(parseAction({ type: 'flag', on: 'x' })).toBeNull();
		const p = { type: 'penalty', result: 'enforce', name: 'HOLDING', yards: 10, team: 'away', effect: 'none' };
		expect(parseAction(p)).toEqual(p);
		expect(parseAction({ ...p, result: 'maybe' })).toBeNull();
		expect(parseAction({ ...p, effect: 'x' })).toBeNull();
		expect(parseAction({ ...p, yards: 200 })).toBeNull();
		expect(parseAction({ type: 'runningClock', mode: 'on' })).toEqual({ type: 'runningClock', mode: 'on' });
		expect(parseAction({ type: 'runningClock', mode: 'x' })).toBeNull();
		expect(parseAction({ type: 'footballMode', mode: 'flag' })).toEqual({ type: 'footballMode', mode: 'flag' });
		expect(parseAction({ type: 'footballMode', mode: 'soccer' })).toBeNull();
	});
	it('footballSetting follows the ranges and refuses mode', () => {
		expect(parseAction({ type: 'footballSetting', key: 'qtrMin', value: 10 })).not.toBeNull();
		expect(parseAction({ type: 'footballSetting', key: 'qtrMin', value: 16 })).toBeNull();
		expect(parseAction({ type: 'footballSetting', key: 'qtrMin', value: '10' })).toBeNull();
		expect(parseAction({ type: 'footballSetting', key: 'overtime', value: false })).not.toBeNull();
		expect(parseAction({ type: 'footballSetting', key: 'overtime', value: 'yes' })).toBeNull();
		expect(parseAction({ type: 'footballSetting', key: 'mercyFrom', value: 'last2' })).not.toBeNull();
		expect(parseAction({ type: 'footballSetting', key: 'mercyFrom', value: 'x' })).toBeNull();
		expect(parseAction({ type: 'footballSetting', key: 'mode', value: 'flag' })).toBeNull();
		expect(parseAction({ type: 'footballSetting', key: 'nope', value: 1 })).toBeNull();
	});
	it('downBar takes true, false or null and nothing else', () => {
		expect(parseAction({ type: 'downBar', on: null })).toEqual({ type: 'downBar', on: null });
		expect(parseAction({ type: 'downBar', on: false })).toEqual({ type: 'downBar', on: false });
		expect(parseAction({ type: 'downBar', on: 'x' })).toBeNull();
	});
});
