import { describe, it, expect } from 'vitest';
import {
	soccerPeriods, periodOf, isTimed, periodMs, freshSoccerGame, fmtSoccerClock, parseSoccerClock, shownSoccerClock,
	minuteAt, nextPeriodId, made, nextKicker, pkSlots, pkWinner, pkAllowed, leader, playingWith,
} from '../../src/shared/soccer/rules';
import { BRANHAM, SOCCER_NFHS, PLAYERS_ON_FIELD, GOAL_MS, WIPE_MS } from '../../src/shared/constants';
import { finalText } from '../../src/shared/soccer/text';
import { SOCCER_RANGES, PLAYER_MAX } from '../../src/shared/limits';
import type { Kick, SoccerRules, SoccerState, Team, TeamInfo } from '../../src/shared/types';

const AWAY: TeamInfo = { name: 'WILLOW GLEN', short: 'WG', color: '#aa0000', dark: '#550000', accent: '#ffffff', logo: null };
const game = (r: SoccerRules = SOCCER_NFHS) => freshSoccerGame(r, { home: BRANHAM, away: AWAY }, 'c');
const PLAYOFF: SoccerRules = { ...SOCCER_NFHS, gameType: 'playoff' };
const ids = (r: SoccerRules) => soccerPeriods(r).map((p) => p.id);

function at(period: string, home: number, away: number, ms = 0, r: SoccerRules = SOCCER_NFHS): SoccerState {
	const s = game(r);
	return { ...s, period, clock: { remainingMs: ms, runningSince: null }, scores: { home: { ...s.scores.home, score: home }, away: { ...s.scores.away, score: away } } };
}

const K = (str: string): Kick[] => [...str].map((c) => (c === 'm' ? 'make' : 'miss'));
function shootout(home: string, away: string, first: Team | null = 'away'): SoccerState {
	const s = at('PK', 1, 1, 0, PLAYOFF);
	return { ...s, pkFirst: first, scores: { home: { ...s.scores.home, pk: K(home) }, away: { ...s.scores.away, pk: K(away) } } };
}

describe('constants and limits', () => {
	it('pins soccer values', () => {
		expect(SOCCER_NFHS).toEqual({ gameType: 'regular', halfMin: 40, htMin: 10, otMin: 10, otPeriods: 2 });
		expect([GOAL_MS, WIPE_MS, PLAYERS_ON_FIELD, PLAYER_MAX]).toEqual([3000, 360, 11, 22]);
		expect(SOCCER_RANGES).toEqual({ halfMin: [1, 45], htMin: [1, 20], otMin: [1, 15], otPeriods: [0, 4] });
	});
});

describe('period list', () => {
	it('builds the list from the rules', () => {
		expect(ids(SOCCER_NFHS)).toEqual(['1H', 'HT', '2H', 'ER', 'OT1', 'OTB2', 'OT2', 'FT']);
		expect(ids(PLAYOFF)).toEqual(['1H', 'HT', '2H', 'ER', 'OT1', 'OTB2', 'OT2', 'PK', 'FT']);
		expect(ids({ ...PLAYOFF, otPeriods: 0 })).toEqual(['1H', 'HT', '2H', 'ER', 'PK', 'FT']);
		expect(ids({ ...SOCCER_NFHS, otPeriods: 0 })).toEqual(['1H', 'HT', '2H', 'ER', 'FT']);
		expect(ids({ ...SOCCER_NFHS, otPeriods: 1 })).toEqual(['1H', 'HT', '2H', 'ER', 'OT1', 'FT']);
	});
	it('labels and kinds', () => {
		const p = Object.fromEntries(soccerPeriods(PLAYOFF).map((d) => [d.id, d]));
		expect(Object.values(p).map((d) => d.label)).toEqual(['1ST HALF', 'HALFTIME', '2ND HALF', 'END OF REG', 'OT 1', 'OT BREAK', 'OT 2', 'PKs', 'FINAL']);
		expect(p.HT.kind).toBe('halftime');
		expect([p.ER.kind, p.OTB2.kind, p.PK.kind, p.FT.kind]).toEqual(['break', 'break', 'pk', 'final']);
		expect([p.OT1.ot, p.OT2.ot, p['1H'].ot]).toEqual([1, 2, undefined]);
	});
	it('timed periods and lengths', () => {
		const p = Object.fromEntries(soccerPeriods(PLAYOFF).map((d) => [d.id, d]));
		expect(['1H', 'HT', '2H', 'OT1', 'OT2'].every((id) => isTimed(p[id]))).toBe(true);
		expect(['ER', 'OTB2', 'PK', 'FT'].some((id) => isTimed(p[id]))).toBe(false);
		expect([p['1H'], p.HT, p.OT1, p.ER, p.PK].map((d) => periodMs(SOCCER_NFHS, d))).toEqual([2400000, 600000, 600000, 0, 0]);
	});
	it('periodOf finds the current period', () => {
		expect(periodOf(at('2H', 0, 0)).label).toBe('2ND HALF');
	});
});

