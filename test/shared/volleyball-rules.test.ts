import { describe, it, expect } from 'vitest';
import { BRANHAM } from '../../src/shared/constants';
import {
	CARD_SPEC, freshVolleyball, isDeciding, matchWinner, newSet, phaseOf, pointFor, server, setWinner, setsWon, target,
} from '../../src/shared/volleyball/rules';
import { VB_NFHS } from '../../src/shared/volleyball/constants';
import type { Team, TeamInfo } from '../../src/shared/types';
import type { VbSet, VolleyballRules, VolleyballState } from '../../src/shared/volleyball/types';

const AWAY: TeamInfo = { name: 'WILLOW GLEN', short: 'WG', color: '#aa0000', dark: '#550000', accent: '#ffffff', logo: null };
const R3: VolleyballRules = { ...VB_NFHS, bestOf: 3, decPts: 15 };

// a set where home has h points and away has a, home scoring last when it leads
function set(h: number, a: number, first: Team = 'home'): VbSet {
	const log: Team[] = [...Array(a).fill('away'), ...Array(h).fill('home')];
	return { ...newSet(first), log };
}

function game(rules: VolleyballRules, sets: VbSet[]): VolleyballState {
	const s = freshVolleyball(rules, { home: BRANHAM, away: AWAY }, 'c');
	return { ...s, sets, cur: sets.length - 1 };
}

describe('set winner', () => {
	it('needs the target and a two point lead in NFHS set 1', () => {
		expect(setWinner(VB_NFHS, set(25, 23), 0)).toBe('home');
		expect(setWinner(VB_NFHS, set(25, 24), 0)).toBeNull();
		expect(setWinner(VB_NFHS, set(26, 24), 0)).toBe('home');
		expect(setWinner(VB_NFHS, set(24, 22), 0)).toBeNull();
		expect(setWinner(VB_NFHS, set(20, 25), 0)).toBe('away');
	});
	it('plays the deciding set to 15', () => {
		expect(setWinner(VB_NFHS, set(15, 13), 4)).toBe('home');
		expect(setWinner(VB_NFHS, set(15, 14), 4)).toBeNull();
		expect(setWinner(VB_NFHS, set(16, 14), 4)).toBe('home');
		expect(isDeciding(R3, 2)).toBe(true);
		expect(isDeciding(R3, 4)).toBe(false);
		expect(target(R3, 2)).toBe(15);
		expect(target(R3, 1)).toBe(25);
	});
	it('honors a cap and win by 1', () => {
		expect(setWinner({ ...VB_NFHS, cap: 2 }, set(27, 26), 0)).toBe('home');
		expect(setWinner({ ...VB_NFHS, cap: 0 }, set(27, 26), 0)).toBeNull();
		expect(setWinner({ ...VB_NFHS, winBy: 1 }, set(25, 24), 0)).toBe('home');
	});
});

describe('match', () => {
	it('is won by a best of 5 majority', () => {
		const s = game(VB_NFHS, [set(25, 20), set(20, 25), set(25, 20), set(25, 20)]);
		expect(setsWon(s, 'home')).toBe(3);
		expect(matchWinner(s)).toBe('home');
		expect(phaseOf(s)).toBe('final');
	});
	it('is won by a best of 3 in two sets', () => {
		expect(matchWinner(game(R3, [set(25, 20), set(25, 20)]))).toBe('home');
	});
	it('plays on or ends in set 3', () => {
		const base = [set(25, 20), set(20, 25)];
		expect(phaseOf(game(R3, [...base, set(10, 8)]))).toBe('play');
		expect(phaseOf(game(R3, [...base, set(15, 8)]))).toBe('final');
	});
	it('breaks between sets', () => {
		expect(phaseOf(game(VB_NFHS, [set(25, 20)]))).toBe('break');
	});
});

describe('server', () => {
	it('is the first server before a rally', () => {
		expect(server(newSet('away'))).toBe('away');
	});
	it('is the winner of the last rally', () => {
		expect(server({ ...newSet('away'), log: ['away', 'home'] })).toBe('home');
	});
	it('yields to a serve set by hand', () => {
		expect(server({ ...newSet('away'), log: ['away', 'home'], serve: 'away' })).toBe('away');
	});
});

describe('point for', () => {
	it('is set point', () => {
		expect(pointFor(game(VB_NFHS, [set(24, 20)]))).toEqual({ team: 'home', kind: 'set' });
	});
	it('is nothing at 24-24', () => {
		expect(pointFor(game(VB_NFHS, [set(24, 24)]))).toBeNull();
	});
	it('is match point', () => {
		const s = game(VB_NFHS, [set(25, 20), set(20, 25), set(25, 20), set(24, 20)]);
		expect(pointFor(s)).toEqual({ team: 'home', kind: 'match' });
	});
	it('is nothing in a break', () => {
		expect(pointFor(game(VB_NFHS, [set(25, 20)]))).toBeNull();
	});
});

describe('fresh game', () => {
	it('starts set 1 with home serving', () => {
		const s = freshVolleyball(VB_NFHS, { home: BRANHAM, away: AWAY }, 'b');
		expect(s.sport).toBe('volleyball');
		expect(s.cur).toBe(0);
		expect(s.sets).toHaveLength(1);
		expect(server(s.sets[0])).toBe('home');
		expect(s.timeout).toBeNull();
		expect(s.hist).toBe('auto');
		expect(s.pending).toEqual({ home: '', away: '' });
	});
});

describe('card spec', () => {
	it('gives a point for a disqualification but not a delay warning', () => {
		expect(CARD_SPEC.dq).toEqual({ head: 'DISQUALIFIED', glyphs: ['yellow', 'red'], point: true });
		expect(CARD_SPEC.delayW.point).toBe(false);
		expect(CARD_SPEC.red.point).toBe(true);
		expect(CARD_SPEC.yellow.point).toBe(false);
		expect(CARD_SPEC.delayP.point).toBe(true);
	});
});
