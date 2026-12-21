import { made, nextKicker, pkWinner } from './rules';
import type { CardKind, SoccerState, Team } from '../types';

export const DOT = ' \u00b7 ';

const CARD_HEAD: Record<CardKind, string> = { yellow: 'YELLOW CARD', second: '2ND YELLOW' + DOT + 'RED CARD', red: 'RED CARD' };

const withMinute = (parts: string[], minute: number | null): string =>
	(minute === null ? parts : [...parts, `${minute}'`]).join(DOT);

export function goalText(name: string, player: string, minute: number | null): string {
	return withMinute(['GOAL', (player || name).toUpperCase()], minute);
}

export function cardText(kind: CardKind, name: string, player: string, coach: boolean, minute: number | null): string {
	const who = coach ? `${name} COACH` : player || name;
	return withMinute([CARD_HEAD[kind], who.toUpperCase()], minute);
}

export const playingWithText = (name: string, n: number): string => `${name} PLAYING WITH ${n}`;

export function finalText(s: SoccerState): string {
	const { home, away } = s.scores;
	if (home.score !== away.score) return `FINAL${DOT}${s.teams[home.score > away.score ? 'home' : 'away'].name} WINS`;
	const w = pkWinner(s);
	if (!w) return `FINAL${DOT}TIE`;
	const lose: Team = w === 'home' ? 'away' : 'home';
	return `FINAL${DOT}${s.teams[w].name} WINS ${made(s, w)}-${made(s, lose)} ON PKs`;
}

const titleCase = (name: string): string => name.toLowerCase().replace(/(^|\s)\S/g, (c) => c.toUpperCase());

function upNext(s: SoccerState): string {
	const t = nextKicker(s);
	return t ? `${titleCase(s.teams[t].name)} is up. Kick ${s.scores[t].pk.length + 1}.` : 'Either team kicks first.';
}

// during PKs: who is up, or who has won
export function shootoutStatus(s: SoccerState): string {
	if (s.period !== 'PK') return '';
	const w = pkWinner(s);
	if (!w) return upNext(s);
	const lose: Team = w === 'home' ? 'away' : 'home';
	return `${titleCase(s.teams[w].name)} wins the shootout ${made(s, w)}-${made(s, lose)}. Press Final or Next period.`;
}
