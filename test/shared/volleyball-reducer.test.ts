import { describe, it, expect } from 'vitest';
import { BRANHAM } from '../../src/shared/constants';
import { parseAction } from '../../src/shared/actions';
import { reduce } from '../../src/shared/reducer';
import { VB_NFHS } from '../../src/shared/volleyball/constants';
import { reduceVolleyball } from '../../src/shared/volleyball/reducer';
import { freshVolleyball, newSet, phaseOf, pointFor, pointForTeam, server, setsWon } from '../../src/shared/volleyball/rules';
import { centerView, histCells, setCells } from '../../src/shared/volleyball/view';
import { volleyball } from '../../src/shared/volleyball/module';
import type { Action, GameEvent, Team, TeamInfo } from '../../src/shared/types';
import type { VbSet, VolleyballRules, VolleyballState } from '../../src/shared/volleyball/types';

const AWAY: TeamInfo = { name: 'WILLOW GLEN', short: 'WG', color: '#aa0000', dark: '#550000', accent: '#ffffff', logo: null };
const TEAMS = { home: BRANHAM, away: AWAY };
const NOW = 100_000;

const fresh = (rules: VolleyballRules = VB_NFHS): VolleyballState => freshVolleyball(rules, TEAMS, 'c');
const run = (s: VolleyballState, a: Action, now = NOW) => reduceVolleyball(s, a, now);
const point = (team: Team): Action => ({ type: 'point', team });

// a set where home has h points and away has a, home scoring last when it leads
function set(h: number, a: number, first: Team = 'home'): VbSet {
	return { ...newSet(first), log: [...Array<Team>(a).fill('away'), ...Array<Team>(h).fill('home')] };
}

function at(sets: VbSet[], rules: VolleyballRules = VB_NFHS): VolleyballState {
	return { ...fresh(rules), sets, cur: sets.length - 1 };
}

const eventsOf = <T extends GameEvent['type']>(events: GameEvent[], type: T) =>
	events.filter((e): e is Extract<GameEvent, { type: T }> => e.type === type);

describe('score and point', () => {
	it('score +1 gives the same state as point', () => {
		const a = run(fresh(), { type: 'score', team: 'home', delta: 1 });
		const b = run(fresh(), point('home'));
		expect(a).toEqual(b);
		expect(a.state.sets[0].log).toEqual(['home']);
	});
	it('score -1 is unpoint and other amounts do nothing', () => {
		const s = at([set(3, 2)]);
		expect(run(s, { type: 'score', team: 'home', delta: -1 }).state.sets[0].log.filter((t) => t === 'home')).toHaveLength(2);
		const r = run(s, { type: 'score', team: 'home', delta: 2 });
		expect(r.state).toBe(s);
		expect(r.events).toEqual([]);
	});
	it('ten points give ten rally events counting up', () => {
		let s = fresh();
		const tos: number[] = [];
		for (let i = 0; i < 10; i++) {
			const r = run(s, point('home'));
			s = r.state;
			tos.push(...eventsOf(r.events, 'rally').map((e) => e.to));
		}
		expect(s.sets[0].log).toHaveLength(10);
		expect(tos).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
	});
});

