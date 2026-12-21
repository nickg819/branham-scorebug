import { afterEach, describe, it, expect } from 'vitest';
import { runHandlers } from '../../src/shared/core';
import { takeName, setPending } from '../../src/shared/pending';
import { fmtCountdown, parseCountdown, shownCountdown, toggleClock, withRemaining } from '../../src/shared/countdown';
import { checkNumbers } from '../../src/shared/packcheck';
import { reduce } from '../../src/shared/reducer';
import { PARSERS, parseAction } from '../../src/shared/actions';
import { ADDED, isAdded } from '../../src/shared/added-sports';
import { parseGamePack } from '../../src/shared/gamepack';
import { fmtSoccerClock, freshSoccerGame, parseSoccerClock, shownSoccerClock } from '../../src/shared/soccer/rules';
import { freshGame } from '../../src/shared/rules';
import { BRANHAM, NEUTRAL_COLORS, NFHS, SOCCER_NFHS } from '../../src/shared/constants';
import type { TeamInfo } from '../../src/shared/types';

const AWAY: TeamInfo = { name: 'VISITORS', short: 'VIS', ...NEUTRAL_COLORS, logo: null };
const teams = { home: BRANHAM, away: AWAY };
const realModules = { ...ADDED };

describe('runHandlers', () => {
	it('returns the same state and no events when no handler matches', () => {
		const s = freshGame(NFHS, teams, 'b');
		const r = runHandlers({}, s, { type: 'tick' }, 0);
		expect(r.state).toBe(s);
		expect(r.events).toEqual([]);
	});
});

describe('pending names', () => {
	it('takeName uses the pending name, uppercased and trimmed, and clears that team', () => {
		const s = { pending: { home: ' 8 j. smith ', away: 'x' } };
		const r = takeName(s, 'home', '');
		expect(r.name).toBe('8 J. SMITH');
		expect(r.state.pending).toEqual({ home: '', away: 'x' });
	});
	it('takeName prefers the typed name and still clears pending', () => {
		const r = takeName({ pending: { home: '8 j. smith', away: '' } }, 'home', '5 a. lee');
		expect(r.name).toBe('5 A. LEE');
		expect(r.state.pending.home).toBe('');
	});
	it('setPending sets one team', () => {
		expect(setPending({ pending: { home: '', away: 'y' } }, 'home', 'a').pending).toEqual({ home: 'a', away: 'y' });
	});
});

describe('countdown', () => {
	it('formats and parses', () => {
		expect(fmtCountdown(2400000)).toBe('40:00');
		expect(fmtCountdown(4200)).toBe('0:05');
		expect(fmtCountdown(0)).toBe('0:00');
		expect(parseCountdown('6:42')).toBe(402000);
		expect(parseCountdown('6')).toBe(360000);
		expect(parseCountdown('1:60')).toBeNull();
	});
	it('soccer keeps its names for the same functions', () => {
		expect(fmtSoccerClock).toBe(fmtCountdown);
		expect(parseSoccerClock).toBe(parseCountdown);
		expect(shownSoccerClock).toBe(shownCountdown);
	});
	it('toggleClock returns the same object at 0', () => {
		const s = { ...freshGame(NFHS, teams, 'b'), clock: { remainingMs: 0, runningSince: null } };
		expect(toggleClock(s, 5)).toBe(s);
	});
	it('toggleClock starts and stops a clock', () => {
		const s = freshGame(NFHS, teams, 'b');
		const on = toggleClock(s, 1000);
		expect(on.clock.runningSince).toBe(1000);
		expect(toggleClock(on, 3000).clock).toEqual({ remainingMs: s.clock.remainingMs - 2000, runningSince: null });
	});
	it('withRemaining caps at maxMs, floors at 0 and keeps a running clock running', () => {
		const s = freshGame(NFHS, teams, 'b');
		expect(withRemaining(s, 99999999, 0, 60000).clock.remainingMs).toBe(60000);
		expect(withRemaining(s, -5, 0).clock.remainingMs).toBe(0);
		const on = { ...s, clock: { remainingMs: 1000, runningSince: 10 } };
		expect(withRemaining(on, 500, 40).clock).toEqual({ remainingMs: 500, runningSince: 40 });
	});
});

describe('checkNumbers', () => {
	it('reports a value out of range', () => {
		const errors: string[] = [];
		const r = checkNumbers({ a: 9 }, { a: [1, 5] }, { a: 2 }, errors);
		expect(errors).toEqual(['rules.a must be 1-5']);
		expect(r.a).toBe(2);
	});
	it('takes the default for a missing key without an error', () => {
		const errors: string[] = [];
		expect(checkNumbers({}, { a: [1, 5] }, { a: 2 }, errors)).toEqual({ a: 2 });
		expect(errors).toEqual([]);
	});
});

describe('reduce on sports that lack an action', () => {
	it('basketball ignores goal', () => {
		const s = freshGame(NFHS, teams, 'b');
		const r = reduce(s, { type: 'goal', team: 'home', player: 'X' }, 0);
		expect(r.state).toBe(s);
		expect(r.events).toEqual([]);
	});
	it('soccer ignores teamTimeout', () => {
		const s = freshSoccerGame(SOCCER_NFHS, teams, 'b');
		const r = reduce(s, { type: 'teamTimeout', team: 'home' }, 0);
		expect(r.state).toBe(s);
		expect(r.events).toEqual([]);
	});
});

describe('parseAction', () => {
	it('parses the shared timeout actions', () => {
		expect(parseAction({ type: 'teamTimeout', team: 'home' })).toEqual({ type: 'teamTimeout', team: 'home' });
		expect(parseAction({ type: 'teamTimeoutBack', team: 'away' })).toEqual({ type: 'teamTimeoutBack', team: 'away' });
		expect(parseAction({ type: 'teamTimeout', team: 'x' })).toBeNull();
	});
	it('never parses tick', () => {
		expect(parseAction({ type: 'tick' })).toBeNull();
	});
	it('no action type is parsed by two sports', () => {
		const lists = [Object.keys(PARSERS), ...Object.values(ADDED).map((m) => Object.keys(m.parsers))];
		const all = lists.flat();
		expect(new Set(all).size).toBe(all.length);
	});
});

describe('isAdded', () => {
	it('names the three added sports only', () => {
		expect(['volleyball', 'baseball', 'football'].every(isAdded)).toBe(true);
		expect(['basketball', 'soccer', 'hockey', 3, null].some(isAdded)).toBe(false);
	});
});

describe('parseGamePack for added sports', () => {
	afterEach(() => { Object.assign(ADDED, realModules); });
	const pack = (sport: string) => ({ version: 1, sport, design: 'b', title: 'T', rules: {}, teams: {} });
	const refusal = (sport: string): string[] => {
		const r = parseGamePack(pack(sport));
		return r.ok ? [] : r.errors;
	};

	it('a sport with no pack parser reads as basketball and fails with sport must be basketball first', () => {
		(ADDED as Record<string, unknown>).volleyball = { ...realModules.volleyball, parsePack: null };
		expect(refusal('volleyball')[0]).toBe('sport must be basketball');
	});

	it('a sport with a pack parser is not refused for being basketball, and a sport without one is', () => {
		for (const sport of Object.keys(ADDED) as (keyof typeof ADDED)[]) {
			const refused = refusal(sport)[0] === 'sport must be basketball';
			expect(refused).toBe(ADDED[sport].parsePack === null);
		}
	});
});