describe('clock text', () => {
	it('formats M:SS rounding up', () => {
		expect(fmtSoccerClock(2400000)).toBe('40:00');
		expect(fmtSoccerClock(1421000)).toBe('23:41');
		expect(fmtSoccerClock(4200)).toBe('0:05');
		expect(fmtSoccerClock(999)).toBe('0:01');
		expect(fmtSoccerClock(0)).toBe('0:00');
	});
	it('parses M:SS or whole minutes', () => {
		expect(parseSoccerClock('23:41')).toBe(1421000);
		expect(parseSoccerClock('23')).toBe(1380000);
		expect(parseSoccerClock('1:60')).toBeNull();
		expect(parseSoccerClock('x')).toBeNull();
	});
	it('shows the live clock and holds at zero', () => {
		expect(shownSoccerClock({ remainingMs: 60000, runningSince: null }, 5000)).toBe('1:00');
		expect(shownSoccerClock({ remainingMs: 60000, runningSince: 1000 }, 31000)).toBe('0:30');
		expect(shownSoccerClock({ remainingMs: 1000, runningSince: 0 }, 9000)).toBe('0:00');
	});
});

describe('minuteAt', () => {
	it('computes the elapsed minute', () => {
		expect(minuteAt(at('1H', 0, 0, 1421000), 0)).toBe(17);
		expect(minuteAt(at('1H', 0, 0, 0), 0)).toBe(40);
		expect(minuteAt(at('2H', 0, 0, 2370000), 0)).toBe(41);
		expect(minuteAt(at('OT1', 0, 0, 300000), 0)).toBe(86);
		expect(minuteAt(at('OT2', 0, 0, 600000), 0)).toBe(91);
	});
	it('is null outside play periods', () => {
		for (const id of ['HT', 'ER', 'PK', 'FT']) expect(minuteAt(at(id, 0, 0, 0, PLAYOFF), 0)).toBeNull();
	});
	it('counts a running clock', () => {
		const s = { ...at('1H', 0, 0, 1421000), clock: { remainingMs: 1421000, runningSince: 0 } };
		expect(minuteAt(s, 60000)).toBe(18);
	});
});

describe('freshSoccerGame', () => {
	it('starts a new game', () => {
		const s = game();
		expect(s).toMatchObject({ version: 1, sport: 'soccer', design: 'c', period: '1H', pkFirst: null, visible: true });
		expect(s.clock).toEqual({ remainingMs: 2400000, runningSince: null });
		expect(s.scores.home).toEqual({ score: 0, yellows: 0, reds: 0, pk: [] });
		expect(s.pending).toEqual({ home: '', away: '' });
		expect(s.note).toEqual({ text: '', team: 'none', until: null });
	});
});

describe('nextPeriodId', () => {
	it('moves along the list', () => {
		expect(nextPeriodId(at('1H', 1, 0))).toBe('HT');
		expect(nextPeriodId(at('HT', 1, 1))).toBe('2H');
		expect(nextPeriodId(at('2H', 1, 1))).toBe('ER');
		expect(nextPeriodId(at('ER', 1, 1))).toBe('OT1');
		expect(nextPeriodId(at('OT1', 1, 1))).toBe('OTB2');
		expect(nextPeriodId(at('FT', 1, 0))).toBe('FT');
	});
	it('ends the game when a team leads after the 2nd half', () => {
		expect(nextPeriodId(at('2H', 2, 1))).toBe('FT');
		expect(nextPeriodId(at('OT1', 2, 1))).toBe('FT');
	});
	it('goes to PKs only in playoffs', () => {
		expect(nextPeriodId(at('OT2', 1, 1))).toBe('FT');
		expect(nextPeriodId(at('OT2', 1, 1, 0, PLAYOFF))).toBe('PK');
		expect(nextPeriodId(at('ER', 1, 1, 0, { ...PLAYOFF, otPeriods: 0 }))).toBe('PK');
		expect(nextPeriodId(at('PK', 1, 1, 0, PLAYOFF))).toBe('FT');
	});
});