describe('winning a set', () => {
	it('ends the set, announces it and starts the break countdown', () => {
		const r = run(at([set(24, 20)]), point('home'));
		expect(phaseOf(r.state)).toBe('break');
		expect(r.state.clock).toEqual({ remainingMs: 180000, runningSince: NOW });
		const [rally] = eventsOf(r.events, 'rally');
		expect(rally.won?.word).toBe('SET 1');
		expect(rally.won?.who).toBe('BRANHAM WINS 25-20');
		expect(rally.won?.strip.text).toBe('BRANHAM WINS SET 1 \u00b7 25-20');
	});
	it('announces the match with the sets won', () => {
		const r = run(at([set(25, 20), set(20, 25), set(25, 20), set(24, 20)]), point('home'));
		const [rally] = eventsOf(r.events, 'rally');
		expect(phaseOf(r.state)).toBe('final');
		expect(rally.won?.word).toBe('MATCH');
		expect(rally.won?.who).toBe('BRANHAM WINS 3-1');
		expect(rally.won?.strip.text).toBe('FINAL \u00b7 BRANHAM WINS 3-1');
	});
	it('leaves the clock stopped at 0 when the match is won', () => {
		const r = run(at([set(25, 20), set(25, 20), set(24, 20)]), point('home'));
		expect(phaseOf(r.state)).toBe('final');
		expect(r.state.clock).toEqual({ remainingMs: 0, runningSince: null });
	});
	it('ignores points in a break and after the match', () => {
		const b = at([set(25, 20)]);
		const r = run(b, point('away'));
		expect(r.state).toBe(b);
		expect(r.events).toEqual([]);
	});
	it('reopens on unpoint with the break countdown stopped', () => {
		const won = run(at([set(24, 20)]), point('home')).state;
		const r = run(won, { type: 'unpoint', team: 'home' });
		expect(r.state.sets[0].log.filter((t) => t === 'home')).toHaveLength(24);
		expect(phaseOf(r.state)).toBe('play');
		expect(r.state.clock).toEqual({ remainingMs: 0, runningSince: null });
	});
	it('taking back the opponent\'s point can end the set', () => {
		const s = { ...at([set(25, 24)]), timeout: 'away' as Team, clock: { remainingMs: 60000, runningSince: 5 } };
		const r = run(s, { type: 'unpoint', team: 'away' });
		expect(phaseOf(r.state)).toBe('break');
		expect(r.state.timeout).toBeNull();
		expect(r.state.clock).toEqual({ remainingMs: 180000, runningSince: NOW });
	});
	it('taking back a point can end the deciding set and stops the clock', () => {
		const rules = { ...VB_NFHS, bestOf: 3 as const };
		const s = { ...at([set(25, 10), set(10, 25), set(15, 14)], rules), timeout: 'home' as Team, clock: { remainingMs: 60000, runningSince: 5 } };
		const r = run(s, { type: 'unpoint', team: 'away' });
		expect(phaseOf(r.state)).toBe('final');
		expect(r.state.timeout).toBeNull();
		expect(r.state.clock).toEqual({ remainingMs: 0, runningSince: null });
	});
	it('ends a running timeout', () => {
		const s = { ...at([set(24, 20)]), timeout: 'away' as Team, clock: { remainingMs: 60000, runningSince: 5 } };
		const r = run(s, point('home'));
		expect(r.state.timeout).toBeNull();
		expect(r.state.clock).toEqual({ remainingMs: 180000, runningSince: NOW });
	});
});

describe('the last set with sets skipped by hand', () => {
	const skipped = (h: number, a: number): VolleyballState => at([set(25, 20), set(0, 0), set(0, 0), set(0, 0), set(h, a)]);
	it('is match point for a team with too few sets won', () => {
		expect(pointForTeam(skipped(14, 12), 'home')).toBe('match');
		expect(pointForTeam(skipped(12, 14), 'away')).toBe('match');
	});
	it('ends the match with no break and no set 6', () => {
		const r = run(skipped(14, 12), point('home'));
		expect(phaseOf(r.state)).toBe('final');
		expect(r.state.clock).toEqual({ remainingMs: 0, runningSince: null });
		expect(run(r.state, { type: 'period', step: 1 }).state).toBe(r.state);
	});
	it('announces the match with the points of the last set', () => {
		const won = eventsOf(run(skipped(14, 12), point('home')).events, 'rally')[0].won;
		expect(won?.word).toBe('MATCH');
		expect(won?.who).toBe('BRANHAM WINS 15-12');
		expect(won?.strip.text).toBe('FINAL \u00b7 BRANHAM WINS 15-12');
	});
	it('ends a best of 3 in set 3', () => {
		const r = run(at([set(0, 0), set(0, 0), set(14, 3)], { ...VB_NFHS, bestOf: 3 }), point('home'));
		expect(phaseOf(r.state)).toBe('final');
	});
	it('a set played after the match was won is announced as a set', () => {
		const s = at([set(25, 1), set(25, 1), set(25, 1), set(20, 24)]);
		const won = eventsOf(run(s, point('away')).events, 'rally')[0].won;
		expect(won?.word).toBe('SET 4');
		expect(won?.who).toBe('WILLOW GLEN WINS 25-20');
	});
});

