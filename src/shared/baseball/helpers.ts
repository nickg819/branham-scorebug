import type { CoreResult } from '../core';
import type { GameEvent, StripText, Team } from '../types';
import type { BaseballState, BaseballTeam } from './types';

export type BbResult = CoreResult<BaseballState>;

export const done = (state: BaseballState, events: GameEvent[] = []): BbResult => ({ state, events });

export const stripText = (text: string, team: Team | null): StripText => ({ text, team, glyphs: [] });
export const stripEvent = (text: string, team: Team | null): GameEvent => ({ type: 'strip', ...stripText(text, team) });

export function patchTeam(s: BaseballState, team: Team, patch: Partial<BaseballTeam>): BaseballState {
	return { ...s, scores: { ...s.scores, [team]: { ...s.scores[team], ...patch } } };
}

export const noBases = (): [boolean, boolean, boolean] => [false, false, false];
