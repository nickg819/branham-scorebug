import { describe, it, expect } from 'vitest';
import { fmtClock, parseClock, periodLabel, freshGame, inBonus, timeoutTotals, clockRemaining, other } from '../../src/shared/rules';
import { BRANHAM, NFHS, HUB_PORT, NOTE_IN_MS, NOTE_HOLD_MS, NOTE_UP_MS } from '../../src/shared/constants';
import type { TeamInfo } from '../../src/shared/types';

const AWAY: TeamInfo = { name: 'VISITORS', short: 'VIS', color: '#aa0000', dark: '#550000', accent: '#ffffff', logo: null };
const game = () => freshGame(NFHS, { home: BRANHAM, away: AWAY }, 'b');

describe('constants', () => {
	it('pins ports and timings', () => {
		expect(HUB_PORT).toBe(41530);
		expect(NOTE_UP_MS).toBe(NOTE_IN_MS + NOTE_HOLD_MS);
		expect(NFHS).toEqual({ periods: 4, periodMin: 8, otMin: 4, to60: 3, to30: 2, otTimeouts: 1, bonusAt: 5, foulReset: 'quarter' });
	});
});

describe('clock text', () => {
	it('formats', () => {
		expect(fmtClock(8 * 60000)).toBe('8:00');
		expect(fmtClock(272000)).toBe('4:32');
		expect(fmtClock(59999)).toBe('59.9');
		expect(fmtClock(3500)).toBe('3.5');
		expect(fmtClock(0)).toBe('0.0');
	});
	it('parses', () => {
		expect(parseClock('8:00')).toBe(480000);
		expect(parseClock('0:03.5')).toBe(3500);
		expect(parseClock('45')).toBe(45000);
		expect(parseClock('x')).toBeNull();
	});
});

describe('periodLabel', () => {
	it('labels regulation and overtime', () => {
		expect(periodLabel(3, 4)).toBe('3RD');
		expect(periodLabel(3, 4, true)).toBe('3RD QTR');
		expect(periodLabel(1, 2, true)).toBe('1ST HALF');
		expect(periodLabel(2, 3, true)).toBe('2ND PER');
		expect(periodLabel(5, 4)).toBe('OT');
		expect(periodLabel(6, 4)).toBe('2OT');
		expect(periodLabel(6, 4, true)).toBe('2OT');
	});
});

describe('freshGame', () => {
	it('starts at the top of the first period', () => {
		const g = game();
		expect(g).toMatchObject({ version: 1, sport: 'basketball', design: 'b', period: 1, visible: true });
		expect(g.clock).toEqual({ remainingMs: 480000, runningSince: null });
		expect(g.scores.home).toEqual({ score: 0, fouls: 0, to60: 3, to30: 2, bonus: 'auto' });
		expect(g.note).toEqual({ text: '', team: 'none', until: null });
	});
});

describe('inBonus', () => {
	it('follows the opponent fouls in auto', () => {
		const g = game();
		g.scores.away.fouls = 5;
		expect(inBonus(g, 'home')).toBe(true);
		expect(inBonus(g, 'away')).toBe(false);
	});
	it('on and off override', () => {
		const g = game();
		g.scores.home.bonus = 'on';
		expect(inBonus(g, 'home')).toBe(true);
		g.scores.away.fouls = 9;
		g.scores.home.bonus = 'off';
		expect(inBonus(g, 'home')).toBe(false);
	});
});

describe('timeoutTotals', () => {
	it('adds a 60 per overtime', () => {
		const g = game();
		g.period = 4;
		expect(timeoutTotals(g)).toEqual({ to60: 3, to30: 2 });
		g.period = 6;
		expect(timeoutTotals(g)).toEqual({ to60: 5, to30: 2 });
	});
});

describe('clockRemaining and other', () => {
	it('counts down and floors at zero', () => {
		expect(clockRemaining({ remainingMs: 10000, runningSince: 1000 }, 4000)).toBe(7000);
		expect(clockRemaining({ remainingMs: 10000, runningSince: 1000 }, 99000)).toBe(0);
		expect(clockRemaining({ remainingMs: 10000, runningSince: null }, 99000)).toBe(10000);
	});
	it('flips teams', () => {
		expect(other('home')).toBe('away');
		expect(other('away')).toBe('home');
	});
});