describe('serve', () => {
	it('flags a side out only when the receiver scores', () => {
		const first = run(fresh(), point('away'));
		expect(eventsOf(first.events, 'rally')[0].sideOut).toBe(true);
		expect(server(first.state.sets[0])).toBe('away');
		expect(eventsOf(run(first.state, point('away')).events, 'rally')[0].sideOut).toBe(false);
	});
	it('goes back to the first server after taking points back', () => {
		let s = run(run(fresh(), point('away')).state, point('away')).state;
		s = run(s, { type: 'unpoint', team: 'away' }).state;
		s = run(s, { type: 'unpoint', team: 'away' }).state;
		expect(server(s.sets[0])).toBe('home');
	});
	it('sets the first server on an empty log and a correction after that', () => {
		const e = run(fresh(), { type: 'serve', team: 'away' }).state;
		expect(e.sets[0].first).toBe('away');
		expect(e.sets[0].serve).toBeNull();
		const m = run(at([set(2, 1)]), { type: 'serve', team: 'away' }).state;
		expect(m.sets[0].serve).toBe('away');
		expect(run(m, point('home')).state.sets[0].serve).toBeNull();
	});
	it('does nothing for the team already serving', () => {
		const s = fresh();
		const r = run(s, { type: 'serve', team: 'home' });
		expect(r.state).toBe(s);
		expect(r.events).toEqual([]);
	});
	it('does nothing between sets, returning the same state', () => {
		const s = at([set(25, 20)]);
		const r = run(s, { type: 'serve', team: 'away' });
		expect(r.state).toBe(s);
		expect(r.events).toEqual([]);
	});
	it('unpoint clears a manual correction and falls back to the last rally', () => {
		const s = { ...at([{ ...set(2, 1), serve: 'away' as Team }]) };
		const r = run(s, { type: 'unpoint', team: 'away' });
		expect(r.state.sets[0].serve).toBeNull();
		expect(server(r.state.sets[0])).toBe('home');
	});
	it('unpoint without a point by that team does nothing', () => {
		const s = at([set(3, 0)]);
		const r = run(s, { type: 'unpoint', team: 'away' });
		expect(r.state).toBe(s);
		expect(r.events).toEqual([]);
	});
});

describe('calls', () => {
	it('score the point and name the player from the dock', () => {
		const s = { ...fresh(), pending: { home: '8 J. SMITH', away: '' } };
		const r = run(s, { type: 'vbCall', team: 'home', call: 'ace', player: '' });
		const [rally] = eventsOf(r.events, 'rally');
		expect(r.state.sets[0].log).toEqual(['home']);
		expect(rally.say?.text).toBe('ACE \u00b7 8 J. SMITH');
		expect(r.state.pending.home).toBe('');
	});
	it('name the team with no player', () => {
		const r = run(fresh(), { type: 'vbCall', team: 'home', call: 'kill', player: '' });
		expect(eventsOf(r.events, 'rally')[0].say?.text).toBe('KILL \u00b7 BRANHAM');
	});
	it('keep the strip alongside a set win', () => {
		const r = run(at([set(24, 20)]), { type: 'vbCall', team: 'home', call: 'block', player: ' 3 a. lee ' });
		const [rally] = eventsOf(r.events, 'rally');
		expect(rally.won).not.toBeNull();
		expect(rally.say?.text).toBe('BLOCK \u00b7 3 A. LEE');
	});
	it('do nothing in a break', () => {
		const b = at([set(25, 20)]);
		expect(run(b, { type: 'vbCall', team: 'home', call: 'ace', player: '' }).state).toBe(b);
	});
});

