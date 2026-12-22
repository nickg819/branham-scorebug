import { describe, expect, it } from 'vitest';
import { parseAction } from '../../src/shared/actions';
import { DEFAULT_PACK } from '../../src/shared/gamepack';
import { IDLE_GAME } from '../../src/shared/idle';
import { reduce } from '../../src/shared/reducer';
import { PLAYER_MAX } from '../../src/shared/limits';
import { BRANHAM_ROSTERS } from '../../src/shared/rosters';
import type { Action, BasketballState } from '../../src/shared/types';

const game = (): BasketballState => IDLE_GAME.basketball(DEFAULT_PACK.teams as never) as BasketballState;
const run = (s: BasketballState, a: Action) => reduce(s, a, 0);

describe('Branham basketball roster', () => {
	const roster = BRANHAM_ROSTERS.basketball ?? [];
	it('lists the players as the bug shows them', () => {
		expect(roster).toHaveLength(14);
		expect(roster.find((p) => p.label === '#24 Keegan Tanger')?.value).toBe('24 K. TANGER');
		expect(roster.find((p) => p.label === '#3 Owen Ikeda-Lee')?.value).toBe('3 O. IKEDA-LEE');
		for (const p of roster) expect(p.value.length).toBeLessThanOrEqual(PLAYER_MAX);
		for (const p of roster) expect(parseAction({ type: 'player', team: 'home', player: p.value })).not.toBeNull();
	});
});

describe('the player picked for a foul', () => {
	it('names the foul once, then clears', () => {
		const picked = run(game(), { type: 'player', team: 'home', player: '24 K. TANGER' }).state;
		const r = run(picked, { type: 'foul', team: 'home', delta: 1 });
		expect(r.events).toEqual([{ type: 'fouled', team: 'home', player: '24 K. TANGER' }]);
		expect(r.state.scores.home.fouls).toBe(1);
		expect(r.state.pending.home).toBe('');
		expect(run(r.state, { type: 'foul', team: 'home', delta: 1 }).events).toEqual([{ type: 'fouled', team: 'home' }]);
	});
	it('keeps the pick when a foul is taken off or the other team fouls', () => {
		const picked = run(run(game(), { type: 'foul', team: 'home', delta: 1 }).state, { type: 'player', team: 'home', player: '0 L. HAGOS' }).state;
		expect(run(picked, { type: 'foul', team: 'home', delta: -1 }).state.pending.home).toBe('0 L. HAGOS');
		expect(run(picked, { type: 'foul', team: 'away', delta: 1 }).state.pending.home).toBe('0 L. HAGOS');
	});
});

describe('the player picked for the next basket', () => {
	it('names the basket once, then clears', () => {
		const picked = run(game(), { type: 'player', team: 'home', player: '24 K. TANGER' }).state;
		expect(picked.pending.home).toBe('24 K. TANGER');
		const r = run(picked, { type: 'score', team: 'home', delta: 3 });
		expect(r.events).toEqual([{ type: 'scored', team: 'home', from: 0, to: 3, player: '24 K. TANGER' }]);
		expect(r.state.pending.home).toBe('');
		expect(run(r.state, { type: 'score', team: 'home', delta: 2 }).events[0]).not.toHaveProperty('player');
	});
	it('keeps the pick through a correction', () => {
		const s = { ...run(game(), { type: 'player', team: 'home', player: '0 L. HAGOS' }).state, scores: { ...game().scores, home: { ...game().scores.home, score: 5 } } };
		const r = run(s, { type: 'score', team: 'home', delta: -1 });
		expect(r.state.pending.home).toBe('0 L. HAGOS');
		expect(r.events[0]).not.toHaveProperty('player');
	});
});
