import { describe, it, expect } from 'vitest';
import { reduce } from '../../src/shared/reducer';
import { freshGame } from '../../src/shared/rules';
import { BRANHAM, NFHS, NOTE_UP_MS } from '../../src/shared/constants';
import type { Action, BasketballState, TeamInfo } from '../../src/shared/types';

const AWAY: TeamInfo = { name: 'VISITORS', short: 'VIS', color: '#aa0000', dark: '#550000', accent: '#ffffff', logo: null };
const game = () => freshGame(NFHS, { home: BRANHAM, away: AWAY }, 'b');
const run = (s: BasketballState, a: Action, now = 0) => reduce(s, a, now);
const withScore = (s: BasketballState, home: number, away: number): BasketballState => ({
	...s, scores: { home: { ...s.scores.home, score: home }, away: { ...s.scores.away, score: away } },
});
const running = (s: BasketballState, remainingMs: number, since = 0): BasketballState => ({ ...s, clock: { remainingMs, runningSince: since } });

describe('score', () => {
	it('adds and emits scored', () => {
		const { state, events } = run(withScore(game(), 52, 0), { type: 'score', team: 'home', delta: 3 });
		expect(state.scores.home.score).toBe(55);
		expect(events).toEqual([{ type: 'scored', team: 'home', from: 52, to: 55 }]);
	});
	it('never goes below 0 and emits nothing then', () => {
		const { state, events } = run(game(), { type: 'score', team: 'home', delta: -1 });
		expect(state.scores.home.score).toBe(0);
		expect(events).toEqual([]);
	});
	it('setScore clamps and floors', () => {
		expect(run(game(), { type: 'setScore', team: 'away', value: -4 }).state.scores.away.score).toBe(0);
		expect(run(game(), { type: 'setScore', team: 'away', value: 7.9 }).state.scores.away.score).toBe(7);
	});
	it('does not mutate the input', () => {
		const s = game();
		run(s, { type: 'score', team: 'home', delta: 2 });
		expect(s.scores.home.score).toBe(0);
	});
});

describe('fouls', () => {
	it('+1 emits fouled, -1 emits nothing, floor 0', () => {
		const a = run(game(), { type: 'foul', team: 'away', delta: 1 });
		expect(a.state.scores.away.fouls).toBe(1);
		expect(a.events).toEqual([{ type: 'fouled', team: 'away' }]);
		const b = run(a.state, { type: 'foul', team: 'away', delta: -1 });
		expect(b.state.scores.away.fouls).toBe(0);
		expect(b.events).toEqual([]);
		expect(run(b.state, { type: 'foul', team: 'away', delta: -1 }).state.scores.away.fouls).toBe(0);
	});
	it('doubleFoul adds to both', () => {
		const { state, events } = run(game(), { type: 'doubleFoul' });
		expect([state.scores.home.fouls, state.scores.away.fouls]).toEqual([1, 1]);
		expect(events).toEqual([{ type: 'doubleFoul' }]);
	});
	it('setFouls and resetFouls', () => {
		const s = run(game(), { type: 'setFouls', team: 'home', value: 4 }).state;
		expect(s.scores.home.fouls).toBe(4);
		expect(run(s, { type: 'resetFouls' }).state.scores.home.fouls).toBe(0);
	});
	it('bonus sets the mode', () => {
		expect(run(game(), { type: 'bonus', team: 'home', mode: 'off' }).state.scores.home.bonus).toBe('off');
	});
});

describe('timeouts', () => {
	it('useTimeout decrements, freezes a running clock, emits', () => {
		const { state, events } = run(running(game(), 480000, 1000), { type: 'useTimeout', team: 'home', kind: '60' }, 4000);
		expect(state.scores.home.to60).toBe(2);
		expect(state.clock).toEqual({ remainingMs: 477000, runningSince: null });
		expect(events).toEqual([{ type: 'timeout', team: 'home', kind: '60' }]);
	});
	it('at 0 nothing changes', () => {
		let s = game();
		s = { ...s, scores: { ...s.scores, home: { ...s.scores.home, to30: 0 } } };
		const r = run(s, { type: 'useTimeout', team: 'home', kind: '30' });
		expect(r.state).toBe(s);
		expect(r.events).toEqual([]);
	});
	it('giveTimeout caps at totals', () => {
		expect(run(game(), { type: 'giveTimeout', team: 'home', kind: '60' }).state.scores.home.to60).toBe(3);
		const s = run(game(), { type: 'useTimeout', team: 'home', kind: '60' }).state;
		expect(run(s, { type: 'giveTimeout', team: 'home', kind: '60' }).state.scores.home.to60).toBe(3);
	});
});