describe('cards', () => {
	it('red gives the opponent the point and the serve', () => {
		const r = run(fresh(), { type: 'vbCard', team: 'away', kind: 'red', player: '', coach: false });
		const [rally] = eventsOf(r.events, 'rally');
		expect(r.state.sets[0].log).toEqual(['home']);
		expect(server(r.state.sets[0])).toBe('home');
		expect(rally.say?.text).toBe('RED CARD \u00b7 WILLOW GLEN \u00b7 POINT BRANHAM');
		expect(rally.say?.glyphs).toEqual(['red']);
	});
	it('yellow changes no score and emits a strip', () => {
		const s = fresh();
		const r = run(s, { type: 'vbCard', team: 'away', kind: 'yellow', player: '', coach: false });
		expect(r.state.sets).toBe(s.sets);
		expect(r.events).toEqual([{ type: 'strip', text: 'YELLOW CARD \u00b7 WILLOW GLEN', team: 'away', glyphs: ['yellow'] }]);
	});
	it('red in a break emits only the strip', () => {
		const b = at([set(25, 20)]);
		const r = run(b, { type: 'vbCard', team: 'away', kind: 'red', player: '', coach: false });
		expect(r.state.sets).toBe(b.sets);
		expect(r.events.map((e) => e.type)).toEqual(['strip']);
	});
	it('coach always names the bench, even with a player name typed', () => {
		const bare = run(fresh(), { type: 'vbCard', team: 'away', kind: 'red', player: '', coach: true });
		expect(eventsOf(bare.events, 'rally')[0].say?.text).toBe('RED CARD \u00b7 WILLOW GLEN COACH \u00b7 POINT BRANHAM');
		const named = run(fresh(), { type: 'vbCard', team: 'away', kind: 'yellow', player: '7 k. wu', coach: true });
		expect(eventsOf(named.events, 'strip')[0].text).toBe('YELLOW CARD \u00b7 WILLOW GLEN COACH');
	});
	it('coach leaves the pending name alone', () => {
		const s = { ...fresh(), pending: { home: '', away: '12 P. DIAZ' } };
		const r = run(s, { type: 'vbCard', team: 'away', kind: 'yellow', player: '', coach: true });
		expect(eventsOf(r.events, 'strip')[0].text).toBe('YELLOW CARD \u00b7 WILLOW GLEN COACH');
		expect(r.state.pending.away).toBe('12 P. DIAZ');
	});
	it('use and clear the pending name', () => {
		const s = { ...fresh(), pending: { home: '', away: '12 P. DIAZ' } };
		const r = run(s, { type: 'vbCard', team: 'away', kind: 'delayW', player: '', coach: false });
		expect(eventsOf(r.events, 'strip')[0].text).toBe('DELAY WARNING \u00b7 12 P. DIAZ');
		expect(r.state.pending.away).toBe('');
	});
});

describe('timeouts', () => {
	it('start a countdown and count against the set', () => {
		const r = run(fresh(), { type: 'teamTimeout', team: 'away' });
		expect(r.state.sets[0].to.away).toBe(1);
		expect(r.state.timeout).toBe('away');
		expect(r.state.clock).toEqual({ remainingMs: 60000, runningSince: NOW });
		expect(r.events).toEqual([{ type: 'teamTimeout', team: 'away', left: 1 }]);
	});
	it('stop at the limit', () => {
		const s = at([{ ...newSet('home'), to: { home: 0, away: 2 } }]);
		const r = run(s, { type: 'teamTimeout', team: 'away' });
		expect(r.state).toBe(s);
		expect(r.events).toEqual([]);
	});
	it('allow one at a time and only during play', () => {
		const running = run(fresh(), { type: 'teamTimeout', team: 'away' }).state;
		const second = run(running, { type: 'teamTimeout', team: 'home' });
		expect(second.state).toBe(running);
		const b = at([set(25, 20)]);
		expect(run(b, { type: 'teamTimeout', team: 'home' }).state).toBe(b);
	});
	it('end at 0:00 on tick', () => {
		const running = run(fresh(), { type: 'teamTimeout', team: 'away' }).state;
		const early = run(running, { type: 'tick' }, NOW + 59000);
		expect(early.state.timeout).toBe('away');
		const r = run(running, { type: 'tick' }, NOW + 60000);
		expect(r.state.timeout).toBeNull();
		expect(r.state.clock).toEqual({ remainingMs: 0, runningSince: null });
		expect(r.events).toEqual([]);
	});
	it('end on a point, on endTimeout and on clockToggle', () => {
		const running = run(fresh(), { type: 'teamTimeout', team: 'away' }).state;
		for (const a of [point('home'), { type: 'endTimeout' } as Action, { type: 'clockToggle' } as Action]) {
			const r = run(running, a, NOW + 5000);
			expect(r.state.timeout).toBeNull();
			expect(r.state.clock.runningSince).toBeNull();
			if (a.type !== 'point') expect(r.state.clock.remainingMs).toBe(0);
		}
	});
	it('endTimeout with none running does nothing', () => {
		const s = fresh();
		expect(run(s, { type: 'endTimeout' }).state).toBe(s);
	});
	it('giving back the running timeout ends it, and the other team\'s leaves it running', () => {
		const s = run(fresh(), { type: 'teamTimeout', team: 'away' }).state;
		const other = run({ ...s, sets: s.sets.map((x) => ({ ...x, to: { home: 1, away: 1 } })) }, { type: 'teamTimeoutBack', team: 'home' }).state;
		expect(other.timeout).toBe('away');
		const r = run(s, { type: 'teamTimeoutBack', team: 'away' }).state;
		expect(r.timeout).toBeNull();
		expect(r.clock).toEqual({ remainingMs: 0, runningSince: null });
	});
	it('can be given back, and not below 0', () => {
		const used = run(fresh(), { type: 'teamTimeout', team: 'away' }).state;
		expect(run(used, { type: 'teamTimeoutBack', team: 'away' }).state.sets[0].to.away).toBe(0);
		const s = fresh();
		const r = run(s, { type: 'teamTimeoutBack', team: 'away' });
		expect(r.state).toBe(s);
		expect(r.events).toEqual([]);
	});
});

