import { describe, it, expect } from 'vitest';
import { BB_DEFAULTS } from '../../src/shared/baseball/constants';
import { freshBaseball, presetFor } from '../../src/shared/baseball/rules';
import type { BaseballState } from '../../src/shared/baseball/types';
import { BRANHAM } from '../../src/shared/constants';
import { DEFAULT_PACK, packToGame, parseGamePack } from '../../src/shared/gamepack';
import { restoreState } from '../../src/hub/store';
import type { SavedState } from '../../src/hub/store';
import type { TeamInfo } from '../../src/shared/types';

type Loose = Record<string, unknown>;

const bbPack = (rules?: Loose): Loose => {
	const p: Loose = { ...structuredClone(DEFAULT_PACK), version: 2, sport: 'baseball' };
	p.rules = rules;
	if (rules === undefined) delete p.rules;
	return p;
};
const errorsFor = (p: Loose): string[] => {
	const r = parseGamePack(p);
	if (r.ok) throw new Error('expected failure');
	return r.errors;
};

describe('baseball game pack', () => {
	it('a pack with no rules is baseball, regular season', () => {
		const r = parseGamePack(bbPack());
		expect(r.ok && r.pack.sport).toBe('baseball');
		expect(r.ok && r.pack.rules).toEqual(BB_DEFAULTS);
	});
	it('softball playoff takes its preset', () => {
		const r = parseGamePack(bbPack({ mode: 'softball', gameType: 'playoff' }));
		expect(r.ok && r.pack.rules).toMatchObject({ mode: 'softball', gameType: 'playoff', tbInn: 10, rr2Runs: 15, pitchLimit: 0, innings: 7, autoLine: true });
	});
	it('a given number beats the preset', () => {
		const r = parseGamePack(bbPack({ mode: 'softball', innings: 9, pitchLimit: 100, autoLine: false }));
		expect(r.ok && r.pack.rules).toEqual({ ...BB_DEFAULTS, ...presetFor('softball', 'regular'), mode: 'softball', innings: 9, pitchLimit: 100, autoLine: false });
	});
	it('reports exact errors', () => {
		expect(errorsFor({ ...bbPack(), version: 1 })).toEqual(['version must be 2']);
		expect(errorsFor(bbPack({ mode: 'cricket' }))).toEqual(['rules.mode must be baseball or softball']);
		expect(errorsFor(bbPack({ gameType: 'cup' }))).toEqual(['rules.gameType must be regular or playoff']);
		expect(errorsFor(bbPack({ innings: 13 }))).toEqual(['rules.innings must be 1-12']);
		expect(errorsFor(bbPack({ tbInn: 16 }))).toEqual(['rules.tbInn must be 0-15']);
		expect(errorsFor(bbPack({ autoLine: 'yes' }))).toEqual(['rules.autoLine must be true or false']);
		expect(errorsFor(bbPack({ pitchLimit: 201 }))).toEqual(['rules.pitchLimit must be 0-200']);
		expect(errorsFor({ ...bbPack(), rules: 5 })).toEqual(['rules must be an object']);
	});
	it('team errors read like the other sports', () => {
		const p = bbPack();
		(p.teams as Loose & { away: Loose }).away.color = 'red';
		expect(errorsFor(p)).toEqual(['teams.away.color must be #rrggbb']);
	});
	it('packToGame makes a fresh baseball game with hub logo paths', () => {
		const r = parseGamePack(bbPack({ mode: 'softball' }));
		if (!r.ok) throw new Error('bad');
		const g = packToGame(r.pack);
		expect(g).toMatchObject({ sport: 'baseball', inning: 1, half: 'top', phase: 'play', rules: { mode: 'softball' } });
		expect(g.teams.home.logo).toBe('/logos/home.png');
	});
});

const AWAY: TeamInfo = { name: 'WILLOW GLEN', short: 'WG', color: '#aa0000', dark: '#550000', accent: '#ffffff', logo: null };