describe('shootout', () => {
	it('counts made kicks', () => {
		expect(made(shootout('xx', 'mxm'), 'away')).toBe(2);
	});
	it('decides early when the rest cannot catch up', () => {
		expect(pkWinner(shootout('xx', 'mmm'))).toBeNull();
		expect(pkWinner(shootout('xxx', 'mmm'))).toBe('away');
		expect(pkWinner(shootout('mmm', 'xxx', 'home'))).toBe('home');
		expect(pkWinner(shootout('mmmm', 'xxx'))).toBe('home');
		expect(pkWinner(shootout('mmmm', 'mmx'))).toBeNull();
	});
	it('decides after five each by made kicks', () => {
		expect(pkWinner(shootout('mmmxx', 'mmmmx'))).toBe('away');
		expect(pkWinner(shootout('mmmmx', 'mmmmx'))).toBeNull();
	});
	it('goes to sudden victory past five', () => {
		expect(pkWinner(shootout('mmmmxm', 'mmmmxm'))).toBeNull();
		expect(pkWinner(shootout('mmmmxm', 'mmmmxmm'))).toBeNull();
		expect(pkWinner(shootout('mmmmxx', 'mmmmxm'))).toBe('away');
	});
	it('lets a team with fewer kicks win once it is ahead of what is left', () => {
		expect(pkWinner(shootout('mmm', 'xmxxx'))).toBe('home');
		expect(pkWinner(shootout('mmm', 'mmxxx'))).toBe('home');
		expect(pkWinner(shootout('mmmx', 'mmxxx'))).toBe('home');
	});
	it('picks the next kicker from the counts', () => {
		expect(nextKicker(shootout('', '', null))).toBeNull();
		expect(nextKicker(shootout('', 'm'))).toBe('home');
		expect(nextKicker(shootout('m', 'm'))).toBe('away');
		expect(nextKicker(shootout('m', 'm', 'home'))).toBe('home');
		expect(nextKicker(shootout('mm', 'm'))).toBe('away');
	});
	it('allows kicks only in a live shootout, for either team', () => {
		expect(pkAllowed(at('OT2', 1, 1, 0, PLAYOFF), 'away')).toBe(false);
		expect(pkAllowed(shootout('', ''), 'home')).toBe(true);
		expect(pkAllowed(shootout('', ''), 'away')).toBe(true);
		expect(pkAllowed(shootout('m', ''), 'home')).toBe(true);
		expect(pkAllowed(shootout('xxx', 'mmm'), 'home')).toBe(false);
		expect(pkAllowed(shootout('xxx', 'mmm'), 'away')).toBe(false);
	});
	it('sizes the slots', () => {
		expect(pkSlots(shootout('mmm', 'mmm'))).toBe(5);
		expect(pkSlots(shootout('mmmmmx', 'mmmmm'))).toBe(6);
		expect(pkSlots(shootout('mmmmm', 'mmmmmx'))).toBe(6);
	});
});

describe('leader and playing with', () => {
	it('names the leader by score then shootout', () => {
		expect(leader(at('FT', 2, 1))).toBe('home');
		expect(leader(at('FT', 0, 1))).toBe('away');
		expect(leader(at('FT', 1, 1))).toBeNull();
		expect(leader(shootout('mxx', 'mmmm'))).toBe('away');
	});
	it('has no leader at FINAL when the shootout was never decided', () => {
		const s = { ...shootout('mx', 'mm'), period: 'FT' };
		expect(leader(s)).toBeNull();
		expect(finalText(s)).toBe('FINAL \u00b7 TIE');
		expect(leader(shootout('mxm', 'mmmm'))).toBeNull();
	});
	it('counts players on the field', () => {
		const s = game();
		expect(playingWith(s, 'home')).toBe(11);
		expect(playingWith({ ...s, scores: { ...s.scores, home: { ...s.scores.home, reds: 1 } } }, 'home')).toBe(10);
		expect(playingWith({ ...s, scores: { ...s.scores, home: { ...s.scores.home, reds: 14 } } }, 'home')).toBe(0);
	});
});
