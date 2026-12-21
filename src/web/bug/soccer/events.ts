import { cardText, finalText, goalText, playingWithText } from '../../../shared/soccer/text';
import type { GameEvent, SoccerState, StripText, TeamInfo } from '../../../shared/types';

type Goal = Extract<GameEvent, { type: 'goal' }>;
type Carded = Extract<GameEvent, { type: 'carded' }>;

export const goalStrip = (e: Goal, t: TeamInfo): StripText =>
	({ text: goalText(t.name, e.player, e.minute), team: e.team, glyphs: [] });

export const finalStrip = (s: SoccerState, winner: StripText['team']): StripText => ({ text: finalText(s), team: winner, glyphs: [] });

// the card message, and how many the team has left when a player was sent off
export function cardStrips(e: Carded, t: TeamInfo): { note: StripText; then: StripText | null } {
	const note: StripText = { text: cardText(e.kind, t.name, e.player, e.coach, e.minute), team: e.team, glyphs: [e.kind] };
	const then = e.playingWith === null ? null : { text: playingWithText(t.name, e.playingWith), team: e.team, glyphs: [] };
	return { note, then };
}
