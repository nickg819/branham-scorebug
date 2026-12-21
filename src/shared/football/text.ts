import { DOT } from '../soccer/text';
import type { Team } from '../types';
import type { Foul } from './field';
import type { FootballState } from './types';

export const scoreText = (head: string, who: string): string => `${head}${DOT}${who}`;

export function tryText(name: string, good: boolean, points: 1 | 2, who: string): string {
	const result = good ? 'GOOD' : points === 1 ? 'NO GOOD' : 'FAILED';
	return `${name} ${result}${DOT}${who}`;
}

export const turnoverText = (head: string, newOffense: string): string => `${head}${DOT}${newOffense} BALL`;

export function penaltyText(result: 'enforce' | 'declined' | 'offsetting' | 'pickedUp', foul: Foul, teamName: string): string {
	if (result === 'offsetting') return `OFFSETTING PENALTIES${DOT}REPLAY THE DOWN`;
	if (result === 'pickedUp') return 'FLAG PICKED UP';
	if (result === 'declined') return `PENALTY DECLINED${DOT}${foul.name}${DOT}${teamName}`;
	const yards = foul.yards ? `${DOT}${foul.yards} YARD${foul.yards === 1 ? '' : 'S'}` : '';
	return `PENALTY${DOT}${foul.name}${DOT}${teamName}${yards}`;
}

export const timeoutText = (name: string, left: number): string => `${name}${DOT}${left} TIMEOUT${left === 1 ? '' : 'S'} LEFT`;

// the clock cell already says FINAL, so the strip says who won
export function finalText(s: FootballState, names: Record<Team, string>): string {
	const diff = s.scores.home.score - s.scores.away.score;
	if (diff === 0) return `FINAL${DOT}TIE`;
	return `FINAL${DOT}${names[diff > 0 ? 'home' : 'away']} WINS`;
}

export const runningClockText = (points: number): string => `RUNNING CLOCK${DOT}${points}-POINT RULE`;

export const comebackText = (name: string): string => `COMEBACK POSSESSION${DOT}${name} KEEPS THE BALL`;
