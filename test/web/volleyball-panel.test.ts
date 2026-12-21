import { describe, expect, it } from 'vitest';
import { BRANHAM } from '../../src/shared/constants';
import type { Team, TeamInfo } from '../../src/shared/types';
import { VB_NFHS } from '../../src/shared/volleyball/constants';
import { freshVolleyball, newSet } from '../../src/shared/volleyball/rules';
import type { VbSet, VolleyballRules, VolleyballState } from '../../src/shared/volleyball/types';
import {
	canTimeout, needsToss, serveHint, serving, setLine, subLine, teamLine, timeoutLine, timerText,
} from '../../src/web/control/volleyball/view';

const AWAY: TeamInfo = { name: 'WILLOW GLEN', short: 'WG', color: '#aa0000', dark: '#550000', accent: '#ffffff', logo: null };
const NOW = 1_000_000;

const set = (home: number, away: number): VbSet =>
	({ ...newSet('home'), log: [...Array<Team>(away).fill('away'), ...Array<Team>(home).fill('home')] });

const at = (sets: VbSet[], patch: Partial<VolleyballState> = {}, rules: VolleyballRules = VB_NFHS): VolleyballState =>
	({ ...freshVolleyball(rules, { home: BRANHAM, away: AWAY }, 'c'), sets, cur: sets.length - 1, ...patch });

const HOME = set(25, 19);
const VISITOR = set(21, 25);
const running = (ms: number) => ({ remainingMs: ms, runningSince: NOW });
const stopped = (ms: number) => ({ remainingMs: ms, runningSince: null });

describe('setLine', () => {
	it('names the format, the target and the phase', () => {
		expect(setLine(at([set(3, 2)]))).toBe('of 5, to 25 \u00b7 in play');
		expect(setLine(at([HOME]))).toBe('of 5, to 25 \u00b7 between sets');
	});

	it('uses the deciding target in the last set', () => {
		expect(setLine(at([HOME, VISITOR, HOME, VISITOR, set(2, 1)]))).toBe('of 5, to 15 \u00b7 in play');
	});

	it('uses the best-of-3 format', () => {
		const rules = { ...VB_NFHS, bestOf: 3 as const };
		expect(setLine(at([set(1, 0)], {}, rules))).toBe('of 3, to 25 \u00b7 in play');
		expect(setLine(at([HOME, VISITOR, set(1, 0)], {}, rules))).toBe('of 3, to 15 \u00b7 in play');
	});

	it('says the match is over', () => {
		expect(setLine(at([HOME, HOME, HOME]))).toBe('of 5, to 25 \u00b7 match over');
	});
});

describe('teamLine', () => {
	it('counts sets and names set point', () => {
		expect(teamLine(at([set(20, 24)]), 'away')).toBe('0 sets, set point');
		expect(teamLine(at([set(20, 24)]), 'home')).toBe('0 sets');
	});

	it('uses the singular for one set', () => {
		expect(teamLine(at([HOME, set(3, 2)]), 'home')).toBe('1 set');
	});

	it('names match point', () => {
		const s = at([HOME, HOME, set(24, 20)]);
		expect(teamLine(s, 'home')).toBe('2 sets, match point');
		expect(teamLine(s, 'away')).toBe('0 sets');
	});

	it('gives both teams their own point', () => {
		const s = at([set(24, 24)], {}, { ...VB_NFHS, winBy: 1 });
		expect(teamLine(s, 'home')).toBe('0 sets, set point');
		expect(teamLine(s, 'away')).toBe('0 sets, set point');
	});

	it('has no point line outside play', () => {
		expect(teamLine(at([HOME]), 'home')).toBe('1 set');
	});
});

describe('timeoutLine and subLine', () => {
	it('counts what is left and what is used in the current set', () => {
		const s = at([{ ...set(3, 2), to: { home: 1, away: 0 }, subs: { home: 15, away: 0 } }]);
		expect(timeoutLine(s, 'home')).toBe('1 of 2 left');
		expect(timeoutLine(s, 'away')).toBe('2 of 2 left');
		expect(timeoutLine(at([{ ...set(3, 2), to: { home: 5, away: 0 } }]), 'home')).toBe('0 of 2 left');
		expect(subLine(s, 'home')).toBe('15 of 18 used');
		expect(subLine(s, 'away')).toBe('0 of 18 used');
	});
});

describe('serveHint', () => {
	const plain = 'Serve follows the rally winner.';

	it('reminds of the coin toss in the break before the deciding set', () => {
		const s = at([HOME, VISITOR, HOME, VISITOR]);
		expect(serveHint(s)).toContain('coin toss');
		expect(needsToss(s)).toBe(true);
		const three = at([HOME, VISITOR], {}, { ...VB_NFHS, bestOf: 3 });
		expect(serveHint(three)).toContain('coin toss');
	});

	it('reminds of it in the deciding set until the first rally', () => {
		const empty = at([HOME, VISITOR, HOME, VISITOR, set(0, 0)]);
		expect(serveHint(empty)).toContain('coin toss');
		expect(serveHint(at([HOME, VISITOR, HOME, VISITOR, set(1, 0)]))).toContain(plain);
	});

	it('is the plain hint in other sets and breaks', () => {
		expect(serveHint(at([set(0, 0)]))).toContain(plain);
		expect(serveHint(at([HOME]))).toContain(plain);
		expect(needsToss(at([HOME, VISITOR, set(0, 0)]))).toBe(false);
	});
});

describe('timerText', () => {
	it('counts a timeout down with TO', () => {
		expect(timerText(at([set(3, 4)], { timeout: 'away', clock: running(42_200) }), NOW)).toBe('0:43 TO');
		expect(timerText(at([set(3, 4)], { timeout: 'away', clock: running(42_200) }), NOW + 10_000)).toBe('0:33 TO');
	});

	it('shows the break countdown between sets', () => {
		expect(timerText(at([HOME], { clock: running(180_000) }), NOW + 1000)).toBe('2:59');
		expect(timerText(at([HOME], { clock: stopped(180_000) }), NOW)).toBe('3:00');
	});

	it('shows a dash otherwise, even with a leftover clock', () => {
		expect(timerText(at([set(3, 4)]), NOW)).toBe('-');
		expect(timerText(at([set(3, 4)], { clock: stopped(90_000) }), NOW)).toBe('-');
		expect(timerText(at([HOME, HOME, HOME], { clock: stopped(90_000) }), NOW)).toBe('-');
	});
});

describe('canTimeout', () => {
	it('allows a timeout in play with some left and none running', () => {
		expect(canTimeout(at([set(3, 2)]), 'home')).toBe(true);
	});

	it('refuses one while a timeout runs, between sets, or with none left', () => {
		expect(canTimeout(at([set(3, 2)], { timeout: 'away' }), 'home')).toBe(false);
		expect(canTimeout(at([HOME]), 'home')).toBe(false);
		const used = { ...set(3, 2), to: { home: 2, away: 0 } };
		expect(canTimeout(at([used]), 'home')).toBe(false);
		expect(canTimeout(at([used]), 'away')).toBe(true);
	});
});

describe('serving', () => {
	it('names the server in play and nobody between sets', () => {
		expect(serving(at([set(3, 2)]))).toBe('home');
		expect(serving(at([HOME]))).toBeNull();
	});
});
