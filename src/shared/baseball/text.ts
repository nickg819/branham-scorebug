import { other } from '../rules';
import type { Team } from '../types';
import { runs } from './rules';
import type { BaseballState } from './types';

export const DOT = ' \u00b7 ';
export const TIEBREAKER_TEXT = 'TIEBREAKER' + DOT + 'RUNNER ON 2ND';

export const withWho = (head: string, who: string): string => (who ? head + DOT + who.toUpperCase() : '');

export function homerHead(n: number): string {
	if (n >= 4) return 'GRAND SLAM';
	return n === 1 ? 'SOLO HOME RUN' : `${n}-RUN HOME RUN`;
}

export function finalText(s: BaseballState, names: Record<Team, string>): string {
	const d = runs(s, 'home') - runs(s, 'away');
	if (d === 0) return `FINAL${DOT}TIE`;
	const win: Team = d > 0 ? 'home' : 'away';
	const tail = s.endedBy === 'run' ? `${DOT}RUN RULE` : '';
	return `FINAL${DOT}${names[win].toUpperCase()} WINS ${runs(s, win)}-${runs(s, other(win))}${tail}`;
}

export function innText(s: BaseballState): string {
	if (s.phase === 'final') return s.inning === s.rules.innings ? 'FINAL' : `F/${s.inning}`;
	if (s.phase === 'break') return `${s.half === 'top' ? 'MID' : 'END'} ${s.inning}`;
	return `${s.half === 'top' ? 'TOP' : 'BOT'} ${s.inning}`;
}

export const pitcherText = (name: string, pitches: number): string =>
	`PITCHING${DOT}${name.toUpperCase()}${DOT}${pitches} PITCHES`;

export const changeText = (name: string): string => `PITCHING CHANGE${DOT}NOW PITCHING ${name.toUpperCase()}`;
