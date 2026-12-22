import { runs } from '../../shared/baseball/rules';
import { points, setWinner, setsWon } from '../../shared/volleyball/rules';
import type { GameState, Team } from '../../shared/types';

// the number each team has on a halftime or final slate: sets in volleyball, runs in baseball, points elsewhere
export function headline(s: GameState, t: Team): number {
	switch (s.sport) {
		case 'volleyball': return setsWon(s, t);
		case 'baseball': return runs(s, t);
		default: return s.scores[t].score;
	}
}

export interface SetScore {
	set: number; // 1 for the first
	points: Record<Team, number>;
	winner: Team;
}

// volleyball's finished sets in order; empty in every other sport
export function finishedSets(s: GameState): SetScore[] {
	if (s.sport !== 'volleyball') return [];
	return s.sets.slice(0, s.cur + 1).flatMap((set, i) => {
		const winner = setWinner(s.rules, set, i);
		return winner ? [{ set: i + 1, points: { home: points(set, 'home'), away: points(set, 'away') }, winner }] : [];
	});
}

export const headlineUnit = (s: GameState): string => (s.sport === 'volleyball' ? 'SETS' : '');
