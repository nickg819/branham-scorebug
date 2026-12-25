import { describe, expect, it } from 'vitest';
import { parseAction } from '../../src/shared/actions';
import { DEFAULT_PACK } from '../../src/shared/gamepack';
import { IDLE_GAME } from '../../src/shared/idle';
import { reduce } from '../../src/shared/reducer';
import { freshShow, newGameShow, restoreShow } from '../../src/shared/show';
import type { Action, GameState, Sport } from '../../src/shared/types';

const run = (s: GameState, ...actions: Action[]): GameState => actions.reduce((st, a) => reduce(st, a, 1000).state, s);
const start = (sport: Sport): GameState => IDLE_GAME[sport](DEFAULT_PACK.teams as never);
const on: Action = { type: 'winter', value: true };

describe('the winter theme switch', () => {
	it.each(['basketball', 'soccer', 'volleyball', 'baseball', 'football'] as Sport[])('turns on and off in %s, and is off at first', (sport) => {
		expect(start(sport).show.winter).toBe(false);
		expect(run(start(sport), on).show.winter).toBe(true);
		expect(run(start(sport), on, { type: 'winter', value: false }).show.winter).toBe(false);
	});
	it('stays on through a reset and Clear graphics', () => {
		expect(run(start('basketball'), on, { type: 'resetGame' }, { type: 'clearShow' }).show.winter).toBe(true);
	});
	it('stays on when a new game pack brings its own content', () => {
		const content = { announcer: 'Pat Lee', startAt: null, messages: [], sponsors: [] };
		const next = newGameShow(run(start('basketball'), on, { type: 'slate', kind: 'final' }).show, freshShow(content));
		expect(next).toEqual({ ...freshShow(content), winter: true });
	});
	it('comes back with a saved game, and is off in one saved before it existed', () => {
		const { winter, ...old } = run(start('basketball'), on).show;
		expect(restoreShow({ ...old, winter }).winter).toBe(true);
		expect(restoreShow(old as never).winter).toBe(false);
	});
	it('refuses a bad value', () => {
		expect(parseAction(on)).toEqual(on);
		expect(parseAction({ type: 'winter', value: 'on' })).toBeNull();
	});
});
