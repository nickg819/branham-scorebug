import { describe, it, expect } from 'vitest';
import { parseGamePack, packToGame, DEFAULT_PACK } from '../../src/shared/gamepack';
import { restoreState } from '../../src/hub/store';
import type { SavedState } from '../../src/hub/store';
import { freshFootball } from '../../src/shared/football/periods';
import { FB_CIF } from '../../src/shared/football/constants';
import { BRANHAM } from '../../src/shared/constants';
import type { FootballPack, FootballState } from '../../src/shared/football/types';
import type { GamePack, TeamInfo } from '../../src/shared/types';

type Loose = Record<string, unknown>;
const AWAY = { name: 'WILLOW GLEN', short: 'WG', color: '#aa0000', dark: '#550000', accent: '#ffffff', logo: 'logos/away.png' };
const pack = (rules?: Loose): Loose => ({
	version: 2, sport: 'football', design: 'c', title: 'Branham vs Willow Glen', ...(rules ? { rules } : {}),
	teams: { home: DEFAULT_PACK.teams.home, away: AWAY },
});
const parsed = (raw: Loose): GamePack => {
	const r = parseGamePack(raw);
	if (!r.ok) throw new Error(r.errors.join('; '));
	return r.pack;
};
const errorsOf = (raw: Loose): string[] => {
	const r = parseGamePack(raw);
	return r.ok ? [] : r.errors;
};

describe('football game pack', () => {
	it('a pack with no rules is football with the CIF defaults', () => {
		const p = parsed(pack());
		expect(p.sport).toBe('football');
		expect(p.rules).toEqual(FB_CIF.football);
	});
	it('only rules.mode flag brings every flag default', () => {
		const p = parsed(pack({ mode: 'flag' }));
		expect(p.rules).toEqual(FB_CIF.flag);
		const s = packToGame(p as FootballPack);
		expect(s.sport).toBe('football');
		const g = s as FootballState;
		expect(g.rules.mode).toBe('flag');
		expect(g.ball).toEqual({ off: 'home', p: 14, ltg: 20, down: 1, phase: 'downs' });
		expect(g.teams.away.logo).toBe('/logos/away.png');
	});
	it('named rules replace their defaults, the rest stay', () => {
		const p = parsed(pack({ mode: 'flag', qtrMin: 8, overtime: false, mercyFrom: 'h2' }));
		expect(p.rules).toEqual({ ...FB_CIF.flag, qtrMin: 8, overtime: false, mercyFrom: 'h2' });
	});
	it('reports errors with exact messages', () => {
		expect(errorsOf({ ...pack(), version: 1 })).toEqual(['version must be 2']);
		expect(errorsOf(pack({ mode: 'rugby' }))).toEqual(['rules.mode must be football or flag']);
		expect(errorsOf(pack({ qtrMin: 16 }))).toEqual(['rules.qtrMin must be 1-15']);
		expect(errorsOf(pack({ mercyFrom: 'never' }))).toEqual(['rules.mercyFrom must be q4, h2 or last2']);
		expect(errorsOf(pack({ overtime: 'yes' }))).toEqual(['rules.overtime must be true or false']);
		expect(errorsOf(pack({ otSpot: 0, htMin: 31 }))).toEqual(['rules.htMin must be 1-30', 'rules.otSpot must be 1-25']);
		expect(errorsOf({ ...pack(), rules: 5 })).toEqual(['rules must be an object']);
	});
	it('a bad mode still checks the other rules against the football defaults', () => {
		expect(errorsOf(pack({ mode: 'x', qtrMin: 99 }))).toEqual(['rules.mode must be football or flag', 'rules.qtrMin must be 1-15']);
	});
});

const AWAY_INFO: TeamInfo = { name: 'WILLOW GLEN', short: 'WG', color: '#aa0000', dark: '#550000', accent: '#ffffff', logo: null };
const saved = (state: FootballState, savedAt = 10000): SavedState => JSON.parse(JSON.stringify({ savedAt, state })) as SavedState;
const flagGame = (): FootballState => freshFootball(FB_CIF.flag, { home: BRANHAM, away: AWAY_INFO }, 'c');

describe('football persistence', () => {
	it('a running flag game in Q4 comes back paused with its latch, flag and try', () => {
		const s: FootballState = {
			...flagGame(), period: 'Q4', flag: true, rc: { mode: 'auto', latched: true },
			ball: { off: 'home', p: 70, ltg: 80, down: 1, phase: 'try2' },
			clock: { remainingMs: 150000, runningSince: 4000 },
		};
		const r = restoreState(saved(s));
		if (r.sport !== 'football') throw new Error('not football');
		expect(r.clock).toEqual({ remainingMs: 144000, runningSince: null });
		expect(r.rc).toEqual({ mode: 'auto', latched: true });
		expect(r.flag).toBe(true);
		expect(r.ball).toEqual(s.ball);
		expect(r.period).toBe('Q4');
	});
	it('the down bar choice survives', () => {
		const r = restoreState(saved({ ...flagGame(), downBar: false }));
		expect(r.sport === 'football' && r.downBar).toBe(false);
	});
	it('a state without downBar fails the shape check', () => {
		const s = saved(flagGame());
		delete (s.state as unknown as Loose).downBar;
		expect(() => restoreState(s)).toThrow('state.json has no downBar');
	});
	it('a football state with a bad ball fails the shape check', () => {
		const s = saved(flagGame());
		(s.state as unknown as Loose).ball = 'x';
		expect(() => restoreState(s)).toThrow('state.json has no ball');
	});
	it('other missing parts fail with their own names', () => {
		const lose = (key: string, fn?: (o: Loose) => void): void => {
			const s = saved(flagGame());
			if (fn) fn(s.state as unknown as Loose);
			else delete (s.state as unknown as Loose)[key];
			expect(() => restoreState(s)).toThrow(`state.json has no ${key}`);
		};
		lose('period');
		lose('scores');
		lose('flag');
		lose('rc');
		lose('pending');
		lose('lastScorer');
		lose('scores', (o) => { (o.scores as Loose).home = { score: 'a' }; });
		lose('rules', (o) => { (o.rules as Loose).mode = 'rugby'; });
		lose('ball', (o) => { (o.ball as Loose).phase = 'huddle'; });
		lose('pending', (o) => { (o.pending as Loose).home = 5; });
	});
});
