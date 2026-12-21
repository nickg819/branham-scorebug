import { describe, it, expect } from 'vitest';
import { clockView, downOpen, heroView, isCorrection } from '../../src/shared/football/view';
import { freshFootball, inPlay } from '../../src/shared/football/periods';
import { FB_CIF } from '../../src/shared/football/constants';
import { BRANHAM } from '../../src/shared/constants';
import type { Ball, FbPeriod, FootballMode, FootballState } from '../../src/shared/football/types';
import type { TeamInfo } from '../../src/shared/types';

const AWAY: TeamInfo = { name: 'WILLOW GLEN', short: 'WG', color: '#aa0000', dark: '#550000', accent: '#ffffff', logo: null };
const SHORTS = { home: 'BHS', away: 'WG' };
const NOW = 1_000_000;

// Branham ball, 3rd and 4 on the Willow Glen 35, 6:42 left in the 2nd
function sample(over: Partial<FootballState> = {}, ball: Partial<Ball> = {}, mode: FootballMode = 'football'): FootballState {
	const s = freshFootball(FB_CIF[mode], { home: BRANHAM, away: AWAY }, 'c');
	return { ...s, period: 'Q2', clock: { remainingMs: 402000, runningSince: null },
		ball: { off: 'home', p: 65, ltg: 69, down: 3, phase: 'downs', ...ball }, ...over };
}

describe('clockView', () => {
	it('shows the quarter over the countdown', () => {
		expect(clockView(sample(), NOW)).toEqual({ per: '2ND QTR', time: '6:42', brk: false, rc: false });
	});

	it('counts a running clock down from the hub time', () => {
		expect(clockView(sample({ clock: { remainingMs: 60000, runningSince: NOW - 5000 } }), NOW).time).toBe('0:55');
	});

	it('times halftime, and shows a label for overtime and the final', () => {
		expect(clockView(sample({ period: 'HT' }), NOW)).toEqual({ per: 'HALFTIME', time: '6:42', brk: false, rc: false });
		expect(clockView(sample({ period: 'OT1' }), NOW)).toEqual({ per: 'OVERTIME', time: 'OT', brk: true, rc: false });
		expect(clockView(sample({ period: 'OT2' }), NOW)).toEqual({ per: 'OVERTIME', time: '2OT', brk: true, rc: false });
		expect(clockView(sample({ period: 'FT' }), NOW)).toEqual({ per: '', time: 'FINAL', brk: true, rc: false });
	});

	it('marks the running clock while it is latched in a quarter', () => {
		const rc = { mode: 'auto' as const, latched: true };
		expect(clockView(sample({ period: 'Q4', rc }), NOW).rc).toBe(true);
		expect(clockView(sample({ period: 'FT', rc }), NOW).rc).toBe(false);
	});
});

describe('heroView', () => {
	const main = (ball: Partial<Ball>, mode?: FootballMode): ReturnType<typeof heroView> => heroView(sample({}, ball, mode), SHORTS);

	it('shows down and distance with the spot', () => {
		expect(main({})).toEqual({ main: '3RD & 4', spot: 'WG 35' });
	});

	it('names the special downs', () => {
		expect(main({ phase: 'kickoff' })).toEqual({ main: 'KICKOFF', spot: '' });
		expect(main({ phase: 'freekick', p: 20 })).toEqual({ main: 'FREE KICK', spot: 'BHS 20' });
		expect(main({ phase: 'freekick', p: 20 }, 'flag')).toEqual({ main: 'SAFETY KICK', spot: 'BHS 20' });
		expect(main({ phase: 'try1', p: 97 })).toEqual({ main: 'PAT', spot: 'WG 3' });
		expect(main({ phase: 'try2', p: 70 }, 'flag')).toEqual({ main: '2-PT TRY', spot: 'WG 10' });
	});

	it('says MIDFIELD on the flag field', () => {
		expect(main({ p: 40, ltg: 60, down: 1 }, 'flag')).toEqual({ main: '1ST & 20', spot: 'MIDFIELD' });
	});

	it('is empty in breaks and shown in overtime', () => {
		const at = (period: FbPeriod): ReturnType<typeof heroView> => heroView(sample({ period }), SHORTS);
		expect(at('HT')).toBeNull();
		expect(at('FT')).toBeNull();
		expect(at('OT1')).not.toBeNull();
	});
});

describe('inPlay', () => {
	it('is true in quarters and overtime only', () => {
		const at = (period: FbPeriod): boolean => inPlay(sample({ period }));
		expect([at('Q1'), at('OT2'), at('HT'), at('FT')]).toEqual([true, true, false, false]);
	});
});

describe('downOpen', () => {
	it('follows the setting in play, and opens for an event while hidden', () => {
		expect(downOpen(sample(), false)).toBe(true);
		expect(downOpen(sample({ downBar: false }), false)).toBe(false);
		expect(downOpen(sample({ downBar: false }), true)).toBe(true);
	});

	it('stays closed in breaks', () => {
		expect(downOpen(sample({ period: 'HT' }), true)).toBe(false);
		expect(downOpen(sample({ period: 'FT' }), true)).toBe(false);
	});
});

describe('isCorrection', () => {
	const scored = (home: number, to = 3, period: FbPeriod = 'Q2'): FootballState => {
		const s = sample({ period });
		return { ...s, scores: { ...s.scores, home: { score: home, to } } };
	};

	it('is true when a score goes down, a timeout is given back, or the game leaves FINAL', () => {
		expect(isCorrection(scored(7), scored(6))).toBe(true);
		expect(isCorrection(scored(7, 2), scored(7, 3))).toBe(true);
		expect(isCorrection(scored(7, 3, 'FT'), scored(7, 3, 'Q4'))).toBe(true);
	});

	it('is false for the first state, a score, a timeout used and the new half', () => {
		expect(isCorrection(null, scored(7))).toBe(false);
		expect(isCorrection(scored(0), scored(6))).toBe(false);
		expect(isCorrection(scored(7, 3), scored(7, 2))).toBe(false);
		expect(isCorrection(scored(7, 1, 'HT'), scored(7, 3, 'Q3'))).toBe(false);
	});
});