describe('the break countdown', () => {
	const won = () => run(at([set(24, 20)]), point('home')).state;
	it('pauses and restarts with clockToggle', () => {
		const paused = run(won(), { type: 'clockToggle' }, NOW + 2000).state;
		expect(paused.clock).toEqual({ remainingMs: 178000, runningSince: null });
		expect(run(paused, { type: 'clockToggle' }, NOW + 3000).state.clock).toEqual({ remainingMs: 178000, runningSince: NOW + 3000 });
	});
	it('holds at 0 with no event', () => {
		const r = run(won(), { type: 'tick' }, NOW + 181000);
		expect(r.state.clock).toEqual({ remainingMs: 0, runningSince: null });
		expect(r.events).toEqual([]);
	});
	it('can be set only in a break', () => {
		expect(run(won(), { type: 'clockSet', ms: 300000 }).state.clock.remainingMs).toBe(300000);
		const play = fresh();
		expect(run(play, { type: 'clockSet', ms: 300000 }).state).toBe(play);
		expect(run(won(), { type: 'clockNudge', ms: 10000 }, NOW + 1000).state.clock.remainingMs).toBe(189000);
	});
});

describe('sets', () => {
	it('period +1 does nothing in play', () => {
		const s = fresh();
		expect(run(s, { type: 'period', step: 1 }).state).toBe(s);
	});
	it('period +1 in a break starts the next set with the other server', () => {
		const r = run(at([set(25, 20)]), { type: 'period', step: 1 });
		expect(r.state.cur).toBe(1);
		expect(r.state.sets[1].first).toBe('away');
		expect(r.state.clock).toEqual({ remainingMs: 0, runningSince: null });
		expect(r.events).toEqual([{ type: 'strip', text: 'SET 2 \u00b7 WILLOW GLEN SERVES', team: 'away', glyphs: [] }]);
	});
	it('period +1 keeps the serve, timeouts and subs of a set opened earlier', () => {
		const opened: VbSet = { ...newSet('home'), serve: 'away', to: { home: 1, away: 0 }, subs: { home: 0, away: 3 } };
		const s = { ...at([set(25, 20), opened]), cur: 0 };
		const r = run(s, { type: 'period', step: 1 });
		expect(r.state.cur).toBe(1);
		expect(r.state.sets[1]).toEqual(opened);
		expect(r.events).toEqual([{ type: 'strip', text: 'SET 2 \u00b7 WILLOW GLEN SERVES', team: 'away', glyphs: [] }]);
	});
	it('period -1 and setSet go back with the log intact', () => {
		const s = at([set(25, 20), set(3, 2, 'away')]);
		expect(run(s, { type: 'period', step: -1 }).state.cur).toBe(0);
		const r = run(s, { type: 'setSet', index: 0 });
		expect(r.state.cur).toBe(0);
		expect(r.state.sets[0].log).toHaveLength(45);
	});
	it('setSet to the current set or past bestOf does nothing', () => {
		const s = at([set(3, 2)]);
		expect(run(s, { type: 'setSet', index: 0 }).state).toBe(s);
		expect(run(s, { type: 'setSet', index: 5 }).state).toBe(s);
	});
	it('setSet past the played sets starts empty sets, first servers alternating', () => {
		const r = run(at([set(3, 2)]), { type: 'setSet', index: 3 });
		expect(r.state.cur).toBe(3);
		expect(r.state.sets.map((x) => x.first)).toEqual(['home', 'away', 'home', 'away']);
		expect(r.state.sets[2].log).toEqual([]);
	});
	it('going to a set clears the timeout and the clock', () => {
		const s = { ...at([set(25, 20), set(3, 2)]), timeout: 'home' as Team, clock: { remainingMs: 30000, runningSince: 5 } };
		const r = run(s, { type: 'setSet', index: 0 });
		expect(r.state.timeout).toBeNull();
		expect(r.state.clock).toEqual({ remainingMs: 0, runningSince: null });
	});
});

