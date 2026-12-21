import type { CoreResult } from '../core';
import type { Action, Glyph, GameEvent, Team } from '../types';
import { FIELDS } from './field';
import type { Field } from './field';
import type { FootballState } from './types';

export type FbResult = CoreResult<FootballState>;
export type FbHandler<K extends Action['type']> = (s: FootballState, a: Extract<Action, { type: K }>, now: number) => FbResult;

export const done = (state: FootballState, events: GameEvent[] = []): FbResult => ({ state, events });

export const fieldOf = (s: FootballState): Field => FIELDS[s.rules.mode];

export const strip = (text: string, team: Team | null, glyphs: Glyph[] = []): GameEvent => ({ type: 'strip', text, team, glyphs });

export const POP: GameEvent = { type: 'possessionPop' };

export const hero = (text: string, team: Team | null, ms: number): GameEvent => ({ type: 'hero', text, team, ms });

// 1 or 2 while a try is on the field, else 0
export const tryNumber = (s: FootballState): 0 | 1 | 2 => (s.ball.phase === 'try2' ? 2 : s.ball.phase === 'try1' ? 1 : 0);

// waiting for a kick: nobody has a down yet
export const isKick = (s: FootballState): boolean => s.ball.phase === 'kickoff' || s.ball.phase === 'freekick';

// the leader's team, null when tied
export function leader(s: FootballState): Team | null {
	const diff = s.scores.home.score - s.scores.away.score;
	return diff === 0 ? null : diff > 0 ? 'home' : 'away';
}
