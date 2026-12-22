import { describe, expect, it } from 'vitest';
import { parseAction } from '../../src/shared/actions';
import { DEFAULT_PACK } from '../../src/shared/gamepack';
import { IDLE_GAME } from '../../src/shared/idle';
import { reduce } from '../../src/shared/reducer';
import { AUTO_CARD_MS } from '../../src/shared/show';
import type { Action, GameState, Team } from '../../src/shared/types';

const T = 1000;
const LATER = T + AUTO_CARD_MS;
const run = (s: GameState, now: number, ...actions: Action[]): GameState => actions.reduce((st, a) => reduce(st, a, now).state, s);
const points = (team: Team, n: number): Action[] => Array.from({ length: n }, () => ({ type: 'point', team }));
const start = (): GameState => IDLE_GAME.volleyball(DEFAULT_PACK.teams as never);
const tick: Action = { type: 'tick' };
const next: Action = { type: 'period', step: 1 };
const setWon = (): GameState => run(start(), T, ...points('home', 25));
const cardAt = (s: GameState, now: number): string | null => run(s, now, tick).show.slate;

describe("volleyball's cards that come up by themselves", () => {
	it('shows Between sets 5 seconds after a set, until the next set starts', () => {
		expect(cardAt(setWon(), LATER - 1)).toBeNull();
		const up = run(setWon(), LATER, tick);
		expect(up.show.slate).toBe('halftime');
		expect(run(up, LATER, next).show.slate).toBeNull();
	});
	it('calls the card off when the next set starts first', () => {
		expect(cardAt(run(setWon(), T, next), LATER)).toBeNull();
	});
	it('shows Final after the match and leaves it up', () => {
		const over = run(start(), T, ...points('home', 25), next, ...points('home', 25), next, ...points('home', 25));
		const up = run(over, LATER, tick);
		expect(up.show.slate).toBe('final');
		expect(cardAt(up, LATER + 600_000)).toBe('final');
	});
	it('goes away with an undone point, before or after it is up, and comes back with the next one', () => {
		const undo: Action = { type: 'unpoint', team: 'home' };
		expect(cardAt(run(setWon(), T, undo), LATER)).toBeNull();
		const undone = run(run(setWon(), LATER, tick), LATER, undo);
		expect(undone.show.slate).toBeNull();
		expect(cardAt(run(undone, LATER, ...points('home', 1)), LATER + AUTO_CARD_MS)).toBe('halftime');
	});
	it('stays down once taken down by hand, and never covers another card', () => {
		const pressed = run(setWon(), T, { type: 'slate', kind: 'halftime' });
		expect(pressed.show.slate).toBe('halftime');
		expect(cardAt(run(pressed, T, { type: 'slate', kind: 'halftime' }), LATER)).toBeNull();
		expect(cardAt(run(setWon(), T, { type: 'clearShow' }), LATER)).toBeNull();
		const technical = run(start(), T, { type: 'slate', kind: 'technical' }, ...points('home', 25));
		expect(cardAt(technical, LATER)).toBe('technical');
	});
	it('does nothing when set to By hand, or when the operator goes back to a finished set', () => {
		expect(cardAt(run(start(), T, { type: 'autoCards', value: false }, ...points('home', 25)), LATER)).toBeNull();
		const back = run(setWon(), T, next, { type: 'period', step: -1 });
		expect(cardAt(back, LATER)).toBeNull();
	});
	it('keeps its switch through a reset, and refuses a bad value', () => {
		expect(run(start(), T, { type: 'autoCards', value: false }, { type: 'resetGame' }).show.autoCards).toBe(false);
		expect(parseAction({ type: 'autoCards', value: true })).toEqual({ type: 'autoCards', value: true });
		expect(parseAction({ type: 'autoCards', value: 'on' })).toBeNull();
	});
});