describe('substitutions', () => {
	const subs = (n: number) => at([{ ...newSet('home'), subs: { home: 0, away: n } }]);
	it('count, speaking from three short of the limit', () => {
		const r15 = run(subs(14), { type: 'sub', team: 'away', step: 1 });
		expect(r15.state.sets[0].subs.away).toBe(15);
		expect(r15.events).toEqual([{ type: 'strip', text: 'WILLOW GLEN \u00b7 SUB 15 OF 18', team: 'away', glyphs: [] }]);
		expect(run(subs(13), { type: 'sub', team: 'away', step: 1 }).events).toEqual([]);
	});
	it('never go above the limit or below 0', () => {
		const top = subs(18);
		expect(run(top, { type: 'sub', team: 'away', step: 1 })).toEqual({ state: top, events: [] });
		expect(run(top, { type: 'sub', team: 'away', step: 1 }).state).toBe(top);
		const zero = subs(0);
		expect(run(zero, { type: 'sub', team: 'away', step: -1 }).state).toBe(zero);
		expect(run(top, { type: 'sub', team: 'away', step: -1 }).events).toEqual([]);
	});
});

describe('rules and resets', () => {
	it('dropping bestOf drops the sets past it', () => {
		const s = at([set(25, 20), set(20, 25), set(25, 20), set(3, 2)]);
		const r = run(s, { type: 'vbSetting', key: 'bestOf', value: 3 });
		expect(r.state.rules.bestOf).toBe(3);
		expect(r.state.sets).toHaveLength(3);
		expect(r.state.cur).toBe(2);
	});
	it('a new target can reopen a set and stop the break countdown', () => {
		const won = run(at([set(24, 20)]), point('home')).state;
		const r = run(won, { type: 'vbSetting', key: 'setPts', value: 30 });
		expect(phaseOf(r.state)).toBe('play');
		expect(r.state.clock).toEqual({ remainingMs: 0, runningSince: null });
	});
	it('a new target that ends the set drops a running timeout and its clock', () => {
		const s = { ...at([set(21, 15)]), timeout: 'away' as Team, clock: { remainingMs: 60000, runningSince: 5 } };
		const r = run(s, { type: 'vbSetting', key: 'setPts', value: 21 });
		expect(phaseOf(r.state)).toBe('break');
		expect(r.state.timeout).toBeNull();
		expect(r.state.clock).toEqual({ remainingMs: 0, runningSince: null });
	});
	it('a rule that leaves the timeout or the break in place leaves its clock running', () => {
		const clock = { remainingMs: 60000, runningSince: 5 };
		const cap: Action = { type: 'vbSetting', key: 'cap', value: 5 };
		expect(run({ ...at([set(3, 2)]), timeout: 'away', clock }, cap).state).toMatchObject({ timeout: 'away', clock });
		expect(run({ ...at([set(25, 20)]), clock }, cap).state.clock).toEqual(clock);
	});
	it('a shorter format that ends the match stops the break countdown', () => {
		const s = { ...at([set(25, 20), set(25, 20)]), clock: { remainingMs: 60000, runningSince: 5 } };
		const r = run(s, { type: 'vbSetting', key: 'bestOf', value: 3 });
		expect(phaseOf(r.state)).toBe('final');
		expect(r.state.clock).toEqual({ remainingMs: 0, runningSince: null });
	});
	it('an unchanged rule does nothing', () => {
		const s = fresh();
		expect(run(s, { type: 'vbSetting', key: 'setPts', value: 25 }).state).toBe(s);
	});
	it('nfhs restores every number but keeps bestOf', () => {
		const s = { ...fresh({ ...VB_NFHS, bestOf: 3, setPts: 21, winBy: 1, toSec: 30 }) };
		const r = run(s, { type: 'nfhs' });
		expect(r.state.rules).toEqual({ ...VB_NFHS, bestOf: 3 });
	});
	it('nfhs gives the game its own rules object', () => {
		const r = run(fresh({ ...VB_NFHS, setPts: 21 }), { type: 'nfhs' });
		expect(r.state.rules).toEqual(VB_NFHS);
		expect(r.state.rules).not.toBe(VB_NFHS);
	});
	it('resetGame keeps the rules and starts set 1', () => {
		const s = { ...at([set(25, 20), set(3, 2)], { ...VB_NFHS, bestOf: 3 }), pending: { home: 'x', away: '' } };
		const r = run(s, { type: 'resetGame' });
		expect(r.state.rules.bestOf).toBe(3);
		expect(r.state.cur).toBe(0);
		expect(r.state.sets).toHaveLength(1);
		expect(r.state.sets[0].log).toEqual([]);
		expect(r.events).toEqual([{ type: 'enter' }]);
	});
	it('hist and player', () => {
		expect(run(fresh(), { type: 'hist', mode: 'on' }).state.hist).toBe('on');
		const same = fresh();
		expect(run(same, { type: 'hist', mode: 'auto' }).state).toBe(same);
		expect(run(fresh(), { type: 'player', team: 'home', player: '4 A. B' }).state.pending.home).toBe('4 A. B');
	});
	it('runs through the shared reducer', () => {
		expect(reduce(fresh(), point('home'), NOW).state).toMatchObject({ sets: [{ log: ['home'] }] });
	});
});