describe('clock', () => {
	it('toggle starts then stops, folding elapsed time', () => {
		const a = run(game(), { type: 'clockToggle' }, 1000);
		expect(a.state.clock.runningSince).toBe(1000);
		const b = run(a.state, { type: 'clockToggle' }, 4000);
		expect(b.state.clock).toEqual({ remainingMs: 480000 - 3000, runningSince: null });
	});
	it('toggle does nothing at 0', () => {
		const s = { ...game(), clock: { remainingMs: 0, runningSince: null } };
		expect(run(s, { type: 'clockToggle' }, 5).state.clock.runningSince).toBeNull();
	});
	it('clockSet and clockNudge', () => {
		const s = run(game(), { type: 'clockSet', ms: 90000 }).state;
		expect(s.clock.remainingMs).toBe(90000);
		expect(run(s, { type: 'clockNudge', ms: 1000 }).state.clock.remainingMs).toBe(91000);
		expect(run(s, { type: 'clockNudge', ms: -999999 }).state.clock.remainingMs).toBe(0);
	});
	it('nudge on a running clock keeps it running', () => {
		const s = run(running(game(), 60000, 0), { type: 'clockNudge', ms: 5000 }, 2000).state;
		expect(s.clock).toEqual({ remainingMs: 63000, runningSince: 2000 });
	});
});

describe('period', () => {
	it('+1 from 1 resets fouls, clock, bonus on -> auto', () => {
		let s = run(game(), { type: 'setFouls', team: 'home', value: 4 }).state;
		s = run(s, { type: 'bonus', team: 'away', mode: 'on' }).state;
		s = run(s, { type: 'clockSet', ms: 1000 }).state;
		const { state, events } = run(s, { type: 'period', step: 1 });
		expect(state.period).toBe(2);
		expect(state.scores.home.fouls).toBe(0);
		expect(state.clock).toEqual({ remainingMs: 480000, runningSince: null });
		expect(state.scores.away.bonus).toBe('auto');
		expect(events).toEqual([{ type: 'periodChanged' }]);
	});
	it('4 -> 5 keeps fouls, adds a timeout, 4:00 clock', () => {
		let s: BasketballState = { ...game(), period: 4 };
		s = run(s, { type: 'setFouls', team: 'home', value: 3 }).state;
		const { state } = run(s, { type: 'period', step: 1 });
		expect(state.period).toBe(5);
		expect(state.scores.home.fouls).toBe(3);
		expect(state.scores.home.to60).toBe(4);
		expect(state.scores.away.to60).toBe(4);
		expect(state.clock.remainingMs).toBe(240000);
	});
	it('foulReset half: 1->2 keeps, 2->3 resets', () => {
		let s = run(game(), { type: 'setting', key: 'foulReset', value: 'half' }).state;
		s = run(s, { type: 'setFouls', team: 'home', value: 3 }).state;
		s = run(s, { type: 'period', step: 1 }).state;
		expect(s.scores.home.fouls).toBe(3);
		s = run(s, { type: 'period', step: 1 }).state;
		expect(s.scores.home.fouls).toBe(0);
	});
	it('-1 never below 1, keeps fouls, restores length', () => {
		const one = run(game(), { type: 'period', step: -1 }).state;
		expect(one.period).toBe(1);
		const ot: BasketballState = { ...game(), period: 5, clock: { remainingMs: 1, runningSince: null } };
		const back = run(ot, { type: 'period', step: -1 }).state;
		expect(back.period).toBe(4);
		expect(back.clock.remainingMs).toBe(480000);
	});
	it('-1 at period 1 changes nothing and emits nothing', () => {
		const s = running(game(), 123000, 0);
		const r = run(s, { type: 'period', step: -1 }, 5000);
		expect(r.state).toBe(s);
		expect(r.events).toEqual([]);
	});
	it('-1 out of OT caps timeouts to the new totals', () => {
		const s = run({ ...game(), period: 4 }, { type: 'period', step: 1 }).state;
		const back = run(s, { type: 'period', step: -1 }).state;
		expect(back.scores.home.to60).toBe(3);
	});
});

