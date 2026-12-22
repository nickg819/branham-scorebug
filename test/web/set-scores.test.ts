import { describe, expect, it } from 'vitest';
import { DEFAULT_PACK } from '../../src/shared/gamepack';
import { IDLE_GAME } from '../../src/shared/idle';
import type { GameState, Team } from '../../src/shared/types';
import { newSet } from '../../src/shared/volleyball/rules';
import type { VolleyballState } from '../../src/shared/volleyball/types';
import { finishedSets } from '../../src/web/show/score';

const idle = (sport: GameState['sport']): GameState => IDLE_GAME[sport](DEFAULT_PACK.teams as never);
const rally = (home: number, away: number): Team[] => [...Array<Team>(home).fill('home'), ...Array<Team>(away).fill('away')];

function match(...scores: [number, number][]): VolleyballState {
	const s = idle('volleyball') as VolleyballState;
	return { ...s, sets: scores.map(([h, a]) => ({ ...newSet('home'), log: rally(h, a) })), cur: scores.length - 1 };
}

describe('finishedSets', () => {
	it('lists each finished set with its winner and leaves out the one being played', () => {
		expect(finishedSets(match([25, 21], [20, 25], [8, 3]))).toEqual([
			{ set: 1, points: { home: 25, away: 21 }, winner: 'home' },
			{ set: 2, points: { home: 20, away: 25 }, winner: 'away' },
		]);
	});
	it('is empty before a set ends and in other sports', () => {
		expect(finishedSets(match([24, 20]))).toEqual([]);
		expect(finishedSets(idle('basketball'))).toEqual([]);
	});
});