describe('both teams at set point', () => {
	const winBy1 = at([set(24, 24)], { ...VB_NFHS, winBy: 1 });
	it('pointForTeam names the kind per team', () => {
		expect(pointForTeam(at([set(24, 20)]), 'home')).toBe('set');
		expect(pointForTeam(at([set(24, 20)]), 'away')).toBeNull();
		expect(pointForTeam(at([set(25, 20)]), 'home')).toBeNull();
		const match = at([set(25, 20), set(20, 25), set(25, 20), set(24, 20)]);
		expect(pointForTeam(match, 'home')).toBe('match');
	});
	it('gives both teams set point when winBy is 1', () => {
		expect(pointForTeam(winBy1, 'home')).toBe('set');
		expect(pointForTeam(winBy1, 'away')).toBe('set');
		expect(pointFor(winBy1)).toEqual({ team: 'home', kind: 'set' });
	});
	it('gives both teams set point when a cap is reached level', () => {
		const capped = at([set(28, 28)], { ...VB_NFHS, cap: 3 });
		expect(pointForTeam(capped, 'home')).toBe('set');
		expect(pointForTeam(capped, 'away')).toBe('set');
	});
});

describe('parseAction', () => {
	it('accepts each volleyball action', () => {
		const good: Record<string, unknown>[] = [
			{ type: 'point', team: 'home' }, { type: 'unpoint', team: 'away' },
			{ type: 'vbCall', team: 'home', call: 'ace', player: '8 J. SMITH' },
			{ type: 'vbCard', team: 'away', kind: 'dq', player: '', coach: true },
			{ type: 'endTimeout' }, { type: 'sub', team: 'home', step: -1 }, { type: 'serve', team: 'away' },
			{ type: 'setSet', index: 4 }, { type: 'hist', mode: 'off' },
			{ type: 'vbSetting', key: 'bestOf', value: 3 }, { type: 'vbSetting', key: 'toSec', value: 45 },
			{ type: 'teamTimeout', team: 'home' }, { type: 'player', team: 'home', player: 'x' },
		];
		for (const o of good) expect(parseAction(o)).toEqual(o);
	});
	it('rejects bad values', () => {
		const bad: Record<string, unknown>[] = [
			{ type: 'vbCall', team: 'home', call: 'dig', player: '' }, { type: 'sub', team: 'home', step: 2 },
			{ type: 'setSet', index: 5 }, { type: 'setSet', index: -1 }, { type: 'vbSetting', key: 'nope', value: 1 },
			{ type: 'vbSetting', key: 'bestOf', value: 4 }, { type: 'vbSetting', key: 'winBy', value: 3 },
			{ type: 'vbSetting', key: 'setPts', value: 51 }, { type: 'vbSetting', key: 'toSec', value: 10 },
			{ type: 'vbCard', team: 'home', kind: 'blue', player: '', coach: false },
			{ type: 'vbCard', team: 'home', kind: 'red', player: '' }, { type: 'point', team: 'both' },
			{ type: 'hist', mode: 'x' }, { type: 'serve' },
		];
		for (const o of bad) expect(parseAction(o)).toBeNull();
	});
});

