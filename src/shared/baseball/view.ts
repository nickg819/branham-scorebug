import type { Team } from '../types';
import { batting, lineCell, runs } from './rules';
import { innText } from './text';
import type { BaseballState, Bases } from './types';

export interface StateBlock {
	inn: string; // '4', 'MID 4', 'FINAL' or 'F/9'
	arrow: 'up' | 'down' | null;
	count: string;
	outs: [boolean, boolean, boolean];
	bases: Bases;
	final: boolean;
}

export interface LineRow {
	cells: string[];
	r: number;
	h: number;
	e: number;
}

export function stateBlock(s: BaseballState): StateBlock {
	const play = s.phase === 'play';
	return {
		inn: play ? String(s.inning) : innText(s),
		arrow: play ? (s.half === 'top' ? 'up' : 'down') : null,
		count: `${s.balls}-${s.strikes}`,
		outs: [s.outs > 0, s.outs > 1, s.outs > 2],
		bases: s.bases,
		final: s.phase === 'final',
	};
}

// the bat marker sits at the batting team during play and is off in a break and at FINAL
export const batMarker = (s: BaseballState, team: Team): boolean => s.phase === 'play' && batting(s) === team;

// one row per team, with a cell for every scheduled or extra inning
export function lineRows(s: BaseballState): Record<Team, LineRow> {
	const row = (team: Team): LineRow => ({
		cells: Array.from({ length: Math.max(s.rules.innings, s.inning) }, (_, i) => lineCell(s, team, i + 1)),
		r: runs(s, team), h: s.scores[team].hits, e: s.scores[team].errors,
	});
	return { away: row('away'), home: row('home') };
}