function midGame(): BaseballState {
	const s = freshBaseball(BB_DEFAULTS, { home: BRANHAM, away: AWAY }, 'c');
	return {
		...s, inning: 4, half: 'bottom', phase: 'play', balls: 2, strikes: 1, outs: 1, bases: [true, false, true],
		line: { on: true, until: 9000 }, pending: { home: '8 j. smith', away: '' },
		scores: {
			home: { line: [0, 2, 0, 1], hits: 6, errors: 0, pitcher: { name: '14 A. LEE', pitches: 47 } },
			away: { line: [1, 0, 1], hits: 4, errors: 1, pitcher: { name: '9 B. RAY', pitches: 52 } },
		},
	};
}
const saved = (state: BaseballState): SavedState => JSON.parse(JSON.stringify({ savedAt: 10000, state })) as SavedState;

describe('baseball persistence', () => {
	it('a saved mid-inning game restores with every field but the line score', () => {
		const s = midGame();
		const r = restoreState(saved(s));
		expect(r).toEqual({ ...s, clock: { remainingMs: 0, runningSince: null }, note: { ...s.note, until: null }, line: { on: false, until: null } });
	});
	it('a state with bad bases fails the shape check', () => {
		const st = saved(midGame());
		(st.state as unknown as Loose).bases = 'x';
		expect(() => restoreState(st)).toThrow('state.json has no bases');
	});
	it('names the missing part', () => {
		const cases: [string, (s: Loose) => void][] = [
			['state.json has no line', (s) => { delete s.line; }],
			['state.json has no pending', (s) => { delete s.pending; }],
			['state.json has no scores', (s) => { delete s.scores; }],
			['state.json has no inning', (s) => { s.inning = 'x'; }],
			['state.json has no home line', (s) => { delete (s.scores as { home: Loose }).home.line; }],
			['state.json has no away pitcher', (s) => { delete (s.scores as { away: Loose }).away.pitcher; }],
			['state.json has no home pending name', (s) => { (s.pending as Loose).home = 3; }],
			['state.json has no rules', (s) => { delete s.rules; }],
			['state.json has no half', (s) => { s.half = 'middle'; }],
			['state.json has no phase', (s) => { delete s.phase; }],
			['state.json has no balls', (s) => { s.balls = '2'; }],
			['state.json has no strikes', (s) => { delete s.strikes; }],
			['state.json has no outs', (s) => { s.outs = null; }],
			['state.json has no home hits', (s) => { (s.scores as { home: Loose }).home.hits = 'x'; }],
			['state.json has no away errors', (s) => { delete (s.scores as { away: Loose }).away.errors; }],
			['state.json has no home pitches', (s) => { ((s.scores as { home: { pitcher: Loose } }).home.pitcher).pitches = 'x'; }],
		];
		for (const [msg, damage] of cases) {
			const st = saved(midGame());
			damage(st.state as unknown as Loose);
			expect(() => restoreState(st), msg).toThrow(msg);
		}
	});
});

describe('baseball saved-state value types', () => {
	const bad: [string, (s: Loose) => void][] = [
		['state.json has no away pitcher name', (s) => { ((s.scores as { away: { pitcher: Loose } }).away.pitcher).name = 7; }],
		['state.json has no home line', (s) => { (s.scores as { home: { line: unknown[] } }).home.line = [1, 'x']; }],
		['state.json has no rules innings', (s) => { (s.rules as Loose).innings = '7'; }],
		['state.json has no rules pitchLimit', (s) => { delete (s.rules as Loose).pitchLimit; }],
	];
	it.each(bad)('%s', (msg, damage) => {
		const st = saved(midGame());
		damage(st.state as unknown as Loose);
		expect(() => restoreState(st)).toThrow(msg);
	});
	it('a good state still restores', () => {
		expect(() => restoreState(saved(midGame()))).not.toThrow();
	});
});