describe('sets won by hand', () => {
	const by = (team: Team, step: 1 | -1): Action => ({ type: 'setsWon', team, step });
	it('adds a set and takes it back, and never goes below 0', () => {
		const one = run(fresh(), by('home', 1)).state;
		expect([setsWon(one, 'home'), setsWon(one, 'away')]).toEqual([1, 0]);
		expect(setsWon(run(one, by('home', -1)).state, 'home')).toBe(0);
		expect(run(fresh(), by('home', -1)).state).toEqual(fresh());
	});
	it('counts toward match point, and the third set wins the match during a set', () => {
		const two = run(run(fresh(), by('home', 1)).state, by('home', 1)).state;
		expect(pointForTeam({ ...two, sets: [set(24, 10)] }, 'home')).toBe('match');
		const three = run({ ...two, timeout: 'away' }, by('home', 1)).state;
		expect([setsWon(three, 'home'), phaseOf(three), three.timeout]).toEqual([3, 'final', null]);
		expect(centerView(three, 0, 'b').time).toBe('FINAL');
		expect(histCells(three)).toEqual([]);
		expect(setCells(three)).toEqual(['off', 'off', 'off', 'off', 'off']);
		expect(run(three, by('home', 1)).state).toBe(three);
		expect(run(three, by('away', 1)).state).toBe(three);
		const back = run(three, by('home', -1)).state;
		expect([setsWon(back, 'home'), phaseOf(back)]).toEqual([2, 'play']);
	});
	it('ends the match between sets, and taking it back starts the break again', () => {
		const over = run(run(at([set(25, 10)]), by('home', 1)).state, by('home', 1)).state;
		expect(phaseOf(over)).toBe('final');
		const back = run(over, by('home', -1)).state;
		expect(phaseOf(back)).toBe('break');
		expect(back.clock.runningSince).toBe(NOW);
	});
	it('is cleared by a new game', () => {
		expect(run(run(fresh(), by('away', 1)).state, { type: 'resetGame' }).state.adj).toEqual({ home: 0, away: 0 });
	});
	it('reads only a team and one step', () => {
		expect(parseAction({ type: 'setsWon', team: 'home', step: 1 })).toEqual(by('home', 1));
		expect(parseAction({ type: 'setsWon', team: 'home', step: 2 })).toBeNull();
	});
	it('fills in a state saved before sets could be set by hand', () => {
		const { adj: _adj, ...old } = fresh();
		expect(() => volleyball.checkShape(old as VolleyballState)).not.toThrow();
		expect(volleyball.restore(old as VolleyballState).adj).toEqual({ home: 0, away: 0 });
	});
});
