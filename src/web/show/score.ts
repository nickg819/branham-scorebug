import { runs } from '../../shared/baseball/rules';
import { setsWon } from '../../shared/volleyball/rules';
import type { GameState, Team } from '../../shared/types';

// the number each team has on a halftime or final slate: sets in volleyball, runs in baseball, points elsewhere
export function headline(s: GameState, t: Team): number {
	switch (s.sport) {
		case 'volleyball': return setsWon(s, t);
		case 'baseball': return runs(s, t);
		default: return s.scores[t].score;
	}
}

export const headlineUnit = (s: GameState): string => (s.sport === 'volleyball' ? 'SETS' : '');
