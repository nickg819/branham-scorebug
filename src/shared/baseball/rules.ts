import { freshCore } from '../core';
import { other } from '../rules';
import type { Design, GameType, Team, TeamInfo } from '../types';
import { BB_PRESETS, type BbPreset } from './constants';
import type { BaseballRules, BaseballState, BaseballTeam, Bases, BbMode } from './types';

export type EndReason = { kind: 'run'; margin: number; inning: number } | { kind: 'walkoff' | 'reg' };

export const presetFor = (mode: BbMode, gameType: GameType): BbPreset => ({ ...BB_PRESETS[mode][gameType] });

export const batting = (s: BaseballState): Team => (s.half === 'top' ? 'away' : 'home');
export const fielding = (s: BaseballState): Team => other(batting(s));

// in a break the team coming up
export const atBat = (s: BaseballState): Team => (s.phase === 'break' ? fielding(s) : batting(s));

export const runs = (s: BaseballState, team: Team): number => s.scores[team].line.reduce((a, b) => a + b, 0);

// a walk or hit by pitch: everyone forced moves up one; a runner on third with the bases loaded scores
export function forceAdvance(bases: Bases): { bases: Bases; scored: number } {
	const [first, second, third] = bases;
	return { bases: [true, first || second, (first && second) || third], scored: first && second && third ? 1 : 0 };
}

export const startsWithRunner = (r: BaseballRules, inning: number): boolean => r.tbInn > 0 && inning >= r.tbInn;

// ahead by margin or more at inning n, once the half that decides it is over (the home team batting ends it at once)
function reached(s: BaseballState, n: number, margin: number): boolean {
	if (s.inning < n) return false;
	const d = runs(s, 'home') - runs(s, 'away');
	const topDone = s.half === 'bottom' || s.phase === 'break';
	const bottomDone = s.half === 'bottom' && s.phase === 'break';
	return bottomDone ? Math.abs(d) >= margin : topDone && d >= margin;
}

export function endReason(s: BaseballState): EndReason | null {
	if (s.phase === 'final') return null;
	const r = s.rules;
	// a game played to its last inning is not a run rule
	if (reached(s, r.innings, 1)) return { kind: s.half === 'bottom' && s.phase === 'play' ? 'walkoff' : 'reg' };
	for (const [margin, inning] of [[r.rr2Runs, r.rr2Inn], [r.rr1Runs, r.rr1Inn]]) {
		if (margin > 0 && reached(s, inning, margin)) return { kind: 'run', margin, inning };
	}
	return null;
}

// '' not reached, 'X' the home half that was not needed; any cell holding runs shows them
export function lineCell(s: BaseballState, team: Team, inning: number): string {
	const n = s.scores[team].line[inning - 1] ?? 0;
	const batted = inning < s.inning || (inning === s.inning && (team === 'away' || s.half === 'bottom'));
	if (batted || n > 0) return String(n);
	return s.phase === 'final' && team === 'home' && inning === s.inning ? 'X' : '';
}

const freshTeam = (): BaseballTeam => ({ line: [], hits: 0, errors: 0, pitcher: { name: '', pitches: 0 } });

export function freshBaseball(rules: BaseballRules, teams: Record<Team, TeamInfo>, design: Design): BaseballState {
	return {
		...freshCore('baseball', teams, design),
		rules,
		inning: 1,
		half: 'top',
		phase: 'play',
		balls: 0,
		strikes: 0,
		outs: 0,
		bases: [false, false, false],
		endedBy: null,
		line: { on: false, until: null },
		scores: { home: freshTeam(), away: freshTeam() },
		pending: { home: '', away: '' },
	};
}