describe('visibility, design, note', () => {
	it('note and hideNote', () => {
		const a = run(game(), { type: 'note', text: 'HELLO', team: 'home' }, 0).state;
		expect(a.note).toEqual({ text: 'HELLO', team: 'home', until: NOTE_UP_MS });
		expect(run(a, { type: 'hideNote' }).state.note.until).toBeNull();
	});
	it('visible and replay emit enter/exit', () => {
		expect(run(game(), { type: 'visible', value: false }).events).toEqual([{ type: 'exit' }]);
		const hidden = { ...game(), visible: false };
		expect(run(hidden, { type: 'visible', value: true }).events).toEqual([{ type: 'enter' }]);
		expect(run(game(), { type: 'visible' }).state.visible).toBe(false);
		const r = run(hidden, { type: 'replay' });
		expect(r.state.visible).toBe(true);
		expect(r.events).toEqual([{ type: 'enter' }]);
	});
	it('design switches', () => {
		expect(run(game(), { type: 'design', value: 'c' }).state.design).toBe('c');
	});
});

describe('tick', () => {
	const over = (period: number, home: number, away: number) =>
		run(running(withScore({ ...game(), period }, home, away), 500, 0), { type: 'tick' }, 600);
	it('period over messages', () => {
		expect(over(3, 0, 0).events).toEqual([{ type: 'periodOver', message: 'END OF 3RD QTR' }]);
		expect(over(4, 10, 10).events).toEqual([{ type: 'periodOver', message: 'END OF REGULATION' }]);
		expect(over(4, 10, 8).events).toEqual([{ type: 'periodOver', message: 'FINAL' }]);
		expect(over(5, 10, 8).events).toEqual([{ type: 'periodOver', message: 'FINAL' }]);
		expect(over(5, 10, 10).events).toEqual([{ type: 'periodOver', message: 'END OF OT' }]);
	});
	it('stops at 0', () => {
		expect(over(1, 0, 0).state.clock).toEqual({ remainingMs: 0, runningSince: null });
	});
	it('expires a note', () => {
		const s = run(game(), { type: 'note', text: 'X', team: 'none' }, 0).state;
		expect(run(s, { type: 'tick' }, NOTE_UP_MS).state.note.until).toBeNull();
		expect(run(s, { type: 'tick' }, NOTE_UP_MS - 1).state).toBe(s);
	});
	it('returns the same reference when nothing changed', () => {
		const s = running(game(), 480000, 0);
		const r = run(s, { type: 'tick' }, 100);
		expect(r.state).toBe(s);
		expect(r.events).toEqual([]);
	});
});

describe('settings and reset', () => {
	it('setting coerces numbers and clamps timeouts', () => {
		const { state } = run(game(), { type: 'setting', key: 'to60', value: '1' });
		expect(state.rules.to60).toBe(1);
		expect(state.scores.home.to60).toBe(1);
		expect(NFHS.to60).toBe(3);
	});
	it('nfhs restores defaults without touching the constant', () => {
		const s = run(game(), { type: 'setting', key: 'periodMin', value: 6 }).state;
		const r = run(s, { type: 'nfhs' }).state;
		expect(r.rules).toEqual(NFHS);
		expect(r.rules).not.toBe(NFHS);
	});
	it('resetGame keeps rules, teams, design', () => {
		let s = run(game(), { type: 'design', value: 'c' }).state;
		s = run(s, { type: 'score', team: 'home', delta: 9 }).state;
		s = run(s, { type: 'period', step: 1 }).state;
		const r = run(s, { type: 'resetGame' }).state;
		expect(r.scores.home.score).toBe(0);
		expect(r.period).toBe(1);
		expect(r.design).toBe('c');
		expect(r.teams.away).toEqual(AWAY);
	});
	it('resetGame shows the bug and replays the entrance', () => {
		const hidden = run(game(), { type: 'visible', value: false }).state;
		const r = run(hidden, { type: 'resetGame' });
		expect(r.state.visible).toBe(true);
		expect(r.events).toEqual([{ type: 'enter' }]);
	});
	it('loadPack and dismissPack are no-ops', () => {
		const s = game();
		expect(run(s, { type: 'loadPack' })).toEqual({ state: s, events: [] });
		expect(run(s, { type: 'dismissPack' }).state).toBe(s);
	});
});
